import React, {
    Children, createContext, forwardRef, isValidElement, useContext, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useReducer, useRef,
} from 'react';
import { BASE, EASE_IN, EASE_OUT, calm, gsap } from './core.js';

const PresenceContext = createContext(null);

function Slot({ present, enter, onGone, children }) {
    const leaving = useRef(new Set()); // анимации ухода, которых ждём
    const live = useRef({});
    live.current = { present, onGone };
    const hold = useRef(() => {
        const token = {};
        leaving.current.add(token);
        return (finished) => {
            leaving.current.delete(token);
            if (finished && !leaving.current.size && !live.current.present) live.current.onGone();
        };
    });
    const value = useMemo(() => ({ present, enter, hold: hold.current }), [present, enter]);

    // Эффекты детей уже отработали: если никто не анимирует уход, убираем сразу
    useEffect(() => {
        if (!present && !leaving.current.size) live.current.onGone();
    }, [present]);

    return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>;
}

/**
 * Держит убранные элементы на экране, пока не закончится их анимация ухода.
 * Дети — с key; уход описывают компоненты Motion внутри. enter={false} — первые дети появляются без анимации.
 */
export function Presence({ children, enter = true }) {
    const [, refresh] = useReducer((n) => n + 1, 0);
    const shown = useRef([]);
    const gone = useRef(new Set());
    const started = useRef(false);

    const current = Children.toArray(children).filter(isValidElement);
    const keys = new Set(current.map((c) => c.key));
    const list = [...current];
    shown.current.forEach((old, i) => {
        if (keys.has(old.key) || gone.current.has(old.key)) return;
        // Уходящий остаётся сразу после того соседа, за которым стоял
        const before = shown.current.slice(0, i).reverse().find((o) => list.some((l) => l.key === o.key));
        list.splice(before ? list.findIndex((l) => l.key === before.key) + 1 : 0, 0, old);
    });

    useLayoutEffect(() => {
        shown.current = list;
        gone.current.clear();
    });
    useEffect(() => { started.current = true; }, []);

    return list.map((child) => (
        <Slot
            key={child.key}
            present={keys.has(child.key)}
            enter={enter || started.current}
            onGone={() => { gone.current.add(child.key); refresh(); }}
        >
            {child}
        </Slot>
    ));
}

const REST = { opacity: 1, autoAlpha: 1, scale: 1, scaleX: 1, scaleY: 1, height: 'auto' };
const restOf = (from) => Object.fromEntries(Object.keys(from).map((key) => [key, REST[key] ?? 0]));

/**
 * Элемент, который появляется из состояния from и уходит в exit (по умолчанию туда же).
 * Конечное состояние — обычный вид элемента; to нужен, если в CSS у свойства не ноль (например, свой отступ).
 * Внутри Presence уходит, когда его убрали; вне Presence видимостью управляет show, а элемент остаётся в разметке.
 */
export const Motion = forwardRef(function Motion({
    as: Tag = 'div', from, to, exit = from, show = true, duration = BASE, exitDuration = duration * 0.7, ease = EASE_OUT, exitEase = EASE_IN, delay = 0, ...props
}, outerRef) {
    const ref = useRef(null);
    const presence = useContext(PresenceContext);
    const visible = show && (presence ? presence.present : true);
    const first = useRef(true);
    useImperativeHandle(outerRef, () => ref.current);

    useLayoutEffect(() => {
        const el = ref.current;
        const isFirst = first.current;
        first.current = false;
        const animated = [...new Set([...Object.keys(from), ...Object.keys(exit)])];
        const still = calm();
        // В покое на элементе не остаётся transform: иначе position: fixed внутри него считался бы от него
        const settle = () => gsap.set(el, { clearProps: animated.map((p) => (p === 'autoAlpha' ? 'opacity,visibility' : p)).join(',') });

        el.style.pointerEvents = visible ? '' : 'none'; // уходящее уже не нажимается
        if (visible) {
            if (still || (isFirst && presence && !presence.enter)) { settle(); return undefined; }
            el.dataset.motion = ''; // по этой метке CSS-анимации появления уступают место
            const rest = { ...restOf(exit), ...restOf(from), ...to, duration, ease, delay, overwrite: 'auto', onComplete: settle };
            const tween = isFirst ? gsap.fromTo(el, from, rest) : gsap.to(el, { ...rest, delay: 0 });
            return () => { tween.kill(); };
        }
        if (isFirst || still) { gsap.set(el, exit); return undefined; }
        const release = presence?.hold();
        let finished = false;
        const tween = gsap.to(el, {
            ...exit, duration: exitDuration, ease: exitEase, overwrite: 'auto', onComplete: () => { finished = true; release?.(true); },
        });
        return () => {
            tween.kill();
            if (!finished) release?.(false);
        };
    }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

    // StrictMode проверяет эффекты дважды на том же элементе: второй раз тоже первый
    useLayoutEffect(() => () => { first.current = true; }, []);

    return <Tag ref={ref} {...props} />;
});
