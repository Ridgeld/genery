import React, { useLayoutEffect, useRef } from 'react';
import { EASE_OUT, calm, gsap } from './core.js';

const last = new Map(); // где подложка стояла в момент, когда её убрали

/**
 * Подложка выбранного пункта. Рисуется внутри активного пункта, а при смене выбора переезжает от прежнего к новому.
 * group — имя набора: в каждом наборе одна подложка. В CSS у неё position: absolute.
 */
export default function Pill({ group, className, style, duration = 0.38 }) {
    const ref = useRef(null);

    useLayoutEffect(() => {
        const el = ref.current;
        const from = last.get(group);
        last.delete(group);
        const to = el.getBoundingClientRect();
        let tween;
        if (from && performance.now() - from.time < 100 && !calm() && to.width) {
            // Размер, а не масштаб: скругления не искажаются
            tween = gsap.fromTo(el, {
                x: from.rect.left - to.left, y: from.rect.top - to.top, width: from.rect.width, height: from.rect.height, boxSizing: 'border-box',
            }, { x: 0, y: 0, width: to.width, height: to.height, duration, ease: EASE_OUT, clearProps: 'x,y,width,height,boxSizing' });
        }
        return () => {
            last.set(group, { rect: el.getBoundingClientRect(), time: performance.now() });
            tween?.revert();
        };
    }, [group, duration]);

    return <span ref={ref} className={className} style={style} aria-hidden="true" />;
}
