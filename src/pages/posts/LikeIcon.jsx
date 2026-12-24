import React, { useLayoutEffect, useRef } from 'react';
import { EASE_POP, calm, gsap } from '../../motion/core.js';

const HEART = 'M32.175 17.0824L18.0158 31L3.85639 17.0824C2.92246 16.1805 2.18681 15.0964 1.69577 13.8984C1.20474 12.7004 0.968955 11.4145 1.00327 10.1216C1.03758 8.82878 1.34126 7.55698 1.89515 6.3863C2.44906 5.21564 3.24119 4.17148 4.22167 3.31958C5.20216 2.46766 6.34977 1.82646 7.59221 1.43635C8.83465 1.04624 10.145 0.915671 11.4408 1.05285C12.7367 1.19004 13.9898 1.59201 15.1213 2.23346C16.2529 2.87491 17.2384 3.74194 18.0158 4.77994C18.7964 3.74948 19.783 2.89001 20.9139 2.25538C22.0446 1.62074 23.2952 1.22458 24.5873 1.09168C25.8796 0.958777 27.1854 1.09201 28.4233 1.48303C29.6612 1.87405 30.8045 2.51445 31.7815 3.36414C32.7585 4.21383 33.5483 5.25452 34.1015 6.42108C34.6546 7.58763 34.9592 8.85495 34.9962 10.1437C35.0331 11.4325 34.8015 12.7149 34.3162 13.9108C33.8307 15.1066 33.1018 16.1903 32.175 17.0936';

/** Сердце: при лайке подпрыгивает и заливается, при отмене чуть сжимается */
export default function LikeIcon({ liked, color }) {
    const ref = useRef(null);
    const before = useRef(liked);

    useLayoutEffect(() => {
        if (before.current === liked) return undefined;
        before.current = liked;
        if (calm()) return undefined;
        const tween = gsap.fromTo(ref.current, { scale: liked ? 0.5 : 0.8 }, {
            scale: 1, duration: liked ? 0.45 : 0.25, ease: liked ? EASE_POP : 'power2.out', transformOrigin: '50% 50%',
        });
        return () => { tween.progress(1).kill(); };
    }, [liked]);

    return (
        <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 32" fill="none">
            <path d={HEART} fill={liked ? color : 'none'} stroke={liked ? 'none' : color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}
