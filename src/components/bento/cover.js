// Обложка профиля: цвет или градиент. Здесь решаем, каким текстом по ней писать.
import { contrast, mix } from '../widgets/custom/config.js';

const INK = '#121316';
const PAPER = '#FFFFFF';
const READABLE = 4.5;
const DEFAULT_COVER = '#0040F9';

// У новых аккаунтов записано просто 'blue': показываем фирменный синий, а не чистый #0000FF
const toCss = (cover) => (typeof cover === 'string' && cover && cover !== 'blue' ? cover : DEFAULT_COVER);
const stopsOf = (cover) => toCss(cover).match(/#[0-9a-f]{6}\b/gi) || [DEFAULT_COVER];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const isNear = (a, b) => rgb(a).every((c, i) => Math.abs(c - rgb(b)[i]) < 20);
const worst = (ink, stops) => Math.min(...stops.map((c) => contrast(ink, c)));

/** На такой обложке чёрная кнопка не видна */
export const isBlackCover = (cover) => worst(INK, stopsOf(cover)) < 1.5;

/** Фон и цвет текста плитки. По пёстрому градиенту не читается ни чёрный, ни белый: низ под текстом затемняем */
export function coverStyle(cover, pageColor) {
    const value = toCss(cover);
    const stops = stopsOf(value);
    const color = worst(INK, stops) >= worst(PAPER, stops) ? INK : PAPER;
    // Обложка в цвет страницы: плитке нужен контур
    const blends = stops.every((c) => isNear(c, pageColor));
    const outline = blends ? { outline: `2px solid ${color}33`, outlineOffset: -2 } : {};
    if (worst(color, stops) >= READABLE) return { background: value, color, ...outline };

    let shade = 0;
    while (shade < 0.7 && worst(PAPER, stops.map((c) => mix(c, '#000000', shade))) < READABLE) shade += 0.05;
    const veil = `rgba(0, 0, 0, ${shade.toFixed(2)})`;
    return { background: `linear-gradient(180deg, transparent 0%, ${veil} 45%), ${value}`, color: PAPER, ...outline };
}
