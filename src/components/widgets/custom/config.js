// Конфиг кастомного виджета = тип готового блока + оформление + настройки.
// И ИИ, и локальный сборщик отдают только такой JSON; код от модели никогда не выполняется.
// normalizeConfig приводит любой ответ к безопасному виду: неизвестное заменяет, числа зажимает в границы.

export const CONFIG_VERSION = 1;
export const SIZES = ['1x1', '2x1', '2x2'];

export const TYPES = {
    weather: { name: 'Погода', title: 'Погода', size: '2x1' },
    counter: { name: 'Счётчик', title: 'Стаканов воды', size: '1x1' },
    countdown: { name: 'Отсчёт', title: 'До события', size: '1x1' },
    todo: { name: 'Список дел', title: 'Дела на сегодня', size: '2x2' },
    expenses: { name: 'Расходы', title: 'За 7 дней', size: '2x1' },
    habit: { name: 'Привычка', title: 'Привычка', size: '2x1' },
    note: { name: 'Заметка', title: 'Заметка', size: '2x1' },
    clock: { name: 'Часы', title: 'Сейчас', size: '1x1' },
};

export const COLORS = {
    blue: '#299CFF', sky: '#00C2FF', navy: '#0038FF', lime: '#D7F25A', green: '#22B573', mint: '#A8EBCB',
    orange: '#FF8A3D', yellow: '#FFD43B', red: '#F0384B', pink: '#FF7FB0', purple: '#7A5CFF', lilac: '#E6DFFF',
    white: '#FFFFFF', gray: '#E3E5E9', black: '#121316', beige: '#F1E7D6', brown: '#8A5A3B',
};

export const FONTS = {
    noto: { name: 'Обычный', family: "'Noto Sans', sans-serif" },
    rounded: { name: 'Округлый', family: "'Nunito', 'Noto Sans', sans-serif", google: 'Nunito:wght@600;800' },
    wide: { name: 'Широкий', family: "'Unbounded', 'Noto Sans', sans-serif", google: 'Unbounded:wght@500;700' },
    serif: { name: 'С засечками', family: "'Playfair Display', Georgia, serif", google: 'Playfair+Display:wght@600;800' },
    mono: { name: 'Моноширинный', family: "'JetBrains Mono', monospace", google: 'JetBrains+Mono:wght@500;700' },
};

export const GLYPHS = ['sparkle', 'star', 'burst', 'star8', 'asterisk', 'none'];
export const LAYOUTS = ['bottom', 'top', 'center'];       // где стоит главное значение
export const ALIGNS = ['left', 'center', 'right'];
export const SCALES = ['s', 'm', 'l'];
export const RADIUS = [0, 44];
export const PADDING = [10, 28];

/* ---------- цвет ---------- */

const HEX = /^#[0-9a-f]{6}$/i;
const toHex = (value) => {
    if (typeof value !== 'string') return null;
    const v = value.trim();
    if (COLORS[v]) return COLORS[v];
    if (/^#[0-9a-f]{3}$/i.test(v)) return '#' + v.slice(1).split('').map((c) => c + c).join('').toUpperCase();
    return HEX.test(v) ? v.toUpperCase() : null;
};
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex) => {
    const [r, g, b] = rgb(hex).map((c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
};
export const mix = (a, b, t) => {
    const x = rgb(a), y = rgb(b);
    return '#' + x.map((c, i) => Math.round(c + (y[i] - c) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
};

const INK = '#121316';
const PAPER = '#FFFFFF';
/** Цвет текста всегда считаем сами, чтобы виджет оставался читаемым на любом фоне */
export function inkFor(bg, bg2) {
    const worst = (c) => Math.min(contrast(c, bg), contrast(c, bg2 || bg));
    // Белый на ярких брендовых цветах выглядит привычнее, берём его, если крупный текст читается
    return worst(PAPER) >= 2.8 || worst(PAPER) >= worst(INK) ? PAPER : INK;
}

// Градиент из слишком разных цветов не даёт прочитать текст: подтягиваем второй цвет к первому
function readableGradient(bg, bg2) {
    let end = bg2;
    for (let i = 0; end && i < 8; i++) {
        const ink = inkFor(bg, end);
        if (Math.min(contrast(ink, bg), contrast(ink, end)) >= 2.8) break;
        end = mix(end, bg, 0.25);
    }
    return end;
}

/* ---------- приведение к безопасному виду ---------- */

const pick = (value, list, fallback) => (list.includes(value) ? value : fallback);
const clamp = (value, [min, max], fallback) => {
    const n = Number(value);
    return value !== null && value !== '' && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
const text = (value, max, fallback = '') => {
    if (typeof value !== 'string') return fallback;
    const t = value.replace(/\s+/g, ' ').trim().slice(0, max);
    return t || fallback;
};

export const isoDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parseDay = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 ? d : null;
};

function normalizeOptions(type, raw) {
    const o = raw && typeof raw === 'object' ? raw : {};
    switch (type) {
        case 'weather':
            return { city: text(o.city, 60, 'Бишкек') };
        case 'counter':
            return {
                goal: clamp(o.goal, [0, 1000000], 8),
                step: clamp(o.step, [1, 100000], 1),
                daily: o.daily !== false,
            };
        case 'countdown': {
            const nextYear = `${new Date().getFullYear() + 1}-01-01`;
            return { date: parseDay(o.date) ? o.date : nextYear };
        }
        case 'todo':
            return { items: (Array.isArray(o.items) ? o.items : []).map((i) => text(i, 80)).filter(Boolean).slice(0, 20) };
        case 'expenses':
            return { currency: text(o.currency, 5, 'сом') };
        case 'note':
            return { text: typeof o.text === 'string' ? o.text.trim().slice(0, 500) : '' };
        default:
            return {};
    }
}

export function normalizeConfig(raw) {
    const c = raw && typeof raw === 'object' ? raw : {};
    const s = c.style && typeof c.style === 'object' ? c.style : {};
    const type = TYPES[c.type] ? c.type : 'note';
    const bg = toHex(s.bg) || COLORS.blue;
    return {
        version: CONFIG_VERSION,
        type,
        title: text(c.title, 40, TYPES[type].title),
        size: pick(c.size, SIZES, TYPES[type].size),
        style: {
            bg,
            bg2: readableGradient(bg, toHex(s.bg2)),
            font: FONTS[s.font] ? s.font : 'noto',
            scale: pick(s.scale, SCALES, 'm'),
            radius: clamp(s.radius, RADIUS, 24),
            padding: clamp(s.padding, PADDING, 16),
            layout: pick(s.layout, LAYOUTS, 'bottom'),
            align: pick(s.align, ALIGNS, 'left'),
            glyph: pick(s.glyph, GLYPHS, 'sparkle'),
            grain: s.grain === true,
        },
        options: normalizeOptions(type, c.options),
    };
}

/** Шрифт загружаем, только когда он понадобился виджету */
export function ensureFont(font) {
    const google = FONTS[font]?.google;
    if (!google || document.getElementById(`font-${font}`)) return;
    const link = document.createElement('link');
    link.id = `font-${font}`;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${google}&display=swap`;
    document.head.appendChild(link);
}
