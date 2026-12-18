const { studentsBirthdays } = require('./people');
const { findCanonPair, isUmarName } = require('./pairs');

const baranFacts = [
    'Бараны обладают отличной памятью и могут узнавать лица людей и других баранов в течение нескольких лет.',
    'Угол обзора глаз барана составляет от 270 до 320 градусов, что позволяет им видеть происходящее сзади, не поворачивая головы.',
    'Бараны — социальные животные. Если баран остается один, он испытывает сильный стресс.',
    'Зрачки у баранов прямоугольной формы, что дает им лучшее периферийное зрение.',
    'Бараны способны чувствовать эмоциональное состояние друг друга и подстраивать свое поведение.',
    'Шерсть барана состоит из кератина, а ланолин — это жировая смазка, которая защищает шерсть от влаги.',
    'Бараны способны различать геометрические фигуры и цвета.',
    'Лидер в стаде баранов определяется не по силе, а по уверенности движений.',
    'В горах бараны передвигаются по крутым склонам с невероятной грацией.',
    'Температура тела у баранов в среднем составляет около 39 градусов.',
    'Баран — одно из первых животных, прирученных человеком в древности.'
];

const fakeNewsTemplates = [
    'СРОЧНЫЕ НОВОСТИ: {user} официально объявлен главным экспертом по прогулам уроков!',
    'ЭКСТРЕННЫЙ ВЫПУСК: {user} случайно выиграл чемпионат мира по поеданию самс на перемене!',
    'НОВОСТИ ДНЯ: {user} открыл секретный закон физики, позволяющий спать на уроках и всё понимать.',
    'МОЛНИЯ: {user} написал код бота быстрее, чем за одну секунду!',
    'ИНСАЙД: {user} был замечен за взломом главного сервера школы №104 ради лишнего выходного.',
    'НАУЧНЫЙ ПРОРЫВ: {user} создал вечный двигатель, работающий на энергии мобильного интернета.',
    'ГЛАВНАЯ СЕНСАЦИЯ: {user} получил Нобелевскую премию по сну на первой парте.',
    'КОСМИЧЕСКИЕ ВЕСТИ: {user} вышел на связь с инопланетянами через Termux.',
    'ШОКИРУЮЩИЙ ФАКТ: {user} смог выучить все формулы по физике за 5 минут до экзамена.',
    'СРОЧНО В НОМЕР: {user} назначен главнокомандующим класса 9-В.',
    'ВЕСТИ С ПОЛЕЙ: {user} запустил ракету в космос прямо со смартфона POCO X7 Pro.',
    'УТРЕННИЙ ВЕСТНИК: {user} нашел баг в матрице и проспал первый урок легально.',
    'ОБЩЕСТВЕННЫЙ РЕЗОНАНС: {user} запретил домашнее задание на законодательном уровне.',
    'УСПЕХ УСПЕШНЫЙ: {user} сдал сложнейший тест, просто угадав все варианты.',
    'ФИНАЛЬНЫЙ ВЫПУСК: {user} признан легендой школы №104 навсегда!'
];

const kaguyaQuotes = [
    '🔮 Предсказание от госпожи Кагуя: сегодня удача будет на твоей стороне, если не опоздаешь на первый урок :)',
    '⚡ Звёздный совет: забудь про суету, включи любимый трек и устрой себе чилл.',
    '👑 Слово Кагуи — закон: тот, кто сидит в телефоне до 3 ночи, утром страдает на алгебре.',
    '🌸 Мудрость дня: горячий чай и нормальный сон решают 99% школьных проблем.',
    '🌙 Тёмная магия Кагуи: этот день пройдёт легко, зуб даю!',
    '🔥 Вайб дня: сегодня тебя к доске НЕ вызовут (но тетрадь лучше открыть).',
    '🎯 Прогноз 9-В: кто-то сегодня скажет «да я вообще не готовился» и получит 5.',
    '✨ Знак свыше: напиши человеку, о котором сейчас подумал(а) — будет имба.'
];

const magicBallAnswers = [
    '✅ Сто процентов да!',
    '🔥 Бесспорно, залетай!',
    '✨ Звёзды говорят «да»',
    '👍 Скорее да, чем нет',
    '🤔 50/50, как повезёт',
    '⏳ Сейчас туманно, спроси позже',
    '👀 Лучше не рисковать',
    '❌ Вряд ли, брат',
    '💀 Нет, даже не думай',
    '🚀 Да! Это будет легендарно'
];

const jokesList = [
    '— Почему ты опоздал на первый урок?\n— Вышел из дома поздно.\n— А раньше выйти нельзя было?\n— Уже поздно было выходить раньше!',
    'Учитель физики: «Если вы не будете учить физику, вся ваша жизнь будет наполнена чудесами и магией».',
    'Настоящий программист перед сном ставит два стакана: один с водой — если захочет пить, и второй пустой — если не захочет.',
    'Самая быстрая скорость во Вселенной — это скорость, с которой ученик закрывает телефон, когда учитель проходит мимо парты.',
    '— Сынок, почему у тебя по алгебре двойка?\n— Мам, ну там x и y постоянно меняются, я за их личной жизнью следить не обязан.',
    'Вайфай в школе как единорог: все о нём говорят, но стабильно он не работает ни у кого.',
    'Когда сказал «я сейчас на 5 минут прилягу» в 16:00, а проснулся в 23:40 в другом измерении.',
    'Уровень уверенности: пойти к доске, не зная даже какой сегодня предмет.',
    '— Как дела с домашкой?\n— Как с НЛО: вроде должна существовать, но никто её не видел.',
    'Школьный закон сохранения энергии: чем меньше времени до звонка, тем медленнее идёт минутная стрелка.'
];

const excusesList = [
    'Маршрутка попала в аномальную пробку на Чуй/Советской, водитель сам в шоке был.',
    'Будильник сработал в беззвучном режиме, потому что телефон ночью обновился.',
    'Помогал(а) бабушке перевести три мешка картошки через дорогу — карма важнее первого урока!',
    'Кот/собака съели тетрадь с домашкой, но фотку приложить не могу — он(а) не фотогеничный.',
    'Роутер ночью ушёл в перезагрузку и забрал с собой весь мой прогресс по ДЗ.',
    'Сдавал(а) анализы в поликлинике, там очередь длиннее, чем параграф по истории.',
    'Попал(а) под локальный дождь, пришлось возвращаться сушить кроссовки.',
    'Перепутал(а) расписание и весь вечер готовился(ась) к завтрашним урокам.'
];

const pickupLines = [
    'Ты случайно не Wi-Fi? Потому что рядом с тобой у меня сразу максимальный сигнал 😉',
    'Если бы красота была баллами на ОРТ, у тебя было бы 245 из 245 🔥',
    'Ты не устал(а)? Весь день бегаешь у меня в голове.',
    'Даже ChatGPT и Gemini не смогли бы сгенерировать кого-то круче тебя ✨',
    'У меня сломался компас, но он всё равно показывает прямо на тебя 🧭',
    'Ты как пятница после 6-го урока — ждёшь всю неделю и радуешься каждой секунде!'
];

const quickAdvices = [
    '💡 *Чёткий совет:* Не откладывай мелкие дела до ночи. Сделай за 15 минут сразу после школы — вечер будет полностью свободен.',
    '💡 *Чёткий совет:* Если не понимаешь тему по учёбе — закинь фотку страницы мне через `/реши`, разберём за 30 секунд без зубрёжки.',
    '💡 *Чёткий совет:* Никогда не спорь с тем, у кого в руках журнал оценок. Кивни, сделай вид что понял(а), и живи спокойно.',
    '💡 *Чёткий совет:* Перед сном убирай телефон за 30 минут — утром голова будет работать в 2 раза быстрее.',
    '💡 *Чёткий совет:* Хочешь прокачаться в коде или дизайне — делай по одному маленькому проекту в неделю, а не просто смотри туториалы.'
];

const truthQuestions = [
    'Кого из класса ты бы взял(а) с собой на необитаемый остров и почему?',
    'Какая самая нелепая отмазка реально сработала у тебя в школе?',
    'Кто в этой группе самый главный суетолог?',
    'О чём ты соврал(а) на этой неделе?',
    'Какой предмет ты бы удалил(а) из школьной программы навсегда?'
];

const dareTasks = [
    'Напиши в этот чат комплимент человеку, который написал сообщение перед тобой!',
    'Поставь себе статус/описание в WhatsApp «Я обожаю алгебру ❤️» на 1 час.',
    'Отправь голосовое в чат и скажи максимально серьёзным голосом: «Я — Бэтмен 9-В».',
    'Скинь последнюю сохранённую картинку из галереи (в рамках приличия!).',
    'Напиши любому однокласснику в чате «Ты сегодня выглядишь на 10/10 🔥».'
];

const HOROSCOPES = [
    'Сегодня звёзды советуют не спорить с учителем физики и взять с собой вкусняшку.',
    'Осторожно: возможен внезапный опрос у доски! Но твоя харизма вытащит любую оценку.',
    'Идеальный день для каток, мемов и лёгкой пятёрки на уроке.',
    'Сегодня тебе повезёт в споре и в `/слот` — смело пробуй удачу!',
    'Кто-то из 9-В сегодня тайно похвалит тебя или угостит чем-то вкусным.',
    'Твоя энергия на максимуме — самое время закрыть долги по домашке и почиллить.'
];

const ZODIAC_SIGNS = [
    'овен', 'телец', 'близнецы', 'рак', 'лев', 'дева',
    'весы', 'скорпион', 'стрелец', 'козерог', 'водолей', 'рыбы'
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function getBananaResponse(targetUser) {
    const userStr = targetUser ? targetUser : 'цели';
    return `🍌 Межконтинентальная банан-ракета вылетела в сторону *${userStr}*! Точные координаты зафиксированы ;)`;
}

function getNewsResponse(targetUser) {
    const userStr = targetUser ? targetUser : 'неизвестного героя';
    return `📰 ${pick(fakeNewsTemplates).replace('{user}', `*${userStr}*`)}`;
}

function getPalcResponse() {
    return 'байчик зайчик засунул в popy пальчик ;)';
}

function getRandomBaranFact() {
    return `🐏 *Факт о баранах:*\n${pick(baranFacts)}`;
}

function getKaguyaFortune() {
    return pick(kaguyaQuotes);
}

function getMagicBallResponse(question) {
    const q = String(question || '').trim();
    if (!q) return '🎱 Задай вопрос после команды, например: `/шар сегодня будет контрольная?`';
    return `🎱 *Вопрос:* ${q}\n*Ответ:* ${pick(magicBallAnswers)}`;
}

function getProbabilityResponse(statement) {
    const q = String(statement || '').trim();
    if (!q) return '📊 Напиши утверждение, например: `/инфа завтра отменят физику`';
    const pct = Math.floor(Math.random() * 101);
    const barFilled = Math.round(pct / 10);
    const bar = '█'.repeat(barFilled) + '░'.repeat(10 - barFilled);
    const emoji = pct >= 80 ? '🔥' : pct >= 50 ? '⚡' : pct >= 20 ? '🤔' : '💀';
    return `📊 *${q}*\nВероятность: *${pct}%* ${emoji}\n[${bar}]`;
}

function getChoiceResponse(raw) {
    const text = String(raw || '').trim();
    if (!text) return '🎲 Напиши варианты через *или*, например: `/выбери шаурма или пицца`';
    const options = text
        .split(/\s+или\s+|\s*\|\s*/i)
        .map(s => s.trim())
        .filter(Boolean);
    if (options.length < 2) {
        return '🎲 Раздели варианты словом *или* (или знаком *|*), например: `/выбери спать или делать дз`';
    }
    const chosen = pick(options);
    return `🎲 Из ${options.length} вариантов я выбираю:\n👉 *${chosen}*`;
}

function getWhoResponse(question) {
    const q = String(question || '').trim().replace(/\?+$/, '');
    if (!q) return '🎯 Напиши вопрос, например: `/кто главный прогульщик`';
    const student = pick(studentsBirthdays);
    const intros = [
        `🎯 Я уверена, что *${q}* — это *${student.fullName}*!`,
        `👀 По секретным данным, *${q}* — точно *${student.fullName}*!`,
        `🔥 Без вариантов: *${q}* — это *${student.fullName}*!`
    ];
    return pick(intros);
}

function getShipResponse(raw) {
    const text = String(raw || '').trim();
    let a, b;

    if (!text) {
        const boys = studentsBirthdays.filter(s => s.gender === 'm' && s.name !== 'Эмир' && !isUmarName(s.name) && !isUmarName(s.fullName));
        const girls = studentsBirthdays.filter(s => s.gender === 'f' && s.name !== 'Жаныл' && !isUmarName(s.name) && !isUmarName(s.fullName));
        const boy = pick(boys);
        const girl = pick(girls);
        if (Math.random() < 0.5) {
            a = boy.name;
            b = girl.name;
        } else {
            a = girl.name;
            b = boy.name;
        }
    } else {
        const parts = text.split(/(?:\s*\+\s*|\s+и\s+|\s*&\s*)/i).map(s => s.trim()).filter(Boolean);
        if (parts.length < 2) {
            return '💘 Укажи два имени через *+* или *и*, например: `/шип Эмир + Жаныл` (или просто `/шип` для случайной пары)';
        }
        a = parts[0];
        b = parts[1];
    }

    const aLow = a.toLowerCase().trim();
    const bLow = b.toLowerCase().trim();
    const canonCouple = findCanonPair(a, b);

    let pct;
    let verdict;
    if (canonCouple) {
        pct = 100;
        verdict = canonCouple.royal
            ? '👑 Король и Королева 9-В! 100% любовь и идеальная пара ❤️‍🔥'
            : '💍 Официальная пара класса! 100% любовь ❤️‍🔥';
    } else {
        const daySeed = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
        const key = [aLow, bLow].sort().join('|') + '|' + daySeed;
        let hash = 0;
        for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) % 101;
        pct = Math.abs(hash);

        verdict = '💀 Чисто одноклассники';
        if (pct >= 90) verdict = '💍 Идеальная пара, зовите на свадьбу!';
        else if (pct >= 70) verdict = '🔥 Между ними точно есть искра!';
        else if (pct >= 45) verdict = '💞 Неплохие шансы, стоит попробовать';
        else if (pct >= 25) verdict = '🤝 Скорее крепкая дружба';
    }

    const filled = Math.round(pct / 10);
    const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);

    return `💘 *Совместимость:* ${a} + ${b}\n[${bar}] *${pct}%*\n${verdict}`;
}

function getHoroscopeResponse(rawSign) {
    const sign = String(rawSign || '').trim().toLowerCase();
    const chosen = ZODIAC_SIGNS.includes(sign) ? sign : pick(ZODIAC_SIGNS);
    const cap = chosen.charAt(0).toUpperCase() + chosen.slice(1);
    const daySeed = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    let h = 0;
    const s = chosen + daySeed;
    for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) % HOROSCOPES.length;
    const luck = 50 + ((h * 17) % 51);
    return `♈ *Гороскоп 9-В (${cap}):*\n${HOROSCOPES[Math.abs(h)]}\n🍀 Удача сегодня: *${luck}%*`;
}

function getBattleResponse(raw) {
    const text = String(raw || '').trim();
    const parts = text.split(/\s+(?:против|vs|и)\s+/i).map(s => s.trim()).filter(Boolean);
    if (parts.length < 2) {
        return '🥊 Укажи двух бойцов: `/битва Умар против Эмир`';
    }
    const [a, b] = parts;
    const winner = Math.random() < 0.5 ? a : b;
    const loser = winner === a ? b : a;
    const moves = [
        `применил(-а) ульту «Двойка по алгебре» и нокаутировал(-а) *${loser}*`,
        `увернулся(-ась) от шпаргалки и вынес(-ла) *${loser}* с одного удара`,
        `призвал(-а) 1000 баранов и снёс(-ла) *${loser}* с поля боя`
    ];
    return `🥊 *Эпичная битва:* ${a} 🆚 ${b}\n\n🏆 *${winner}* ${pick(moves)}!`;
}

function getJokeResponse() {
    return `😂 *Шутка дня:*\n\n${pick(jokesList)}`;
}

function getExcuseResponse() {
    return `🎭 *Железная отмазка:*\n«${pick(excusesList)}»`;
}

function getPickupLineResponse(target) {
    const prefix = target ? `😏 Для *${target}*:\n` : '😏 ';
    return `${prefix}${pick(pickupLines)}`;
}

function getQuickAdviceResponse() {
    return pick(quickAdvices);
}

function getTruthOrDareResponse(mode = 'any') {
    const m = String(mode || '').toLowerCase();
    if (m === 'truth') return `🤔 *ПРАВДА:*\n${pick(truthQuestions)}`;
    if (m === 'dare') return `🔥 *ДЕЙСТВИЕ:*\n${pick(dareTasks)}`;
    return Math.random() < 0.5
        ? `🤔 *ПРАВДА:*\n${pick(truthQuestions)}`
        : `🔥 *ДЕЙСТВИЕ:*\n${pick(dareTasks)}`;
}

function getCoinFlipResponse() {
    const win = Math.random() < 0.5;
    return win ? '🪙 Выпал *ОРЁЛ*!' : '🪙 Выпала *РЕШКА*!';
}

function getRouletteResponse(senderName = 'Игрок') {
    const outcomes = [
        `🔫 *Щёлк!* Пусто — *${senderName}* сегодня везунчик! 😎`,
        `🔫 *Щёлк!* Холостой! *${senderName}* проходит дальше.`,
        `💥 *БАХ!* Не повезло, *${senderName}* — сегодня дежуришь по классу 😅`,
        `🔫 *Щёлк!* Судьба на стороне *${senderName}*!`
    ];
    return pick(outcomes);
}

function getIqResponse(targetName = 'Тебя') {
    const iq = 65 + Math.floor(Math.random() * 116);
    let comment = '🧠 Стабильный базовый уровень.';
    if (iq >= 150) comment = '🚀 Гений уровня Илона Маска и Стокфиша!';
    else if (iq >= 120) comment = '🔥 Мощный мозг, алгебра сама себя решает.';
    else if (iq < 85) comment = '💀 Пора срочно попить чаю и выспаться.';
    return `🧠 *IQ-сканер для ${targetName}:*\nРезультат: *${iq} IQ*\n${comment}`;
}


// ---------- Любовь и романтика (имбовый пак) ----------
const loveConfessions = [
    'Среди всех формул на алгебре и всех теорем в геометрии ты — единственное, что я хочу запоминать навсегда ✨',
    'Если бы у меня была только одна зарядка 1% и 10 секунд — я бы потратил(а) их, чтобы написать тебе «я скучаю» 💌',
    'Ты — причина, почему даже в понедельник в 07:30 хочется приходить в школу 🔥',
    'Когда ты улыбаешься, даже физика кажется лёгкой, а мир вокруг — в 4K 120fps 💫',
    'Можно я украду у тебя одну вещь? Нет, не ручку — твоё сердце (обещаю беречь) 🫶',
    'Знаешь, что общего между тобой и хорошим Wi-Fi? Когда тебя нет рядом — всё зависает 💞',
    'Ты как последняя пятёрка в четверти — вроде чудо, а вроде самое приятное на свете 🌹',
    'Я не поэт, но с тобой даже обычная перемена в 5 минут кажется целым фильмом 🎬❤️'
];

const crushHints = [
    'сидит ближе к окну, чем кажется',
    'часто смотрит на тебя, пока ты не видишь',
    'уже не раз думал(а) написать первым(-ой), но стесняется',
    'точно помнит, когда у тебя день рождения',
    'на перемене всегда ищет глазами именно тебя',
    'делает вид, что занят(а) телефоном, но слушает каждое твоё слово'
];

const weddingVenues = [
    'банкетный зал в центре Бишкека (с огненным пловом 🍛)',
    'крыша с видом на горы Ала-Тоо на закате 🏔️',
    'школьный спортзал №104 (чисто на вайбах 9-В 🎉)',
    'уютный шатёр на берегу Иссык-Куля 🌊',
    'ресторан на 200 гостей с живой музыкой и фейерверком 🎆'
];

const weddingToasts = [
    '«Чтобы Wi-Fi дома не лагал, а любовь всегда была 5G!»',
    '«Живите так ярко, чтобы даже классный руководитель позавидовал!»',
    '«Совет да любовь, и чтобы никто не опаздывал на первый урок!»',
    '«Пусть ваш союз будет крепче, чем школьная дверь в спортзал!»',
    '«Главное — не спорьте, кто моет посуду, решайте через /кнб!»'
];

const datePlaces = [
    'прогулка по бульвару Эркиндик с горячим кофе ☕',
    'вечерний кинотеатр на последнем ряду с огромным попкорном 🍿',
    'кафе с вкусной пиццей и разговорами обо всём до заката 🍕',
    'аттракционы и фотки на память, чтобы весь класс завидовал 🎡',
    'взять по самсе, наушники на двоих и просто гулять по городу 🎧',
    'настолки или бильярд, где победитель платит за мороженое 🍦'
];

const dateActivities = [
    'вы будете смеяться так громко, что обернутся все вокруг',
    'кто-то случайно разольёт напиток, и это станет самым милым моментом',
    'вы проговорите 3 часа, а покажется, что прошло 15 минут',
    'первым(-ой) возьмёт за руку — и это будет как в дораме'
];

const flirtLines = [
    'Тебе не холодно? Просто ты так сияешь, что вокруг +30°C 🔥',
    'Если бы красота была преступлением — тебе бы уже дали пожизненное 😏',
    'У тебя случайно нет карты? Я заблудился(-лась) в твоих глазах ✨',
    'Предупреждение: смотреть на тебя дольше 5 секунд вызывает привыкание 💘',
    'Ты не баг в матрице? Потому что такого идеала не должно существовать 😎',
    'С тобой даже 6-й урок химии пролетел бы как тикток 💫',
    'Я бы поставил(а) тебя на обои, но тогда бы вообще не выходил(а) из телефона 😌'
];

const admirerTraits = [
    'у этого человека очень приятная улыбка',
    'его/её имя начинается на ту же букву или рядом по алфавиту',
    'обожает музыку и часто сидит в наушниках',
    'на прошлой неделе точно смотрел(а) в твою сторону',
    'любит мемы и всегда смеётся с твоих шуток',
    'учится в 9-В (инфа 100%)'
];

const loveVibes = [
    '💖 *Вайб дня:* Сегодня идеальный день написать первому(-ой) — тебя точно ждут!',
    '🔥 *Вайб дня:* Кто-то думает о тебе прямо сейчас. Совпадение? Не думаю.',
    '🌸 *Вайб дня:* Романтическая энергия на максимуме — жди приятный сюрприз!',
    '✨ *Вайб дня:* Один твой взгляд сегодня способен растопить любое сердце.',
    '💌 *Вайб дня:* Не прячь симпатию — иногда одно «привет» меняет всё.'
];

function makeBar(pct) {
    const filled = Math.round(Math.max(0, Math.min(100, pct)) / 10);
    return '█'.repeat(filled) + '░'.repeat(10 - filled);
}

function getLoveConfessionResponse(target) {
    const to = String(target || '').trim();
    const header = to ? `💌 *ВАЛЕНТИНКА ДЛЯ ${to.toUpperCase()}*` : '💌 *ВАЛЕНТИНКА ДНЯ*';
    return (
        `╭━━━━━━━━━━━━━━━━━━╮\n` +
        `  ${header}\n` +
        `╰━━━━━━━━━━━━━━━━━━╯\n\n` +
        `«${pick(loveConfessions)}»\n\n` +
        `❤️‍🔥 _Отправлено с теплом и искренними чувствами_`
    );
}

function getCrushResponse(target) {
    const to = String(target || '').trim();
    if (!to) {
        const person = pick(studentsBirthdays);
        const hint = pick(crushHints);
        return (
            `💘 *Радар краша 9-В:*\n\n` +
            `Кажется, твой тайный краш — *${person.fullName}* 👀\n` +
            `Примета: _${hint}_.\n\n` +
            `Хочешь проверить конкретно? Напиши: \`/краш [имя]\``
        );
    }
    const daySeed = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    const key = to.toLowerCase() + '|crush|' + daySeed;
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 37 + key.charCodeAt(i)) % 101;
    const pct = Math.abs(h);
    let verdict = '😌 Пока тишина, но всё можно изменить!';
    if (pct >= 85) verdict = '🔥 ВЗАИМНОСТЬ 100%! Смело пиши прямо сейчас!';
    else if (pct >= 65) verdict = '💘 Очень высокие шансы — ты точно нравишься!';
    else if (pct >= 40) verdict = '👀 Есть интерес, попробуй почаще общаться.';
    return (
        `💘 *Шанс взаимности с ${to}:*\n` +
        `[${makeBar(pct)}] *${pct}%*\n` +
        `${verdict}`
    );
}

function getWeddingForecastResponse(raw) {
    const text = String(raw || '').trim();
    const eligibleStudents = studentsBirthdays.filter(s => !isUmarName(s.name) && !isUmarName(s.fullName));
    let a, b;
    if (!text) {
        const boys = eligibleStudents.filter(s => s.gender === 'm');
        const girls = eligibleStudents.filter(s => s.gender === 'f');
        a = pick(boys).name;
        b = pick(girls).name;
    } else {
        const parts = text.split(/(?:\s*\+\s*|\s+и\s+|\s*&\s*)/i).map(s => s.trim()).filter(Boolean);
        if (parts.length < 2) {
            return '💍 Укажи двоих: `/свадьба Имя1 + Имя2` (или просто `/свадьба` для рандома)';
        }
        a = parts[0];
        b = parts[1];
    }
    const canonCouple = findCanonPair(a, b);
    const witnessPool = eligibleStudents.filter(s => {
        const n = s.name.toLowerCase();
        return n !== a.toLowerCase() && n !== b.toLowerCase();
    });
    const witness1 = pick(witnessPool.length ? witnessPool : eligibleStudents).name;
    const witness2Pool = (witnessPool.length > 1 ? witnessPool : eligibleStudents).filter(s => s.name !== witness1);
    const witness2 = pick(witness2Pool.length ? witness2Pool : eligibleStudents).name;
    const year = 2027 + Math.floor(Math.random() * 8);
    const months = ['мая', 'июня', 'июля', 'августа', 'сентября', 'октября'];
    const day = 1 + Math.floor(Math.random() * 28);
    const kids = Math.floor(Math.random() * 4) + 1;
    const happiness = canonCouple ? 100 : (75 + Math.floor(Math.random() * 26));
    const title = canonCouple?.royal
        ? `👑 *КОРОЛЕВСКАЯ СВАДЬБА 9-В* 👑`
        : `💍 *СВАДЕБНЫЙ ПРОГНОЗ 9-В* 💍`;
    const badge = canonCouple
        ? (canonCouple.royal ? `\n✨ _Король и Королева класса — 100% любовь!_` : `\n✨ _Официальная пара класса — 100% любовь!_`)
        : '';

    return (
        `${title}${badge}\n\n` +
        `👰🤵 Пара: *${a}* и *${b}*\n` +
        `📅 Дата: *${day} ${pick(months)} ${year} года*\n` +
        `📍 Место: ${pick(weddingVenues)}\n` +
        `🥂 Свидетели: *${witness1}* и *${witness2}*\n` +
        `👶 Детей будет: *${kids}*\n` +
        `💖 Уровень счастья: *${happiness}%*\n\n` +
        `🎤 Тост дня: ${pick(weddingToasts)}`
    );
}

function getDateScenarioResponse(target) {
    const to = String(target || '').trim() || 'твоей половинкой';
    const rating = (8 + Math.random() * 2).toFixed(1);
    const holdHand = 55 + Math.floor(Math.random() * 46);
    return (
        `🌹 *Идеальное свидание с ${to}:*\n\n` +
        `📍 *План:* ${pick(datePlaces)}\n` +
        `✨ *Что произойдёт:* ${pick(dateActivities)}\n` +
        `🤝 *Шанс взяться за руки:* ${holdHand}%\n` +
        `⭐ *Рейтинг вайба:* *${rating}/10*`
    );
}

function getJealousyResponse(target) {
    const name = String(target || '').trim() || 'твой партнёр';
    const pct = Math.floor(Math.random() * 101);
    let verdict = '🧊 Полный дзен — вообще не ревнует.';
    if (pct >= 85) verdict = '🚨 КРАСНЫЙ УРОВЕНЬ! Даже не смотри на чужие сторис!';
    else if (pct >= 60) verdict = '🔥 Огненная ревность — лучше сразу обнять и успокоить.';
    else if (pct >= 30) verdict = '👀 Лёгкая ревность — проверяет, кто поставил лайк.';
    return (
        `🔥 *Сканер ревности (${name}):*\n` +
        `[${makeBar(pct)}] *${pct}%*\n` +
        `${verdict}`
    );
}

function getSecretAdmirerResponse() {
    const shuffled = [...admirerTraits].sort(() => Math.random() - 0.5).slice(0, 3);
    const pct = 60 + Math.floor(Math.random() * 41);
    return (
        `🕵️ *Тайный поклонник обнаружен!*\n\n` +
        `Шанс, что он(а) признается скоро: *${pct}%*\n` +
        `*Подсказки:*\n` +
        `1. ${shuffled[0]}\n` +
        `2. ${shuffled[1]}\n` +
        `3. ${shuffled[2]}\n\n` +
        `Угадал(а), кто это? 👀`
    );
}

function getFlirtResponse(target) {
    const to = String(target || '').trim();
    const head = to ? `😉 *Флирт для ${to}:*\n` : '😉 *Флирт дня:*\n';
    return `${head}«${pick(flirtLines)}»`;
}

function getLoveVibeResponse(target) {
    const to = String(target || '').trim();
    const heartsCount = 1 + Math.floor(Math.random() * 5);
    const hearts = '❤️'.repeat(heartsCount) + '🤍'.repeat(5 - heartsCount);
    const head = to ? `💗 *Любовный вайб для ${to}:*` : '💗 *Твой любовный вайб:*';
    return `${head}\nУровень романтики: ${hearts}\n\n${pick(loveVibes)}`;
}

module.exports = {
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
    getRouletteResponse,
    getIqResponse,
    getLoveConfessionResponse,
    getCrushResponse,
    getWeddingForecastResponse,
    getDateScenarioResponse,
    getJealousyResponse,
    getSecretAdmirerResponse,
    getFlirtResponse,
    getLoveVibeResponse
};
