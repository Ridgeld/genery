import { useEffect, useLayoutEffect, useRef } from 'react';
import { BASE, EASE_IN, EASE_OUT, FAST, calm, gsap } from './core.js';

// Сдвиг и масштаб плитки держим в CSS-свойствах translate и scale: в transform GSAP вписал бы покачивание (rotate) из режима правки
const shifts = new WeakMap();

/** Сдвиг плитки: { x, y, scale }. После изменения вызвать paint(el) */
export function shiftOf(el) {
    if (!shifts.has(el)) shifts.set(el, { x: 0, y: 0, scale: 1 });
    return shifts.get(el);
}

export function paint(el) {
    const { x, y, scale } = shiftOf(el);
    el.style.translate = x || y ? `${x}px ${y}px` : '';
    el.style.scale = scale === 1 ? '' : String(scale);
}

/** Плавно меняет сдвиг плитки. Без аргументов ставит её на место */
export function glide(el, to = {}, options = {}) {
    const shift = shiftOf(el);
    gsap.killTweensOf(shift);
    return gsap.to(shift, {
        x: 0, y: 0, scale: 1, ...to, duration: calm() ? 0 : BASE, ease: EASE_OUT, ...options, onUpdate: () => paint(el),
    });
}

/** Плитка сжимается и исчезает, потом done() убирает её из данных */
export function vanish(el, done, to = { scale: 0.6 }) {
    if (calm()) { done(); return; }
    const { x, y } = shiftOf(el);
    gsap.to(el, { opacity: 0, duration: FAST, ease: EASE_IN });
    glide(el, { x, y, ...to }, {
        duration: FAST,
        ease: EASE_IN,
        onComplete: () => {
            done();
            // Данные могли оставить плитку на месте: возвращаем ей вид
            requestAnimationFrame(() => {
                if (!el.isConnected) return;
                gsap.set(el, { clearProps: 'opacity' });
                glide(el);
            });
        },
    });
}

/**
 * Плитки плавно переезжают на новые места и меняют размер, новые мягко появляются.
 * Места берём из offsetLeft/offsetTop: на них не влияют ни прокрутка, ни сдвиг, ни покачивание.
 * tiles — ref с объектом { id: элемент }, heldId — плитка под пальцем, её не трогаем.
 */
export default function useTileShift(gridRef, tiles, heldId) {
    const places = useRef(null);
    const sizing = useRef(new Map()); // el → анимация размера

    const measure = (el) => ({
        x: el.offsetLeft - gridRef.current.offsetLeft, y: el.offsetTop - gridRef.current.offsetTop, w: el.offsetWidth, h: el.offsetHeight,
    });

    useLayoutEffect(() => {
        const before = places.current;
        const gridWidth = gridRef.current.offsetWidth;
        const next = { width: gridWidth, map: new Map() };
        const animate = before && before.width === gridWidth && !calm();

        Object.values(tiles.current).forEach((el) => {
            if (!el) return;
            const old = before?.map.get(el);
            const tween = sizing.current.get(el);
            const seen = { w: el.offsetWidth, h: el.offsetHeight };
            if (tween) gsap.set(el, { width: '', height: '' }); // меряем итоговый размер, а не промежуточный
            const place = measure(el);
            next.map.set(el, place);
            const resized = old && (old.w !== place.w || old.h !== place.h);
            if (tween && !resized) gsap.set(el, { width: seen.w, height: seen.h });
            if (!animate) return;

            if (!old) {
                Object.assign(shiftOf(el), { scale: 0.8 });
                paint(el);
                glide(el, {}, { duration: BASE });
                gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: FAST, clearProps: 'opacity' });
                return;
            }
            if (el !== tiles.current[heldId] && (old.x !== place.x || old.y !== place.y)) {
                const shift = shiftOf(el);
                shift.x += old.x - place.x;
                shift.y += old.y - place.y;
                paint(el);
                glide(el);
            }
            if (resized) {
                const start = tween ? seen : old; // размер могли сменить на полпути
                tween?.kill();
                sizing.current.set(el, gsap.fromTo(el, { width: start.w, height: start.h }, {
                    width: place.w, height: place.h, duration: BASE, ease: EASE_OUT, clearProps: 'width,height', onComplete: () => sizing.current.delete(el),
                }));
            }
        });
        places.current = next;
    });

    // Поменялась ширина экрана: запоминаем новые места без анимации
    useEffect(() => {
        const observer = new ResizeObserver(() => {
            if (!places.current || !gridRef.current || places.current.width === gridRef.current.offsetWidth) return;
            const map = new Map();
            Object.values(tiles.current).forEach((el) => el && map.set(el, measure(el)));
            places.current = { width: gridRef.current.offsetWidth, map };
        });
        observer.observe(gridRef.current);
        return () => observer.disconnect();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
