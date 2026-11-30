const {
    formatDaySchedule,
    formatTodaySchedule,
    formatTomorrowSchedule,
    getCurrentLessonStatus,
    getFullScheduleMenu
} = require('./schedule');
const {
    getPeopleList,
    getBirthdayList,
    getUpcomingBirthdays,
    getBirthdayGreeting
} = require('./people');
const { INTRO: AI_INTRO } = require('./ai');
const {
    getBananaResponse,
    getNewsResponse,
    getPalcResponse,
    getRandomBaranFact,
    getKaguyaFortune,
    getMagicBallResponse,
    getProbabilityResponse,
    getChoiceResponse,
    getWhoResponse,
    getShipResponse,
    getJokeResponse,
    getExcuseResponse,
    getPickupLineResponse,
    getQuickAdviceResponse,
    getTruthOrDareResponse,
    getCoinFlipResponse,
    getRouletteResponse,
    getIqResponse
} = require('./fun');
const { formatRpList } = require('./group');

// Вопрос про создателя бота («кто тебя создал?») — отвечаем готовым текстом, без обращения к ИИ.
function isCreatorQuestion(query) {
    const q = query.toLowerCase();
    const who = /(кто|кем|чей|who)/.test(q);
    const made = /(создал|создан|сделал|сделан|разработал|разработан|написал|написан|придумал|создател|разработчик|creat|made|built|develop)/.test(q);
    const aboutBot = /(тебя|тебе|тобой|ты|твой|твоя|твои|бота|вас|kaguya|кагуя|кагуйя|\byou\b)/.test(q);
    return who && made && aboutBot;
}

// Естественное обращение без слеша: «эй кагуя ...», «кагуя ...», «kaguya ...», «ии ...»
function extractNaturalAiQuery(text) {
    const clean = String(text || '').trim();
    const wakeOnly = /^(?:эй[,!\s]*)?(?:кагуя|кагуйя|kaguya)[?!.,\s]*$/i;
    if (wakeOnly.test(clean)) {
        return 'Привет! Коротко и с юмором поздоровайся по имени и спроси, что нужно.';
    }
    const m = clean.match(/^(?:эй[,!\s]+)?(?:кагуя|кагуйя|kaguya|ии|гемини|gemini)[,:\s!-]+([\s\S]+)$/i);
    return m ? m[1].trim() : null;
}

// Парсер пары «номер имя»: поддерживает 700214091 Умар, +996 700 214 091 Умар, 0700214091 Умар
function parsePhoneAndName(raw) {
    const clean = String(raw || '').trim();
    const m = clean.match(/^((?:\+?996|0)?[\s()-]*\d{3}[\s()-]*\d{2}[\s()-]*\d{2}[\s()-]*\d{2})\s+(.+)$/);
    if (!m) return null;
    const phone = m[1].replace(/\D/g, '');
    const name = m[2].trim();
    if (phone.length < 9 || !name) return null;
    return { phone, name };
}

function handleIncomingMessage(text) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return null;

    // 1. Обращение к ИИ без слеша: «эй кагуя как дела»
    if (!cleanText.startsWith('/')) {
        const naturalQuery = extractNaturalAiQuery(cleanText);
        if (naturalQuery) {
            if (isCreatorQuestion(naturalQuery)) return AI_INTRO;
            if (/^что\s+тут\s+было[?!.\s]*$/i.test(naturalQuery)) {
                return { type: 'summary', count: 45 };
            }
            return { type: 'ai', query: naturalQuery };
        }
        return null;
    }

    const parts = cleanText.split(/\s+/);
    const command = parts[0].toLowerCase();
    const targetParam = parts.slice(1).join(' ');

    switch (command) {
        // ---------- Живое время, погода и курсы (Кыргызстан / Бишкек) ----------
        case '/время':
        case '/бишкек':
        case '/time':
            return { type: 'time' };

        case '/погода':
        case '/weather':
            return { type: 'weather', city: targetParam };

        case '/курс':
        case '/валюта':
        case '/сом':
            return { type: 'currency' };

        // ---------- База номеров и память ----------
        case '/номер':
        case '/запомниномер': {
            const parsed = parsePhoneAndName(targetParam);
            if (!parsed) {
                return '📱 Формат: `/номер 700214091 Умар` (можно с +996 или 0 в начале).';
            }
            return { type: 'save_phone', phone: parsed.phone, name: parsed.name };
        }

        case '/забудьномер':
        case '/удалиномер':
            if (!targetParam) return '📱 Укажи номер, например: `/забудьномер 700214091`';
            return { type: 'del_phone', phone: targetParam };

        case '/номера':
        case '/база':
            return { type: 'list_phones' };

        case '/ктоя':
        case '/мойномер':
            return { type: 'whoami' };

        case '/запомни': {
            if (!targetParam) {
                return (
                    '🧠 *Как запомнить:*\n' +
                    '• Номер и имя: `/запомни 700214091 Умар`\n' +
                    '• Факт о себе: `/запомни я сижу на 3 парте и люблю шахматы`'
                );
            }
            const phonePair = parsePhoneAndName(targetParam);
            if (phonePair) {
                return { type: 'save_phone', phone: phonePair.phone, name: phonePair.name };
            }
            return { type: 'remember', fact: targetParam };
        }

        case '/забудь':
            return { type: 'forget' };

        case '/досье':
            return { type: 'dossier', target: targetParam };

        // ---------- Школа и расписание ----------
        case '/сегодня':
            return formatTodaySchedule();

        case '/завтра':
            return formatTomorrowSchedule();

        case '/урок':
        case '/сейчас':
            return getCurrentLessonStatus();

        case '/понедельник':
            return formatDaySchedule('monday');

        case '/вторник':
            return formatDaySchedule('tuesday');

        case '/среда':
            return formatDaySchedule('wednesday');

        case '/четверг':
            return formatDaySchedule('thursday');

        case '/пятница':
            return formatDaySchedule('friday');

        case '/расписание':
            return getFullScheduleMenu();

        case '/люди':
            return getPeopleList();

        case '/dr':
            return getBirthdayList();

        case '/ближайшийдр':
        case '/скородр':
            return getUpcomingBirthdays(3);

        case '/grr':
            return getBirthdayGreeting(targetParam) || 'Укажите имя ученика, например: /grr Эмир';

        // ---------- Gemini AI, Советы и Мультимодальность ----------
        case '/ai':
        case '/ии':
        case '/gemini':
            if (!targetParam) return AI_INTRO;
            if (isCreatorQuestion(targetParam)) return AI_INTRO;
            return { type: 'ai', query: targetParam };

        case '/совет':
            if (!targetParam) return getQuickAdviceResponse();
            return {
                type: 'ai',
                query: `Дай чёткий, практичный и реальный совет без воды (2–4 конкретных пункта с лёгким юмором) по ситуации: ${targetParam}`
            };

        case '/реши':
            return {
                type: 'ai',
                query: targetParam
                    ? `Реши эту задачу подробно по шагам и выдели итоговый ответ: ${targetParam}`
                    : 'Внимательно посмотри на задание и реши его подробно по шагам, в конце выдели точный ответ.'
            };

        case '/слушай':
        case '/расшифруй':
            return {
                type: 'ai',
                query: targetParam
                    ? `Послушай голосовое сообщение и выполни просьбу: ${targetParam}`
                    : 'Расшифруй это голосовое сообщение текстом, кратко передай суть и ответь на него.'
            };

        case '/пересказ':
        case '/саммари': {
            const count = Math.min(Math.max(parseInt(targetParam, 10) || 45, 10), 100);
            return { type: 'summary', count };
        }

        case '/напомни':
            return { type: 'remind', raw: targetParam };

        case '/викторина':
        case '/квиз':
            return {
                type: 'ai',
                query: targetParam
                    ? `Задай один интересный вопрос-викторину по теме «${targetParam}» с 4 вариантами ответа (A, B, C, D), но правильный ответ пока не пиши — скажи, чтобы ответили реплаем!`
                    : 'Задай один интересный вопрос-викторину для 9 класса (школа, логика, наука или поп-культура) с 4 вариантами ответа (A, B, C, D). Правильный ответ пока не пиши — предложи ответить реплаем!'
            };

        case '/комплимент':
            return {
                type: 'ai',
                query: targetParam
                    ? `Сделай крутой, искренний и стильный комплимент для ${targetParam} (2–3 предложения, без кринжа).`
                    : 'Сделай крутой, искренний и стильный комплимент человеку, на чьё сообщение я отвечаю (или автору запроса, если реплая нет).'
            };

        case '/прожарка':
        case '/роаст':
            return {
                type: 'ai',
                query: targetParam
                    ? `Сделай лёгкую, смешную дружескую прожарку (roast без оскорблений и жести) про ${targetParam} в стиле Кагуи (2–3 строки).`
                    : 'Сделай лёгкую, смешную дружескую прожарку (без оскорблений и жести) в стиле Кагуи (2–3 строки).'
            };

        // ---------- Группа, игры и фан ----------
        case '/rp':
        case '/рп':
            return formatRpList();

        case '/шутка':
        case '/анекдот':
            return getJokeResponse();

        case '/отмазка':
            return getExcuseResponse();

        case '/подкат':
            return getPickupLineResponse(targetParam);

        case '/правда':
            return getTruthOrDareResponse('truth');

        case '/действие':
            return getTruthOrDareResponse('dare');

        case '/пд':
            return getTruthOrDareResponse('any');

        case '/монетка':
            return getCoinFlipResponse();

        case '/рулетка':
            return { type: 'roulette' };

        case '/iq':
            return { type: 'iq', target: targetParam };

        case '/шар':
            return getMagicBallResponse(targetParam);

        case '/инфа':
        case '/шанс':
            return getProbabilityResponse(targetParam);

        case '/выбери':
            return getChoiceResponse(targetParam);

        case '/кто':
            return getWhoResponse(targetParam);

        case '/шип':
        case '/совместимость':
            return getShipResponse(targetParam);

        case '/цитата':
        case '/предсказание':
            return getKaguyaFortune();

        case '/banana':
            return getBananaResponse(targetParam);

        case '/news':
            return getNewsResponse(targetParam);

        case '/palc':
            return getPalcResponse();

        case '/baran':
            return getRandomBaranFact();

        // ---------- Инфо ----------
        case '/создатель':
            return `╭━━━━━━━━━━━━━━━━━━━━╮\n` +
                   `✦ 𝐂𝐑𝐄𝐀𝐓𝐎𝐑 𝐈𝐍𝐅𝐎 ✦\n` +
                   `╰━━━━━━━━━━━━━━━━━━━━╯\n\n` +
                   `👑 *Создатель:* Шайлообеков Умар (Kaguya)\n` +
                   `💻 *Разработчик:* Kaguya\n\n` +
                   `✈️ *Telegram:* @kaguya2_0\n` +
                   `🔗 https://t.me/kaguya2_0\n\n` +
                   `💬 *WhatsApp:* https://wa.me/996700214091\n` +
                   `╰━━━━━━━━━━━━━━━━━━━━╯`;

        case '/помощь':
        case '/help':
        case '/меню':
            return `🤖 *Kaguya 2.0 — Turbo Edition (9-В класс)*\n\n` +
                   `🌍 *Живые данные (Бишкек):*\n` +
                   `• \`/время\` — точное время и дата в Бишкеке\n` +
                   `• \`/погода [город]\` — реальная погода прямо сейчас\n` +
                   `• \`/курс\` — курс USD, EUR, RUB, KZT к сому\n\n` +
                   `📱 *База номеров и память:*\n` +
                   `• \`/номер 700214091 Умар\` — привязать номер к имени\n` +
                   `• \`/номера\` — список всех запомненных номеров\n` +
                   `• \`/ктоя\` — проверить свой номер и имя в боте\n` +
                   `• \`/запомни [факт]\`, \`/досье\`, \`/забудь\`\n\n` +
                   `✨ *Gemini ИИ (глаза, уши и юмор):*\n` +
                   `• \`Эй Кагуя [вопрос]\` или \`/ai [вопрос]\`\n` +
                   `• \`/совет [ситуация]\` — чёткий совет без воды\n` +
                   `• \`/реши\` (на фото), \`/слушай\` (на голосовое), \`/пересказ\`\n\n` +
                   `📚 *Школа:*\n` +
                   `• \`/сегодня\`, \`/завтра\`, \`/урок\`, \`/расписание\`\n` +
                   `• \`/люди\`, \`/dr\`, \`/скородр\`, \`/grr [имя]\`\n\n` +
                   `🎮 *Приколы и игры:*\n` +
                   `• \`/шутка\`, \`/отмазка\`, \`/подкат\`, \`/прожарка\`\n` +
                   `• \`/правда\`, \`/действие\`, \`/пд\`, \`/рулетка\`, \`/iq\`\n` +
                   `• \`/викторина\`, \`/кто\`, \`/инфа\`, \`/шар\`, \`/выбери\`, \`/шип\`\n` +
                   `• \`/топ\`, \`/стата\`, \`/дуэль\`, \`/все\`, \`/rp\`, \`/пары\``;

        case '/panel':
            return `🎛️ *Панель команд Kaguya 2.0:*\n\n` +
                   `Эй Кагуя /ai /совет /реши /слушай /пересказ\n` +
                   `/время /погода /курс\n` +
                   `/номер /номера /ктоя /запомни /досье /забудь\n` +
                   `/сегодня /завтра /урок /расписание\n` +
                   `/люди /dr /скородр /grr\n` +
                   `/шутка /отмазка /подкат /прожарка /комплимент\n` +
                   `/правда /действие /пд /монетка /рулетка /iq\n` +
                   `/викторина /кто /инфа /шар /выбери /шип /цитата\n` +
                   `/топ /стата /дуэль /все /rp /пара /пары /помощь`;

        default:
            return null;
    }
}

module.exports = { handleIncomingMessage, isCreatorQuestion };
