// Единый список официальных пар класса 9-В (источник истины для /шип, /свадьба, /пары и сайта).

const CLASS_PAIRS = [
    { a: 'Эмир', b: 'Жаныл', royal: true, title: 'Король и Королева' },
    { a: 'Сауле', b: 'Байел', royal: false },
    { a: 'Байел', b: 'Сезим', royal: false },
    { a: 'Альбина', b: 'Динислам', royal: false },
    { a: 'Куттубек', b: 'Адинай', royal: false },
    { a: 'Барсбек', b: 'Айбийке', royal: false },
    { a: 'Нурэл', b: 'Раяна', royal: false },
    { a: 'Нурислам', b: 'Айдана', royal: false }
];

const PERSON_ALIASES = {
    'эмир': ['эмир', 'э', 'баратов эмир', 'баратов', 'жмир'],
    'жаныл': ['жаныл', 'ж', 'койчубекова жаныл', 'койчубекова'],
    'сауле': ['сауле', 'бектемирова сауле', 'бектемирова'],
    'байел': ['байел', 'бэйэл', 'жолчубеков байел', 'беков бэйэл', 'жолчубеков', 'беков'],
    'сезим': ['сезим', 'мунайбасова сезим', 'мунайбасова'],
    'альбина': ['альбина', 'жусупова альбина', 'жусупова'],
    'динислам': ['динислам', 'багышбаев динислам', 'багышбаев'],
    'куттубек': ['куттубек', 'куту', 'мирланбеков куттубек', 'мирланбеков'],
    'адинай': ['адинай', 'адылбекова адинай', 'адылбекова'],
    'барсбек': ['барсбек', 'калыбеков барсбек', 'калыбеков'],
    'айбийке': ['айбийке', 'айбике', 'кыдырбекова айбийке', 'кыдырбекова'],
    'нурэл': ['нурэл', 'джумабаев нурэл', 'тилеков нурэл', 'джумабаев', 'тилеков'],
    'раяна': ['раяна', 'суеркулова раяна', 'суеркулова'],
    'нурислам': ['нурислам', 'табылдыев нурислам', 'эркинов нурислам', 'табылдыев', 'эркинов'],
    'айдана': ['айдана', 'сазанова айдана', 'сазанова']
};

function normalizeName(raw) {
    return String(raw || '')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function isUmarName(raw) {
    const n = normalizeName(raw);
    if (!n) return false;
    return n === 'умар' || n === 'шайлообеков умар' || n === 'шайлообеков' || n.split(' ').includes('умар');
}

function matchesPerson(raw, canonicalName) {
    const n = normalizeName(raw);
    if (!n) return false;
    const key = normalizeName(canonicalName);
    const aliases = PERSON_ALIASES[key] || [key];
    return aliases.includes(n);
}

function findCanonPair(nameA, nameB) {
    for (const pair of CLASS_PAIRS) {
        const direct = matchesPerson(nameA, pair.a) && matchesPerson(nameB, pair.b);
        const reverse = matchesPerson(nameA, pair.b) && matchesPerson(nameB, pair.a);
        if (direct || reverse) return pair;
    }
    return null;
}

function samePair(a1, b1, a2, b2) {
    const n1 = normalizeName(a1);
    const n2 = normalizeName(b1);
    const m1 = normalizeName(a2);
    const m2 = normalizeName(b2);
    if (!n1 || !n2 || !m1 || !m2) return false;
    if ((n1 === m1 && n2 === m2) || (n1 === m2 && n2 === m1)) return true;
    const c1 = findCanonPair(a1, b1);
    const c2 = findCanonPair(a2, b2);
    return Boolean(c1 && c2 && c1 === c2);
}

module.exports = {
    CLASS_PAIRS,
    normalizeName,
    isUmarName,
    findCanonPair,
    samePair
};
