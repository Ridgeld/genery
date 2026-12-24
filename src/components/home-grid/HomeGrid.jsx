import React, { useContext, useLayoutEffect, useRef, useState } from 'react';
import { ElementContext } from '../../providers/ElementProvider.jsx';
import { gsap } from '../../motion/core.js';
import useTileShift, { glide, paint, shiftOf, vanish } from '../../motion/useTileShift.js';
import styles from './HomeGrid.module.scss';

const LONG_PRESS_MS = 500;
const MOVE_TOLERANCE = 10;
const EDGE_SCROLL_ZONE = 70;
const EDGE_DWELL_MS = 450;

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

const PencilIcon = ({ color }) => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 20L5 15.5L15.8 4.7C16.6 3.9 17.9 3.9 18.7 4.7L19.3 5.3C20.1 6.1 20.1 7.4 19.3 8.2L8.5 19L4 20Z" stroke={color} strokeWidth="2.6" strokeLinejoin="round" />
    </svg>
);

const sizeArea = (size) => size.split('x').reduce((a, b) => a * Number(b), 1);

/**
 * Сетка главного экрана с режимом редактирования:
 * - кнопка-иконка над сеткой или долгое нажатие на плитку включают редактирование;
 * - плитки перетаскиваются (мышь и палец), размер меняется кнопкой на плитке;
 * - виджеты можно убрать кнопкой «минус»;
 * - у своих виджетов есть карандаш: canEdit(id) и onEdit(id);
 * - плитку можно бросить на папку: canDropInto(id, targetId) и onDropInto(id, targetId).
 *
 * items — [{ id, size }]; getSizes(id) — допустимые размеры; renderTile(id, size, { isTarget }) — содержимое плитки.
 * inSheet — сетка внутри шторки: без своей панели, режимом управляют editing и onEditingChange, прокручивается scrollRef.
 */
function HomeGrid({
    items, onChange, renderTile, getSizes, canRemove, onRemove, removeLabel = 'Убрать с главного экрана', canEdit = () => false, onEdit, footer,
    canDropInto = () => false, onDropInto, inSheet = false, editing: editingProp, onEditingChange, scrollRef,
}) {
    const { theme } = useContext(ElementContext);
    const [ownEditing, setOwnEditing] = useState(false);
    const editing = editingProp ?? ownEditing;
    const setEditing = onEditingChange || setOwnEditing;
    const [dragId, setDragId] = useState(null);
    const [dropId, setDropId] = useState(null); // папка, над которой держат плитку

    const gridRef = useRef(null);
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
        const shift = shiftOf(el);
        Object.assign(shift, { x: 0, y: 0, scale: 1 });
        paint(el);
        const r = el.getBoundingClientRect();
        Object.assign(shift, { x: d.x - d.grabX - r.left, y: d.y - d.grabY - r.top, scale: 1.04 });
        paint(el);
    };
    useTileShift(gridRef, tileRefs, dragId);
    useLayoutEffect(placeDragged, [items, editing, dragId]);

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
        gsap.killTweensOf(shiftOf(el)); // плитку можно перехватить на лету
        const r = el.getBoundingClientRect();
        drag.current = { id, grabX: e.clientX - r.left, grabY: e.clientY - r.top, x: e.clientX, y: e.clientY, lastTarget: null };
        try { el.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ }
        el.style.setProperty('--grab', `${e.clientX - r.left}px ${e.clientY - r.top}px`);
        setDragId(id);
        placeDragged();
    };

    const handlePointerDown = (id) => (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        suppressClick.current = false;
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

        const scroller = scrollRef?.current || window;
        const top = scrollRef?.current?.getBoundingClientRect().top || 0;
        if (e.clientY < top + EDGE_SCROLL_ZONE) scroller.scrollBy(0, -12);
        else if (e.clientY > window.innerHeight - EDGE_SCROLL_ZONE) scroller.scrollBy(0, 12);

        const target = tileUnderPointer(e.clientX, e.clientY, d.id);
        const into = target && canDropInto(d.id, target) ? target : null;
        if (into !== d.into) {
            d.into = into;
            clearTimeout(d.edgeTimer);
            setDropId(into);
        }
        if (into) {
            // Середина папки принимает плитку. Если задержаться у края, папка уступит место, как обычная плитка
            clearTimeout(d.edgeTimer);
            if (isNearEdge(into, e.clientX, e.clientY)) {
                d.edgeTimer = setTimeout(() => {
                    if (drag.current !== d) return;
                    d.into = null;
                    setDropId(null);
                    swapWith(d, into);
                    placeDragged();
                }, EDGE_DWELL_MS);
            }
        } else if (target && target !== d.lastTarget) {
            swapWith(d, target);
        }
        d.lastTarget = target;
        placeDragged();
    };

    const isNearEdge = (id, x, y) => {
        const r = tileRefs.current[id].getBoundingClientRect();
        const zone = Math.min(r.width, r.height) * 0.16;
        return Math.min(x - r.left, r.right - x, y - r.top, r.bottom - y) < zone;
    };

    const swapWith = (d, target) => {
        const list = [...itemsRef.current];
        const from = list.findIndex((i) => i.id === d.id);
        const to = list.findIndex((i) => i.id === target);
        const [moved] = list.splice(from, 1);
        list.splice(to, 0, moved);
        onChange(list);
    };

    const handlePointerUp = (e) => {
        clearPress();
        const d = drag.current;
        if (!d) return;
        const el = tileRefs.current[d.id];
        clearTimeout(d.edgeTimer);
        drag.current = null;
        setDragId(null);
        const into = e.type === 'pointerup' && d.into;
        if (into && el) {
            // Плитка проваливается в папку под пальцем
            el.style.transformOrigin = 'var(--grab)';
            vanish(el, () => {
                el.style.transformOrigin = '';
                setDropId(null);
                onDropInto(d.id, into);
            }, { scale: 0.3 });
            return;
        }
        setDropId(null);
        if (!el) return;
        // Отпущенная плитка доезжает от пальца до своего места поверх соседей
        el.style.zIndex = 20;
        glide(el, {}, { onComplete: () => { el.style.zIndex = ''; } });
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

    const remove = (id) => {
        const el = tileRefs.current[id];
        if (el) vanish(el, () => onRemove(id));
        else onRemove(id);
    };

    const iconColor = theme.text_first_color;

    return (
        <div ref={gridRef} className={`${styles.grid} ${inSheet ? styles['in-sheet'] : ''}`}>
            {!inSheet && <div className={styles.toolbar}>
                <button
                    className={styles['toolbar-button']}
                    style={{ background: editing ? theme.first_color : theme.element_first_color }}
                    onClick={() => setEditing(!editing)}
                    aria-label={editing ? 'Готово' : 'Настроить плитки'}
                    title={editing ? 'Готово' : 'Настроить плитки'}
                >
                    {editing ? <DoneIcon color={theme.text_third_color || '#FFFFFF'} /> : <EditIcon color={iconColor} />}
                </button>
            </div>}

            {items.map(({ id, size }) => {
                const sizes = getSizes(id);
                // Иконка показывает, что будет после нажатия: следующий размер меньше текущего или больше
                const isBig = sizeArea(sizes[(sizes.indexOf(size) + 1) % sizes.length]) < sizeArea(size);
                return (
                    <div
                        key={id}
                        ref={(el) => { tileRefs.current[id] = el; }}
                        className={[
                            styles.tile,
                            styles[`size-${size}`],
                            editing ? styles.editing : '',
                            dragId === id ? styles.dragging : '',
                            dragId === id && dropId ? styles.dropping : '',
                        ].join(' ')}
                        onPointerDown={handlePointerDown(id)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        onClickCapture={handleClickCapture}
                        onContextMenu={(e) => e.preventDefault()}
                    >
                        {renderTile(id, size, { isTarget: dropId === id })}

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
                                {canEdit(id) && (
                                    <button
                                        className={`${styles.control} ${styles['control-edit']}`}
                                        style={{ background: theme.element_second_color }}
                                        data-tile-control
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => { e.stopPropagation(); onEdit(id); }}
                                        aria-label="Настроить"
                                    >
                                        <PencilIcon color={iconColor} />
                                    </button>
                                )}
                                {canRemove(id) && (
                                    <button
                                        className={`${styles.control} ${styles['control-remove']}`}
                                        style={{ background: theme.element_second_color }}
                                        data-tile-control
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => { e.stopPropagation(); remove(id); }}
                                        aria-label={typeof removeLabel === 'function' ? removeLabel(id) : removeLabel}
                                    >
                                        <MinusIcon color={iconColor} />
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                );
            })}

            {footer && <div ref={(el) => { tileRefs.current.footer = el; }} className={`${styles.tile} ${styles['size-1x1']}`}>{footer}</div>}
        </div>
    );
}

export default HomeGrid;
