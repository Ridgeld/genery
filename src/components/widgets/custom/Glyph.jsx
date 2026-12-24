import React from 'react';

const star = (points, inner, r = 50) => {
    const out = [];
    for (let i = 0; i < points * 2; i++) {
        const radius = i % 2 ? r * inner : r;
        const a = (Math.PI * i) / points - Math.PI / 2;
        out.push(`${(50 + radius * Math.cos(a)).toFixed(1)},${(50 + radius * Math.sin(a)).toFixed(1)}`);
    }
    return out.join(' ');
};

const SHAPES = {
    sparkle: <path d="M50 0C53 32 68 47 100 50C68 53 53 68 50 100C47 68 32 53 0 50C32 47 47 32 50 0Z" />,
    star: <polygon points={star(5, 0.52, 44)} stroke="currentColor" strokeWidth="12" strokeLinejoin="round" />,
    burst: <polygon points={star(16, 0.8)} />,
    star8: <polygon points={star(8, 0.45)} />,
    asterisk: (
        <g stroke="currentColor" strokeWidth="13" strokeLinecap="round">
            <path d="M50 8V92M13.6 29L86.4 71M86.4 29L13.6 71" />
        </g>
    ),
};

// Фирменные фигуры Genery: искра, звезда, «взрыв», восьмиконечная звезда, астериск
export default function Glyph({ name, className, ...rest }) {
    if (!SHAPES[name]) return null;
    return (
        <svg viewBox="0 0 100 100" fill="currentColor" className={className} aria-hidden="true" {...rest}>
            {SHAPES[name]}
        </svg>
    );
}
