const studentsBirthdays = [
    { fullName: 'Адылбекова Адинай', name: 'Адинай', dat: 'Адинай', gen: 'Адинай', gender: 'f', date: '30.05' },
    { fullName: 'Айтыкеева Гулсун', name: 'Гулсун', dat: 'Гулсун', gen: 'Гулсун', gender: 'f', date: '01.03' },
    { fullName: 'Ашымов Али', name: 'Али', dat: 'Али', gen: 'Али', gender: 'm', date: '17.08' },
    { fullName: 'Багышбаев Динислам', name: 'Динислам', dat: 'Динисламу', gen: 'Динислама', gender: 'm', date: '17.09' },
    { fullName: 'Баратов Эмир', name: 'Эмир', dat: 'Эмиру', gen: 'Эмира', gender: 'm', date: '11.09' },
    { fullName: 'Бахтиярова Амина', name: 'Амина', dat: 'Амине', gen: 'Амину', gender: 'f', date: '24.12' },
    { fullName: 'Беков Бэйэл', name: 'Бэйэл', dat: 'Бэйэлу', gen: 'Бэйэла', gender: 'm', date: '23.12' },
    { fullName: 'Бектемирова Сауле', name: 'Сауле', dat: 'Сауле', gen: 'Сауле', gender: 'f', date: '06.12' },
    { fullName: 'Бектенов Баяман', name: 'Баяман', dat: 'Баяману', gen: 'Баямана', gender: 'm', date: '23.07' },
    { fullName: 'Джумабаев Нурэл', name: 'Нурэл', dat: 'Нурэлу', gen: 'Нурэла', gender: 'm', date: '29.12' },
    { fullName: 'Дуйшобаева Элина', name: 'Элина', dat: 'Элине', gen: 'Элину', gender: 'f', date: '07.11' },
    { fullName: 'Жакыпов Ибрахим', name: 'Ибрахим', dat: 'Ибрахиму', gen: 'Ибрахима', gender: 'm', date: '02.10' },
    { fullName: 'Жолчубеков Байел', name: 'Байел', dat: 'Байелу', gen: 'Байела', gender: 'm', date: '06.08' },
    { fullName: 'Жумаматова Саида', name: 'Саида', dat: 'Саиде', gen: 'Саиду', gender: 'f', date: '18.02' },
    { fullName: 'Жусупова Альбина', name: 'Альбина', dat: 'Альбине', gen: 'Альбину', gender: 'f', date: '26.08' },
    { fullName: 'Калыбеков Барсбек', name: 'Барсбек', dat: 'Барсбеку', gen: 'Барсбека', gender: 'm', date: '04.11' },
    { fullName: 'Койчубекова Жаныл', name: 'Жаныл', dat: 'Жаныл', gen: 'Жаныл', gender: 'f', date: '06.01' },
    { fullName: 'Кыдырбекова Айбийке', name: 'Айбийке', dat: 'Айбийке', gen: 'Айбийке', gender: 'f', date: '09.11' },
    { fullName: 'Максатбекова Надиха', name: 'Надиха', dat: 'Надихе', gen: 'Надиху', gender: 'f', date: '15.01' },
    { fullName: 'Мамадияров Элдос', name: 'Элдос', dat: 'Элдосу', gen: 'Элдоса', gender: 'm', date: '17.05' },
    { fullName: 'Мамажанов Руслан', name: 'Руслан', dat: 'Руслану', gen: 'Руслана', gender: 'm', date: '23.08' },
    { fullName: 'Мирланбеков Куттубек', name: 'Куттубек', dat: 'Куттубеку', gen: 'Куттубека', gender: 'm', date: '26.07' },
    { fullName: 'Мунайбасова Сезим', name: 'Сезим', dat: 'Сезим', gen: 'Сезим', gender: 'f', date: '01.09' },
    { fullName: 'Нурбекова Феруза', name: 'Феруза', dat: 'Ферузе', gen: 'Ферузу', gender: 'f', date: '12.09' },
    { fullName: 'Сазанова Айдана', name: 'Айдана', dat: 'Айдане', gen: 'Айдану', gender: 'f', date: '18.01' },
    { fullName: 'Суеркулова Раяна', name: 'Раяна', dat: 'Раяне', gen: 'Раяну', gender: 'f', date: '06.08' },
    { fullName: 'Табылдыев Нурислам', name: 'Нурислам', dat: 'Нурисламу', gen: 'Нурислама', gender: 'm', date: '17.05' },
    { fullName: 'Таласова Айдеми', name: 'Айдеми', dat: 'Айдеми', gen: 'Айдеми', gender: 'f', date: '15.04' },
    { fullName: 'Тилеков Нурэл', name: 'Нурэл', dat: 'Нурэлу', gen: 'Нурэла', gender: 'm', date: '18.03' },
    { fullName: 'Уланбекова Амина', name: 'Амина', dat: 'Амине', gen: 'Амину', gender: 'f', date: '01.01' },
    { fullName: 'Умотбекова Айзирек', name: 'Айзирек', dat: 'Айзирек', gen: 'Айзирек', gender: 'f', date: '07.08' },
    { fullName: 'Чолпонбаев Чынгыз', name: 'Чынгыз', dat: 'Чынгызу', gen: 'Чынгыза', gender: 'm', date: '30.09' },
    { fullName: 'Шайлообеков Умар', name: 'Умар', dat: 'Умару', gen: 'Умара', gender: 'm', date: '23.09' },
    { fullName: 'Эркинов Нурислам', name: 'Нурислам', dat: 'Нурисламу', gen: 'Нурислама', gender: 'm', date: '07.09' }
];

function getPeopleList() {
    let response = `👥 9-В класс\n№104 ЖББ мектеби\n\n`;
    studentsBirthdays.forEach((st, index) => {
        response += `${index + 1}. ${st.fullName}\n`;
    });
    return response.trim();
}

// Список дней рождения: «1. Фамилия Имя-ДД.ММ»
function getBirthdayList() {
    return studentsBirthdays
        .map((st, index) => `${index + 1}. ${st.fullName}-${st.date}`)
        .join('\n');
}

function getUpcomingBirthdays(count = 3) {
    const now = new Date(Date.now() + 6 * 3600000);
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const year = now.getUTCFullYear();

    const list = studentsBirthdays.map((st) => {
        const [dd, mm] = st.date.split('.').map(Number);
        let target = Date.UTC(year, mm - 1, dd);
        if (target < todayUtc) target = Date.UTC(year + 1, mm - 1, dd);
        const daysLeft = Math.round((target - todayUtc) / 86400000);
        return { ...st, daysLeft };
    }).sort((a, b) => a.daysLeft - b.daysLeft);

    const top = list.slice(0, count);
    const lines = ['🎂 *Ближайшие дни рождения 9-В:*', ''];
    for (const st of top) {
        const label = st.daysLeft === 0
            ? '🎉 *СЕГОДНЯ!*'
            : st.daysLeft === 1
                ? '🔥 *завтра*'
                : `через *${st.daysLeft} дн.*`;
        lines.push(`• *${st.fullName}* (${st.date}) — ${label}`);
    }
    return lines.join('\n');
}

function buildBirthdayMessages(person) {
    return [
        `🎉 ${person.name}, с днём рождения! Желаем море позитива, океан счастья и ярких моментов. Пусть всё задуманное обязательно сбудется! ✨`,
        `💬 Ребята, давайте все вместе поздравим ${person.dat}!)`
    ];
}

// Приоритет: полное ФИО -> имя -> фамилия -> имя с начала -> подстрока (от 3 букв)
function findStudent(query) {
    const q = String(query || '').toLowerCase().trim();
    if (q.length < 2) return null;

    const lower = studentsBirthdays.map(st => ({
        st,
        full: st.fullName.toLowerCase(),
        name: st.name.toLowerCase(),
        surname: st.fullName.toLowerCase().split(' ')[0]
    }));

    return (
        lower.find(x => x.full === q) ||
        lower.find(x => x.name === q) ||
        lower.find(x => x.surname === q) ||
        lower.find(x => x.name.startsWith(q)) ||
        (q.length >= 3 ? lower.find(x => x.full.includes(q)) : undefined)
    )?.st || null;
}

function getBirthdayGreeting(query) {
    const found = findStudent(query);
    return found ? buildBirthdayMessages(found) : null;
}

function checkBirthdayByDate(dateStr) {
    return studentsBirthdays.filter(st => st.date === dateStr);
}

module.exports = {
    getPeopleList,
    getBirthdayList,
    getUpcomingBirthdays,
    getBirthdayGreeting,
    buildBirthdayMessages,
    checkBirthdayByDate,
    studentsBirthdays
};
