// Экономика Kaguya 3.0: монеты (🪙), ежедневный бонус, работа, ограбления, переводы, магазин и рейтинг богачей.
// Хранится в PostgreSQL bot_state (ключ 'economy').

const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const WORK_COOLDOWN_MS = 30 * 60 * 1000; // 30 минут
const ROB_COOLDOWN_MS = 45 * 60 * 1000;  // 45 минут
const SAVE_DEBOUNCE_MS = 8000;

const SHOP_ITEMS = [
    { id: 1, name: '👑 Корона 9-В', price: 500, desc: 'Почётный статус в профиле и /балансе' },
    { id: 2, name: '🛡️ Щит анти-грабёж', price: 350, desc: 'Защищает от 1 попытки ограбления' },
    { id: 3, name: '⚡ Энергетик +XP', price: 250, desc: 'Мгновенно даёт +100 XP в рейтинге группы' },
    { id: 4, name: '💎 Алмазный VIP', price: 1200, desc: 'Элитный статус легенды чата' },
    { id: 5, name: '💍 Кольцо Кагуи', price: 700, desc: 'Красивый сувенир для пары' }
];

const WORK_JOBS = [
    'Помог(-ла) учителю подключить проектор — получил(-а) *{pay} 🪙*',
    'Решил(-а) контрольную по алгебре за 10 минут — заработал(-а) *{pay} 🪙*',
    'Продал(-а) горячую самсу на большой перемене — в кармане *{pay} 🪙*',
    'Пофиксил(-а) баг в коде одноклассника — премия *{pay} 🪙*',
    'Сдал(-а) макулатуру за весь класс — начислено *{pay} 🪙*',
    'Дежурил(-а) в кабинете без единого замечания — бонус *{pay} 🪙*',
    'Написал(-а) шпаргалку, которой пользовался весь ряд — доход *{pay} 🪙*',
    'Выиграл(-а) спор на перемене — плюс *{pay} 🪙*'
];

function createEconomy(store) {
    let state = null;
    let chain = Promise.resolve();
    let saveTimer = null;

    async function load() {
        if (state) return;
        state = { users: {} };
        try {
            const raw = await store.load();
            if (raw) {
                const parsed = JSON.parse(raw);
                state = { users: parsed.users || {} };
            }
        } catch (err) {
            console.error('[economy] не удалось загрузить данные:', err.message);
        }
    }

    async function flushSave() {
        if (saveTimer) {
            clearTimeout(saveTimer);
            saveTimer = null;
        }
        try {
            await store.save(JSON.stringify(state));
        } catch (err) {
            console.error('[economy] не удалось сохранить данные:', err.message);
        }
    }

    function scheduleSave() {
        if (saveTimer) return;
        saveTimer = setTimeout(() => {
            saveTimer = null;
            flushSave().catch(() => {});
        }, SAVE_DEBOUNCE_MS);
    }

    function run(fn) {
        const next = chain.then(async () => {
            await load();
            return fn();
        });
        chain = next.catch(() => {});
        return next;
    }

    function ensureUser(person) {
        const u = state.users[person.key] || (state.users[person.key] = {
            name: person.name || 'Участник',
            coins: 100, // стартовый капитал
            streak: 0,
            lastDailyAt: 0,
            lastWorkAt: 0,
            lastRobAt: 0,
            items: [],
            shields: 0
        });
        if (person.name) u.name = person.name;
        if (!Array.isArray(u.items)) u.items = [];
        if (typeof u.shields !== 'number') u.shields = 0;
        return u;
    }

    function formatWait(ms) {
        const totalSec = Math.ceil(ms / 1000);
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        if (h > 0) return `${h} ч ${m} мин`;
        if (m > 0) return `${m} мин ${s} сек`;
        return `${s} сек`;
    }

    function addCoins(person, delta) {
        if (!person || !person.key) return Promise.resolve(0);
        return run(() => {
            const u = ensureUser(person);
            u.coins = Math.max(0, u.coins + delta);
            scheduleSave();
            return u.coins;
        });
    }

    function getBalance(person) {
        if (!person || !person.key) return Promise.resolve('😕 Не удалось определить твой профиль.');
        return run(() => {
            const u = ensureUser(person);
            const badges = u.items.length > 0 ? u.items.join(' • ') : 'пока нет (смотри `/магазин`)';
            return (
                `💰 *Кошелёк: ${u.name}*\n\n` +
                `• Баланс: *${u.coins} 🪙*\n` +
                `• Серия бонусов: *${u.streak}* дн.\n` +
                `• Щитов: *${u.shields}* 🛡️\n` +
                `• Предметы: ${badges}`
            );
        });
    }

    function claimDaily(person) {
        if (!person || !person.key) return Promise.resolve('😕 Не удалось определить твой профиль.');
        return run(async () => {
            const u = ensureUser(person);
            const now = Date.now();
            const diff = now - (u.lastDailyAt || 0);
            if (diff < DAILY_COOLDOWN_MS) {
                return `⏳ Ежедневный бонус уже забран! Приходи через *${formatWait(DAILY_COOLDOWN_MS - diff)}*.`;
            }

            // Если прошло меньше 48 часов — продолжаем серию, иначе сбрасываем
            u.streak = diff < DAILY_COOLDOWN_MS * 2 ? (u.streak || 0) + 1 : 1;
            const base = 80 + Math.floor(Math.random() * 51); // 80–130
            const streakBonus = Math.min(u.streak * 15, 150);
            const total = base + streakBonus;

            u.coins += total;
            u.lastDailyAt = now;
            await flushSave();

            return (
                `🎁 *Ежедневный бонус для ${u.name}!*\n` +
                `• Награда: *+${base} 🪙*\n` +
                `• Бонус серии (${u.streak} дн.): *+${streakBonus} 🪙*\n` +
                `• Итого: *+${total} 🪙* (баланс: *${u.coins} 🪙*)`
            );
        });
    }

    function work(person) {
        if (!person || !person.key) return Promise.resolve('😕 Не удалось определить твой профиль.');
        return run(async () => {
            const u = ensureUser(person);
            const now = Date.now();
            const diff = now - (u.lastWorkAt || 0);
            if (diff < WORK_COOLDOWN_MS) {
                return `😮‍💨 Отдохни после прошлой подработки! Осталось *${formatWait(WORK_COOLDOWN_MS - diff)}*.`;
            }

            const pay = 35 + Math.floor(Math.random() * 56); // 35–90
            u.coins += pay;
            u.lastWorkAt = now;
            await flushSave();

            const job = WORK_JOBS[Math.floor(Math.random() * WORK_JOBS.length)].replace('{pay}', String(pay));
            return `💼 *${u.name}*: ${job}\n💰 Баланс: *${u.coins} 🪙*`;
        });
    }

    function transfer(sender, target, rawAmount) {
        return run(async () => {
            if (!sender?.key || !target?.key) {
                return '💸 Ответь на сообщение одноклассника: `/передать 50`';
            }
            if (sender.key === target.key) {
                return '😅 Переводить монеты самому себе бессмысленно!';
            }
            const amount = parseInt(rawAmount, 10);
            if (!Number.isFinite(amount) || amount <= 0) {
                return '⚠️ Укажи положительную сумму. Пример: `/передать 50`';
            }

            const us = ensureUser(sender);
            const ut = ensureUser(target);
            if (us.coins < amount) {
                return `💸 Недостаточно монет! У тебя только *${us.coins} 🪙*.`;
            }

            us.coins -= amount;
            ut.coins += amount;
            await flushSave();

            return `✅ *${us.name}* перевёл(-а) *${amount} 🪙* пользователю *${ut.name}*!\n💰 Твой баланс: *${us.coins} 🪙*`;
        });
    }

    function rob(sender, target) {
        return run(async () => {
            if (!sender?.key || !target?.key) {
                return '🥷 Ответь на сообщение цели командой `/ограбить`!';
            }
            if (sender.key === target.key) {
                return '🤨 Ограбить самого себя? Гениально, но нет.';
            }

            const us = ensureUser(sender);
            const ut = ensureUser(target);
            const now = Date.now();
            const diff = now - (us.lastRobAt || 0);
            if (diff < ROB_COOLDOWN_MS) {
                return `🚔 Полиция ещё рядом! Попробуй снова через *${formatWait(ROB_COOLDOWN_MS - diff)}*.`;
            }
            if (ut.coins < 30) {
                return `😅 У *${ut.name}* почти пусто в карманах (${ut.coins} 🪙), нечего брать.`;
            }

            us.lastRobAt = now;

            if (ut.shields > 0) {
                ut.shields -= 1;
                await flushSave();
                return `🛡️ *Ограбление провалено!* У *${ut.name}* сработал Щит анти-грабёж!`;
            }

            if (Math.random() < 0.45) {
                const percent = 0.15 + Math.random() * 0.2; // 15–35%
                const stolen = Math.max(10, Math.min(ut.coins, Math.floor(ut.coins * percent)));
                ut.coins -= stolen;
                us.coins += stolen;
                await flushSave();
                return `🥷 *Успешное ограбление!*\n*${us.name}* незаметно утащил(-а) *${stolen} 🪙* у *${ut.name}*!\n💰 Твой баланс: *${us.coins} 🪙*`;
            }

            const fine = Math.min(us.coins, 25 + Math.floor(Math.random() * 35));
            us.coins -= fine;
            await flushSave();
            return `🚨 *Попался(-лась)!* *${ut.name}* заметил(-а) тебя и отобрал(-а) штраф *${fine} 🪙*!\n💰 Твой баланс: *${us.coins} 🪙*`;
        });
    }

    function formatShop() {
        const lines = ['🛒 *Магазин Kaguya 3.0:*', ''];
        for (const item of SHOP_ITEMS) {
            lines.push(`*${item.id}. ${item.name}* — *${item.price} 🪙*\n   _${item.desc}_`);
        }
        lines.push('', 'Купить: `/купить [номер]` (например `/купить 1`)');
        return lines.join('\n');
    }

    async function buyItem(person, rawId, onGrantXp) {
        if (!person?.key) return '😕 Не удалось определить профиль.';
        const id = parseInt(rawId, 10);
        const item = SHOP_ITEMS.find(i => i.id === id);
        if (!item) return `⚠️ Товар не найден. Посмотри номера в \`/магазин\`.`;

        return run(async () => {
            const u = ensureUser(person);
            if (u.coins < item.price) {
                return `💸 Не хватает монет! Нужно *${item.price} 🪙*, а у тебя *${u.coins} 🪙*.`;
            }

            if (item.id !== 2 && item.id !== 3 && u.items.includes(item.name)) {
                return `✅ У тебя уже есть *${item.name}*!`;
            }

            u.coins -= item.price;
            if (item.id === 2) {
                u.shields += 1;
            } else if (item.id === 3) {
                if (typeof onGrantXp === 'function') await onGrantXp(100);
            } else {
                u.items.push(item.name);
            }
            await flushSave();

            return `🎉 Поздравляем, *${u.name}*! Куплено: *${item.name}* за *${item.price} 🪙*.\n💰 Остаток: *${u.coins} 🪙*`;
        });
    }

    function getRichTop(limit = 10) {
        return run(() => {
            const list = Object.values(state.users)
                .filter(u => u.coins > 0)
                .sort((a, b) => b.coins - a.coins)
                .slice(0, limit);

            if (list.length === 0) return '💰 Пока никто не накопил монеты.';
            const medals = ['🥇', '🥈', '🥉'];
            const lines = ['💎 *Список Форбс (богачи чата):*', ''];
            list.forEach((u, i) => {
                const prefix = medals[i] || `${i + 1}.`;
                lines.push(`${prefix} *${u.name}* — *${u.coins} 🪙*`);
            });
            return lines.join('\n');
        });
    }

    return {
        addCoins,
        getBalance,
        claimDaily,
        work,
        transfer,
        rob,
        formatShop,
        buyItem,
        getRichTop,
        flushSave
    };
}

module.exports = { createEconomy };
