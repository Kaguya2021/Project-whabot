const {
    phoneFromJid,
    getNameByJids,
    getPhoneFromJids,
    toAccusative
} = require('./phonebook');

const rpActions = {
    'обнять': 'крепко обнял(-а)',
    'поцеловать': 'нежно поцеловал(-а)',
    'ударить': 'дал(-а) шутливый подзатыльник',
    'погладить': 'погладил(-а) по голове',
    'пнуть': 'легко пнул(-а)',
    'успокоить': 'успокоил(-а) и поддержал(-а)',
    'слить': 'эпично слил(-а)'
};

// Дополнительные действия. {acc} — кого, {dat} — кому, {ins} — с кем (имя склоняется само).
Object.assign(rpActions, {
    'обнять дружески': 'по-дружески обнял(-а) {acc}',
    'кусь': 'легонько укусил(-а) {acc}',
    'хрусь': 'схрумкал(-а) {acc}',
    'пощекотать': 'пощекотал(-а) {acc}',
    'погладить по голове': 'погладил(-а) {acc} по голове',
    'подмигнуть': 'подмигнул(-а) {dat}',
    'флиртовать': 'зафлиртовал(-а) с {ins}',
    'прижать': 'крепко прижал(-а) к себе {acc}',
    'шлеп': 'шлёпнул(-а) {acc}',
    'щелбан': 'дал(-а) щелбан {dat}',
    'подзатыльник': 'отвесил(-а) подзатыльник {dat}',
    'пощечина': 'дал(-а) пощёчину {dat}',
    'толкнуть': 'толкнул(-а) {acc}',
    'швырнуть': 'швырнул(-а) {acc}',
    'вмазать': 'вмазал(-а) {dat}',
    'втащить': 'втащил(-а) {dat}',
    'заехать': 'с размаху заехал(-а) {dat}',
    'пожать руку': 'пожал(-а) руку {dat}',
    'похлопать': 'похлопал(-а) {acc} по плечу',
    'дать пять': 'дал(-а) пять {dat}',
    'поклониться': 'низко поклонился(-ась) {dat}',
    'помахать': 'помахал(-а) {dat}',
    'кивнуть': 'кивнул(-а) {dat}',
    'показать язык': 'показал(-а) язык {dat}',
    'подбодрить': 'подбодрил(-а) {acc}',
    'аплодировать': 'зааплодировал(-а) {dat}',
    // Романтические RP-действия
    'взять за руку': 'нежно взял(-а) за руку {acc}',
    'подарить цветы': 'подарил(-а) шикарный букет цветов {dat}',
    'подарить розу': 'подарил(-а) алую розу {dat}',
    'признаться': 'искренне признался(-лась) в любви {dat}',
    'шепнуть на ушко': 'нежно шепнул(-а) на ушко {dat}',
    'укрыть пледом': 'заботливо укрыл(-а) пледом {acc}',
    'поцеловать в щёчку': 'мило поцеловал(-а) в щёчку {acc}',
    'поцеловать в лоб': 'нежно поцеловал(-а) в лоб {acc}',
    'сделать комплимент': 'сделал(-а) красивый комплимент {dat}',
    'встать на колено': 'встал(-а) на одно колено перед {ins}',
    'подарить кольцо': 'торжественно надел(-а) кольцо {dat}',
    'пригласить на танец': 'пригласил(-а) на медленный танец {acc}'
});

// Ники — только ТОЧНОЕ совпадение целого слова из имени в WhatsApp (в именительном падеже).
const nicknameMap = {
    'мбанк': 'Эмир', 'mbank': 'Эмир',
    'палчик': 'Байел',
    'барсик': 'Барсбек', 'barsik': 'Барсбек', 'b@rsbek': 'Барсбек', 'барсбек': 'Барсбек',
    'feruza': 'Феруза', 'феруза': 'Феруза',
    'байел': 'Байел',
    'надиха': 'Надиха', 'надих': 'Надиха',
    'адинай': 'Адинай', 'adinai': 'Адинай',
    'эмир': 'Эмир',
    'жаныл': 'Жаныл',
    'умар': 'Умар',
    'айбике': 'Айбике', 'айбийке': 'Айбике',
    'айдана': 'Айдана',
    'айзирек': 'Айзирек', 'айзерек': 'Айзирек',
    'сауле': 'Сауле',
    'сезим': 'Сезим',
    'чынгыз': 'Чынгыз',
    'раяна': 'Раяна'
};

function nameByJid(jid) {
    return getNameByJids([jid]);
}

function declineRawPushName(rawName) {
    const firstWord = String(rawName || '').replace(/[^a-zA-Zа-яА-ЯёЁ0-9\s]/g, ' ').trim().split(/\s+/)[0];
    if (!firstWord) return null;
    if (/[ая]$/i.test(firstWord)) {
        return firstWord.replace(/[ая]$/i, m => (m.toLowerCase() === 'а' ? 'у' : 'ю'));
    }
    return firstWord;
}

/**
 * target = { jids: string[], pushName: string }
 * 1) по номеру из единой базы phonebook.js  2) по нику (целое слово)  3) по имени из WhatsApp  4) 'участника'
 */
function resolveTargetName(target = {}) {
    const jids = Array.isArray(target.jids) ? target.jids : [];
    const byPhone = getNameByJids(jids);
    if (byPhone) return toAccusative(byPhone);

    const pushName = String(target.pushName || '');
    const tokens = pushName.toLowerCase().split(/[^\p{L}\p{N}@]+/u).filter(Boolean);
    for (const token of tokens) {
        if (Object.hasOwn(nicknameMap, token)) return toAccusative(nicknameMap[token]);
    }

    return declineRawPushName(pushName) || 'участника';
}

const indeclinable = new Set(['куту', 'kaguya', 'жаныл', 'айбике', 'айбийке', 'айдеми', 'айзирек', 'гулсун', 'сауле', 'сезим', 'адинай']);

function inflect(accName, kase) {
    if (!accName || kase === 'acc') return accName;
    if (indeclinable.has(accName.toLowerCase())) return accName;

    const last = accName.slice(-1).toLowerCase();
    const stem = accName.slice(0, -1);

    if (last === 'у') return stem + (kase === 'dat' ? 'е' : 'ой');   // Ферузу -> Ферузе / Ферузой
    if (last === 'ю') {
        if (kase === 'dat') return /и$/i.test(stem) ? stem + 'и' : stem + 'е';
        return stem + 'ей';
    }
    if (last === 'а') {                                               // Умара -> Умару / Умаром
        if (kase === 'dat') return stem + 'у';
        return /(ов|ев|ин)$/i.test(stem) ? stem + 'ым' : stem + 'ом';
    }
    return accName;
}

function buildAction(actionText, targetName) {
    if (!/\{(acc|dat|ins)\}/.test(actionText)) {
        return `${actionText} *${targetName}*`;
    }
    return actionText.replace(/\{(acc|dat|ins)\}/g, (_, kase) => `*${inflect(targetName, kase)}*`);
}

// Кто написал команду (именительный падеж): по номеру -> по нику -> по имени из WhatsApp -> 'Kaguya'
function resolveActorName(actor = {}) {
    const jids = Array.isArray(actor.jids) ? actor.jids : [];
    const byPhone = getNameByJids(jids);
    if (byPhone) return byPhone;

    const pushName = String(actor.pushName || '');
    const tokens = pushName.toLowerCase().split(/[^\p{L}\p{N}@]+/u).filter(Boolean);
    for (const token of tokens) {
        if (Object.hasOwn(nicknameMap, token)) return nicknameMap[token];
    }

    const firstWord = pushName.replace(/[^a-zA-Zа-яА-ЯёЁ0-9\s]/g, ' ').trim().split(/\s+/)[0];
    return firstWord || 'Kaguya';
}

function processRp(text, target, actor) {
    const cleanText = String(text || '').trim().toLowerCase();
    if (!Object.hasOwn(rpActions, cleanText)) return null;

    const targetName = resolveTargetName(target);
    const actorName = actor ? resolveActorName(actor) : 'Kaguya';
    return `*${actorName}* ${buildAction(rpActions[cleanText], targetName)}! :)`;
}

// Постоянный ключ человека: нормализованный номер (если известен), иначе JID (@lid).
function personKeyFromJids(jids) {
    const phone = getPhoneFromJids(jids);
    if (phone) return phone;
    const list = Array.isArray(jids) ? jids : [];
    const first = list.find(j => typeof j === 'string' && j.includes('@'));
    return first ? first.replace(/:\d+@/, '@') : null;
}

module.exports = { rpActions, processRp, resolveTargetName, resolveActorName, personKeyFromJids, nameByJid, phoneFromJid };
