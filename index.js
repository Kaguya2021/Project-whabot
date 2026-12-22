require('dotenv').config();
const http = require('http');
const {
    default: makeWASocket,
    DisconnectReason,
    Browsers,
    delay,
    normalizeMessageContent,
    downloadMediaMessage,
    fetchLatestBaileysVersion,
    fetchLatestWaWebVersion
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const config = require('./src/config');
const { createPostgresAuth, clearSession, getState, setState } = require('./src/postgresAuth');
const { handleIncomingMessage, isCreatorQuestion } = require('./src/bot');
const { getCurrentTimeString, getCurrentDateString, getCurrentYearString } = require('./src/schedule');
const { checkBirthdayByDate, buildBirthdayMessages } = require('./src/people');
const { getAIResponse, summarizeChatHistory, INTRO: AI_INTRO } = require('./src/ai');
const { getBishkekDateTime, getWeatherReport, getCurrencyRates } = require('./src/live');
const {
    initPhoneBook,
    getNameByJids,
    getPhoneFromJids,
    savePhoneEntry,
    removePhoneEntry,
    formatPhoneBook
} = require('./src/phonebook');
const {
    getRouletteResponse,
    getIqResponse
} = require('./src/fun');
const {
    getUserMemory,
    addUserFact,
    clearUserMemory,
    findUserByName,
    saveChatTurn
} = require('./src/memory');
const { processRp, rpActions, personKeyFromJids, nameByJid } = require('./src/rp');
const { createPanelHandler } = require('./src/classPanel');
const { createRelations, RELATION_WORDS, ACCEPT_WORDS, DECLINE_WORDS, isRelationCommand } = require('./src/relations');
const { createGroupStats } = require('./src/group');
const { createEconomy } = require('./src/economy');
const { createGames } = require('./src/games');
const { searchWikipedia, convertCurrency } = require('./src/tools');

// ---------- защита от падений ----------
process.on('unhandledRejection', (reason) => console.error('[unhandledRejection]', reason));
process.on('uncaughtException', (err) => console.error('[uncaughtException]', err));

// ---------- http для пинговалки и страницы привязки /qr ----------
const PORT = process.env.PORT || 3000;
const panelHandler = createPanelHandler(() => ({
    connected,
    startedAt,
    groupsCount: activeGroups.size
}));
let latestQr = null;
let latestPairCode = null;
let lastDisconnectInfo = '';

http.createServer((req, res) => {
    const reqPath = (req.url || '/').split('?')[0];
    if (reqPath === '/qr') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        let bodyHtml = '';
        if (connected) {
            bodyHtml = '<h2>✅ WhatsApp подключён и работает!</h2>';
        } else if (latestPairCode) {
            bodyHtml = `<h2>🔑 Код привязки WhatsApp:</h2><div style="font-size:36px;font-weight:bold;letter-spacing:4px;margin:16px 0">${latestPairCode}</div><p>Открой WhatsApp → Связанные устройства → Привязка устройства → Привязать по номеру телефона.</p>`;
        } else if (latestQr) {
            const qrImg = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + encodeURIComponent(latestQr);
            bodyHtml = `<h2>📱 Отсканируй QR-код в WhatsApp</h2><img src="${qrImg}" alt="QR" style="border:8px solid #fff;border-radius:12px"/><p>WhatsApp → Связанные устройства → Привязка устройства.</p>`;
        } else {
            bodyHtml = `<h2>⏳ Ожидание подключения к WhatsApp...</h2>${lastDisconnectInfo ? `<p style="color:#f87171">${lastDisconnectInfo}</p>` : ''}<p>Страница обновится автоматически через 5 секунд.</p>`;
        }
        return res.end(`<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="5"><title>Kaguya WhatsApp</title><style>body{font-family:sans-serif;background:#111827;color:#f9fafb;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:20px}</style></head><body>${bodyHtml}</body></html>`);
    }
    return panelHandler(req, res);
}).listen(PORT);

// ---------- состояние ----------
const startedAt = Date.now();
const messageStore = new Map();
const groupMetaCache = new Map();
const lastMetaForceRefreshAt = new Map();
const lastTagAllAt = new Map();
const GROUP_META_TTL = 10 * 60 * 1000;
const activeGroups = new Set(config.groupJids);
const silentLogger = pino({ level: 'silent' });

const relations = createRelations({
    load: () => getState(config.databaseUrl, 'relations'),
    save: (value) => setState(config.databaseUrl, 'relations', value)
});

const groupStats = createGroupStats({
    load: () => getState(config.databaseUrl, 'group_stats'),
    save: (value) => setState(config.databaseUrl, 'group_stats', value)
});

const economy = createEconomy({
    load: () => getState(config.databaseUrl, 'economy'),
    save: (value) => setState(config.databaseUrl, 'economy', value)
});

const games = createGames({ economy, groupStats });

let sock = null;
let connected = false;
let starting = false;
let reconnectTimer = null;
let consecutiveErrors = 0;
let currentWaVersionStr = 'неизвестно';

// ---------- помощники ----------
function withTimeout(promise, ms = 6000) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
    ]);
}

function parseVersionString(raw) {
    const nums = String(raw || '').split(/[.,]/).map(n => parseInt(n, 10)).filter(Number.isFinite);
    return nums.length >= 3 ? nums.slice(0, 3) : null;
}

async function resolveWaVersion(attempt) {
    if (config.waVersion && attempt === 0) {
        const manual = parseVersionString(config.waVersion);
        if (manual) {
            console.log(`Версия WA Web (из WA_VERSION): ${manual.join('.')}`);
            return manual;
        }
    }

    // 1. Сначала пробуем живую ревизию напрямую с web.whatsapp.com/sw.js (лечит ошибку 405!)
    if (attempt % 3 !== 2) {
        try {
            const res = await withTimeout(fetchLatestWaWebVersion(), 6000);
            if (Array.isArray(res?.version) && res.version.length >= 3) {
                console.log(`Версия WA Web (live): ${res.version.join('.')} (актуальная: ${res.isLatest})`);
                return res.version;
            }
        } catch (err) {
            console.warn('Не удалось получить live-версию WA Web:', err.message);
        }
    }

    // 2. Резерв: версия из репозитория Baileys
    if (attempt % 3 !== 1) {
        try {
            const res = await withTimeout(fetchLatestBaileysVersion(), 6000);
            if (Array.isArray(res?.version) && res.version.length >= 3) {
                console.log(`Версия WA Web (baileys): ${res.version.join('.')} (актуальная: ${res.isLatest})`);
                return res.version;
            }
        } catch (err) {
            console.warn('Не удалось получить версию Baileys:', err.message);
        }
    }

    console.log('Используется встроенная версия WA Web из Baileys.');
    return undefined;
}

function scheduleReconnect(ms = 5000) {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        startBot();
    }, ms);
}

function getText(content) {
    return (
        content.conversation ||
        content.extendedTextMessage?.text ||
        content.imageMessage?.caption ||
        content.videoMessage?.caption ||
        content.documentMessage?.caption ||
        ''
    );
}

function getContextInfo(content) {
    for (const value of Object.values(content)) {
        if (value && typeof value === 'object' && value.contextInfo) return value.contextInfo;
    }
    return null;
}

const normJid = (jid) => String(jid || '').replace(/:\d+@/, '@');

function isBotJid(s, jid) {
    if (!jid) return false;
    const n = normJid(jid);
    const botId = s.user?.id ? normJid(s.user.id) : '';
    const botLid = s.user?.lid ? normJid(s.user.lid) : '';
    if ((botId && n === botId) || (botLid && n === botLid)) return true;
    const userPart = n.split('@')[0];
    const botPhone = botId.split('@')[0];
    const botLidNum = botLid.split('@')[0];
    return Boolean((botPhone && userPart === botPhone) || (botLidNum && userPart === botLidNum));
}

function rememberSentMessage(sent, text = '') {
    const id = sent?.key?.id;
    if (!id) return;
    messageStore.set(id, {
        participant: sent.key.participant || sock?.user?.id || '',
        participantAlt: null,
        pushName: 'Kaguya',
        fromMe: true,
        text: text || ''
    });
    if (messageStore.size > 1000) {
        messageStore.delete(messageStore.keys().next().value);
    }
}

async function getGroupMeta(s, jid, forceRefresh = false) {
    const cached = groupMetaCache.get(jid);
    if (!forceRefresh && cached && Date.now() - cached.t < GROUP_META_TTL) return cached.data;
    try {
        const data = await s.groupMetadata(jid);
        groupMetaCache.set(jid, { t: Date.now(), data });
        return data;
    } catch {
        return cached ? cached.data : null;
    }
}

async function refreshGroups(s) {
    try {
        const groups = await s.groupFetchAllParticipating();
        for (const [jid, data] of Object.entries(groups)) {
            activeGroups.add(jid);
            groupMetaCache.set(jid, { t: Date.now(), data });
        }
        console.log(`Групп найдено: ${Object.keys(groups).length}`);
        for (const [jid, data] of Object.entries(groups)) console.log(`  группа: ${data.subject} — ${jid}`);
    } catch (err) {
        console.error('Не удалось получить список групп:', err.message);
    }
}

async function expandJids(s, remoteJid, initial) {
    const jids = new Set();
    const add = (v) => { if (typeof v === 'string' && v.includes('@')) jids.add(normJid(v)); };
    initial.forEach(add);

    if (remoteJid.endsWith('@g.us')) {
        let meta = await getGroupMeta(s, remoteJid, false);
        const matchParticipant = (metaObj) => {
            if (!metaObj || !Array.isArray(metaObj.participants)) return false;
            const known = new Set(jids);
            let matched = false;
            for (const p of metaObj.participants) {
                const ids = [p.id, p.lid, p.jid, p.phoneNumber, p.pn].filter(x => typeof x === 'string');
                if (ids.some(x => known.has(normJid(x)))) {
                    ids.forEach(add);
                    matched = true;
                }
            }
            return matched;
        };

        const foundInCache = matchParticipant(meta);
        if (!foundInCache && ![...jids].some(j => j.endsWith('@s.whatsapp.net'))) {
            const lastForce = lastMetaForceRefreshAt.get(remoteJid) || 0;
            if (Date.now() - lastForce > 15000) {
                lastMetaForceRefreshAt.set(remoteJid, Date.now());
                meta = await getGroupMeta(s, remoteJid, true);
                matchParticipant(meta);
            }
        }
    }

    for (const jid of [...jids]) {
        if (!jid.endsWith('@lid')) continue;
        try {
            const pn = await s.signalRepository?.lidMapping?.getPNForLID?.(jid);
            add(pn);
        } catch { /* не поддерживается этой версией */ }
    }

    return [...jids];
}

async function resolveRpTarget(s, remoteJid, ctx) {
    const cached = messageStore.get(ctx.stanzaId) || {};
    const jids = await expandJids(s, remoteJid, [cached.participant, cached.participantAlt, ctx.participant]);
    return { jids, pushName: cached.pushName || '' };
}

function nameFromJids(jids) {
    const fromBook = getNameByJids(jids);
    if (fromBook) return fromBook;
    for (const jid of jids) {
        const n = nameByJid(jid);
        if (n) return n;
    }
    return '';
}

async function resolveSender(s, msg, remoteJid) {
    const fallbackJid = normJid(msg.key.participant || remoteJid);
    const initial = [msg.key.participant, msg.key.participantAlt, msg.key.participantPn, msg.key.senderPn];
    if (!remoteJid.endsWith('@g.us')) initial.push(remoteJid);
    const jids = await expandJids(s, remoteJid, initial);

    const phone = getPhoneFromJids(jids);
    const key = phone || personKeyFromJids(jids) || fallbackJid;
    const bookName = getNameByJids(jids);

    let rememberedName = '';
    if (!bookName && key) {
        const mem = await getUserMemory(key);
        if (mem?.custom_name) rememberedName = mem.custom_name;
    }

    const finalName = bookName || rememberedName || msg.pushName || 'Участник';
    return {
        key,
        phone,
        jids,
        name: finalName,
        isKnownByPhone: Boolean(bookName)
    };
}

function getQuotedText(ctx) {
    if (!ctx) return '';
    const cached = ctx.stanzaId ? messageStore.get(ctx.stanzaId) : null;
    if (cached?.text) return cached.text;
    if (ctx.quotedMessage) {
        const qContent = normalizeMessageContent(ctx.quotedMessage) || ctx.quotedMessage;
        return getText(qContent);
    }
    return '';
}

async function extractMediaForAI(s, msg, content, ctx, remoteJid) {
    let imageMedia = null;
    let audioMedia = null;

    const tryDownload = async (targetMsg) => {
        try {
            return await downloadMediaMessage(
                targetMsg,
                'buffer',
                {},
                { logger: silentLogger, reuploadRequest: s.updateMediaMessage }
            );
        } catch (err) {
            console.error('[media] не удалось скачать медиа:', err.message);
            return null;
        }
    };

    if (content.imageMessage) {
        const buf = await tryDownload(msg);
        if (buf) imageMedia = { buffer: buf, mimeType: content.imageMessage.mimetype || 'image/jpeg' };
    } else if (content.stickerMessage) {
        const buf = await tryDownload(msg);
        if (buf) imageMedia = { buffer: buf, mimeType: content.stickerMessage.mimetype || 'image/webp' };
    }

    if (content.audioMessage) {
        const buf = await tryDownload(msg);
        if (buf) audioMedia = { buffer: buf, mimeType: content.audioMessage.mimetype || 'audio/ogg' };
    }

    if (ctx && ctx.quotedMessage && (!imageMedia || !audioMedia)) {
        const qContent = normalizeMessageContent(ctx.quotedMessage) || ctx.quotedMessage;
        const fakeQuotedMsg = {
            key: {
                remoteJid,
                id: ctx.stanzaId,
                participant: ctx.participant
            },
            message: ctx.quotedMessage
        };

        if (!imageMedia && qContent.imageMessage) {
            const buf = await tryDownload(fakeQuotedMsg);
            if (buf) imageMedia = { buffer: buf, mimeType: qContent.imageMessage.mimetype || 'image/jpeg' };
        } else if (!imageMedia && qContent.stickerMessage) {
            const buf = await tryDownload(fakeQuotedMsg);
            if (buf) imageMedia = { buffer: buf, mimeType: qContent.stickerMessage.mimetype || 'image/webp' };
        }

        if (!audioMedia && qContent.audioMessage) {
            const buf = await tryDownload(fakeQuotedMsg);
            if (buf) audioMedia = { buffer: buf, mimeType: qContent.audioMessage.mimetype || 'audio/ogg' };
        }
    }

    return { imageMedia, audioMedia };
}

async function broadcastToGroups(texts) {
    const messages = Array.isArray(texts) ? texts : [texts];
    for (const jid of activeGroups) {
        for (const text of messages) {
            try {
                await sock.sendMessage(jid, { text });
                await delay(800);
            } catch (err) {
                console.error('Ошибка рассылки в', jid, err.message);
            }
        }
    }
}

// ---------- сохранённые напоминания (кеш в памяти, без спама в БД каждые 10 сек) ----------
let cachedReminders = [];
let remindersLoaded = false;

async function loadSavedReminders() {
    if (!config.databaseUrl || remindersLoaded) return;
    try {
        const raw = await getState(config.databaseUrl, 'reminders');
        const list = raw ? JSON.parse(raw) : [];
        cachedReminders = Array.isArray(list) ? list : [];
        remindersLoaded = true;
    } catch (err) {
        console.error('[reminders] ошибка загрузки напоминаний:', err.message);
    }
}

async function checkSavedReminders() {
    if (!sock || !connected || !remindersLoaded || cachedReminders.length === 0) return;
    try {
        const now = Date.now();
        const due = cachedReminders.filter(r => r.dueAt <= now);
        if (due.length === 0) return;

        cachedReminders = cachedReminders.filter(r => r.dueAt > now);
        if (config.databaseUrl) {
            await setState(config.databaseUrl, 'reminders', JSON.stringify(cachedReminders));
        }

        for (const r of due) {
            const tag = `@${String(r.authorJid || '').split('@')[0]}`;
            await sock.sendMessage(r.remoteJid, {
                text: `🔔 *Напоминание* для ${tag}:\n${r.text}`,
                mentions: r.authorJid ? [r.authorJid] : []
            }).catch(() => {});
        }
    } catch { /* игнор */ }
}

async function addSavedReminder(remoteJid, authorJid, text, dueAt) {
    cachedReminders.push({ remoteJid, authorJid, text, dueAt });
    cachedReminders = cachedReminders.slice(-100);
    if (!config.databaseUrl) return;
    try {
        await setState(config.databaseUrl, 'reminders', JSON.stringify(cachedReminders));
    } catch { /* fallback на кеш в памяти */ }
}

setInterval(() => { checkSavedReminders().catch(() => {}); }, 10000);

// ---------- поздравления с ДР: 06:00 по КР ----------
let birthdayCheckedKey = '';
let birthdayBusy = false;

async function checkBirthdays() {
    if (!sock || !connected || birthdayBusy) return;

    const timeStr = getCurrentTimeString();
    if (timeStr < config.birthdayTime || timeStr >= config.birthdayWindowEnd) return;

    const dateStr = getCurrentDateString();
    const key = `${getCurrentYearString()}-${dateStr}`;
    if (birthdayCheckedKey === key) return;

    birthdayBusy = true;
    try {
        const persons = checkBirthdayByDate(dateStr);
        if (persons.length === 0) {
            birthdayCheckedKey = key;
            return;
        }

        const lastSent = await getState(config.databaseUrl, 'birthday_last_sent');
        if (lastSent === key) {
            birthdayCheckedKey = key;
            return;
        }

        if (activeGroups.size === 0) await refreshGroups(sock);
        if (activeGroups.size === 0) return;

        for (const person of persons) {
            await broadcastToGroups(buildBirthdayMessages(person));
        }

        await setState(config.databaseUrl, 'birthday_last_sent', key);
        birthdayCheckedKey = key;
    } catch (err) {
        console.error('Ошибка проверки ДР:', err.message);
    } finally {
        birthdayBusy = false;
    }
}

setInterval(() => { checkBirthdays().catch(() => {}); }, 15000);

// ---------- общий вызов Gemini AI ----------
async function sendAiReply(s, msg, remoteJid, query, ctx, content) {
    if (query && isCreatorQuestion(query)) {
        const sentIntro = await s.sendMessage(remoteJid, { text: AI_INTRO }, { quoted: msg });
        rememberSentMessage(sentIntro, AI_INTRO);
        return;
    }

    const senderJid = msg.key.participant || remoteJid;
    const sender = await resolveSender(s, msg, remoteJid);
    const quotedText = getQuotedText(ctx);
    const { imageMedia, audioMedia } = await extractMediaForAI(s, msg, content, ctx, remoteJid);

    await s.sendPresenceUpdate('composing', remoteJid).catch(() => {});
    try {
        const aiAnswer = await getAIResponse(remoteJid, senderJid, query, {
            senderKey: sender.key,
            senderPhone: sender.phone,
            senderName: sender.name,
            isKnownByPhone: sender.isKnownByPhone,
            quotedText,
            imageMedia,
            audioMedia
        });
        const sentAi = await s.sendMessage(remoteJid, { text: aiAnswer }, { quoted: msg });
        rememberSentMessage(sentAi, aiAnswer);
    } finally {
        await s.sendPresenceUpdate('paused', remoteJid).catch(() => {});
    }
}

// ---------- /все и /админы ----------
async function handleTagAll(s, msg, remoteJid, note, adminsOnly = false) {
    if (!remoteJid.endsWith('@g.us')) {
        await s.sendMessage(remoteJid, { text: '📢 Команда работает только в группах.' }, { quoted: msg });
        return;
    }

    const now = Date.now();
    const last = lastTagAllAt.get(remoteJid) || 0;
    if (now - last < config.tagAllCooldownMs) {
        const wait = Math.ceil((config.tagAllCooldownMs - (now - last)) / 1000);
        await s.sendMessage(remoteJid, { text: `⏳ Подожди ${wait} сек. перед следующим сбором.` }, { quoted: msg });
        return;
    }
    lastTagAllAt.set(remoteJid, now);

    const meta = await getGroupMeta(s, remoteJid, adminsOnly);
    const list = meta?.participants || [];
    const participants = (adminsOnly ? list.filter(p => p.admin === 'admin' || p.admin === 'superadmin') : list)
        .map(p => p.id)
        .filter(Boolean);

    if (participants.length === 0) {
        await s.sendMessage(remoteJid, { text: 'Не удалось получить список участников 😕' }, { quoted: msg });
        return;
    }

    const defaultTitle = adminsOnly ? '🛡️ *Вызов админов!*' : '📢 *Внимание, общий сбор!*';
    const title = note ? `${adminsOnly ? '🛡️ *Админы:*' : '📢 *Общий сбор:*'} ${note}` : defaultTitle;
    const tags = participants.map(jid => `@${jid.split('@')[0]}`).join(' ');
    await s.sendMessage(
        remoteJid,
        { text: `${title}\n\n${tags}`, mentions: participants },
        { quoted: msg }
    );
}

// ---------- обработка специальных объектов-команд из bot.js ----------
async function handleSpecialBotAction(s, msg, remoteJid, actionObj, ctx, content) {
    if (actionObj.type === 'ai') {
        await sendAiReply(s, msg, remoteJid, actionObj.query, ctx, content);
        return;
    }

    if (actionObj.type === 'time') {
        const dt = getBishkekDateTime();
        const text =
            `🕒 *Бишкек (Кыргызстан, UTC+6):*\n` +
            `⏰ Время: *${dt.time}*\n` +
            `📅 Дата: *${dt.weekday}, ${dt.date}*\n\n` +
            `${dt.vibe}`;
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'weather') {
        await s.sendPresenceUpdate('composing', remoteJid).catch(() => {});
        try {
            const text = await getWeatherReport(actionObj.city);
            await s.sendMessage(remoteJid, { text }, { quoted: msg });
        } finally {
            await s.sendPresenceUpdate('paused', remoteJid).catch(() => {});
        }
        return;
    }

    if (actionObj.type === 'currency') {
        await s.sendPresenceUpdate('composing', remoteJid).catch(() => {});
        try {
            const text = await getCurrencyRates();
            await s.sendMessage(remoteJid, { text }, { quoted: msg });
        } finally {
            await s.sendPresenceUpdate('paused', remoteJid).catch(() => {});
        }
        return;
    }

    if (actionObj.type === 'convert') {
        const text = await convertCurrency(actionObj.raw);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'wiki') {
        await s.sendPresenceUpdate('composing', remoteJid).catch(() => {});
        try {
            const text = await searchWikipedia(actionObj.query);
            await s.sendMessage(remoteJid, { text }, { quoted: msg });
        } finally {
            await s.sendPresenceUpdate('paused', remoteJid).catch(() => {});
        }
        return;
    }

    if (actionObj.type === 'poll') {
        await s.sendMessage(remoteJid, { poll: actionObj.poll });
        return;
    }

    if (actionObj.type === 'status') {
        const upSec = Math.floor((Date.now() - startedAt) / 1000);
        const h = Math.floor(upSec / 3600);
        const m = Math.floor((upSec % 3600) / 60);
        const sec = upSec % 60;
        const ramMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
        const text =
            `🏓 *Понг! Kaguya 3.0 в строю*\n\n` +
            `• Аптайм: *${h}ч ${m}м ${sec}с*\n` +
            `• Память RAM: *${ramMb} МБ*\n` +
            `• Групп: *${activeGroups.size}*\n` +
            `• WA Web: \`${currentWaVersionStr}\`\n` +
            `• Модель ИИ: \`${config.aiModel}\``;
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'save_phone') {
        const saved = await savePhoneEntry(actionObj.phone, actionObj.name);
        const text = saved
            ? `✅ Записала в базу номеров:\n📱 \`${saved.phone}\` ➔ *${saved.name}*\nТеперь когда напишет этот номер, я сразу узнаю, что это *${saved.name}*!`
            : '⚠️ Некорректный номер или имя. Пример: `/номер 700214091 Умар`';
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'del_phone') {
        const ok = await removePhoneEntry(actionObj.phone);
        const text = ok
            ? `🗑️ Удалила номер \`${actionObj.phone}\` из добавленных.`
            : '⚠️ Этот номер не найден среди добавленных (базовые номера вшиты в код).';
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'list_phones') {
        await s.sendMessage(remoteJid, { text: formatPhoneBook() }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'whoami') {
        const sender = await resolveSender(s, msg, remoteJid);
        const lines = [
            `🪪 *Твоя карточка в боте:*`,
            `• Имя: *${sender.name}*`,
            `• Номер: ${sender.phone ? `\`${sender.phone}\`` : 'не определился (скрыт за LID)'}`,
            `• Статус в базе: ${sender.isKnownByPhone ? '✅ Записан в базе номеров' : '⚠️ Не записан (добавь через `/номер`)'}`
        ];
        await s.sendMessage(remoteJid, { text: lines.join('\n') }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'roulette') {
        const sender = await resolveSender(s, msg, remoteJid);
        await s.sendMessage(remoteJid, { text: getRouletteResponse(sender.name) }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'iq') {
        let targetName = actionObj.target;
        if (!targetName && ctx && ctx.quotedMessage) {
            const tInfo = await resolveRpTarget(s, remoteJid, ctx);
            targetName = nameFromJids(tInfo.jids) || tInfo.pushName || 'Соперника';
        }
        if (!targetName) {
            const sender = await resolveSender(s, msg, remoteJid);
            targetName = sender.name;
        }
        await s.sendMessage(remoteJid, { text: getIqResponse(targetName) }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'summary') {
        await s.sendPresenceUpdate('composing', remoteJid).catch(() => {});
        try {
            const text = await summarizeChatHistory(remoteJid, actionObj.count || 45);
            await s.sendMessage(remoteJid, { text }, { quoted: msg });
        } finally {
            await s.sendPresenceUpdate('paused', remoteJid).catch(() => {});
        }
        return;
    }

    if (actionObj.type === 'remember') {
        const sender = await resolveSender(s, msg, remoteJid);
        if (!sender.key) {
            await s.sendMessage(remoteJid, { text: '😕 Не удалось определить твой профиль.' }, { quoted: msg });
            return;
        }
        const ok = await addUserFact(sender.key, actionObj.fact, sender.name);
        const reply = ok
            ? `🧠 Записала в память о тебе${sender.name ? `, *${sender.name}*` : ''}: «${actionObj.fact}»`
            : '⚠️ Не удалось сохранить в базу данных, проверь DATABASE_URL.';
        await s.sendMessage(remoteJid, { text: reply }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'forget') {
        const sender = await resolveSender(s, msg, remoteJid);
        if (!sender.key) return;
        await clearUserMemory(sender.key);
        await s.sendMessage(
            remoteJid,
            { text: '🧹 Очистила твоё сохранённое имя и факты из моей памяти!' },
            { quoted: msg }
        );
        return;
    }

    if (actionObj.type === 'dossier') {
        let mem = null;
        let displayTitle = '';
        let phoneLine = '';

        if (ctx && ctx.quotedMessage) {
            const targetInfo = await resolveRpTarget(s, remoteJid, ctx);
            const targetKey = personKeyFromJids(targetInfo.jids);
            const targetPhone = getPhoneFromJids(targetInfo.jids);
            if (targetKey) mem = await getUserMemory(targetKey);
            displayTitle = nameFromJids(targetInfo.jids) || mem?.custom_name || targetInfo.pushName || 'Участник';
            if (targetPhone) phoneLine = `\n• Номер: \`${targetPhone}\``;
        } else if (actionObj.target) {
            mem = await findUserByName(actionObj.target);
            displayTitle = mem?.custom_name || mem?.push_name || actionObj.target;
        } else {
            const sender = await resolveSender(s, msg, remoteJid);
            if (sender.key) mem = await getUserMemory(sender.key);
            displayTitle = sender.name || mem?.custom_name || 'Участник';
            if (sender.phone) phoneLine = `\n• Номер: \`${sender.phone}\``;
        }

        if (!mem && !phoneLine) {
            await s.sendMessage(
                remoteJid,
                { text: '📁 В моей памяти пока нет записей об этом человеке. Напиши `/номер 700214091 Умар` или `/запомни ...`!' },
                { quoted: msg }
            );
            return;
        }

        const facts = Array.isArray(mem?.facts) && mem.facts.length > 0
            ? mem.facts.map((f, idx) => `${idx + 1}. ${f}`).join('\n')
            : '• Пока ничего не записано';

        const dossierText =
            `📁 *Досье Кагуи: ${displayTitle}*\n\n` +
            `• Имя в базе: *${displayTitle}*${phoneLine}\n` +
            `• Обращений к ИИ: *${mem?.msg_count || 0}*\n\n` +
            `🧠 *Запомненные факты:*\n${facts}`;

        await s.sendMessage(remoteJid, { text: dossierText }, { quoted: msg });
        return;
    }

    if (actionObj.type === 'anon_valentine') {
        if (remoteJid.endsWith('@g.us')) {
            await s.sendMessage(
                remoteJid,
                { text: '🤫 Чтобы отправить *анонимную* валентинку скрытно, напиши команду `/вален [текст] +996...` мне *в личные сообщения (ЛС)*!' },
                { quoted: msg }
            );
            return;
        }

        const phoneDigits = String(actionObj.phoneDigits || '').replace(/\D/g, '');
        if (phoneDigits.length < 10 || phoneDigits.length > 15 || !actionObj.text) {
            await s.sendMessage(
                remoteJid,
                { text: '⚠️ Неверный формат. Пример: `/вален Я люблю тебя +996556890789`' },
                { quoted: msg }
            );
            return;
        }

        const candidates = [];
        const addCandidate = (jid) => {
            if (typeof jid !== 'string') return;
            const n = normJid(jid);
            if (n && n.includes('@') && !candidates.includes(n)) candidates.push(n);
        };

        // 1. Проверяем через onWhatsApp (передаём цифры без @s.whatsapp.net)
        try {
            if (typeof s.onWhatsApp === 'function') {
                const check = await s.onWhatsApp(phoneDigits);
                if (Array.isArray(check) && check.length > 0) {
                    const hit = check[0];
                    if (hit?.exists === false) {
                        await s.sendMessage(
                            remoteJid,
                            { text: `⚠️ Номер *+${phoneDigits}* не найден в WhatsApp.` },
                            { quoted: msg }
                        );
                        return;
                    }
                    addCandidate(hit?.jid);
                    addCandidate(hit?.lid);
                }
            }
        } catch (err) {
            console.warn('[anon_valentine] onWhatsApp check skipped:', err.message);
        }

        // 2. Пробуем найти LID/JID через кэш групп (если получатель есть в общем чате)
        const tail9 = phoneDigits.slice(-9);
        for (const groupJid of activeGroups) {
            try {
                const meta = await getGroupMeta(s, groupJid, false);
                for (const p of (meta?.participants || [])) {
                    const ids = [p.id, p.lid, p.jid, p.phoneNumber, p.pn].filter(x => typeof x === 'string');
                    const matched = ids.some(x => {
                        const d = x.split('@')[0].split(':')[0].replace(/\D/g, '');
                        return d && (d === phoneDigits || (tail9.length >= 9 && d.endsWith(tail9)));
                    });
                    if (matched) {
                        ids.forEach(addCandidate);
                    }
                }
            } catch { /* ignore */ }
        }

        // 3. Пробуем LID-маппинг Baileys 6.7+
        try {
            const lid = await s.signalRepository?.lidMapping?.getLIDForPN?.(`${phoneDigits}@s.whatsapp.net`);
            addCandidate(lid);
        } catch { /* не поддерживается этой версией */ }

        // 4. Классический номерной JID
        addCandidate(`${phoneDigits}@s.whatsapp.net`);

        const valentineText =
            `💌 *ТЕБЕ ПРИШЛА АНОНИМНАЯ ВАЛЕНТИНКА!*\n\n` +
            `«${actionObj.text}»\n\n` +
            `🤫 _Отправитель решил остаться неизвестным_`;

        let sentOk = false;
        let lastErr = null;
        for (const targetJid of candidates) {
            try {
                await s.sendMessage(targetJid, { text: valentineText });
                sentOk = true;
                break;
            } catch (err) {
                lastErr = err;
                console.warn(`[anon_valentine] failed via ${targetJid}:`, err.message);
            }
        }

        if (sentOk) {
            await s.sendMessage(
                remoteJid,
                { text: `✅ Готово! Анонимная валентинка скрытно отправлена на *+${phoneDigits}*. Твоё имя и номер нигде не указаны 🤫💌` },
                { quoted: msg }
            );
        } else {
            const reason = lastErr?.message ? `\nПричина: \`${lastErr.message}\`` : '';
            console.error('[anon_valentine] all candidates failed:', lastErr?.message || 'unknown');
            await s.sendMessage(
                remoteJid,
                { text: `❌ Не удалось отправить сообщение на *+${phoneDigits}*. Проверь номер и попробуй ещё раз.${reason}` },
                { quoted: msg }
            );
        }
        return;
    }

    if (actionObj.type === 'remind') {
        const match = String(actionObj.raw || '').match(/^(\d+)\s*([смчsmh])\s+([\s\S]+)$/i);
        if (!match) {
            await s.sendMessage(
                remoteJid,
                { text: '⏰ Формат: `/напомни 15м сделать дз по алгебре` (поддерживаются `с`, `м`, `ч`).' },
                { quoted: msg }
            );
            return;
        }

        const amount = parseInt(match[1], 10);
        const unit = match[2].toLowerCase();
        const reminderText = match[3].trim();
        const multipliers = { с: 1000, s: 1000, м: 60000, m: 60000, ч: 3600000, h: 3600000 };
        const delayMs = amount * (multipliers[unit] || 60000);

        if (delayMs <= 0 || delayMs > 24 * 3600000) {
            await s.sendMessage(
                remoteJid,
                { text: '⏰ Таймер можно поставить от 1 секунды до 24 часов.' },
                { quoted: msg }
            );
            return;
        }

        const authorJid = msg.key.participant || remoteJid;
        await addSavedReminder(remoteJid, authorJid, reminderText, Date.now() + delayMs);

        await s.sendMessage(
            remoteJid,
            { text: `⏰ Принято! Напомню через *${amount}${unit}*: «${reminderText}»` },
            { quoted: msg }
        );
    }
}

// ---------- обработка входящих ----------
async function handleMessage(s, msg) {
    if (!msg.message) return;

    const remoteJid = msg.key.remoteJid;
    if (!remoteJid || remoteJid === 'status@broadcast') return;

    const isGroup = remoteJid.endsWith('@g.us');
    if (isGroup) activeGroups.add(remoteJid);

    const content = normalizeMessageContent(msg.message) || {};
    const msgText = getText(content);
    const hasIncomingVoice = Boolean(content.audioMessage);
    const hasIncomingImage = Boolean(content.imageMessage);
    const senderParticipant = msg.key.participant || remoteJid;

    if (msg.key.id) {
        messageStore.set(msg.key.id, {
            participant: senderParticipant,
            participantAlt: msg.key.participantAlt || msg.key.participantPn || msg.key.senderPn || null,
            pushName: msg.pushName || '',
            fromMe: Boolean(msg.key.fromMe),
            text: msgText
        });
        if (messageStore.size > 1000) {
            messageStore.delete(messageStore.keys().next().value);
        }
    }

    if (msg.key.fromMe) return;

    if (!msgText && !hasIncomingVoice && !(hasIncomingImage && !isGroup)) return;

    const ctx = getContextInfo(content);
    const trimmed = msgText.trim();
    const lowerText = trimmed.toLowerCase();

    if (isGroup) {
        resolveSender(s, msg, remoteJid)
            .then((sender) => {
                groupStats.recordMessage(remoteJid, sender).catch(() => {});
                if (trimmed && !trimmed.startsWith('/')) {
                    saveChatTurn(remoteJid, sender.key, sender.name || msg.pushName || 'Участник', 'user', trimmed).catch(() => {});
                }
            })
            .catch(() => {});
    }

    if (!trimmed && hasIncomingVoice) {
        const cachedQuoted = ctx?.stanzaId ? messageStore.get(ctx.stanzaId) : null;
        const repliedToBot = Boolean(ctx?.quotedMessage) && (Boolean(cachedQuoted?.fromMe) || isBotJid(s, ctx?.participant));
        if (!isGroup || repliedToBot) {
            await sendAiReply(s, msg, remoteJid, '', ctx, content);
        }
        return;
    }

    if (!trimmed && hasIncomingImage && !isGroup) {
        await sendAiReply(s, msg, remoteJid, '', ctx, content);
        return;
    }

    // 1. RP
    if (ctx && ctx.quotedMessage && Object.hasOwn(rpActions, lowerText)) {
        await delay(300);
        const target = await resolveRpTarget(s, remoteJid, ctx);
        const actorJids = await expandJids(s, remoteJid, [
            msg.key.participant, msg.key.participantAlt, msg.key.participantPn, msg.key.senderPn,
            ...(isGroup ? [] : [remoteJid])
        ]);
        const actor = { jids: actorJids, pushName: msg.pushName || '' };

        const rpResult = processRp(lowerText, target, actor);
        if (rpResult) {
            await s.sendMessage(remoteJid, { text: rpResult }, { quoted: msg });
            return;
        }
    }

    // 2. Отношения
    if (ctx && ctx.quotedMessage && Object.hasOwn(RELATION_WORDS, lowerText)) {
        const targetInfo = await resolveRpTarget(s, remoteJid, ctx);
        const sender = await resolveSender(s, msg, remoteJid);
        const target = {
            key: personKeyFromJids(targetInfo.jids),
            name: nameFromJids(targetInfo.jids) || targetInfo.pushName
        };
        const text = await relations.propose(RELATION_WORDS[lowerText], sender, target);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    const isAccept = ACCEPT_WORDS.has(lowerText);
    const isDecline = DECLINE_WORDS.has(lowerText);
    if (isAccept || isDecline) {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await relations.respond(sender, isAccept);
        if (text) {
            await s.sendMessage(remoteJid, { text }, { quoted: msg });
            return;
        }
    }

    if (isRelationCommand(msgText)) {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await relations.handleCommand(msgText, sender);
        if (text) {
            await s.sendMessage(remoteJid, { text }, { quoted: msg });
            return;
        }
    }

    // 3. Групповые команды, экономика и мини-игры
    const parts = trimmed.split(/\s+/);
    const cmd = (parts[0] || '').toLowerCase();
    const arg = parts.slice(1).join(' ');

    if (cmd === '/топ' || cmd === '/актив') {
        const text = await groupStats.getTop(remoteJid, 10);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/стата' || cmd === '/я' || cmd === '/ранг') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await groupStats.getProfile(remoteJid, sender);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/дуэль') {
        if (!ctx || !ctx.quotedMessage) {
            await s.sendMessage(remoteJid, { text: '⚔️ Ответь на сообщение соперника командой `/дуэль`, чтобы начать бой!' }, { quoted: msg });
            return;
        }
        const sender = await resolveSender(s, msg, remoteJid);
        const targetInfo = await resolveRpTarget(s, remoteJid, ctx);
        const target = {
            key: personKeyFromJids(targetInfo.jids),
            name: nameFromJids(targetInfo.jids) || targetInfo.pushName || 'Соперник'
        };
        const text = await groupStats.runDuel(remoteJid, sender, target);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/все' || cmd === '/all') {
        await handleTagAll(s, msg, remoteJid, arg, false);
        return;
    }

    if (cmd === '/админы' || cmd === '/admins') {
        await handleTagAll(s, msg, remoteJid, arg, true);
        return;
    }

    if (cmd === '/группа' || cmd === '/group') {
        if (!isGroup) {
            await s.sendMessage(remoteJid, { text: '📌 Эта команда работает только в группах.' }, { quoted: msg });
            return;
        }
        const meta = await getGroupMeta(s, remoteJid, true);
        if (!meta) {
            await s.sendMessage(remoteJid, { text: '😕 Не удалось получить данные о группе.' }, { quoted: msg });
            return;
        }
        const total = meta.participants?.length || 0;
        const admins = (meta.participants || []).filter(p => p.admin).length;
        const created = meta.creation ? new Date(meta.creation * 1000).toLocaleDateString('ru-RU') : 'неизвестно';
        const info =
            `📌 *Группа: ${meta.subject}*\n\n` +
            `• Участников: *${total}*\n` +
            `• Админов: *${admins}*\n` +
            `• Создана: *${created}*`;
        await s.sendMessage(remoteJid, { text: info }, { quoted: msg });
        return;
    }

    // ---------- Экономика ----------
    if (cmd === '/баланс' || cmd === '/кошелёк' || cmd === '/монеты') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await economy.getBalance(sender);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/бонус' || cmd === '/дейли' || cmd === '/daily') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await economy.claimDaily(sender);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/работа' || cmd === '/ворк' || cmd === '/work') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await economy.work(sender);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/магазин' || cmd === '/shop') {
        await s.sendMessage(remoteJid, { text: economy.formatShop() }, { quoted: msg });
        return;
    }

    if (cmd === '/купить' || cmd === '/buy') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await economy.buyItem(sender, arg, async (xp) => {
            if (isGroup) await groupStats.addBonusXp(remoteJid, sender, xp);
        });
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/богачи' || cmd === '/форбс') {
        const text = await economy.getRichTop(10);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/передать' || cmd === '/ограбить') {
        const sender = await resolveSender(s, msg, remoteJid);
        if (!ctx || !ctx.quotedMessage) {
            const hint = cmd === '/передать'
                ? '💸 Ответь на сообщение одноклассника: `/передать 50`'
                : '🥷 Ответь на сообщение цели командой `/ограбить`!';
            await s.sendMessage(remoteJid, { text: hint }, { quoted: msg });
            return;
        }
        const targetInfo = await resolveRpTarget(s, remoteJid, ctx);
        const target = {
            key: personKeyFromJids(targetInfo.jids),
            name: nameFromJids(targetInfo.jids) || targetInfo.pushName || 'Участник'
        };
        const text = cmd === '/передать'
            ? await economy.transfer(sender, target, arg)
            : await economy.rob(sender, target);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    // ---------- Мини-игры ----------
    if (cmd === '/число' || cmd === '/угадай') {
        await s.sendMessage(remoteJid, { text: games.startNumberGame(remoteJid, arg) }, { quoted: msg });
        return;
    }

    if (cmd === '/г') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await games.guessNumber(remoteJid, sender, arg);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/слово' || cmd === '/виселица') {
        await s.sendMessage(remoteJid, { text: games.startWordGame(remoteJid) }, { quoted: msg });
        return;
    }

    if (cmd === '/буква') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await games.guessWordOrLetter(remoteJid, sender, arg);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/мат' || cmd === '/пример') {
        await s.sendMessage(remoteJid, { text: games.startMathBlitz(remoteJid) }, { quoted: msg });
        return;
    }

    if (cmd === '/ответ') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await games.answerMathBlitz(remoteJid, sender, arg);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/слот' || cmd === '/казино') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await games.playSlots(remoteJid, sender, arg);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/кнб') {
        const sender = await resolveSender(s, msg, remoteJid);
        const text = await games.playRps(remoteJid, sender, arg);
        await s.sendMessage(remoteJid, { text }, { quoted: msg });
        return;
    }

    if (cmd === '/кубик' || cmd === '/кости') {
        const sender = await resolveSender(s, msg, remoteJid);
        await s.sendMessage(remoteJid, { text: games.rollDice(sender) }, { quoted: msg });
        return;
    }

    // 4. Основные команды (bot.js)
    const replyResult = handleIncomingMessage(msgText);
    if (replyResult) {
        if (typeof replyResult === 'object' && !Array.isArray(replyResult)) {
            await handleSpecialBotAction(s, msg, remoteJid, replyResult, ctx, content);
        } else if (Array.isArray(replyResult)) {
            for (const part of replyResult) {
                await s.sendMessage(remoteJid, { text: part }, { quoted: msg });
                await delay(500);
            }
        } else {
            await s.sendMessage(remoteJid, { text: replyResult }, { quoted: msg });
        }
        return;
    }

    // 5. Reply прямо на сообщение бота -> продолжаем живой диалог с Gemini
    if (config.aiReplyTrigger && ctx && ctx.quotedMessage && !trimmed.startsWith('/')) {
        const cachedQuoted = ctx.stanzaId ? messageStore.get(ctx.stanzaId) : null;
        const senderNorm = normJid(msg.key.participant || remoteJid);
        const quotedPartNorm = ctx.participant ? normJid(ctx.participant) : '';
        const repliedInDmToOther = !isGroup && Boolean(quotedPartNorm) && quotedPartNorm !== senderNorm;
        const repliedToBot = Boolean(cachedQuoted?.fromMe) || isBotJid(s, ctx.participant) || repliedInDmToOther;
        if (repliedToBot) {
            await sendAiReply(s, msg, remoteJid, trimmed, ctx, content);
            return;
        }
    }

    // 6. В ЛС: если прислали фото с подписью — отвечаем как ИИ
    if (!isGroup && hasIncomingImage && trimmed && !trimmed.startsWith('/')) {
        await sendAiReply(s, msg, remoteJid, trimmed, ctx, content);
    }
}

// ---------- запуск ----------
async function startBot() {
    if (!config.databaseUrl) {
        console.error('DATABASE_URL не задан в .env — бот не запущен.');
        return;
    }
    if (starting) return;
    starting = true;

    try {
        const usePostgresAuthState = createPostgresAuth(config.databaseUrl);
        const { state, saveCreds } = await usePostgresAuthState();

        await initPhoneBook({
            load: () => getState(config.databaseUrl, 'phone_book'),
            save: (value) => setState(config.databaseUrl, 'phone_book', value)
        });
        await loadSavedReminders();

        const waVersion = await resolveWaVersion(consecutiveErrors);
        currentWaVersionStr = waVersion ? waVersion.join('.') : 'встроенная';

        console.log(`Сессия WhatsApp в БД: ${state.creds?.registered ? 'зарегистрирована' : 'НЕ привязана (нужен QR или PAIR_PHONE)'}`);

        const s = makeWASocket({
            ...(waVersion ? { version: waVersion } : {}),
            auth: state,
            printQRInTerminal: false,
            browser: Browsers.ubuntu('Chrome'),
            logger: silentLogger,
            syncFullHistory: false,
            markOnlineOnConnect: false,
            generateHighLoadTestFeatures: false,
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 25000,
            qrTimeout: 60000,
            retryRequestDelayMs: 2000,
            defaultQueryTimeoutMs: 60000
        });
        sock = s;
        connected = false;

        s.ev.on('creds.update', saveCreds);

        s.ev.on('connection.update', async (update) => {
            if (s !== sock) return;
            const { connection, lastDisconnect, qr } = update;

            if (qr) {
                latestQr = qr;
                console.log('📱 Получен QR-код для привязки WhatsApp! Открой /qr на сайте бота или задай PAIR_PHONE в Environment.');
            }

            if (connection === 'open') {
                connected = true;
                consecutiveErrors = 0;
                latestQr = null;
                latestPairCode = null;
                lastDisconnectInfo = '';
                console.log('WhatsApp подключён. Модель Gemini:', config.aiModel);
                await refreshGroups(s);
            }

            if (connection === 'close') {
                connected = false;
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                const errMsg = lastDisconnect?.error?.message || '';
                lastDisconnectInfo = `Последнее отключение: код ${statusCode || 'неизвестно'}${errMsg ? ` (${errMsg})` : ''}`;
                console.log('Соединение закрыто, код:', statusCode, errMsg ? `(${errMsg})` : '');

                if (statusCode === DisconnectReason.loggedOut) {
                    consecutiveErrors = 0;
                    latestQr = null;
                    latestPairCode = null;
                    console.error('Выход из аккаунта. Сессия очищена, запрашиваю новый код привязки.');
                    try { await clearSession(config.databaseUrl); } catch (e) { console.error(e.message); }
                    scheduleReconnect(5000);
                } else if (statusCode === DisconnectReason.connectionReplaced) {
                    console.error('Сессия открыта в другом месте (конфликт). Повтор через 30 сек.');
                    scheduleReconnect(30000);
                } else {
                    consecutiveErrors += 1;
                    const backoffMs = Math.min(60000, 5000 * Math.pow(2, Math.min(consecutiveErrors - 1, 4)));
                    if (statusCode === 405) {
                        console.warn(`Ошибка 405 (устаревшая версия WA Web или отказ рукопожатия). Переподключение через ${backoffMs / 1000} сек.`);
                    } else if (statusCode === 408 && !s.authState.creds.registered) {
                        console.warn('⏱️ Таймаут 408: бот ждёт привязки WhatsApp! Открой /qr на сайте бота или проверь PAIR_PHONE в Render.');
                    } else if (statusCode === 408 && consecutiveErrors >= 3) {
                        console.warn('⏱️ Повторный таймаут 408. Если устройство отвязали в телефоне — очисти таблицу whatsapp_sessions в БД и привяжи заново.');
                    }
                    scheduleReconnect(backoffMs);
                }
            }
        });

        s.ev.on('group-participants.update', async (ev) => {
            if (s !== sock || !config.welcomeEnabled) return;
            if (!ev?.id?.endsWith('@g.us') || !Array.isArray(ev.participants)) return;

            if (ev.action === 'add') {
                const newcomers = ev.participants.filter(jid => !isBotJid(s, jid));
                if (!newcomers.length) return;
                const tags = newcomers.map(jid => `@${jid.split('@')[0]}`).join(', ');
                const text =
                    `👋 Добро пожаловать в чат, ${tags}!\n` +
                    `Я *Kaguya 3.0* — бот группы с Gemini ИИ, играми, экономикой и расписанием.\n` +
                    `Напиши \`/помощь\`, чтобы увидеть все команды ✨`;
                await s.sendMessage(ev.id, { text, mentions: newcomers }).catch(() => {});
            }
        });

        s.ev.on('messages.upsert', async (m) => {
            if (s !== sock || m.type !== 'notify') return;
            for (const msg of m.messages) {
                try {
                    await handleMessage(s, msg);
                } catch (err) {
                    console.error('[msg] ошибка обработки:', err.message);
                }
            }
        });

        if (!s.authState.creds.registered && config.pairPhone) {
            const phoneNumber = config.pairPhone.replace(/[^0-9]/g, '');
            await delay(3000);
            try {
                const code = await s.requestPairingCode(phoneNumber);
                latestPairCode = code;
                console.log(`КОД ПРИВЯЗКИ: ${code}`);
            } catch (err) {
                console.error('Не удалось получить код привязки:', err.message);
            }
        }
    } catch (err) {
        console.error('Ошибка запуска бота:', err.message);
        consecutiveErrors += 1;
        const isQuotaErr = /exceeded the quota|quota exceeded/i.test(err.message || '');
        if (isQuotaErr) {
            console.error('⛔ Исчерпан лимит (квота) базы данных PostgreSQL/Neon. Обнови тариф, дождись сброса квоты или замени DATABASE_URL в Render. Следующая проверка через 15 мин.');
            scheduleReconnect(15 * 60 * 1000);
        } else {
            const backoffMs = Math.min(60000, 5000 * Math.pow(2, Math.min(consecutiveErrors - 1, 4)));
            scheduleReconnect(backoffMs);
        }
    } finally {
        starting = false;
    }
}

startBot();