import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Motion, Presence } from './Motion.jsx';
import { BASE, EASE_OUT, FAST, calm, gsap } from './core.js';

const CLOSE_SHARE = 0.3;   // сколько высоты шторки надо протянуть, чтобы она закрылась
const FLICK = 0.6;         // или резко смахнуть вниз, пикселей в миллисекунду
let locks = 0;
let overflowBefore = '';

const Panel = forwardRef(function Panel({ className, style, label, onClose, escape, children }, outerRef) {
    const ref = useRef(null);
    const drag = useRef(null);
    useImperativeHandle(outerRef, () => ref.current);

    useEffect(() => {
        if (!escape) return undefined;
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [escape, onClose]);

    // Страница под шторкой не прокручивается. Шторки бывают одна над другой, поэтому считаем их
    useEffect(() => {
        if (!locks++) {
            overflowBefore = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
        }
        return () => { if (!--locks) document.body.style.overflow = overflowBefore; };
    }, []);

    const onPointerDown = (e) => {
        if (e.button || !e.target.closest('[data-sheet-grip]') || e.target.closest('button, input, a')) return;
        gsap.killTweensOf(ref.current);
        drag.current = { id: e.pointerId, start: e.clientY - gsap.getProperty(ref.current, 'y'), y: e.clientY, time: e.timeStamp, speed: 0 };
        ref.current.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dt = e.timeStamp - d.time;
        if (dt > 0) d.speed = (e.clientY - d.y) / dt;
        d.y = e.clientY;
        d.time = e.timeStamp;
        gsap.set(ref.current, { y: Math.max(0, e.clientY - d.start) });
    };
    const onPointerUp = (e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        drag.current = null;
        const y = gsap.getProperty(ref.current, 'y');
        const flicked = d.speed > FLICK && e.timeStamp - d.time < 80;
        if (e.type === 'pointerup' && y > 0 && (flicked || y > ref.current.offsetHeight * CLOSE_SHARE)) onClose();
        else gsap.to(ref.current, { y: 0, yPercent: 0, duration: calm() ? 0 : BASE, ease: EASE_OUT, clearProps: 'transform' });
    };

    return (
        <Motion
            ref={ref}
            className={className}
            style={style}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            from={{ yPercent: 100 }}
            duration={0.42}
            exitDuration={0.24}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
        >
            {children}
        </Motion>
    );
});

/**
 * Нижняя шторка: выезд, затемнение, закрытие по фону, Escape и свайпу вниз.
 * Тянуть можно за элемент с data-sheet-grip. escape={false}, если поверх открыта ещё одна шторка.
 */
const Sheet = forwardRef(function Sheet({ open, onClose, backdropClassName, escape = true, children, ...panel }, ref) {
    return createPortal(
        <Presence>
            {open && (
                <Motion key="sheet" className={backdropClassName} from={{ opacity: 0 }} duration={FAST} exitDuration={0.24} onClick={onClose}>
                    <Panel ref={ref} onClose={onClose} escape={escape} {...panel}>{children}</Panel>
                </Motion>
            )}
        </Presence>,
        document.body,
    );
});
export default Sheet;
