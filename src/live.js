// Живые данные в реальном времени без API-ключей:
// 1. Точное время и дата в Бишкеке (Кыргызстан, Asia/Bishkek, UTC+6)
// 2. Реальная погода через Open-Meteo API
// 3. Актуальный курс валют к кыргызскому сому (KGS)

let bishkekWeatherCache = { text: null, updatedAt: 0 };
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000; // 10 минут

function getBishkekDateTime() {
    const now = new Date();

    const time = new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Asia/Bishkek',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    }).format(now);

    const shortTime = new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Asia/Bishkek',
        hour: '2-digit',
        minute: '2-digit'
    }).format(now);

    const date = new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Asia/Bishkek',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }).format(now);

    const weekday = new Intl.DateTimeFormat('ru-RU', {
        timeZone: 'Asia/Bishkek',
        weekday: 'long'
    }).format(now);

    const hour = Number(shortTime.split(':')[0]);
    let vibe = '';
    if (hour >= 0 && hour < 6) {
        vibe = '🌙 Глубокая ночь в Бишкеке. Ложись спать, завтра на алгебре будешь как зомби.';
    } else if (hour < 9) {
        vibe = '🌅 Раннее утро. Кто проснулся — тот уже победил, остальным удачи не опоздать.';
    } else if (hour < 13) {
        vibe = '📚 Самый разгар учебного дня в Бишкеке.';
    } else if (hour < 18) {
        vibe = '☀️ День в самом соку — время двигаться, кодить или чиллить.';
    } else if (hour < 22) {
        vibe = '🌆 Вечер в Бишкеке. Можно выдохнуть, но про домашку не забудь.';
    } else {
        vibe = '🌃 Поздний вечер. Самое время залипнуть в телефон вместо сна.';
    }

    const capWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1);
    return {
        time,
        shortTime,
        date,
        weekday: capWeekday,
        hour,
        vibe,
        summary: `${capWeekday}, ${date}, ${time} (Бишкек, UTC+6)`
    };
}

function describeWeatherCode(code) {
    const map = {
        0: 'ясно ☀️',
        1: 'почти ясно 🌤️',
        2: 'переменная облачность ⛅',
        3: 'пасмурно ☁️',
        45: 'туман 🌫️',
        48: 'изморозь 🌫️',
        51: 'лёгкая морось 🌦️',
        53: 'морось 🌦️',
        55: 'плотная морось 🌧️',
        61: 'небольшой дождь 🌧️',
        63: 'дождь 🌧️',
        65: 'сильный ливень ⛈️',
        71: 'небольшой снег ❄️',
        73: 'снег ❄️',
        75: 'сильный снегопад 🌨️',
        77: 'снежная крупа ❄️',
        80: 'ливневый дождь 🌦️',
        81: 'сильный ливень ⛈️',
        82: 'шквальный ливень ⛈️',
        85: 'снегопад 🌨️',
        86: 'сильный снегопад 🌨️',
        95: 'гроза ⚡',
        96: 'гроза с градом ⛈️',
        99: 'сильная гроза с градом ⛈️'
    };
    return map[code] || 'переменная погода 🌤️';
}

function getClothingTip(tempC, code) {
    if ([61, 63, 65, 80, 81, 82, 95, 96, 99].includes(code)) {
        return '☔ Бери зонт или капюшон, на улице мокро.';
    }
    if (tempC <= -5) return '🥶 Дубак! Одевайся максимально тепло, без шапки не выходи.';
    if (tempC <= 5) return '🧥 Прохладно, куртка или тёплое худи точно нужны.';
    if (tempC <= 15) return '🌤️ Свежо — кофта, ветровка или толстовка в самый раз.';
    if (tempC <= 25) return '😎 Кайфовая погода, можно налегке.';
    return '🔥 Жара! Вода и тень — твои лучшие друзья.';
}

async function fetchJsonWithTimeout(url, ms = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

// Для системного промпта ИИ (короткая актуальная строка по Бишкеку)
async function getBishkekWeatherCompact() {
    const now = Date.now();
    if (bishkekWeatherCache.text && now - bishkekWeatherCache.updatedAt < WEATHER_CACHE_TTL_MS) {
        return bishkekWeatherCache.text;
    }

    try {
        const url =
            'https://api.open-meteo.com/v1/forecast?latitude=42.8746&longitude=74.5698' +
            '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code' +
            '&timezone=Asia%2FBishkek';
        const data = await fetchJsonWithTimeout(url, 6000);
        const cur = data?.current;
        if (!cur) return 'нет свежих данных';

        const temp = Math.round(cur.temperature_2m);
        const feels = Math.round(cur.apparent_temperature);
        const wind = Math.round(cur.wind_speed_10m);
        const desc = describeWeatherCode(cur.weather_code);
        const compact = `Бишкек: ${temp > 0 ? `+${temp}` : temp}°C (ощущается как ${feels > 0 ? `+${feels}` : feels}°C), ${desc}, ветер ${wind} км/ч`;

        bishkekWeatherCache = { text: compact, updatedAt: now };
        return compact;
    } catch {
        return bishkekWeatherCache.text || 'данные погоды временно недоступны';
    }
}

// Подробный ответ для команды /погода [город]
async function getWeatherReport(cityQuery = '') {
    const rawCity = String(cityQuery || '').trim();
    const isDefaultBishkek = !rawCity || /^(бишкек|bishkek)$/i.test(rawCity);

    try {
        let lat = 42.8746;
        let lon = 74.5698;
        let displayName = 'Бишкек, Кыргызстан';

        if (!isDefaultBishkek) {
            const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(rawCity)}&count=1&language=ru`;
            const geo = await fetchJsonWithTimeout(geoUrl, 8000);
            const place = geo?.results?.[0];
            if (!place) {
                return `🌍 Город *«${rawCity}»* не найден. Попробуй написать точнее, например: \`/погода Ош\` или \`/погода Каракол\`.`;
            }
            lat = place.latitude;
            lon = place.longitude;
            displayName = place.country ? `${place.name}, ${place.country}` : place.name;
        }

        const forecastUrl =
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
            `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code` +
            `&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto`;
        const data = await fetchJsonWithTimeout(forecastUrl, 8000);
        const cur = data?.current;
        if (!cur) return '⚠️ Не удалось получить погоду прямо сейчас.';

        const temp = Math.round(cur.temperature_2m);
        const feels = Math.round(cur.apparent_temperature);
        const humidity = Math.round(cur.relative_humidity_2m || 0);
        const wind = Math.round(cur.wind_speed_10m || 0);
        const desc = describeWeatherCode(cur.weather_code);
        const tip = getClothingTip(temp, cur.weather_code);

        const maxT = data?.daily?.temperature_2m_max?.[0];
        const minT = data?.daily?.temperature_2m_min?.[0];
        const rangeLine = (typeof maxT === 'number' && typeof minT === 'number')
            ? `📊 Днём / ночью: *${Math.round(maxT)}°* / *${Math.round(minT)}°*\n`
            : '';

        if (isDefaultBishkek) {
            bishkekWeatherCache = {
                text: `Бишкек: ${temp > 0 ? `+${temp}` : temp}°C (ощущается как ${feels > 0 ? `+${feels}` : feels}°C), ${desc}, ветер ${wind} км/ч`,
                updatedAt: Date.now()
            };
        }

        return (
            `🌍 *Погода: ${displayName}*\n\n` +
            `🌡️ Сейчас: *${temp > 0 ? `+${temp}` : temp}°C* (ощущается как *${feels > 0 ? `+${feels}` : feels}°C*)\n` +
            `☁️ На небе: *${desc}*\n` +
            rangeLine +
            `💨 Ветер: *${wind} км/ч* • 💧 Влажность: *${humidity}%*\n\n` +
            `${tip}`
        );
    } catch (err) {
        console.error('[live] ошибка погоды:', err.message);
        return '😵 Сервер погоды сейчас тормозит, попробуй через полминуты.';
    }
}

// Актуальный курс валют к сому (KGS)
async function getCurrencyRates() {
    try {
        const data = await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD', 8000);
        const rates = data?.rates;
        if (!rates || !rates.KGS) {
            return '⚠️ Не удалось получить актуальный курс валют.';
        }

        const kgs = Number(rates.KGS);
        const eur = rates.EUR ? (kgs / Number(rates.EUR)) : null;
        const rub = rates.RUB ? (kgs / Number(rates.RUB)) : null;
        const kzt = rates.KZT ? (kgs / Number(rates.KZT)) : null;

        const lines = [
            '💵 *Актуальный курс к сому (KGS):*',
            '',
            `🇺🇸 1 USD = *${kgs.toFixed(2)} сом*`
        ];
        if (eur) lines.push(`🇪🇺 1 EUR = *${eur.toFixed(2)} сом*`);
        if (rub) lines.push(`🇷🇺 1 RUB = *${rub.toFixed(2)} сом*`);
        if (kzt) lines.push(`🇰🇿 1 KZT = *${kzt.toFixed(3)} сом*`);

        return lines.join('\n');
    } catch (err) {
        console.error('[live] ошибка курса валют:', err.message);
        return '😵 Курсы валют временно недоступны, попробуй чуть позже.';
    }
}

module.exports = {
    getBishkekDateTime,
    getBishkekWeatherCompact,
    getWeatherReport,
    getCurrencyRates
};
