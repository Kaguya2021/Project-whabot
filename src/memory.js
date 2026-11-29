const config = require('./config');
const { getPool } = require('./postgresAuth');

let tablesReady = false;

function db() {
    if (!config.databaseUrl) return null;
    return getPool(config.databaseUrl);
}

async function ensureMemoryTables() {
    if (tablesReady) return true;
    const pool = db();
    if (!pool) return false;

    await pool.query(`
        CREATE TABLE IF NOT EXISTS kaguya_users (
            person_key VARCHAR(120) PRIMARY KEY,
            custom_name VARCHAR(80),
            push_name VARCHAR(120),
            facts JSONB DEFAULT '[]'::jsonb,
            msg_count INTEGER DEFAULT 0,
            updated_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS kaguya_history (
            id SERIAL PRIMARY KEY,
            chat_jid VARCHAR(120) NOT NULL,
            sender_key VARCHAR(120),
            sender_name VARCHAR(120) NOT NULL,
            role VARCHAR(20) NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE INDEX IF NOT EXISTS idx_kaguya_history_chat
            ON kaguya_history (chat_jid, id DESC);
    `);
    tablesReady = true;
    return true;
}

// Распознаём, если человек представился: «меня зовут Умар», «зови меня Эмир», «я Умар»
function extractDeclaredName(text) {
    const clean = String(text || '').trim();
    if (!clean) return null;

    const patterns = [
        /(?:меня\s+зовут|зови\s+меня|называй\s+меня|запомни[,\s]+(?:что\s+)?я)\s+([А-ЯЁA-Zа-яёa-z0-9_-]{2,25})/i,
        /^я\s+([А-ЯЁA-Z][а-яёa-z]{1,20})(?:[!.,\s]|$)/i
    ];

    const stopWords = new Set([
        'тут', 'здесь', 'дома', 'устал', 'хочу', 'буду', 'не', 'да',
        'бот', 'кагуя', 'kaguya', 'ученик', 'человек', 'кто', 'где', 'как'
    ]);

    for (const pattern of patterns) {
        const m = clean.match(pattern);
        if (m && m[1]) {
            const name = m[1].trim();
            if (!stopWords.has(name.toLowerCase())) {
                return name.charAt(0).toUpperCase() + name.slice(1);
            }
        }
    }
    return null;
}

// Получить или обновить профиль человека в Neon PostgreSQL
async function touchUserMemory(personKey, fallbackName = '') {
    if (!personKey) return null;
    try {
        if (!(await ensureMemoryTables())) return null;
        const cleanFallback = String(fallbackName || '').trim().slice(0, 100);
        const res = await db().query(
            `INSERT INTO kaguya_users (person_key, push_name, msg_count, updated_at)
             VALUES ($1, $2, 1, NOW())
             ON CONFLICT (person_key) DO UPDATE SET
               push_name = CASE
                 WHEN EXCLUDED.push_name <> '' THEN EXCLUDED.push_name
                 ELSE kaguya_users.push_name
               END,
               msg_count = kaguya_users.msg_count + 1,
               updated_at = NOW()
             RETURNING *`,
            [personKey, cleanFallback]
        );
        return res.rows[0] || null;
    } catch (err) {
        console.error('[memory] ошибка touchUserMemory:', err.message);
        return null;
    }
}

async function getUserMemory(personKey) {
    if (!personKey) return null;
    try {
        if (!(await ensureMemoryTables())) return null;
        const res = await db().query('SELECT * FROM kaguya_users WHERE person_key = $1', [personKey]);
        return res.rows[0] || null;
    } catch (err) {
        console.error('[memory] ошибка getUserMemory:', err.message);
        return null;
    }
}

async function setUserName(personKey, customName, pushName = '') {
    if (!personKey || !customName) return null;
    try {
        if (!(await ensureMemoryTables())) return null;
        const clean = String(customName).trim().slice(0, 50);
        const res = await db().query(
            `INSERT INTO kaguya_users (person_key, custom_name, push_name, updated_at)
             VALUES ($1, $2, $3, NOW())
             ON CONFLICT (person_key) DO UPDATE SET
               custom_name = EXCLUDED.custom_name,
               push_name = CASE
                 WHEN EXCLUDED.push_name <> '' THEN EXCLUDED.push_name
                 ELSE kaguya_users.push_name
               END,
               updated_at = NOW()
             RETURNING *`,
            [personKey, clean, String(pushName || '').trim().slice(0, 100)]
        );
        return res.rows[0] || null;
    } catch (err) {
        console.error('[memory] ошибка setUserName:', err.message);
        return null;
    }
}

async function addUserFact(personKey, factText, pushName = '') {
    if (!personKey || !factText) return false;
    try {
        if (!(await ensureMemoryTables())) return false;
        const cleanFact = String(factText).trim().slice(0, 200);
        if (!cleanFact) return false;

        await touchUserMemory(personKey, pushName);
        await db().query(
            `UPDATE kaguya_users
             SET facts = (
               SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb)
               FROM (
                 SELECT elem FROM jsonb_array_elements(COALESCE(facts, '[]'::jsonb)) elem
                 UNION ALL
                 SELECT to_jsonb($2::text)
                 LIMIT 15
               ) sub
             ),
             updated_at = NOW()
             WHERE person_key = $1`,
            [personKey, cleanFact]
        );
        return true;
    } catch (err) {
        console.error('[memory] ошибка addUserFact:', err.message);
        return false;
    }
}

async function clearUserMemory(personKey) {
    if (!personKey) return false;
    try {
        if (!(await ensureMemoryTables())) return false;
        await db().query(
            `UPDATE kaguya_users
             SET custom_name = NULL, facts = '[]'::jsonb, updated_at = NOW()
             WHERE person_key = $1`,
            [personKey]
        );
        return true;
    } catch (err) {
        console.error('[memory] ошибка clearUserMemory:', err.message);
        return false;
    }
}

async function findUserByName(nameQuery) {
    const q = String(nameQuery || '').trim().toLowerCase();
    if (!q) return null;
    try {
        if (!(await ensureMemoryTables())) return null;
        const res = await db().query(
            `SELECT * FROM kaguya_users
             WHERE LOWER(COALESCE(custom_name, '')) LIKE $1
                OR LOWER(COALESCE(push_name, '')) LIKE $1
             ORDER BY updated_at DESC
             LIMIT 1`,
            [`%${q}%`]
        );
        return res.rows[0] || null;
    } catch (err) {
        console.error('[memory] ошибка findUserByName:', err.message);
        return null;
    }
}

async function saveChatTurn(chatJid, senderKey, senderName, role, content) {
    if (!chatJid || !content) return;
    try {
        if (!(await ensureMemoryTables())) return;
        const cleanContent = String(content).trim().slice(0, 2000);
        if (!cleanContent) return;

        await db().query(
            `INSERT INTO kaguya_history (chat_jid, sender_key, sender_name, role, content)
             VALUES ($1, $2, $3, $4, $5)`,
            [chatJid, senderKey || null, String(senderName || 'Участник').slice(0, 100), role, cleanContent]
        );

        // Чистим старые записи старше последних 120 сообщений на чат, чтобы база Neon оставалась лёгкой
        await db().query(
            `DELETE FROM kaguya_history
             WHERE chat_jid = $1
               AND id NOT IN (
                 SELECT id FROM kaguya_history
                 WHERE chat_jid = $1
                 ORDER BY id DESC
                 LIMIT 120
               )`,
            [chatJid]
        );
    } catch (err) {
        console.error('[memory] ошибка saveChatTurn:', err.message);
    }
}

async function getChatHistory(chatJid, limit = 16) {
    if (!chatJid) return [];
    try {
        if (!(await ensureMemoryTables())) return [];
        const res = await db().query(
            `SELECT sender_key, sender_name, role, content, created_at
             FROM kaguya_history
             WHERE chat_jid = $1
             ORDER BY id DESC
             LIMIT $2`,
            [chatJid, limit]
        );
        return res.rows.reverse();
    } catch (err) {
        console.error('[memory] ошибка getChatHistory:', err.message);
        return [];
    }
}

module.exports = {
    ensureMemoryTables,
    extractDeclaredName,
    touchUserMemory,
    getUserMemory,
    setUserName,
    addUserFact,
    clearUserMemory,
    findUserByName,
    saveChatTurn,
    getChatHistory
};
