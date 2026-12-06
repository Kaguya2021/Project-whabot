// Полезные утилиты: безопасный калькулятор, Википедия, генератор паролей, рандомайзер, конвертер валют и парсер опросов.
const crypto = require('crypto');

let fxCache = { rates: null, updatedAt: 0 };
const FX_TTL_MS = 30 * 60 * 1000;

async function fetchJson(url, ms = 8000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'KaguyaBot/3.0 (WhatsApp Bot)' }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

// Безопасный математический калькулятор без eval произвольного кода
function calculateExpression(rawExpr) {
    const raw = String(rawExpr || '').trim();
    if (!raw) {
        return '🧮 Пример: `/посчитай (25 + 15) * 2 / sqrt(16)`';
    }

    const sanitized = raw
        .replace(/,/g, '.')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/\^/g, '**')
        .replace(/π|pi/gi, 'Math.PI')
        .replace(/\be\b/gi, 'Math.E')
        .replace(/\bsqrt\s*\(/gi, 'Math.sqrt(')
        .replace(/\babs\s*\(/gi, 'Math.abs(')
        .replace(/\bsin\s*\(/gi, 'Math.sin(')
        .replace(/\bcos\s*\(/gi, 'Math.cos(')
        .replace(/\btan\s*\(/gi, 'Math.tan(')
        .replace(/\bround\s*\(/gi, 'Math.round(')
        .replace(/\bpow\s*\(/gi, 'Math.pow(');

    // Разрешаем только числа, операторы, скобки и Math.*
    const stripped = sanitized.replace(/Math\.(PI|E|sqrt|abs|sin|cos|tan|round|pow)/g, '');
    if (!/^[0-9+\-*/().\s%]+$/.test(stripped)) {
        return '⚠️ Недопустимые символы в выражении. Можно числа, `+ - * / ^ ( ) sqrt sin cos pi`.';
    }

    try {
        const fn = new Function(`"use strict"; return (${sanitized});`);
        const result = fn();
        if (typeof result !== 'number' || !Number.isFinite(result)) {
            return '⚠️ Результат не является конечным числом (возможно деление на 0).';
        }
        const formatted = Number.isInteger(result)
            ? result.toString()
            : Number(result.toFixed(6)).toString();
        return `🧮 *Результат:*\n\`${raw}\` = *${formatted}*`;
    } catch {
        return '⚠️ Ошибка в формуле. Проверь скобки и знаки.';
    }
}

// Поиск в русской Википедии
async function searchWikipedia(query) {
    const q = String(query || '').trim();
    if (!q) return '📚 Напиши запрос, например: `/вики Теорема Пифагора`';

    try {
        const searchUrl = `https://ru.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(q)}&limit=1&namespace=0&format=json`;
        const searchRes = await fetchJson(searchUrl, 8000);
        const title = searchRes?.[1]?.[0];
        if (!title) return `🔍 В Википедии ничего не найдено по запросу «${q}».`;

        const summaryUrl = `https://ru.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
        const data = await fetchJson(summaryUrl, 8000);
        const extract = (data.extract || '').trim();
        const pageUrl = data?.content_urls?.desktop?.page || '';

        if (!extract) return `🔍 Нашла статью «${title}», но описание пустое.\n${pageUrl}`;

        const shortText = extract.length > 750 ? extract.slice(0, 747) + '...' : extract;
        return `📖 *${data.title || title}*\n\n${shortText}${pageUrl ? `\n\n🔗 ${pageUrl}` : ''}`;
    } catch (err) {
        console.error('[wiki] ошибка:', err.message);
        return '😵 Не удалось загрузить Википедию, попробуй чуть позже.';
    }
}

// Генератор надёжного пароля
function generatePassword(rawLen) {
    const len = Math.min(Math.max(parseInt(rawLen, 10) || 14, 6), 40);
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*?';
    const bytes = crypto.randomBytes(len);
    let pass = '';
    for (let i = 0; i < len; i++) {
        pass += chars[bytes[i] % chars.length];
    }
    return `🔐 *Сгенерированный пароль (${len} симв.):*\n\`${pass}\``;
}

// Случайное число в диапазоне
function getRandomNumber(rawArgs) {
    const nums = String(rawArgs || '').trim().split(/\s+/).map(n => parseInt(n, 10)).filter(Number.isFinite);
    let min = 1;
    let max = 100;
    if (nums.length === 1) {
        max = Math.max(2, nums[0]);
    } else if (nums.length >= 2) {
        min = Math.min(nums[0], nums[1]);
        max = Math.max(nums[0], nums[1]);
    }
    const val = min + Math.floor(Math.random() * (max - min + 1));
    return `🎲 Случайное число (${min}–${max}): *${val}*`;
}

// Конвертер валют (/конверт 100 USD в KGS)
async function convertCurrency(rawArgs) {
    const m = String(rawArgs || '').trim().match(/^(\d+(?:[.,]\d+)?)\s*([a-zA-Zа-яА-Я]{3})\s*(?:в|to|->|in)?\s*([a-zA-Zа-яА-Я]{3})?$/i);
    if (!m) {
        return '💱 Формат: `/конверт 100 USD в KGS` (поддерживаются KGS, USD, EUR, RUB, KZT, TRY, CNY, GBP)';
    }

    const amount = parseFloat(m[1].replace(',', '.'));
    const alias = { 'СОМ': 'KGS', 'РУБ': 'RUB', 'ТГ': 'KZT', 'ДОЛ': 'USD', 'ЕВР': 'EUR' };
    const from = (alias[m[2].toUpperCase()] || m[2].toUpperCase());
    const to = m[3] ? (alias[m[3].toUpperCase()] || m[3].toUpperCase()) : 'KGS';

    try {
        const now = Date.now();
        if (!fxCache.rates || now - fxCache.updatedAt > FX_TTL_MS) {
            const data = await fetchJson('https://open.er-api.com/v6/latest/USD', 8000);
            if (data?.result !== 'success' || !data?.rates) throw new Error('bad fx response');
            fxCache = { rates: data.rates, updatedAt: now };
        }

        const rFrom = fxCache.rates[from];
        const rTo = fxCache.rates[to];
        if (!rFrom || !rTo) {
            return `⚠️ Неизвестная валюта (${!rFrom ? from : to}). Попробуй USD, EUR, KGS, RUB, KZT.`;
        }

        const result = (amount / rFrom) * rTo;
        return `💱 *Конвертация:*\n*${amount} ${from}* ≈ *${result.toFixed(2)} ${to}*`;
    } catch {
        return '😵 Не удалось получить актуальные курсы валют, попробуй позже.';
    }
}

// Парсер команды /опрос Вопрос | Вариант 1 | Вариант 2 ...
function parsePollCommand(raw) {
    const parts = String(raw || '').split('|').map(s => s.trim()).filter(Boolean);
    if (parts.length < 3) return null;
    const name = parts[0].slice(0, 200);
    const values = parts.slice(1, 13).map(v => v.slice(0, 100));
    return { name, values, selectableCount: 1 };
}

module.exports = {
    calculateExpression,
    searchWikipedia,
    generatePassword,
    getRandomNumber,
    convertCurrency,
    parsePollCommand
};
