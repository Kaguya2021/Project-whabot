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
    getShipResponse
} = require('./fun');
const { formatRpList } = require('./group');

// Вопрос про создателя бота («кто тебя создал?») — отвечаем готовым текстом, без обращения к ИИ.
function isCreatorQuestion(query) {
    const q = query.toLowerCase();
    const who = /(кто|кем|чей|who)/.test(q);
    const made = /(создал|создан|сделал|сделан|разработал|разработан|написал|написан|придумал|создател|разработчик|creat|made|built|develop)/.test(q);
    const aboutBot = /(тебя|тебе|тобой|ты|твой|твоя|твои|бота|вас|kaguya|кагуя|кагуйя|you)/.test(q);
    return who && made && aboutBot;
}

// Естественное обращение без слеша: «эй кагуя ...», «кагуя ...», «kaguya ...», «ии ...»
function extractNaturalAiQuery(text) {
    const clean = String(text || '').trim();
    // Поддерживаем «Эй кагуя», «Эй, Кагуя!», «Кагуя ...», «Кагуйя ...», «Kaguya ...», «ИИ ...»
    const wakeOnly = /^(?:эй[,!\s]*)?(?:кагуя|кагуйя|kaguya)[?!.,\s]*$/i;
    if (wakeOnly.test(clean)) {
        return 'Привет! Поздоровайся по имени и спроси, чем помочь.';
    }
    const m = clean.match(/^(?:эй[,!\s]+)?(?:кагуя|кагуйя|kaguya|ии|гемини|gemini)[,:\s!-]+([\s\S]+)$/i);
    return m ? m[1].trim() : null;
}

function handleIncomingMessage(text) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return null;

    // 1. Обращение к ИИ без слеша: «эй кагуя как дела» / «кагуя объясни закон Ома»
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

        // ---------- Gemini AI, Память и Мультимодальность ----------
        case '/ai':
        case '/ии':
        case '/gemini':
            if (!targetParam) return AI_INTRO;
            if (isCreatorQuestion(targetParam)) return AI_INTRO;
            return { type: 'ai', query: targetParam };

        case '/реши':
            return {
                type: 'ai',
                query: targetParam
                    ? `Реши эту задачу подробно по шагам и выдели итоговый ответ: ${targetParam}`
                    : 'Внимательно посмотри на задание и реши его подробно по шагам, в конце выдели точный ответ.'
            };

        case '/пересказ':
        case '/саммари': {
            const count = Math.min(Math.max(parseInt(targetParam, 10) || 45, 10), 100);
            return { type: 'summary', count };
        }

        case '/досье':
            return { type: 'dossier', target: targetParam };

        case '/запомни':
            if (!targetParam) {
                return '🧠 Напиши после команды, что запомнить о тебе.
Пример: `/запомни я сижу на 3 парте и люблю шахматы`';
            }
            return { type: 'remember', fact: targetParam };

        case '/забудь':
            return { type: 'forget' };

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
            return `╭━━━━━━━━━━━━━━━━━━━━╮
` +
                   `✦ 𝐂𝐑𝐄𝐀𝐓𝐎𝐑 𝐈𝐍𝐅𝐎 ✦
` +
                   `╰━━━━━━━━━━━━━━━━━━━━╯

` +
                   `👑 *Создатель:* Kaguya
` +
                   `💻 *Разработчик:* Kaguya
` +
                   `⚡ *Автор проекта:* Kaguya

` +
                   `╭─────── SOCIAL MEDIA ───────╮

` +
                   `✈️ *Telegram:* @kaguya2_0
` +
                   `🔗 https://t.me/kaguya2_0

` +
                   `💬 *WhatsApp:* Связаться со мной
` +
                   `🔗 https://wa.me/996700214091

` +
                   `╰──────────────────────────╯

` +
                   `🛠️ Разработка • Обновления • Новые проекты

` +
                   `♥️ С любовью, *Kaguya*
` +
                   `╰━━━━━━━━━━━━━━━━━━━━╯`;

        case '/помощь':
        case '/help':
        case '/меню':
            return `🤖 *Kaguya 2.0 — бот 9-В класса*

` +
                   `✨ *Gemini ИИ (глаза, уши и память):*
` +
                   `• \`Эй Кагуя [вопрос]\` или \`/ai [вопрос]\` — спросить ИИ
` +
                   `• Ответь (reply) на моё сообщение — продолжить диалог
` +
                   `• Отправь фото или голосовое с \`Эй Кагуя\` — увижу и услышу!
` +
                   `• \`/реши\` (ответом на фото) — решить задачу по шагам
` +
                   `• \`/пересказ\` — краткая сводка последних событий в чате
` +
                   `• \`/досье\`, \`/запомни [факт]\`, \`/забудь\` — память о тебе

` +
                   `📚 *Школа:*
` +
                   `• \`/сегодня\`, \`/завтра\`, \`/урок\` — уроки и звонок
` +
                   `• \`/расписание\`, \`/понедельник\`…\`/пятница\`
` +
                   `• \`/люди\`, \`/dr\`, \`/скородр\`, \`/grr [имя]\`

` +
                   `🏆 *Актив и утилиты:*
` +
                   `• \`/топ\`, \`/стата\`, \`/дуэль\` (ответом), \`/все [текст]\`
` +
                   `• \`/напомни 15м [текст]\` — таймер-напоминание

` +
                   `🎮 *Игры и фан:*
` +
                   `• \`/викторина\`, \`/комплимент\`, \`/прожарка\`
` +
                   `• \`/кто [текст]\`, \`/инфа [текст]\`, \`/шар [вопрос]\`
` +
                   `• \`/выбери [А] или [Б]\`, \`/шип [А + Б]\`, \`/цитата\`
` +
                   `• \`/banana\`, \`/news\`, \`/palc\`, \`/baran\`

` +
                   `💞 *Отношения и RP:*
` +
                   `• \`/rp\`, \`/пара\`, \`/пары\`, \`/пол м|ж\`, \`/расстаться\`
` +
                   `• \`/создатель\` — автор бота`;

        case '/panel':
            return `🎛️ *Панель команд Kaguya 2.0:*

` +
                   `Эй Кагуя /ai /реши /пересказ
` +
                   `/досье /запомни /забудь /напомни
` +
                   `/сегодня /завтра /урок /расписание
` +
                   `/понедельник /вторник /среда /четверг /пятница
` +
                   `/люди /dr /скородр /grr
` +
                   `/топ /стата /дуэль /все /rp
` +
                   `/викторина /комплимент /прожарка
` +
                   `/кто /инфа /шар /выбери /шип /цитата
` +
                   `/пара /пары /пол /расстаться
` +
                   `/banana /news /palc /baran /создатель /помощь`;

        default:
            return null;
    }
}

module.exports = { handleIncomingMessage, isCreatorQuestion };
