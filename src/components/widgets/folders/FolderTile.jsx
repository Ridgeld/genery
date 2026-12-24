import React, { useContext, useLayoutEffect, useRef, useState } from 'react';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import { contrast } from '../custom/config.js';
import { plural } from '../custom/data.js';
import { backOf, inkOf, tintOf } from './color.js';
import { DEFAULT_NAME } from './store.js';
import styles from './FolderTile.module.scss';

export const widgetsCount = (n) => (n ? `${n} ${plural(n, ['виджет', 'виджета', 'виджетов'])}` : 'Пусто');

// Как карточки торчат из кармана: размер, шаг веера и сколько их помещается
const FAN = {
    '1x1': { width: 62, height: 78, step: 31, max: 3, top: 15 },
    '2x1': { width: 70, height: 84, step: 53, max: 5, top: 15 },
    '2x2': { width: 118, height: 150, step: 58, max: 4, top: 32 },
};

/** Передний край кармана: язычок слева и плавный спуск вправо */
function pocketPath(w, h) {
    const tab = Math.min(w * 0.42, 130);
    const drop = 15;
    return `M0 18Q0 1 17 1H${tab - 12}C${tab + 4} 1 ${tab + 2} ${drop + 1} ${tab + 20} ${drop + 1}H${w - 17}Q${w} ${drop + 1} ${w} ${drop + 18}V${h}H0Z`;
}

/** Мини-карточка виджета. info = { name, background, ink, icon } */
export function MiniCard({ info, className = '', style, showName }) {
    return (
        <div className={`${styles.card} ${className}`} style={{ background: info.background, color: info.ink, ...style }}>
            <span className={styles.icon}>{info.icon}</span>
            {showName && <span className={styles.cardName}>{info.name}</span>}
        </div>
    );
}

/** Плитка папки. infoOf(tileId) описывает лежащие внутри виджеты, isTarget — над папкой держат плитку */
function FolderTile({ folder, size = '1x1', infoOf, isTarget = false, onOpen }) {
    const { theme } = useContext(ElementContext);
    const pocketRef = useRef(null);
    const [box, setBox] = useState(null);

    useLayoutEffect(() => {
        const el = pocketRef.current;
        const measure = () => setBox({ w: el.offsetWidth, h: el.offsetHeight });
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    const { color } = folder;
    const back = backOf(color);
    const page = theme.background_color;
    const blends = /^#[0-9a-f]{6}$/i.test(page) && Math.min(contrast(tintOf(back), page), contrast(tintOf(color), page)) < 1.4;

    const fan = FAN[size] || FAN['1x1'];
    const cards = folder.items.slice(0, fan.max).map((i) => ({ id: i.id, info: infoOf(i.id) })).filter((c) => c.info);
    // В пустой папке лежат чистые листы
    const sheets = cards.length ? cards : [{ id: 'a' }, { id: 'b' }];
    const middle = (sheets.length - 1) / 2;
    const path = box && pocketPath(box.w, box.h);

    return (
        <div
            className={[styles.folder, styles[`size-${size}`], blends ? styles.outlined : '', isTarget ? styles.target : ''].join(' ')}
            style={{ background: back, color: inkOf(color), '--folder': color, '--tint': tintOf(color) }}
            role="button"
            tabIndex={0}
            aria-label={`Папка «${folder.name || DEFAULT_NAME}», ${widgetsCount(folder.items.length).toLowerCase()}`}
            onClick={onOpen}
            onKeyDown={(e) => {
                if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                onOpen?.();
            }}
        >
            <div className={styles.cards} aria-hidden="true">
                {sheets.map(({ id, info }, i) => {
                    const shift = i - middle;
                    const place = {
                        width: fan.width,
                        height: fan.height,
                        top: fan.top + Math.abs(shift) * 5,
                        marginLeft: -fan.width / 2,
                        '--x': `${shift * fan.step}px`,
                        '--turn': `${shift * 8 + (sheets.length === 1 ? -5 : 0)}deg`,
                    };
                    return info
                        ? <MiniCard key={id} info={info} className={styles.fanned} style={place} showName={size === '2x2'} />
                        : <div key={id} className={`${styles.card} ${styles.fanned} ${styles.blank}`} style={place} />;
                })}
            </div>

            <div className={styles.pocket} ref={pocketRef}>
                <div className={`${styles.front} ${styles[folder.front]}`} style={path ? { clipPath: `path('${path}')` } : undefined} />
                {path && (
                    <svg className={styles.edge} width={box.w} height={box.h} aria-hidden="true">
                        <path d={path} fill="none" stroke="#FFFFFF" strokeOpacity={folder.front === 'glass' ? 0.42 : 0.2} strokeWidth="1.5" />
                    </svg>
                )}
                <div className={styles.label}>
                    <span className={styles.name}>{folder.name || DEFAULT_NAME}</span>
                    <span className={styles.count}>{widgetsCount(folder.items.length)}</span>
                </div>
            </div>
        </div>
    );
}

export default FolderTile;
