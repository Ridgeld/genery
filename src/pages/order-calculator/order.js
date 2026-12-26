// Расчёт заказа и свои блюда, без интерфейса. Строка чека: { id, name, price, count }

export const MENU = [
    { name: 'Шаурма классика', price: 200 },
    { name: '4 сыра', price: 275 },
    { name: 'Запечённая', price: 220 },
    { name: 'Ассорти', price: 250 },
    { name: 'Бургер с курицей', price: 180 },
    { name: 'Сэндвич', price: 150 },
];

export const MAX_PRICE = 99999;
const LITRES = [0.5, 0.8]; // на одну позицию, от и до

/** Та же позиция по той же цене складывается. Если цену поправили, новая встаёт отдельной строкой */
export function addDish(lines, dish) {
    const same = lines.find((line) => line.name === dish.name && line.price === dish.price);
    if (same) return changeCount(lines, same.id, 1);
    const id = Math.max(0, ...lines.map((line) => line.id)) + 1;
    return [...lines, { id, name: dish.name, price: dish.price, count: 1 }];
}

export function changeCount(lines, id, by) {
    return lines
        .map((line) => (line.id === id ? { ...line, count: line.count + by } : line))
        .filter((line) => line.count > 0);
}

/** Из поля берём только цифры, пустое поле считается нулём */
export const parsePrice = (text) => Math.min(MAX_PRICE, Number(text.replace(/\D/g, '')) || 0);

export function changePrice(lines, id, text) {
    const price = parsePrice(text);
    return lines.map((line) => (line.id === id ? { ...line, price } : line));
}

export const countDish = (lines, name) => lines.reduce((sum, line) => sum + (line.name === name ? line.count : 0), 0);

export function totalsOf(lines) {
    const count = lines.reduce((sum, line) => sum + line.count, 0);
    return {
        count,
        price: lines.reduce((sum, line) => sum + line.count * line.price, 0),
        litres: LITRES.map((perOne) => Math.round(count * perOne * 10) / 10),
    };
}

/* ---------- свои блюда: { id, name, price }, хранятся на устройстве ---------- */

const KEY = 'genery.orderDishes';
export const MAX_NAME = 40;

const cleanName = (name) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
const isSame = (a, b) => a.toLowerCase() === b.toLowerCase();

export function loadDishes() {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY));
        if (!Array.isArray(saved)) return [];
        return saved.filter((dish) => dish && typeof dish.id === 'string' && typeof dish.name === 'string' && dish.price > 0);
    } catch {
        return [];
    }
}

export function saveDishes(dishes) {
    try {
        localStorage.setItem(KEY, JSON.stringify(dishes));
    } catch (error) {
        console.error('Не удалось сохранить свои блюда', error);
    }
}

/** Проверяет то, что ввели в форме: { dish } или { error, field } */
export function checkDish(dishes, { id, name, price }) {
    const dish = { id: id || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: cleanName(name), price: parsePrice(price) };
    if (!dish.name) return { error: 'Введи название', field: 'name' };
    if ([...MENU, ...dishes].some((other) => other.id !== dish.id && isSame(other.name, dish.name))) {
        return { error: 'Такое блюдо уже есть в меню', field: 'name' };
    }
    if (!dish.price) return { error: 'Введи цену', field: 'price' };
    return { dish };
}

/** Блюдо переименовали или поменяли цену: исправляем и в чеке, кроме строк, где цену правили вручную */
export const updateLines = (lines, before, after) => lines.map((line) => (line.name === before.name
    ? { ...line, name: after.name, price: line.price === before.price ? after.price : line.price }
    : line));
