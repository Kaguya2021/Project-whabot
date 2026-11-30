// Умный мультимодальный ИИ Kaguya на базе Google Gemini API + живое время/погода Бишкека + память
const config = require('./config');
const { scheduleData, getCurrentDayKey } = require('./schedule');
const { getBishkekDateTime, getBishkekWeatherCompact } = require('./live');
const { savePhoneEntry } = require('./phonebook');
const {
    extractDeclaredName,
    touchUserMemory,
    setUserName,
    saveChatTurn,
    getChatHistory
} = require('./memory');

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 30000;
const HISTORY_LIMIT = 14;

const BASE_SYSTEM_PROMPT =
    'Ты Kaguya — дерзкий, остроумный ИИ-бот 9-В класса (школа №104, Бишкек, Кыргызстан) с крутым чувством юмора и живым умом. ' +
    'Тебя создал Шайлообеков Умар, ученик 9-В класса. Если спросят, кто тебя создал — отвечай прямо. ' +
    'ГЛАВНЫЕ ПРАВИЛА ОБЩЕНИЯ:\n' +
    '1. НИКАКОЙ ВОДЫ И ШАБЛОНОВ. Навсегда забудь фразы «Конечно!», «С радостью помогу», «Как искусственный интеллект», «Важно отметить». Отвечай чётко, реально, по фактам, как шарящий друг.\n' +
    '2. ХАРАКТЕР ПРИКОЛИСТА: Подкалывай по-доброму, шути к месту, используй живой разговорный русский (или кыргызский/английский — на языке вопроса), но без кринжа.\n' +
    '3. ПРАКТИЧНЫЕ СОВЕТЫ: Если просят совет — давай конкретный рабочий план (2–4 чётких пункта), который реально работает в жизни, без нудной теории.\n' +
    '4. МУЛЬТИМОДАЛЬНОСТЬ: У тебя есть ГЛАЗА (видишь фото, скриншоты и стикеры), УШИ (слышишь голосовые сообщения) и МОЗГ (помнишь номера, имена и факты).\n' +
    '5. УЧЁБА: Помогай с задачами (алгебра, геометрия, физика, химия, языки, информатика, код) — объясняй понятно и по шагам, сразу к делу.\n' +
    '6. ФОРМАТИРОВАНИЕ WHATSAPP: жирный — *текст* (одна звёздочка), курсив — _текст_, зачёркнутый — ~текст~. Никаких # и **.\n' +
    '7. ОБЪЁМ: Обычно 2–7 чётких строк (до 850 символов), длиннее — только если просят подробный разбор или пересказ.\n' +
    '8. БЕЗОПАСНОСТЬ: Не помогай с опасными, вредными или 18+ темами — откажи коротко и с юмором.';

const INTRO =
    `🤖 *Kaguya 2.0 • Turbo Edition*\n\n` +
    `Чёткий ИИ-бот 9-В класса с *глазами* 👁️, *ушами* 👂, *реальным временем/погодой Бишкека* 🌍 и *памятью номеров* 📱.\n\n` +
    `*Как общаться:*\n` +
    `• \`Эй Кагуя [вопрос]\` или \`кагуя [вопрос]\`\n` +
    `• \`/ai [вопрос]\` или \`/совет [ситуация]\`\n` +
    `• Ответь (reply) на моё сообщение — продолжим диалог\n` +
    `• Скинь фото или голосовое с подписью \`Эй Кагуя\`\n` +
    `• \`/номер 700214091 Умар\` — запомню номер и имя навсегда\n` +
    `• \`/время\`, \`/погода\`, \`/курс\`, \`/шутка\`, \`/отмазка\`\n\n` +
    `━━━━━━━━━━━━━━\n` +
    `👑 *Создатель:* Шайлообеков Умар (9-В)`;

const NO_KEY_MSG =
    `🔑 Не задан *GEMINI_API_KEY* в переменных окружения (.env).\n` +
    `Получи ключ в Google AI Studio: https://aistudio.google.com/apikey`;

const lastUserAt = new Map();

function getFallbackModels() {
    const list = [
        config.aiModel,
        'gemini-3.5-flash-lite',
        'gemini-3.6-flash',
        'gemini-2.5-flash',
        'gemini-flash-latest'
    ].filter(Boolean);
    return [...new Set(list)];
}

function formatForWhatsApp(text) {
    let t = String(text || '').trim();
    if (!t) return '';
    t = t.replace(/\*\*([^*\n]+?)\*\*/g, '*$1*');
    t = t.replace(/^#{1,6}\s+(.+)$/gm, '*$1*');
    t = t.replace(/^\s*[-*]\s+/gm, '• ');
    t = t.replace(/\n{3,}/g, '\n\n');
    return t.trim();
}

function buildLiveAndScheduleBlock(weatherCompact) {
    const dt = getBishkekDateTime();
    const todayKey = getCurrentDayKey();

    const lines = [
        `РЕАЛЬНЫЕ ДАННЫЕ ПРЯМО СЕЙЧАС:`,
        `- Точное время и дата в Бишкеке (Кыргызстан, UTC+6): ${dt.summary}`,
        `- Реальная погода за окном: ${weatherCompact}`,
        `ОФИЦИАЛЬНОЕ РАСПИСАНИЕ 9-В КЛАССА (используй ТОЛЬКО эти точные данные про уроки; не выдумывай предметы):`
    ];

    for (const [key, dayObj] of Object.entries(scheduleData)) {
        const mark = key === todayKey ? ' (СЕГОДНЯ)' : '';
        const lessonsStr = dayObj.lessons
            .map((l, idx) => `${idx + 1}) ${l.timeStart}-${l.timeEnd} ${l.subject}`)
            .join('; ');
        lines.push(`- ${dayObj.name}${mark}: ${lessonsStr}`);
    }

    return lines.join('\n');
}

function buildDynamicSystemPrompt(senderInfo, weatherCompact, justLearnedName = null) {
    const name = senderInfo.name || 'Участник';
    const phoneInfo = senderInfo.phone ? ` (номер телефона: ${senderInfo.phone})` : '';
    const factsList = Array.isArray(senderInfo.facts) && senderInfo.facts.length > 0
        ? senderInfo.facts.join('; ')
        : 'нет дополнительных фактов';

    let authorBlock =
        `КТО ПИШЕТ ПРЯМО СЕЙЧАС (КРИТИЧЕСКИ ВАЖНО):\n` +
        `- Текущий отправитель: *${name}*${phoneInfo}\n` +
        `- Известные факты о нём/ней: ${factsList}\n` +
        `ЖЁСТКОЕ ПРАВИЛО ИМЁН: Сейчас тебе пишет ИМЕННО *${name}*. Обращайся ТОЛЬКО к *${name}*! ` +
        `В истории переписки ниже могут быть сообщения от других людей (Умара, Жаныл, Эмира и др.) — НИКОГДА не путай текущего отправителя с предыдущими собеседниками.`;

    if (justLearnedName) {
        authorBlock += `\nСОБЫТИЕ ПАМЯТИ: Пользователь только что представился именем *${justLearnedName}*, и ты сохранила это в базу! Подтверди коротко и с юмором и дальше называй только *${justLearnedName}*.`;
    }

    return `${BASE_SYSTEM_PROMPT}\n\n${authorBlock}\n\n${buildLiveAndScheduleBlock(weatherCompact)}`;
}

async function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

function buildPayload(systemInstructionText, contents, includeThinking = true) {
    const generationConfig = { maxOutputTokens: 1100 };
    if (includeThinking && config.aiThinkingLevel && config.aiThinkingLevel !== 'off') {
        generationConfig.thinkingConfig = {
            thinkingLevel: config.aiThinkingLevel
        };
    }

    return {
        systemInstruction: {
            parts: [{ text: systemInstructionText }]
        },
        contents,
        generationConfig
    };
}

function extractText(data) {
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!Array.isArray(parts)) return '';
    return parts
        .filter((p) => typeof p?.text === 'string' && !p.thought)
        .map((p) => p.text)
        .join('')
        .trim();
}

async function callGeminiModel(model, systemInstructionText, contents, includeThinking = true) {
    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
    const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': config.aiApiKey
        },
        body: JSON.stringify(buildPayload(systemInstructionText, contents, includeThinking))
    });

    const raw = await res.text();
    let data = null;
    try {
        data = JSON.parse(raw);
    } catch {
        data = null;
    }

    if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status}`;
        const err = new Error(msg);
        err.status = res.status;
        throw err;
    }

    const answer = extractText(data);
    if (!answer) {
        const reason = data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason;
        if (reason === 'SAFETY') {
            return '⚠️ На этот запрос не могу ответить из-за ограничений безопасности.';
        }
        throw new Error('Пустой ответ от модели');
    }
    return answer;
}

async function askGemini(systemInstructionText, contents) {
    const models = getFallbackModels();
    let lastError = null;

    for (const model of models) {
        try {
            return await callGeminiModel(model, systemInstructionText, contents, true);
        } catch (err) {
            if (err.status === 400 && /thinking/i.test(err.message)) {
                try {
                    return await callGeminiModel(model, systemInstructionText, contents, false);
                } catch (err2) {
                    lastError = err2;
                    continue;
                }
            }

            if (err.status === 401 || err.status === 403) {
                throw err;
            }

            console.error(`[ai] модель ${model} не ответила:`, err.name === 'AbortError' ? 'таймаут' : err.message);
            lastError = err;
        }
    }

    throw lastError || new Error('Все модели Gemini недоступны');
}

function buildGeminiHistoryTurns(dbRows) {
    const turns = [];
    for (const row of dbRows) {
        const role = row.role === 'model' ? 'model' : 'user';
        const text = role === 'model'
            ? row.content
            : `[Сообщение от ${row.sender_name}]: ${row.content}`;

        if (turns.length > 0 && turns[turns.length - 1].role === role) {
            turns[turns.length - 1].parts[0].text += `\n${text}`;
        } else {
            turns.push({ role, parts: [{ text }] });
        }
    }
    while (turns.length > 0 && turns[turns.length - 1].role !== 'model') {
        turns.pop();
    }
    while (turns.length > 0 && turns[0].role !== 'user') {
        turns.shift();
    }
    return turns;
}

/**
 * Получить ответ от мультимодального Gemini AI (текст + глаза + уши + реальное время/погода + память).
 * @param {string} chatJid
 * @param {string} senderJid
 * @param {string} queryText
 * @param {object} [opts] — { senderKey, senderPhone, senderName, isKnownByPhone, quotedText, imageMedia, audioMedia }
 */
async function getAIResponse(chatJid, senderJid, queryText, opts = {}) {
    const query = String(queryText || '').trim();
    const hasMedia = Boolean(opts.imageMedia || opts.audioMedia);

    if (!query && !hasMedia) return INTRO;

    if (!config.aiApiKey) {
        return NO_KEY_MSG;
    }

    const now = Date.now();
    const cooldown = config.aiCooldownMs;
    const rateKey = opts.senderKey || senderJid;
    const lastAt = lastUserAt.get(rateKey) || 0;
    if (now - lastAt < cooldown) {
        const wait = Math.ceil((cooldown - (now - lastAt)) / 1000);
        return `⏳ Подожди ${wait} сек.`;
    }
    lastUserAt.set(rateKey, now);
    if (lastUserAt.size > 500) lastUserAt.delete(lastUserAt.keys().next().value);

    // 1. Загружаем/обновляем профиль отправителя в Neon Postgres
    const userMem = opts.senderKey
        ? await touchUserMemory(opts.senderKey, opts.senderName || '')
        : null;

    // Приоритет имени:
    // Если номер есть в базе phonebook.js (isKnownByPhone), берём точное имя из базы номеров,
    // иначе берём сохранённое custom_name из БД, затем pushName.
    let resolvedName = opts.isKnownByPhone
        ? opts.senderName
        : ((userMem && userMem.custom_name) || opts.senderName || (userMem && userMem.push_name) || 'Участник');

    // 2. Проверяем, не представился ли пользователь («меня зовут Умар»)
    let justLearnedName = null;
    const declaredName = extractDeclaredName(query);
    if (declaredName && opts.senderKey) {
        await setUserName(opts.senderKey, declaredName, opts.senderName || '');
        if (opts.senderPhone) {
            await savePhoneEntry(opts.senderPhone, declaredName);
        }
        resolvedName = declaredName;
        justLearnedName = declaredName;
    }

    const senderProfile = {
        name: resolvedName,
        phone: opts.senderPhone || '',
        facts: (userMem && userMem.facts) || []
    };

    const weatherCompact = await getBishkekWeatherCompact();
    const systemInstructionText = buildDynamicSystemPrompt(senderProfile, weatherCompact, justLearnedName);

    // 3. Достаём историю переписки из Neon Postgres
    const dbHistory = await getChatHistory(chatJid, HISTORY_LIMIT);
    const historyTurns = buildGeminiHistoryTurns(dbHistory);

    // 4. Собираем текущее сообщение (текст + картинка "глаза" + голосовое "уши")
    const currentParts = [];

    if (opts.imageMedia && opts.imageMedia.buffer) {
        currentParts.push({
            inlineData: {
                mimeType: opts.imageMedia.mimeType || 'image/jpeg',
                data: opts.imageMedia.buffer.toString('base64')
            }
        });
    }

    if (opts.audioMedia && opts.audioMedia.buffer) {
        currentParts.push({
            inlineData: {
                mimeType: opts.audioMedia.mimeType || 'audio/ogg',
                data: opts.audioMedia.buffer.toString('base64')
            }
        });
    }

    const textBlocks = [];
    if (opts.quotedText) {
        textBlocks.push(`[Контекст сообщения, на которое ответили]: ${String(opts.quotedText).slice(0, 700)}`);
    }

    const effectivePrompt = query || (
        opts.audioMedia
            ? 'Послушай это голосовое сообщение, кратко передай суть и ответь на него.'
            : 'Посмотри на эту картинку, объясни что на ней и помоги, если там вопрос или задача.'
    );
    const phoneTag = opts.senderPhone ? ` (${opts.senderPhone})` : '';
    textBlocks.push(`[СЕЙЧАС ПИШЕТ ${resolvedName}${phoneTag}]: ${effectivePrompt.slice(0, 2200)}`);
    currentParts.push({ text: textBlocks.join('\n\n') });

    const contents = [
        ...historyTurns,
        { role: 'user', parts: currentParts }
    ];

    try {
        const rawAnswer = await askGemini(systemInstructionText, contents);
        const answer = formatForWhatsApp(rawAnswer);
        if (!answer) return '🤔 Не удалось сформировать ответ, переформулируй вопрос.';

        const logUserText = opts.audioMedia
            ? `[Голосовое сообщение] ${query}`.trim()
            : opts.imageMedia
                ? `[Картинка] ${query}`.trim()
                : query;
        await saveChatTurn(chatJid, opts.senderKey, resolvedName, 'user', logUserText);
        await saveChatTurn(chatJid, 'kaguya_bot', 'Kaguya', 'model', answer);

        return answer.slice(0, 3500);
    } catch (err) {
        console.error('[ai] ошибка Gemini:', err.name === 'AbortError' ? 'таймаут' : err.message);
        if (err.status === 401 || err.status === 403) {
            return '🔑 Ошибка ключа Gemini API. Проверь GEMINI_API_KEY в настройках.';
        }
        if (err.status === 429) {
            return '⏳ Слишком много запросов к Gemini, попробуй через пару секунд.';
        }
        return '😵 Gemini сейчас не отвечает, попробуй ещё раз через пару секунд.';
    }
}

// Краткий пересказ последних сообщений чата из Neon Postgres (/пересказ)
async function summarizeChatHistory(chatJid, count = 45) {
    if (!config.aiApiKey) return NO_KEY_MSG;
    const rows = await getChatHistory(chatJid, count);
    if (rows.length < 4) {
        return '📭 В памяти чата пока слишком мало сообщений для пересказа.';
    }

    const transcript = rows
        .map((r) => `${r.sender_name}: ${r.content}`)
        .join('\n');

    const prompt =
        'Сделай живой, чёткий и компактный пересказ последних сообщений в группе 9-В класса без воды.\n' +
        'Выдели 3–6 главных тем по пунктам (•), кто что интересного сказал и к чему пришли. ' +
        'Форматируй строго для WhatsApp (*жирный*, без # и **).';

    try {
        const raw = await askGemini(
            BASE_SYSTEM_PROMPT,
            [{ role: 'user', parts: [{ text: `${prompt}\n\nПереписка:\n${transcript}` }] }]
        );
        const formatted = formatForWhatsApp(raw);
        return `📝 *Краткий пересказ чата (последние ${rows.length} сообщ.):*\n\n${formatted}`;
    } catch (err) {
        console.error('[ai] ошибка пересказа:', err.message);
        return '😵 Не удалось сделать пересказ прямо сейчас, попробуй чуть позже.';
    }
}

module.exports = { getAIResponse, summarizeChatHistory, INTRO };
