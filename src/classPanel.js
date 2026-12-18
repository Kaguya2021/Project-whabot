const fs = require('fs');
const path = require('path');
const config = require('./config');
const { studentsBirthdays } = require('./people');
const {
    scheduleData,
    getKgDate,
    getCurrentDayKey,
    getCurrentTimeString
} = require('./schedule');
const { getState } = require('./postgresAuth');
const { CLASS_PAIRS, isUmarName, samePair } = require('./pairs');

const HTML_PATH = path.join(__dirname, '..', 'public', 'index.html');
const DEFAULT_PASSWORD = (process.env.PANEL_PASSWORD || '9VCLASS26').trim();

function json(res, code, data) {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(data));
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let raw = '';
        req.on('data', (c) => {
            raw += c;
            if (raw.length > 50000) {
                reject(new Error('Слишком большой запрос'));
                req.destroy();
            }
        });
        req.on('end', () => {
            try {
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                reject(new Error('Неверный JSON'));
            }
        });
        req.on('error', reject);
    });
}

function enrichBirthdays() {
    const now = getKgDate();
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const year = now.getUTCFullYear();

    return studentsBirthdays.map((st, idx) => {
        const [dd, mm] = st.date.split('.').map(Number);
        let target = Date.UTC(year, mm - 1, dd);
        if (target < todayUtc) target = Date.UTC(year + 1, mm - 1, dd);
        const daysLeft = Math.round((target - todayUtc) / 86400000);
        return {
            id: idx + 1,
            fullName: st.fullName,
            name: st.name,
            gender: st.gender,
            date: st.date,
            month: mm,
            day: dd,
            daysLeft
        };
    });
}

function formatUptime(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    if (days > 0) return `${days}д ${hours}ч ${mins}м`;
    if (hours > 0) return `${hours}ч ${mins}м`;
    return `${mins}м ${totalSec % 60}с`;
}

function daysSince(iso) {
    const ms = Date.now() - new Date(iso).getTime();
    return Math.max(0, Math.floor(ms / 86400000));
}

function buildCanonPairsList() {
    return CLASS_PAIRS.map((p) => ({
        a: p.a,
        b: p.b,
        type: p.royal ? 'royal' : 'canon',
        royal: Boolean(p.royal),
        canon: true,
        title: p.title || 'Официальная пара',
        days: null
    }));
}

async function loadLiveDbStats() {
    const canonPairs = buildCanonPairsList();
    const result = { pairs: [...canonPairs], topActive: [], dbAvailable: false };
    if (!config.databaseUrl) return result;

    try {
        const [relRaw, grpRaw] = await Promise.all([
            getState(config.databaseUrl, 'relations').catch(() => null),
            getState(config.databaseUrl, 'group_stats').catch(() => null)
        ]);
        result.dbAvailable = true;

        if (relRaw) {
            const relState = JSON.parse(relRaw);
            const profiles = relState.profiles || {};
            const rels = relState.rels || {};
            const dbPairs = Object.entries(rels)
                .filter(([, r]) => r && r.type !== 'friend')
                .map(([id, r]) => {
                    const [a, b] = id.split('|');
                    return {
                        a: (profiles[a] && profiles[a].name) || 'Участник',
                        b: (profiles[b] && profiles[b].name) || 'Участник',
                        type: r.type,
                        since: r.since,
                        days: daysSince(r.since)
                    };
                })
                .filter(p => !isUmarName(p.a) && !isUmarName(p.b))
                .filter(p => !CLASS_PAIRS.some(cp => samePair(cp.a, cp.b, p.a, p.b)))
                .sort((x, y) => y.days - x.days)
                .slice(0, 30);
            result.pairs = [...canonPairs, ...dbPairs];
        }

        if (grpRaw) {
            const grpState = JSON.parse(grpRaw);
            const groups = grpState.groups || {};
            const merged = new Map();
            for (const g of Object.values(groups)) {
                for (const [key, u] of Object.entries(g || {})) {
                    if (!u || !u.messages) continue;
                    const prev = merged.get(key);
                    if (!prev || (u.xp || 0) > (prev.xp || 0)) {
                        merged.set(key, {
                            name: u.name || 'Участник',
                            messages: u.messages || 0,
                            xp: u.xp || 0,
                            duelWins: u.duelWins || 0,
                            duelLosses: u.duelLosses || 0
                        });
                    }
                }
            }
            result.topActive = [...merged.values()]
                .sort((a, b) => b.xp - a.xp || b.messages - a.messages)
                .slice(0, 15)
                .map(u => ({
                    ...u,
                    level: Math.floor(Math.sqrt((u.xp || 0) / 25)) + 1
                }));
        }
    } catch (err) {
        console.error('[classPanel] db error:', err.message);
    }

    return result;
}

function createPanelHandler(getStatusInfo = () => ({})) {
    const checkPass = (candidate) => String(candidate || '').trim() === DEFAULT_PASSWORD;

    return async function handler(req, res) {
        try {
            const url = new URL(req.url, 'http://localhost');

            if (url.pathname === '/health') {
                res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
                return res.end('OK');
            }

            if (url.pathname === '/' || url.pathname === '/index.html') {
                const html = fs.readFileSync(HTML_PATH);
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                return res.end(html);
            }

            if (!url.pathname.startsWith('/api/')) {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                return res.end('Not found');
            }

            if (req.method === 'POST' && url.pathname === '/api/panel/auth') {
                const body = await readBody(req);
                if (!checkPass(body.password)) {
                    return json(res, 401, { ok: false, error: 'Неверный пароль' });
                }
                return json(res, 200, { ok: true });
            }

            if (!checkPass(req.headers['x-pass'])) {
                return json(res, 401, { error: 'Требуется пароль доступа' });
            }

            if (req.method === 'GET' && url.pathname === '/api/panel/data') {
                const students = enrichBirthdays();
                const boys = students.filter(s => s.gender === 'm').length;
                const girls = students.filter(s => s.gender === 'f').length;
                const status = getStatusInfo() || {};
                const dbStats = await loadLiveDbStats();

                return json(res, 200, {
                    classInfo: {
                        name: config.className || '9-В класс',
                        school: config.schoolName || '№104 ЖББ мектеби',
                        year: '2025/2026',
                        totalStudents: students.length,
                        boys,
                        girls,
                        breakMinutes: 5,
                        endTime: '12:25'
                    },
                    time: {
                        now: getCurrentTimeString(),
                        dayKey: getCurrentDayKey(),
                        iso: getKgDate().toISOString()
                    },
                    bot: {
                        name: 'Kaguya 3.0',
                        connected: Boolean(status.connected),
                        uptime: status.startedAt ? formatUptime(Date.now() - status.startedAt) : '—',
                        groupsCount: Number(status.groupsCount) || 0,
                        aiModel: config.aiModel || 'gemini-2.5-flash'
                    },
                    schedule: scheduleData,
                    students,
                    pairs: dbStats.pairs,
                    topActive: dbStats.topActive,
                    dbAvailable: dbStats.dbAvailable
                });
            }

            return json(res, 404, { error: 'Маршрут не найден' });
        } catch (err) {
            console.error('[classPanel]', err.message);
            return json(res, 500, { error: err.message || 'Ошибка сервера' });
        }
    };
}

module.exports = { createPanelHandler };
