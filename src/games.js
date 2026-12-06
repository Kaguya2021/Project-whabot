// Интерактивные мини-игры для группы и ЛС: Угадай число, Виселица, Математический блиц, Слоты, КНБ, Кубик.

const WORDS = [
    'АЛГЕБРА', 'ГЕОМЕТРИЯ', 'КАГУЯ', 'БИШКЕК', 'КЫРГЫЗСТАН', 'ШКОЛА',
    'ПЕРЕМЕНА', 'ТЕТРАДЬ', 'ЭКЗАМЕН', 'НОУТБУК', 'ТЕЛЕФОН', 'ПРОГРАММА',
    'ИНТЕРНЕТ', 'ВСЕЛЕННАЯ', 'ГАЛАКТИКА', 'ПИРАМИДА', 'КОМПЬЮТЕР', 'РЕКОРД',
    'ЛЕГЕНДА', 'АТМОСФЕРА', 'РАСПИСАНИЕ', 'КОСМОС', 'ШПАРГАЛКА', 'КАНИКУЛЫ'
];

const HANGMAN_STAGES = [
    '🪵\n│\n│\n│',
    '🪵──┐\n│   😟\n│\n│',
    '🪵──┐\n│   😟\n│   👕\n│',
    '🪵──┐\n│   😰\n│  /👕\\\n│',
    '🪵──┐\n│   😵\n│  /👕\\\n│  / \\'
];

const SLOT_REELS = ['🍒', '🍋', '🍇', '🔔', '💎', '7️⃣'];

function createGames({ economy, groupStats }) {
    // Состояние активных игр по chatJid
    const numberGames = new Map();
    const wordGames = new Map();
    const mathGames = new Map();

    async function reward(chatJid, person, xp, coins) {
        if (groupStats && person?.key && chatJid?.endsWith('@g.us') && xp > 0) {
            await groupStats.addBonusXp(chatJid, person, xp).catch(() => {});
        }
        if (economy && person?.key && coins !== 0) {
            await economy.addCoins(person, coins).catch(() => {});
        }
    }

    // 1. Угадай число (/число, /г <num>)
    function startNumberGame(chatJid, max = 100) {
        const limit = Math.min(Math.max(parseInt(max, 10) || 100, 10), 1000);
        const secret = 1 + Math.floor(Math.random() * limit);
        numberGames.set(chatJid, { secret, limit, attempts: 0 });
        return (
            `🎯 *Игра «Угадай число» запущена!*\n` +
            `Я загадала число от *1* до *${limit}*.\n` +
            `Пиши \`/г [число]\` (например: \`/г 50\`). Победитель получит *+30 XP* и *+40 🪙*!`
        );
    }

    async function guessNumber(chatJid, person, rawNum) {
        const game = numberGames.get(chatJid);
        if (!game) {
            return '🎯 Игра ещё не запущена! Начни её командой `/число`.';
        }
        const n = parseInt(rawNum, 10);
        if (!Number.isFinite(n) || n < 1 || n > game.limit) {
            return `⚠️ Введи целое число от 1 до ${game.limit}. Пример: \`/г 42\``;
        }
        game.attempts += 1;

        if (n === game.secret) {
            numberGames.delete(chatJid);
            await reward(chatJid, person, 30, 40);
            return (
                `🎉 *БИНГО!* ${person.name} угадал(-а) число *${game.secret}* за *${game.attempts}* попыток!\n` +
                `🏆 Награда: *+30 XP* и *+40 🪙*!`
            );
        }

        const diff = Math.abs(n - game.secret);
        const temp = diff <= 3 ? '🔥🔥 ОЧЕНЬ ГОРЯЧО!' : diff <= 10 ? '🔥 Тепло!' : diff <= 25 ? '🌤️ Прохладно' : '❄️ Холодно';
        const dir = n < game.secret ? '⬆️ Моё число *БОЛЬШЕ*' : '⬇️ Моё число *МЕНЬШЕ*';
        return `${dir} (${temp}) • Попытка #${game.attempts}`;
    }

    // 2. Виселица (/слово, /буква <а> или /слово <целиком>)
    function renderWord(game) {
        const masked = game.word
            .split('')
            .map(ch => (game.guessed.has(ch) ? ch : '⬜'))
            .join(' ');
        const wrongList = [...game.wrong].join(', ') || 'нет';
        return (
            `${HANGMAN_STAGES[game.mistakes]}\n\n` +
            `🔤 Слово: ${masked}\n` +
            `❌ Ошибки (${game.mistakes}/${HANGMAN_STAGES.length - 1}): ${wrongList}\n` +
            `Пиши: \`/буква а\` или угадай целиком: \`/буква ${game.word.toLowerCase()}\``
        );
    }

    function startWordGame(chatJid) {
        const word = WORDS[Math.floor(Math.random() * WORDS.length)];
        const game = { word, guessed: new Set(), wrong: new Set(), mistakes: 0 };
        wordGames.set(chatJid, game);
        return `🎮 *Виселица запущена!*\n\n${renderWord(game)}`;
    }

    async function guessWordOrLetter(chatJid, person, rawInput) {
        const game = wordGames.get(chatJid);
        if (!game) return '🔤 Игра «Виселица» не запущена! Начни: `/слово`';

        const input = String(rawInput || '').trim().toUpperCase().replace('Ё', 'Е');
        if (!input || !/^[А-ЯA-Z]+$/.test(input)) {
            return '⚠️ Введи одну русскую букву или слово целиком. Пример: `/буква а`';
        }

        if (input.length > 1) {
            if (input === game.word) {
                wordGames.delete(chatJid);
                await reward(chatJid, person, 45, 60);
                return `🏆 *ГЕНИЙ!* ${person.name} угадал(-а) слово *${game.word}*!\nНаграда: *+45 XP* и *+60 🪙*!`;
            }
            game.mistakes += 1;
            if (game.mistakes >= HANGMAN_STAGES.length - 1) {
                wordGames.delete(chatJid);
                return `${HANGMAN_STAGES[HANGMAN_STAGES.length - 1]}\n\n💀 *Проигрыш!* Загаданное слово было: *${game.word}*.`;
            }
            return `❌ Слово «${input}» неверное!\n\n${renderWord(game)}`;
        }

        if (game.guessed.has(input) || game.wrong.has(input)) {
            return `👀 Буква *${input}* уже была! Попробуй другую.`;
        }

        if (game.word.includes(input)) {
            game.guessed.add(input);
            const won = game.word.split('').every(ch => game.guessed.has(ch));
            if (won) {
                wordGames.delete(chatJid);
                await reward(chatJid, person, 40, 50);
                return `🎉 *ПОБЕДА!* ${person.name} открыл(-а) слово *${game.word}*!\nНаграда: *+40 XP* и *+50 🪙*!`;
            }
            return `✅ Есть буква *${input}*!\n\n${renderWord(game)}`;
        }

        game.wrong.add(input);
        game.mistakes += 1;
        if (game.mistakes >= HANGMAN_STAGES.length - 1) {
            wordGames.delete(chatJid);
            return `${HANGMAN_STAGES[HANGMAN_STAGES.length - 1]}\n\n💀 *Потрачено!* Загаданное слово было: *${game.word}*.`;
        }
        return `❌ Буквы *${input}* нет!\n\n${renderWord(game)}`;
    }

    // 3. Математический блиц (/мат, /ответ <число>)
    function startMathBlitz(chatJid) {
        const ops = ['+', '-', '*'];
        const op = ops[Math.floor(Math.random() * ops.length)];
        let a, b, answer;
        if (op === '+') {
            a = 15 + Math.floor(Math.random() * 85);
            b = 15 + Math.floor(Math.random() * 85);
            answer = a + b;
        } else if (op === '-') {
            a = 40 + Math.floor(Math.random() * 90);
            b = 10 + Math.floor(Math.random() * 39);
            answer = a - b;
        } else {
            a = 4 + Math.floor(Math.random() * 14);
            b = 3 + Math.floor(Math.random() * 12);
            answer = a * b;
        }
        mathGames.set(chatJid, { answer, expr: `${a} ${op} ${b}` });
        return `🧮 *Математический блиц!*\nСколько будет: *${a} ${op} ${b} = ?*\nОтвечай: \`/ответ [число]\` (приз: *+20 XP* и *+25 🪙*)`;
    }

    async function answerMathBlitz(chatJid, person, rawAns) {
        const game = mathGames.get(chatJid);
        if (!game) return '🧮 Сейчас нет активного примера. Запусти новый: `/мат`';
        const val = parseInt(rawAns, 10);
        if (!Number.isFinite(val)) return '⚠️ Напиши число. Пример: `/ответ 42`';

        if (val === game.answer) {
            mathGames.delete(chatJid);
            await reward(chatJid, person, 20, 25);
            return `⚡ *Верно!* ${person.name} быстрее всех решил(-а): *${game.expr} = ${game.answer}*!\nНаграда: *+20 XP* и *+25 🪙*`;
        }
        return `❌ Мимо, ${person.name}! Попробуй ещё раз.`;
    }

    // 4. Слот-машина (/слот [ставка])
    async function playSlots(chatJid, person, rawBet) {
        const bet = Math.min(Math.max(parseInt(rawBet, 10) || 20, 10), 500);
        if (economy && person?.key) {
            const balMsg = await economy.getBalance(person);
            const m = balMsg.match(/Баланс: \*(\d+)/);
            const current = m ? parseInt(m[1], 10) : 0;
            if (current < bet) {
                return `💸 Не хватает монет для ставки *${bet} 🪙*! У тебя сейчас *${current} 🪙* (забери \`/бонус\` или \`/работа\`).`;
            }
        }

        const r1 = SLOT_REELS[Math.floor(Math.random() * SLOT_REELS.length)];
        const r2 = SLOT_REELS[Math.floor(Math.random() * SLOT_REELS.length)];
        const r3 = SLOT_REELS[Math.floor(Math.random() * SLOT_REELS.length)];

        let mult = 0;
        let status = '😢 Не повезло, ставка сгорела.';
        if (r1 === r2 && r2 === r3) {
            mult = r1 === '7️⃣' ? 10 : r1 === '💎' ? 6 : 4;
            status = `🔥 *ДЖЕКПОТ x${mult}!*`;
        } else if (r1 === r2 || r2 === r3 || r1 === r3) {
            mult = 1.5;
            status = `✨ *Пара совпала (x1.5)!*`;
        }

        const delta = mult > 0 ? Math.round(bet * mult) - bet : -bet;
        const newBal = economy ? await economy.addCoins(person, delta) : 0;
        const deltaStr = delta >= 0 ? `+${delta}` : `${delta}`;

        return (
            `🎰 *Слоты для ${person.name}* (ставка ${bet} 🪙)\n` +
            `┃ ${r1} ┃ ${r2} ┃ ${r3} ┃\n\n` +
            `${status} (*${deltaStr} 🪙*)\n` +
            `💰 Баланс: *${newBal} 🪙*`
        );
    }

    // 5. Камень-ножницы-бумага (/кнб <выбор>)
    async function playRps(chatJid, person, rawChoice) {
        const c = String(rawChoice || '').trim().toLowerCase();
        const map = {
            'камень': '🪨 Камень', 'к': '🪨 Камень', 'rock': '🪨 Камень',
            'ножницы': '✂️ Ножницы', 'н': '✂️ Ножницы', 'scissors': '✂️ Ножницы',
            'бумага': '📄 Бумага', 'б': '📄 Бумага', 'paper': '📄 Бумага'
        };
        const normMap = {
            'камень': 'rock', 'к': 'rock', 'rock': 'rock',
            'ножницы': 'scissors', 'н': 'scissors', 'scissors': 'scissors',
            'бумага': 'paper', 'б': 'paper', 'paper': 'paper'
        };

        const userNorm = normMap[c];
        if (!userNorm) {
            return '🪨✂️📄 Выбери: `/кнб камень`, `/кнб ножницы` или `/кнб бумага`!';
        }

        const options = ['rock', 'scissors', 'paper'];
        const botNorm = options[Math.floor(Math.random() * options.length)];
        const label = { rock: '🪨 Камень', scissors: '✂️ Ножницы', paper: '📄 Бумага' };

        if (userNorm === botNorm) {
            return `${map[c]} vs ${label[botNorm]} — *Ничья!* 🤝`;
        }

        const win =
            (userNorm === 'rock' && botNorm === 'scissors') ||
            (userNorm === 'scissors' && botNorm === 'paper') ||
            (userNorm === 'paper' && botNorm === 'rock');

        if (win) {
            await reward(chatJid, person, 10, 15);
            return `${map[c]} vs ${label[botNorm]} — *${person.name} победил(-а)!* 🎉 (*+10 XP*, *+15 🪙*)`;
        }
        return `${map[c]} vs ${label[botNorm]} — *Кагуя победила!* 😎`;
    }

    // 6. Кубик (/кубик)
    function rollDice(person) {
        const d1 = 1 + Math.floor(Math.random() * 6);
        const d2 = 1 + Math.floor(Math.random() * 6);
        return `🎲 *${person.name}* бросил(-а) кубики: *${d1}* и *${d2}* (сумма: *${d1 + d2}*)`;
    }

    return {
        startNumberGame,
        guessNumber,
        startWordGame,
        guessWordOrLetter,
        startMathBlitz,
        answerMathBlitz,
        playSlots,
        playRps,
        rollDice
    };
}

module.exports = { createGames };
