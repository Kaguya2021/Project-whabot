// Единая база номеров телефона -> имя (в именительном падеже) + сохранение в PostgreSQL.
// Решает проблему путаницы имён (Жаныл / Эмир / Умар) и позволяет добавлять номера прямо из чата.

const DEFAULT_PHONE_BOOK = {
    '700214091': 'Умар',
    '556214091': 'Умар',
    '501758481': 'Жаныл',
    '700458926': 'Эмир',
    '707664465': 'Феруза',
    '707398640': 'Барсбек',
    '500102767': 'Айбике',
    '555881285': 'Айдана',
    '507901211': 'Айдеми',
    '708837769': 'Айзирек',
    '995809058': 'Баяман',
    '707360912': 'Гулсун',
    '702785656': 'Динислам',
    '500690001': 'Куту',
    '702367712': 'Надиха',
    '503070911': 'Нурислам',
    '500475118': 'Байел',
    '226035271': 'Байел',
    '707329247': 'Раяна',
    '703232059': 'Сауле',
    '224240139': 'Сезим',
    '755854855': 'Тилеков',
    '999854855': 'Тилеков',
    '708110826': 'Альбина',
    '508502012': 'Элина',
    '507086408': 'Амина',
    '504257960': 'Амина',
    '702110530': 'Адинай',
    '709717643': 'Саида',
    '509123247': 'Чынгыз'
};

// Динамически добавленные номера (загружаются из PostgreSQL bot_state -> 'phone_book')
let dynamicPhoneBook = {};
let storeAdapter = null;

// Приводит +996 700 214 091, 0700214091, 996700214091@s.whatsapp.net -> 700214091
function normalizePhone(raw) {
    if (!raw) return '';
    let digits = String(raw).split('@')[0].split(':')[0].replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('996') && digits.length === 12) {
        digits = digits.slice(3);
    } else if (digits.startsWith('0') && digits.length === 10) {
        digits = digits.slice(1);
    } else if (digits.length > 9 && digits.startsWith('996')) {
        digits = digits.slice(-9);
    }
    return digits;
}

// Извлекаем реальный номер только из номерных JID (@s.whatsapp.net / @c.us).
// @lid — внутренний ID WhatsApp, цифры в нём НЕ являются номером телефона.
function phoneFromJid(jid) {
    if (typeof jid !== 'string') return null;
    const [user, server] = jid.split('@');
    if (server && server !== 's.whatsapp.net' && server !== 'c.us') return null;
    const norm = normalizePhone(user);
    return norm.length >= 9 ? norm : null;
}

async function initPhoneBook(store) {
    storeAdapter = store || null;
    if (!storeAdapter || typeof storeAdapter.load !== 'function') return;
    try {
        const raw = await storeAdapter.load();
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                const cleaned = {};
                for (const [k, v] of Object.entries(parsed)) {
                    const norm = normalizePhone(k);
                    if (norm && typeof v === 'string' && v.trim()) {
                        cleaned[norm] = v.trim();
                    }
                }
                dynamicPhoneBook = cleaned;
            }
        }
    } catch (err) {
        console.error('[phonebook] ошибка загрузки базы номеров:', err.message);
    }
}

async function persistPhoneBook() {
    if (!storeAdapter || typeof storeAdapter.save !== 'function') return;
    try {
        await storeAdapter.save(JSON.stringify(dynamicPhoneBook));
    } catch (err) {
        console.error('[phonebook] ошибка сохранения базы номеров:', err.message);
    }
}

function getAllPhones() {
    return { ...DEFAULT_PHONE_BOOK, ...dynamicPhoneBook };
}

function getNameByPhone(rawPhone) {
    const norm = normalizePhone(rawPhone);
    if (!norm) return null;
    if (Object.hasOwn(dynamicPhoneBook, norm)) return dynamicPhoneBook[norm];
    if (Object.hasOwn(DEFAULT_PHONE_BOOK, norm)) return DEFAULT_PHONE_BOOK[norm];
    if (norm.length > 9) {
        const tail = norm.slice(-9);
        if (Object.hasOwn(dynamicPhoneBook, tail)) return dynamicPhoneBook[tail];
        if (Object.hasOwn(DEFAULT_PHONE_BOOK, tail)) return DEFAULT_PHONE_BOOK[tail];
    }
    return null;
}

function getNameByJids(jids) {
    const list = Array.isArray(jids) ? jids : [jids];
    for (const jid of list) {
        const phone = phoneFromJid(jid);
        if (phone) {
            const name = getNameByPhone(phone);
            if (name) return name;
        }
    }
    return null;
}

function getPhoneFromJids(jids) {
    const list = Array.isArray(jids) ? jids : [jids];
    for (const jid of list) {
        const phone = phoneFromJid(jid);
        if (phone) return phone;
    }
    return '';
}

async function savePhoneEntry(rawPhone, rawName) {
    const phone = normalizePhone(rawPhone);
    const name = String(rawName || '').trim().slice(0, 40);
    if (!phone || phone.length < 7 || !name) return null;

    const formattedName = name.charAt(0).toUpperCase() + name.slice(1);
    dynamicPhoneBook[phone] = formattedName;
    await persistPhoneBook();
    return { phone, name: formattedName };
}

async function removePhoneEntry(rawPhone) {
    const phone = normalizePhone(rawPhone);
    if (!phone || !Object.hasOwn(dynamicPhoneBook, phone)) return false;
    delete dynamicPhoneBook[phone];
    await persistPhoneBook();
    return true;
}

// Склонение имени из именительного в винительный падеж для RP-команд (Умар -> Умара, Феруза -> Ферузу)
const ACCUSATIVE_OVERRIDES = {
    'Жаныл': 'Жаныл',
    'Айбике': 'Айбике',
    'Айбийке': 'Айбийке',
    'Айдеми': 'Айдеми',
    'Айзирек': 'Айзирек',
    'Гулсун': 'Гулсун',
    'Куту': 'Куту',
    'Сауле': 'Сауле',
    'Сезим': 'Сезим',
    'Адинай': 'Адинай'
};

function toAccusative(nomName) {
    const clean = String(nomName || '').trim();
    if (!clean) return 'участника';
    if (Object.hasOwn(ACCUSATIVE_OVERRIDES, clean)) return ACCUSATIVE_OVERRIDES[clean];

    // Женские имена на -а / -я -> -у / -ю
    if (/а$/i.test(clean)) return clean.slice(0, -1) + 'у';
    if (/я$/i.test(clean)) return clean.slice(0, -1) + 'ю';
    // Мужские имена на согласную -> +а (Умар -> Умара, Эмир -> Эмира, Байел -> Байела)
    if (/[бвгджзйклмнпрстфхцчшщ]$/i.test(clean)) return clean + 'а';
    // Мужские на -й -> -я
    if (/й$/i.test(clean)) return clean.slice(0, -1) + 'я';
    return clean;
}

function formatPhoneBook() {
    const all = getAllPhones();
    const entries = Object.entries(all);
    if (!entries.length) return '📒 База номеров пока пустая.';

    const lines = [`📒 *База номеров (${entries.length}):*`, ''];
    entries.forEach(([phone, name], idx) => {
        const mark = Object.hasOwn(dynamicPhoneBook, phone) ? ' 🆕' : '';
        lines.push(`${idx + 1}. *${name}* — \`${phone}\`${mark}`);
    });
    lines.push('\n➕ Добавить/изменить: `/номер 700214091 Умар`');
    return lines.join('\n');
}

module.exports = {
    DEFAULT_PHONE_BOOK,
    normalizePhone,
    phoneFromJid,
    initPhoneBook,
    getAllPhones,
    getNameByPhone,
    getNameByJids,
    getPhoneFromJids,
    savePhoneEntry,
    removePhoneEntry,
    toAccusative,
    formatPhoneBook
};
