// Умный мультимодальный ИИ Kaguya на базе Google Gemini API + долгосрочная память в Neon PostgreSQL
const config = require('./config');
const { scheduleData, getCurrentDayKey, getCurrentTimeString, getKgDate } = require('./schedule');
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
    'Ты Kaguya — умный, живой, харизматичный и быстрый ИИ-бот 9-В класса (школа №104, Бишкек) в WhatsApp-группе. ' +
    'Тебя создал Шайлообеков Умар, ученик 9-В класса. Если спросят, кто тебя создал — отвечай прямо. ' +
    'Отвечай на языке вопроса (русский, кыргызский, английский и т.д.), чётко, по делу, без воды и канцелярита. ' +
    'Держись дружелюбного, живого, уверенного стиля общения, подходящего для молодёжной группы. ' +
    'У тебя есть ГЛАЗА (ты видишь фото, скриншоты и стикеры), УШИ (ты слышишь и понимаешь голосовые сообщения) и МОЗГ (ты помнишь имена и факты об участниках чата). ' +
    'Помогай с учёбой (алгебра, геометрия, физика, химия, языки, история, информатика, код) — объясняй понятно и по шагам, но компактно. ' +
    'Форматирование строго под WhatsApp: жирный — *текст* (одна звёздочка), курсив — _текст_, зачёркнутый — ~текст~. ' +
    'Никаких markdown-заголовков (#), двойных звёздочек (**) и сложных таблиц. ' +
    'Обычно укладывайся в 2–8 строк (до 950 символов), длиннее — только если просят подробный разбор или пересказ. ' +
    'Не помогай с опасными, вредными или 18+ темами — коротко и вежливо откажись.';

const INTRO =
    `🤖 *Kaguya AI • Multimodal & Memory Edition*

` +
    `Умный ИИ-помощник 9-В класса с *глазами* 👁️, *ушами* 👂 и *памятью* 🧠.

` +
    `*Как позвать:*
` +
    `• \`Эй Кагуя [вопрос]\` или \`кагуя [вопрос]\`
` +
    `• \`/ai [вопрос]\` или \`/реши\` (ответом на фото задачи)
` +
    `• Ответить (reply) на моё сообщение — продолжить диалог
` +
    `• Отправить фото или голосовое с подписью/реплаем \`Эй Кагуя\`
` +
    `• \`Эй Кагуя, меня зовут Умар\` — запомню твоё имя навсегда
` +
    `• \`/пересказ\` — краткий пересказ последних событий в чате
` +
    `• \`/досье\` — что Кагуя помнит о тебе

` +
    `━━━━━━━━━━━━━━
` +
    `👑 *Создатель:* Шайлообеков Умар (9-В)`;

const NO_KEY_MSG =
    `🔑 Не задан *GEMINI_API_KEY* в переменных окружения (.env).
` +
    `Получи ключ в Google AI Studio: https://aistudio.google.com/apikey`;

const lastUserAt = new Map();

function getFallbackModels() {
    const list = [
        config.aiModel,
        'gemini-2.5-flash',
        'gemini-2.5-flash-lite',
        'gemini-flash-latest'
    ].filter(Boolean);
    return [...new Set(list)];
}

function formatForWhatsApp(text) {
    let t = String(text || '').trim();
    if (!t) return '';
    t = t.replace(/\*\*([^*
]+?)\*\*/g, '*$1*');
    t = t.replace(/^#{1,6}\s+(.+)$/gm, '*$1*');
    t = t.replace(/^\s*[-*]\s+/gm, '• ');
    t = t.replace(/
{3,}/g, '

');
    return t.trim();
}

// Собираем точное недельное расписание из src/schedule.js для системного промпта
function buildSchedulePromptBlock() {
    const kg = getKgDate();
    const dayNames = ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'];
    const todayName = dayNames[kg.getDay()];
    const timeStr = getCurrentTimeString();
    const todayKey = getCurrentDayKey();

    const lines = [
        `ТЕКУЩЕЕ ВРЕМЯ (Бишкек, UTC+6): ${todayName}, ${timeStr}.`,
        `ОФИЦИАЛЬНОЕ НЕДЕЛЬНОЕ РАСПИСАНИЕ 9-В КЛАССА (используй ТОЛЬКО эти точные данные при вопросах про уроки на сегодня, завтра или всю неделю; не выдумывай предметы и время):`
    ];

    for (const [key, dayObj] of Object.entries(scheduleData)) {
        const mark = key === todayKey ? ' (СЕГОДНЯ)' : '';
        const lessonsStr = dayObj.lessons
            .map((l, idx) => `${idx + 1}) ${l.timeStart}-${l.timeEnd} ${l.subject}`)
            .join('; ');
        lines.push(`- ${dayObj.name}${mark}: ${lessonsStr}`);
    }

    return lines.join('
');
}

function buildDynamicSystemPrompt(senderInfo, justLearnedName = null) {
    const name = senderInfo.name || 'Участник';
    const factsList = Array.isArray(senderInfo.facts) && senderInfo.facts.length > 0
        ? senderInfo.facts.join('; ')
        : 'нет дополнительных фактов';

    let authorBlock =
        `КТО ПИШЕТ ПРЯМО СЕЙЧАС:
` +
        `- Имя собеседника: *${name}*
` +
        `- Известные факты о нём: ${factsList}
` +
        `ВАЖНО: Обращайся к текущему собеседнику по имени (${name}) и не путай его с другими участниками чата из истории. ` +
        `Если пишет Умар — обращайся как к Умару, если пишет Эмир — как к Эмиру, и так с каждым.`;

    if (justLearnedName) {
        authorBlock += `
СОБЫТИЕ ПАМЯТИ: Пользователь только что представился именем *${justLearnedName}*, и ты сохранила это в память Neon PostgreSQL! Обязательно отреагируй живо и дружелюбно (например: «Оу, круто, ${justLearnedName}! Запомнила 😎») и дальше называй его так.`;
    }

    return `${BASE_SYSTEM_PROMPT}

${authorBlock}

${buildSchedulePromptBlock()}`;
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

// Форматируем историю из Neon Postgres в формат contents для Gemini (чередуя user / model)
function buildGeminiHistoryTurns(dbRows) {
    const turns = [];
    for (const row of dbRows) {
        const role = row.role === 'model' ? 'model' : 'user';
        const text = role === 'model'
            ? row.content
            : `[${row.sender_name}]: ${row.content}`;

        if (turns.length > 0 && turns[turns.length - 1].role === role) {
            turns[turns.length - 1].parts[0].text += `
${text}`;
        } else {
            turns.push({ role, parts: [{ text }] });
        }
    }
    // Gemini требует, чтобы история заканчивалась на model перед новым user-сообщением
    while (turns.length > 0 && turns[turns.length - 1].role !== 'model') {
        turns.pop();
    }
    while (turns.length > 0 && turns[0].role !== 'user') {
        turns.shift();
    }
    return turns;
}

/**
 * Получить ответ от мультимодального Gemini AI (текст + глаза + уши + память Neon Postgres).
 * @param {string} chatJid
 * @param {string} senderJid
 * @param {string} queryText
 * @param {object} [opts] — { senderKey, senderName, quotedText, imageMedia, audioMedia }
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

    let resolvedName =
        (userMem && userMem.custom_name) ||
        opts.senderName ||
        (userMem && userMem.push_name) ||
        'Участник';

    // 2. Проверяем, не представился ли пользователь («меня зовут Умар»)
    let justLearnedName = null;
    const declaredName = extractDeclaredName(query);
    if (declaredName && opts.senderKey) {
        await setUserName(opts.senderKey, declaredName, opts.senderName || '');
        resolvedName = declaredName;
        justLearnedName = declaredName;
    }

    const senderProfile = {
        name: resolvedName,
        facts: (userMem && userMem.facts) || []
    };

    const systemInstructionText = buildDynamicSystemPrompt(senderProfile, justLearnedName);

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
    textBlocks.push(`[Пишет ${resolvedName}]: ${effectivePrompt.slice(0, 2200)}`);
    currentParts.push({ text: textBlocks.join('

') });

    const contents = [
        ...historyTurns,
        { role: 'user', parts: currentParts }
    ];

    try {
        const rawAnswer = await askGemini(systemInstructionText, contents);
        const answer = formatForWhatsApp(rawAnswer);
        if (!answer) return '🤔 Не удалось сформировать ответ, переформулируй вопрос.';

        // Сохраняем вопрос и ответ в Neon Postgres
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
        .join('
');

    const prompt =
        'Сделай живой, понятный и компактный пересказ последних сообщений в группе 9-В класса.
' +
        'Выдели 3–6 главных тем по пунктам (•), кто что интересного сказал и к чему пришли. ' +
        'Форматируй строго для WhatsApp (*жирный*, без # и **).';

    try {
        const raw = await askGemini(
            BASE_SYSTEM_PROMPT,
            [{ role: 'user', parts: [{ text: `${prompt}

Переписка:
${transcript}` }] }]
        );
        const formatted = formatForWhatsApp(raw);
        return `📝 *Краткий пересказ чата (последние ${rows.length} сообщ.):*

${formatted}`;
    } catch (err) {
        console.error('[ai] ошибка пересказа:', err.message);
        return '😵 Не удалось сделать пересказ прямо сейчас, попробуй чуть позже.';
    }
}

module.exports = { getAIResponse, summarizeChatHistory, INTRO };
