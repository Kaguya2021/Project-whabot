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
    const aboutBot = /(тебя|тебе|тобой|ты|твой|твоя|твои|бота|вас|kaguya|кагуя|кагуйя|\byou\b)/.test(q);
    return who && made && aboutBot;
}

// Естественное обращение без слеша: «эй кагуя ...», «кагуя ...», «kaguya ...», «ии ...»
function extractNaturalAiQuery(text) {
    const clean = String(text || '').trim();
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

        case '/досье':
            return { type: 'dossier', target: targetParam };

        case '/запомни':
            if (!targetParam) {
                return '🧠 Напиши после команды, что запомнить о тебе.\nПример: `/запомни я сижу на 3 парте и люблю шахматы`';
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
            return `╭━━━━━━━━━━━━━━━━━━━━╮\n` +
                   `✦ 𝐂𝐑𝐄𝐀𝐓𝐎𝐑 𝐈𝐍𝐅𝐎 ✦\n` +
                   `╰━━━━━━━━━━━━━━━━━━━━╯\n\n` +
                   `👑 *Создатель:* Kaguya\n` +
                   `💻 *Разработчик:* Kaguya\n` +
                   `⚡ *Автор проекта:* Kaguya\n\n` +
                   `╭─────── SOCIAL MEDIA ───────╮\n\n` +
                   `✈️ *Telegram:* @kaguya2_0\n` +
                   `🔗 https://t.me/kaguya2_0\n\n` +
                   `💬 *WhatsApp:* Связаться со мной\n` +
                   `🔗 https://wa.me/996700214091\n\n` +
                   `╰──────────────────────────╯\n\n` +
                   `🛠️ Разработка • Обновления • Новые проекты\n\n` +
                   `♥️ С любовью, *Kaguya*\n` +
                   `╰━━━━━━━━━━━━━━━━━━━━╯`;

        case '/помощь':
        case '/help':
        case '/меню':
            return `🤖 *Kaguya 2.0 — бот 9-В класса*\n\n` +
                   `✨ *Gemini ИИ (глаза, уши и память):*\n` +
                   `• \`Эй Кагуя [вопрос]\` или \`/ai [вопрос]\` — спросить ИИ\n` +
                   `• Ответь (reply) на моё сообщение — продолжить диалог\n` +
                   `• Отправь фото или голосовое с \`Эй Кагуя\` — увижу и услышу!\n` +
                   `• \`/реши\` (ответом на фото) — решить задачу по шагам\n` +
                   `• \`/слушай\` (ответом на голосовое) — расшифровать аудио\n` +
                   `• \`/пересказ\` — краткая сводка последних событий в чате\n` +
                   `• \`/досье\`, \`/запомни [факт]\`, \`/забудь\` — память о тебе\n\n` +
                   `📚 *Школа:*\n` +
                   `• \`/сегодня\`, \`/завтра\`, \`/урок\` — уроки и звонок\n` +
                   `• \`/расписание\`, \`/понедельник\`…\`/пятница\`\n` +
                   `• \`/люди\`, \`/dr\`, \`/скородр\`, \`/grr [имя]\`\n\n` +
                   `🏆 *Актив и утилиты:*\n` +
                   `• \`/топ\`, \`/стата\`, \`/дуэль\` (ответом), \`/все [текст]\`\n` +
                   `• \`/напомни 15м [текст]\` — таймер-напоминание\n\n` +
                   `🎮 *Игры и фан:*\n` +
                   `• \`/викторина\`, \`/комплимент\`, \`/прожарка\`\n` +
                   `• \`/кто [текст]\`, \`/инфа [текст]\`, \`/шар [вопрос]\`\n` +
                   `• \`/выбери [А] или [Б]\`, \`/шип [А + Б]\`, \`/цитата\`\n` +
                   `• \`/banana\`, \`/news\`, \`/palc\`, \`/baran\`\n\n` +
                   `💞 *Отношения и RP:*\n` +
                   `• \`/rp\`, \`/пара\`, \`/пары\`, \`/пол м|ж\`, \`/расстаться\`\n` +
                   `• \`/создатель\` — автор бота`;

        case '/panel':
            return `🎛️ *Панель команд Kaguya 2.0:*\n\n` +
                   `Эй Кагуя /ai /реши /слушай /пересказ\n` +
                   `/досье /запомни /забудь /напомни\n` +
                   `/сегодня /завтра /урок /расписание\n` +
                   `/понедельник /вторник /среда /четверг /пятница\n` +
                   `/люди /dr /скородр /grr\n` +
                   `/топ /стата /дуэль /все /rp\n` +
                   `/викторина /комплимент /прожарка\n` +
                   `/кто /инфа /шар /выбери /шип /цитата\n` +
                   `/пара /пары /пол /расстаться\n` +
                   `/banana /news /palc /baran /создатель /помощь`;

        default:
            return null;
    }
}

module.exports = { handleIncomingMessage, isCreatorQuestion };
