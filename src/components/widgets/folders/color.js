// Цвет папки — строка из наборов пользователя: #RRGGBB или linear-gradient(...).
import colorCircles from '../../../themes/ColorCircles.js';
import { contrast, inkFor, mix } from '../custom/config.js';

const HEX = /^#[0-9a-f]{6}$/i;
const HEXES = /#[0-9a-f]{6}/gi;
const PALETTE = colorCircles.flatMap((set) => set.colors);

export const isFolderColor = (value) => typeof value === 'string' && (HEX.test(value) || PALETTE.includes(value));

const hexesOf = (color) => color.match(HEXES) || ['#121316'];
/** Один сплошной цвет вместо градиента: для рамок и сравнения контраста */
export const tintOf = (color) => hexesOf(color)[0];

/** Цвет текста. Название стоит слева, поэтому у градиента важнее его начало */
export function inkOf(color) {
    const [from, to = from] = hexesOf(color);
    return inkFor(mix(from, to, 0.35));
}

// Умножаем цвет сам на себя: он становится глубже, но жёлтый и лаймовый не грязнеют
const deepen = (hex) => mix(hex, '#' + [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16);
    return Math.round((c * c) / 255).toString(16).padStart(2, '0');
}).join(''), 0.7);

function backOfHex(hex) {
    if (contrast(hex, '#121316') < 1.6) return mix(hex, '#FFFFFF', 0.16);
    const back = deepen(hex);
    return contrast(back, hex) < 1.12 ? mix(back, '#121316', 0.12) : back;
}

/** Задняя стенка папки: тот же цвет или градиент, но глубже */
export const backOf = (color) => color.replace(HEXES, backOfHex);
