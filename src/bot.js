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
    getHoroscopeResponse,
    getBattleResponse,
    getJokeResponse,
    getExcuseResponse,
    getPickupLineResponse,
    getQuickAdviceResponse,
    getTruthOrDareResponse,
    getCoinFlipResponse,
    getLoveConfessionResponse,
    getCrushResponse,
    getWeddingForecastResponse,
    getDateScenarioResponse,
    getJealousyResponse,
    getSecretAdmirerResponse,
    getFlirtResponse,
    getLoveVibeResponse
} = require('./fun');
const { formatRpList } = require('./group');
const {
    calculateExpression,
    generatePassword,
    getRandomNumber,
    parsePollCommand
} = require('./tools');

function isCreatorQuestion(query) {
    const q = query.toLowerCase();
    const who = /(кто|кем|чей|who)/.test(q);
    const made = /(создал|создан|сделал|сделан|разработал|разработан|написал|написан|придумал|создател|разработчик|creat|made|built|develop)/.test(q);
    const aboutBot = /(тебя|тебе|тобой|ты|твой|твоя|твои|бота|вас|kaguya|кагуя|кагуйя|\byou\b)/.test(q);
    return who && made && aboutBot;
}

function extractNaturalAiQuery(text) {
    const clean = String(text || '').trim();
    const wakeOnly = /^(?:эй[,!\s]*)?(?:кагуя|кагуйя|kaguya)[?!.,\s]*$/i;
    if (wakeOnly.test(clean)) {
        return 'Привет! Коротко и с юмором поздоровайся по имени и спроси, что нужно.';
    }
    const m = clean.match(/^(?:эй[,!\s]+)?(?:кагуя|кагуйя|kaguya|ии|гемини|gemini)[,:\s!-]+([\s\S]+)$/i);
    return m ? m[1].trim() : null;
}

function parseAnonValentine(raw) {
    const clean = String(raw || '').trim();
    const m = clean.match(/^([\s\S]+?)\s+(\+?[1-9][\d\s()-]{8,19})$/);
    if (!m) return null;
    const text = m[1].trim();
    const phoneDigits = m[2].replace(/\D/g, '');
    if (!text || phoneDigits.length < 10 || phoneDigits.length > 15) return null;
    return { text, phoneDigits };
}

function parsePhoneAndName(raw) {
    const clean = String(raw || '').trim();
    const m = clean.match(/^((?:\+?996|0)?[\s()-]*\d{3}[\s()-]*\d{2}[\s()-]*\d{2}[\s()-]*\d{2})\s+(.+)$/);
    if (!m) return null;
    const phone = m[1].replace(/\D/g, '');
    const name = m[2].trim();
    if (phone.length < 9 || !name) return null;
    return { phone, name };
}

function buildHelpMenu(section = '') {
    const s = String(section || '').trim().toLowerCase();

    if (s === 'любовь' || s === 'love' || s === 'отношения') {
        return (
            `💘 *Любовные команды Kaguya 3.0:*\n\n` +
            `• \`/любовь [имя]\` (или \`/валентинка\`, \`/признание\`) — красивое признание 💌\n` +
            `• \`/вален [текст] +996...\` — анонимная валентинка в ЛС боту 🤫💌\n` +
            `• \`/краш\` или \`/краш [имя]\` — твой тайный краш и шанс взаимности 👀\n` +
            `• \`/свадьба [А + Б]\` — свадебный прогноз 9-В (дата, место, свидетели) 💍\n` +
            `• \`/свидание [имя]\` — идеальный сценарий свидания 🌹\n` +
            `• \`/ревность [имя]\` — сканер уровня ревности 🔥\n` +
            `• \`/поклонник\` — подсказки о тайном поклоннике 🕵️\n` +
            `• \`/флирт [имя]\` — дерзкий/милый флирт 😉\n` +
            `• \`/сердца [имя]\` — романтический вайб дня 💗\n` +
            `• \`/шип [А + Б]\` — совместимость пары\n` +
            `• \`/пара\`, \`/пары\`, \`/подкат\`, реплаем: *подружиться / встречаться / пожениться*`
        );
    }

    if (s === 'игры' || s === 'games') {
        return (
            `🎮 *Мини-игры Kaguya 3.0:*\n\n` +
            `• \`/число [макс]\` и \`/г [число]\` — угадай число (+30 XP, +40 🪙)\n` +
            `• \`/слово\` и \`/буква [а]\` — Виселица (+40 XP, +50 🪙)\n` +
            `• \`/мат\` и \`/ответ [число]\` — математический блиц (+20 XP, +25 🪙)\n` +
            `• \`/слот [ставка]\` — слот-машина на монеты 🎰\n` +
            `• \`/кнб [камень|ножницы|бумага]\` — игра с Кагуей\n` +
            `• \`/кубик\` — бросить два кубика 🎲\n` +
            `• \`/дуэль\` (реплаем), \`/рулетка\`, \`/правда\`, \`/действие\`, \`/пд\``
        );
    }

    if (s === 'экономика' || s === 'eco' || s === 'монеты') {
        return (
            `🪙 *Экономика и магазин:*\n\n` +
            `• \`/баланс\` — твои монеты, серия и предметы\n` +
            `• \`/бонус\` — ежедневная награда (растёт от серии!)\n` +
            `• \`/работа\` — подработка (раз в 30 мин)\n` +
            `• \`/передать [сумма]\` (реплаем) — перевод однокласснику\n` +
            `• \`/ограбить\` (реплаем) — рискнуть и стащить монеты\n` +
            `• \`/магазин\` и \`/купить [номер]\` — статусы, щиты и XP\n` +
            `• \`/богачи\` — список Форбс класса 💎`
        );
    }

    if (s === 'ии' || s === 'ai') {
        return (
            `✨ *Gemini ИИ (глаза, уши и мозг):*\n\n` +
            `• \`Эй Кагуя [вопрос]\` или \`/ai [вопрос]\`\n` +
            `• \`/реши [задача]\` (или реплаем на фото) — решение по шагам\n` +
            `• \`/код [задача]\` — написать или разобрать код\n` +
            `• \`/переведи [язык] [текст]\` (или реплаем) — переводчик\n` +
            `• \`/кратко\` (реплаем) — выжимка длинного текста в 3 пункта\n` +
            `• \`/тест [тема]\` — мини-тест для подготовки\n` +
            `• \`/слушай\` (реплаем на голосовое), \`/пересказ\` — саммари чата\n` +
            `• \`/совет\`, \`/викторина\`, \`/комплимент\`, \`/прожарка\``
        );
    }

    if (s === 'школа' || s === 'school') {
        return (
            `📚 *Школа и класс 9-В:*\n\n` +
            `• \`/сегодня\`, \`/завтра\`, \`/урок\` — расписание и текущий урок\n` +
            `• \`/понедельник\` ... \`/пятница\`, \`/расписание\`\n` +
            `• \`/люди\`, \`/dr\`, \`/скородр\`, \`/grr [имя]\` — дни рождения\n` +
            `• \`/номер 700214091 Умар\`, \`/номера\`, \`/ктоя\`\n` +
            `• \`/запомни [факт]\`, \`/досье\`, \`/забудь\``
        );
    }

    if (s === 'утилиты' || s === 'tools') {
        return (
            `🛠️ *Утилиты и группа:*\n\n` +
            `• \`/опрос Вопрос | Вар 1 | Вар 2\` — настоящий опрос WhatsApp 📊\n` +
            `• \`/посчитай (2+2)*5\` — научный калькулятор 🧮\n` +
            `• \`/вики [запрос]\` — поиск в Википедии 📖\n` +
            `• \`/конверт 100 USD в KGS\` — конвертер валют 💱\n` +
            `• \`/погода [город]\`, \`/время\`, \`/курс\`\n` +
            `• \`/напомни 15м сделать дз\` — сохраняемый таймер ⏰\n` +
            `• \`/пароль [длина]\`, \`/рандом [от] [до]\`\n` +
            `• \`/все\`, \`/админы\`, \`/группа\`, \`/пинг\``
        );
    }

    return (
        `🤖 *Kaguya 3.0 — Hyper Edition (9-В класс)*\n\n` +
        `✨ *ИИ:* \`Эй Кагуя\`, \`/ai\`, \`/реши\`, \`/код\`, \`/переведи\`, \`/кратко\`, \`/пересказ\`\n` +
        `🎮 *Игры:* \`/число\`, \`/слово\`, \`/мат\`, \`/слот\`, \`/кнб\`, \`/дуэль\`, \`/рулетка\`\n` +
        `🪙 *Экономика:* \`/баланс\`, \`/бонус\`, \`/работа\`, \`/ограбить\`, \`/магазин\`, \`/богачи\`\n` +
        `🛠️ *Утилиты:* \`/опрос\`, \`/посчитай\`, \`/вики\`, \`/конверт\`, \`/погода\`, \`/напомни\`\n` +
        `📚 *Школа:* \`/сегодня\`, \`/завтра\`, \`/урок\`, \`/dr\`, \`/скородр\`\n` +
        `💘 *Любовь:* \`/любовь\`, \`/вален\`, \`/краш\`, \`/свадьба\`, \`/свидание\`, \`/ревность\`, \`/поклонник\`, \`/флирт\`, \`/сердца\`, \`/шип\`\n` +
        `🔥 *Фан и группа:* \`/топ\`, \`/стата\`, \`/все\`, \`/админы\`, \`/rp\`, \`/пары\`, \`/гороскоп\`\n\n` +
        `📖 Подробно по разделам:\n` +
        `\`/помощь игры\` • \`/помощь экономика\` • \`/помощь ии\`\n` +
        `\`/помощь любовь\` • \`/помощь школа\` • \`/помощь утилиты\` • \`/panel\``
    );
}

function handleIncomingMessage(text) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return null;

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
        // ---------- Живые данные ----------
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

        case '/конверт':
        case '/convert':
            return { type: 'convert', raw: targetParam };

        // ---------- Утилиты ----------
        case '/посчитай':
        case '/калк':
        case '/calc':
            return calculateExpression(targetParam);

        case '/вики':
        case '/wiki':
            return { type: 'wiki', query: targetParam };

        case '/пароль':
        case '/pass':
            return generatePassword(targetParam);

        case '/рандом':
        case '/rand':
            return getRandomNumber(targetParam);

        case '/опрос':
        case '/poll': {
            const poll = parsePollCommand(targetParam);
            if (!poll) {
                return '📊 Формат опроса:\n`/опрос Что задали? | Ничего | 2 номера | Забыл`';
            }
            return { type: 'poll', poll };
        }

        case '/пинг':
        case '/статус':
        case '/ping':
            return { type: 'status' };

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

        // ---------- Gemini AI ----------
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

        case '/код':
        case '/code':
            if (!targetParam) return '💻 Напиши задачу, например: `/код напиши сортировку пузырьком на Python`';
            return {
                type: 'ai',
                query: `Напиши чистый, рабочий код с кратким объяснением (на русском) по задаче: ${targetParam}`
            };

        case '/переведи':
        case '/tr':
        case '/translate':
            return {
                type: 'ai',
                query: targetParam
                    ? `Переведи этот текст точно и естественно (если язык перевода не указан, переведи на русский или на английский, если текст уже на русском): ${targetParam}`
                    : 'Переведи текст из сообщения, на которое я отвечаю, на русский язык (или на английский, если он уже на русском).'
            };

        case '/кратко':
        case '/tldr':
            return {
                type: 'ai',
                query: targetParam
                    ? `Сократи этот текст до 3 главных тезисов (•) без воды: ${targetParam}`
                    : 'Сократи сообщение, на которое я отвечаю, до 3 главных тезисов (•) без воды.'
            };

        case '/тест':
        case '/эссе':
            if (!targetParam) return '📝 Укажи тему, например: `/тест Закон Ома`';
            return {
                type: 'ai',
                query: `Составь короткий мини-тест из 4 вопросов с вариантами A/B/C/D по теме «${targetParam}» и в самом конце спрячь блок «Ответы: 1-..., 2-...».`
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

        case '/вален': {
            const parsed = parseAnonValentine(targetParam);
            if (!parsed) {
                return (
                    '💌 *Анонимная валентинка (только в ЛС боту):*\n' +
                    'Напиши текст и в самом конце номер с кодом страны:\n' +
                    '`/вален Я люблю тебя +996556890789`'
                );
            }
            return { type: 'anon_valentine', text: parsed.text, phoneDigits: parsed.phoneDigits };
        }

        case '/любовь':
        case '/валентинка':
        case '/признание':
            return getLoveConfessionResponse(targetParam);

        case '/краш':
        case '/ктомойкраш':
            return getCrushResponse(targetParam);

        case '/свадьба':
            return getWeddingForecastResponse(targetParam);

        case '/свидание':
            return getDateScenarioResponse(targetParam);

        case '/ревность':
            return getJealousyResponse(targetParam);

        case '/поклонник':
        case '/тайныйпоклонник':
            return getSecretAdmirerResponse();

        case '/флирт':
            return getFlirtResponse(targetParam);

        case '/сердца':
        case '/любовьметр':
            return getLoveVibeResponse(targetParam);

        case '/шип':
        case '/совместимость':
            return getShipResponse(targetParam);

        case '/гороскоп':
            return getHoroscopeResponse(targetParam);

        case '/битва':
            return getBattleResponse(targetParam);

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
                   `💻 *Разработчик:* Kaguya 3.0\n\n` +
                   `✈️ *Telegram:* @kaguya2_0\n` +
                   `🔗 https://t.me/kaguya2_0\n\n` +
                   `💬 *WhatsApp:* https://wa.me/996700214091\n` +
                   `╰━━━━━━━━━━━━━━━━━━━━╯`;

        case '/помощь':
        case '/help':
        case '/меню':
            return buildHelpMenu(targetParam);

        case '/panel':
            return `🎛️ *Панель команд Kaguya 3.0:*\n\n` +
                   `*ИИ:* Эй Кагуя /ai /реши /код /переведи /кратко /тест /слушай /пересказ /совет\n` +
                   `*Игры:* /число /г /слово /буква /мат /ответ /слот /кнб /кубик /дуэль /рулетка\n` +
                   `*Экономика:* /баланс /бонус /работа /передать /ограбить /магазин /купить /богачи\n` +
                   `*Утилиты:* /опрос /посчитай /вики /конверт /погода /время /курс /напомни /пароль /рандом /пинг\n` +
                   `*Школа:* /сегодня /завтра /урок /расписание /люди /dr /скородр /grr\n` +
                   `*Память:* /номер /номера /ктоя /запомни /досье /забудь\n` +
                   `*Любовь:* /любовь /вален /краш /свадьба /свидание /ревность /поклонник /флирт /сердца /шип /подкат\n` +
                   `*Фан:* /шутка /отмазка /прожарка /комплимент /гороскоп /битва /правда /действие /шар /инфа /выбери /кто\n` +
                   `*Группа:* /топ /стата /все /админы /группа /rp /пара /пары /помощь`;

        default:
            return null;
    }
}

module.exports = { handleIncomingMessage, isCreatorQuestion };
