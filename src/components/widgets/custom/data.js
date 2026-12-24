// Данные виджета (то, что вводит пользователь) и всё, что из них считается
import { isoDate, parseDay } from './config.js';

export const today = () => isoDate(new Date());
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function plural(n, [one, few, many]) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b === 1) return one;
    return b > 1 && b < 5 ? few : many;
}

export const formatNumber = (n) => String(Math.round(n * 100) / 100).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
export const shortNumber = (n) => {
    if (Math.abs(n) >= 1e6) return `${String(Math.round(n / 1e5) / 10).replace('.', ',')}м`;
    if (Math.abs(n) >= 1e4) return `${String(Math.round(n / 100) / 10).replace('.', ',')}к`;
    return formatNumber(n);
};

/** Последние 7 дней, сегодня — последний */
export const lastDays = (count = 7) => Array.from({ length: count }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (count - 1 - i));
    return isoDate(d);
});

export function countOf(config, data) {
    if (config.options.daily && data.day !== today()) return 0;
    return Number(data.count) || 0;
}
export const withCount = (config, data, count) => ({ ...data, count: Math.max(0, count), day: today() });

export const todosOf = (config, data) => (Array.isArray(data.items)
    ? data.items
    : config.options.items.map((text, i) => ({ id: `o${i}`, text, done: false })));

export const entriesOf = (data) => (Array.isArray(data.entries) ? data.entries : []);
export const weekSums = (data) => {
    const days = lastDays();
    return days.map((day) => entriesOf(data).filter((e) => e.day === day).reduce((sum, e) => sum + e.amount, 0));
};

export const marksOf = (data) => (data.marks && typeof data.marks === 'object' ? data.marks : {});
export function streakOf(data) {
    const marks = marksOf(data);
    const d = new Date();
    if (!marks[isoDate(d)]) d.setDate(d.getDate() - 1); // сегодня ещё не отмечено — серия не сгорела
    let streak = 0;
    while (marks[isoDate(d)]) {
        streak += 1;
        d.setDate(d.getDate() - 1);
    }
    return streak;
}
export const toggleMark = (data, day) => {
    const { [day]: was, ...rest } = marksOf(data);
    return { ...data, marks: was ? rest : { ...rest, [day]: true } };
};

export const noteOf = (config, data) => (typeof data.text === 'string' ? data.text : config.options.text);

export function daysUntil(iso) {
    const target = parseDay(iso);
    const now = new Date();
    return Math.round((target - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
}

/** После доработки репликой: новые дела и текст из конфига переносим в данные, введённое пользователем не теряем */
export function mergeData(data, before, after) {
    if (before.type !== after.type) return {};
    if (after.type === 'todo' && Array.isArray(data.items)) {
        const added = after.options.items.filter((t) => !before.options.items.includes(t) && !data.items.some((i) => i.text === t));
        const removed = before.options.items.filter((t) => !after.options.items.includes(t));
        return {
            ...data,
            items: [...data.items.filter((i) => !removed.includes(i.text)), ...added.map((text) => ({ id: newId(), text, done: false }))],
        };
    }
    if (after.type === 'note' && after.options.text !== before.options.text) return { ...data, text: after.options.text };
    return data;
}
