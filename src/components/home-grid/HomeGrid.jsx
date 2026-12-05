import React, { useContext, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ElementContext } from '../../providers/ElementProvider.jsx';
import styles from './HomeGrid.module.scss';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE = 10;
const EDGE_SCROLL_ZONE = 70;

const EditIcon = ({ color }) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="3" y="3" width="7" height="7" rx="2" stroke={color} strokeWidth="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" stroke={color} strokeWidth="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" stroke={color} strokeWidth="2" />
        <path d="M17.5 14V21M14 17.5H21" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
);

const DoneIcon = ({ color }) => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 12.5L9.5 18L20 6" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

// Развернуть до 2x2
const ExpandIcon = ({ color }) => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 4H20V10M10 20H4V14M20 4L13.5 10.5M4 20L10.5 13.5" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

// Свернуть
const CollapseIcon = ({ color }) => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M20 10H14V4M4 14H10V20M14 10L20.5 3.5M10 14L3.5 20.5" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const MinusIcon = ({ color }) => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M5 12H19" stroke={color} strokeWidth="2.8" strokeLinecap="round" />
    </svg>
);

const sizeArea = (size) => size.split('x').reduce((a, b) => a * Number(b), 1);

/**
 * Сетка главного экрана с режимом редактирования:
 * - кнопка-иконка над сеткой или долгое нажатие на плитку включают редактирование;
 * - плитки перетаскиваются (мышь и палец), размер меняется кнопкой на плитке;
 * - виджеты можно убрать кнопкой «минус».
 *
 * items — [{ id, size }]; getSizes(id) — допустимые размеры; renderTile(id, size) — содержимое плитки.
 */
function HomeGrid({ items, onChange, renderTile, getSizes, canRemove, onRemove, footer }) {
    const { theme } = useContext(ElementContext);
    const [editing, setEditing] = useState(false);
    const [dragId, setDragId] = useState(null);

    const tileRefs = useRef({});
    const drag = useRef(null);
    const press = useRef(null);
    const suppressClick = useRef(false);
    const itemsRef = useRef(items);
    itemsRef.current = items;

    // Держим перетаскиваемую плитку под пальцем, даже когда сетка под ней перестроилась
    const placeDragged = () => {
        const d = drag.current;
        const el = d && tileRefs.current[d.id];
        if (!el) return;
        el.style.transform = 'none';
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${d.x - d.grabX - r.left}px, ${d.y - d.grabY - r.top}px) scale(1.04)`;
    };
    useLayoutEffect(placeDragged, [items]);

    const tileUnderPointer = (x, y, exceptId) => {
        for (const item of itemsRef.current) {
            if (item.id === exceptId) continue;
            const el = tileRefs.current[item.id];
            if (!el) continue;
            const r = el.getBoundingClientRect();
            if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return item.id;
        }
        return null;
    };

    const clearPress = () => {
        if (press.current) clearTimeout(press.current.timer);
        press.current = null;
    };

    const startDrag = (id, e) => {
        const el = tileRefs.current[id];
        if (!el) return;
        const r = el.getBoundingClientRect();
        drag.current = { id, grabX: e.clientX - r.left, grabY: e.clientY - r.top, x: e.clientX, y: e.clientY, lastTarget: null };
        try { el.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ }
        setDragId(id);
        placeDragged();
    };

    const handlePointerDown = (id) => (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        if (editing) {
            e.preventDefault();
            startDrag(id, e);
            return;
        }
        // Долгое нажатие включает редактирование (как на домашнем экране телефона)
        const { clientX, clientY, pointerId } = e;
        clearPress();
        press.current = {
            x: clientX,
            y: clientY,
            timer: setTimeout(() => {
                suppressClick.current = true;
                setEditing(true);
                if (navigator.vibrate) navigator.vibrate(10);
                startDrag(id, { clientX, clientY, pointerId });
                press.current = null;
            }, LONG_PRESS_MS),
        };
    };

    const handlePointerMove = (e) => {
        if (press.current) {
            if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > MOVE_TOLERANCE) clearPress();
            return;
        }
        const d = drag.current;
        if (!d) return;
        d.x = e.clientX;
        d.y = e.clientY;

        if (e.clientY < EDGE_SCROLL_ZONE) window.scrollBy(0, -12);
        else if (e.clientY > window.innerHeight - EDGE_SCROLL_ZONE) window.scrollBy(0, 12);

        const target = tileUnderPointer(e.clientX, e.clientY, d.id);
        if (target && target !== d.lastTarget) {
            const list = [...itemsRef.current];
            const from = list.findIndex((i) => i.id === d.id);
            const to = list.findIndex((i) => i.id === target);
            const [moved] = list.splice(from, 1);
            list.splice(to, 0, moved);
            onChange(list);
        }
        d.lastTarget = target;
        placeDragged();
    };

    const handlePointerUp = () => {
        clearPress();
        const d = drag.current;
        if (!d) return;
        const el = tileRefs.current[d.id];
        if (el) el.style.transform = '';
        drag.current = null;
        setDragId(null);
    };

    const handleClickCapture = (e) => {
        if (e.target.closest('[data-tile-control]')) return; // кнопки размера и удаления
        if (suppressClick.current || editing) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
        }
    };

    const toggleSize = (id) => {
        const sizes = getSizes(id);
        onChange(items.map((item) => {
            if (item.id !== id) return item;
            const next = sizes[(sizes.indexOf(item.size) + 1) % sizes.length];
            return { ...item, size: next };
        }));
    };

    const iconColor = theme.text_first_color;

    return (
        <div className={styles.grid}>
            <div className={styles.toolbar}>
                <button
                    className={styles['toolbar-button']}
                    style={{ background: editing ? theme.first_color : theme.element_first_color }}
                    onClick={() => setEditing((v) => !v)}
                    aria-label={editing ? 'Готово' : 'Настроить плитки'}
                    title={editing ? 'Готово' : 'Настроить плитки'}
                >
                    {editing ? <DoneIcon color={theme.text_third_color || '#FFFFFF'} /> : <EditIcon color={iconColor} />}
                </button>
            </div>

            {items.map(({ id, size }) => {
                const sizes = getSizes(id);
                const isBig = sizeArea(size) > sizeArea(sizes[0]);
                return (
                    <motion.div
                        key={id}
                        ref={(el) => { tileRefs.current[id] = el; }}
                        layout={dragId !== id}
                        transition={{ type: 'spring', stiffness: 520, damping: 42 }}
                        className={[
                            styles.tile,
                            styles[`size-${size}`],
                            editing ? styles.editing : '',
                            dragId === id ? styles.dragging : '',
                        ].join(' ')}
                        onPointerDown={handlePointerDown(id)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        onClickCapture={handleClickCapture}
                        onContextMenu={(e) => e.preventDefault()}
                    >
                        {renderTile(id, size)}

                        {editing && (
                            <>
                                <div className={styles.shield} />
                                {sizes.length > 1 && (
                                    <button
                                        className={`${styles.control} ${styles['control-size']}`}
                                        style={{ background: theme.element_second_color }}
                                        data-tile-control
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => { e.stopPropagation(); toggleSize(id); }}
                                        aria-label={isBig ? 'Уменьшить плитку' : 'Увеличить плитку'}
                                    >
                                        {isBig ? <CollapseIcon color={iconColor} /> : <ExpandIcon color={iconColor} />}
                                    </button>
                                )}
                                {canRemove(id) && (
                                    <button
                                        className={`${styles.control} ${styles['control-remove']}`}
                                        style={{ background: theme.element_second_color }}
                                        data-tile-control
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => { e.stopPropagation(); onRemove(id); }}
                                        aria-label="Убрать с главного экрана"
                                    >
                                        <MinusIcon color={iconColor} />
                                    </button>
                                )}
                            </>
                        )}
                    </motion.div>
                );
            })}

            {footer && <div className={`${styles.tile} ${styles['size-1x1']}`}>{footer}</div>}
        </div>
    );
}

export default HomeGrid;
