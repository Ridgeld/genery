import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import CustomWidget from '../../components/widgets/custom/CustomWidget.jsx';
import { inkFor } from '../../components/widgets/custom/config.js';
import { EASE_IN, EASE_MOVE, EASE_OUT, calm, gsap } from '../../motion/core.js';
import { CARET, CORNER, actionsFor, chaos, contentRect, gripOf, grow, randomBox, scatter, separate } from './stageLayout.js';
import styles from './CreateWidget.module.scss';

// Сцена сборки. Настоящий виджет сразу стоит на сцене невидимым: по нему измеряем, куда агентам нести блоки,
// поэтому скелет всегда совпадает с результатом.
const SIZE = { '1x1': [147, 147], '2x1': [304, 147], '2x2': [304, 304] };
const SCALE = { '1x1': 1.5, '2x1': 1, '2x2': 1 };

const AGENTS = [
    { id: 'grid', name: 'Сетка', color: '#5FA800' },
    { id: 'text', name: 'Текст', color: '#7A5CFF' },
    { id: 'icon', name: 'Иконка', color: '#E07A00' },
    { id: 'color', name: 'Цвет', color: '#E8417C' },
];
const AGENT_OF = { value: 'grid', item: 'grid', title: 'text', caption: 'text', icon: 'icon', action: 'icon' };

export const STEPS = ['Идея', 'Сетка', 'Текст', 'Иконка', 'Цвет'];
const STEP_OF = { grid: 1, text: 2, icon: 3, color: 4 };

// Пока ждём ответ, агенты возятся с заготовками. Каждая живёт только внутри своей ячейки
const IDLE_BLOCKS = [
    { key: 'a', w: 100, h: 18, agent: 'text', cell: { l: 16, t: 16, r: 146, b: 86 } },
    { key: 'b', w: 56, h: 56, agent: 'icon', round: true, cell: { l: 170, t: 16, r: 240, b: 94 } },
    { key: 'c', w: 150, h: 60, agent: 'grid', cell: { l: 16, t: 104, r: 256, b: 188 } },
    { key: 'd', w: 180, h: 56, agent: 'color', cell: { l: 16, t: 204, r: 288, b: 288 } },
];
const PAINTS = ['#299CFF', '#7A5CFF', '#E8417C', '#E07A00', '#5FA800', '#00B8A9'];
const anyPaint = () => PAINTS[Math.floor(Math.random() * PAINTS.length)];

// Курсоры и заготовки живут в координатах от центра сцены: плитка меняет размер и масштаб, а они остаются на месте
const fromCenter = (x, y, width, height, scale) => ({ x: (x - width / 2) * scale, y: (y - height / 2) * scale });
const IDLE_SIZE = SIZE['2x2'];

// Подпись стоит справа снизу от стрелки, а у края сцены переходит на другую сторону, чтобы не вылезать наружу
const LABEL = { w: 70, h: 24, x: 14, y: 18 };
const labelSide = ({ x, y }) => ({ left: x + LABEL.x + LABEL.w > 160, up: y + LABEL.y + LABEL.h > 166 });
const labelShift = (point) => {
    const { left, up } = labelSide(point);
    return { xPercent: left ? -100 : 0, x: left ? -LABEL.x - 8 : 0, y: up ? -LABEL.y - LABEL.h - 2 : 0 };
};

const boxOf = ({ x, y, w, h }) => ({ x, y, width: w, height: h });

const backgroundOf = ({ bg, bg2 }) => (bg2 ? `linear-gradient(145deg, ${bg}, ${bg2})` : bg);

/** Однострочный текст виджета агенты печатают по буквам тем же шрифтом */
function typedText(el, rect, scale) {
    const text = el.textContent.trim();
    if (!['title', 'caption', 'value'].includes(el.dataset.part) || el.children.length || !text) return null;
    const { fontSize, fontWeight, fontFamily, letterSpacing } = getComputedStyle(el);
    if (rect.height / scale > parseFloat(fontSize) * 1.9) return null;
    return { text, font: { fontSize, fontWeight, fontFamily, letterSpacing } };
}

/** На встречных курсах подписи курсоров могут сойтись: тогда одна прячется, пока не разойдутся */
function keepLabelsApart(cursors) {
    const shown = [];
    cursors.forEach((cursor) => {
        const label = cursor.lastElementChild;
        const w = label.offsetWidth;
        const get = (el, name) => gsap.getProperty(el, name);
        const l = get(cursor, 'x') + LABEL.x + get(label, 'x') + (w * get(label, 'xPercent')) / 100;
        const t = get(cursor, 'y') + LABEL.y + get(label, 'y');
        const gap = label.style.opacity === '0' ? 10 : 3;
        const outside = l < -178 || l + w > 178; // за рамкой сцены
        const clash = outside || shown.some((o) => l < o.r + gap && o.l < l + w + gap && t < o.b + gap && o.t < t + LABEL.h + gap);
        label.style.opacity = clash ? '0' : '1';
        if (!clash) shown.push({ l, t, r: l + w, b: t + LABEL.h });
    });
}

const radiusOf = (block) => (block.round ? 999 : Math.min(14, block.h / 2));

function Block({ block, painted, ink, innerRef }) {
    return (
        <div ref={innerRef} className={styles.block} style={{ borderRadius: radiusOf(block), background: painted, opacity: 0 }}>
            {block.text && <span className={styles.typed} style={{ ...block.font, height: block.h, lineHeight: `${block.h}px`, color: ink }}>{block.text}</span>}
            <i className={styles.caret} />
        </div>
    );
}

/** Одно действие агента на таймлайне: дойти, взяться и сделать. Блок и курсор едут одной кривой, поэтому не расходятся */
function play(tl, { kind, at, reach, time, typing, from, to, grip, end }, { el, cursor, label, place, round, radius }) {
    const point = (box, g = grip) => place(gripOf(box, g));
    const go = from ? point(from) : place(end);
    tl.to(cursor, { ...go, duration: reach, ease: 'power2.inOut' }, at);
    tl.to(label, { ...labelShift(go), duration: Math.min(0.2, reach) }, at);
    if (!el) return;
    const start = at + reach;
    tl.to(label, { ...labelShift(point(to, typing ? CARET : grip)), duration: 0.18 }, start);
    const caret = el.querySelector('i');
    const write = (begin, box, duration, steps) => { // стирает и печатает заново, курсор идёт за последней буквой
        tl.set(caret, { opacity: 1 }, begin);
        tl.to(el, { width: 6, duration: 0.1, ease: 'power1.in' }, begin);
        tl.to(cursor, { ...point({ ...box, w: 6 }, CARET), duration: 0.1, ease: 'power1.in' }, begin);
        tl.to(el, { width: box.w, duration, ease: `steps(${steps})` }, begin + 0.1);
        tl.to(cursor, { ...point(box, CARET), duration, ease: `steps(${steps})` }, begin + 0.1);
        tl.set(caret, { opacity: 0 }, begin + 0.1 + duration);
    };
    if (kind === 'paint' || kind === 'shape') tl.to(cursor, { scale: 0.8, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.inOut' }, start);
    if (kind === 'paint') tl.set(el, { backgroundColor: anyPaint() }, start + 0.08);
    if (kind === 'shape') tl.to(el, { borderRadius: round ? to.w * 0.28 : 2, duration: time, ease: EASE_OUT }, start + 0.06);
    if (kind === 'type') write(start, to, time - 0.1, 7);
    if (kind === 'move' || kind === 'resize' || kind === 'home') {
        tl.to(el, { ...boxOf(to), duration: time, ease: EASE_MOVE }, start);
        tl.to(cursor, { ...point(to), duration: time, ease: EASE_MOVE }, start);
    }
    if (kind === 'home') {
        tl.to(el, { borderRadius: typing ? 3 : radius, duration: time }, start);
        if (typing) {
            tl.set(el, { backgroundColor: '' }, start + time); // под буквами всегда спокойный фон
            tl.set(el.querySelector('span'), { opacity: 1 }, start + time + 0.1);
            write(start + time, to, typing, Math.max(4, Math.min(24, el.textContent.length)));
        }
    }
}

/**
 * config = null — ждём ответ; появился config — собираем и вызываем onDone.
 * children — готовый виджет после сборки.
 */
export default function BuildStage({ config, data, building, onWork, onDone, children }) {
    const [plan, setPlan] = useState(null);       // { targets, scattered }: где блоки должны встать и откуда начинают
    const [painted, setPainted] = useState(false);
    const ghost = useRef(null);
    const paint = useRef(null);
    const idleEls = useRef({});
    const blockEls = useRef({});
    const cursorEls = useRef({});
    const callbacks = useRef({});
    callbacks.current = { onWork, onDone };

    const size = config?.size || '2x2';
    const [width, height] = SIZE[size];
    const scale = SCALE[size];

    // Ожидание: каждый агент в своём ритме двигает, тянет, печатает и красит заготовку внутри её ячейки
    useEffect(() => {
        if (!building || config) return undefined;
        callbacks.current.onWork({ done: [], busy: [0] });
        const still = calm();
        const place = ({ x, y }) => fromCenter(x, y, ...IDLE_SIZE, 1);
        const ctx = gsap.context(() => {
            IDLE_BLOCKS.forEach((block, i) => {
                const el = idleEls.current[block.key];
                const cursor = cursorEls.current[block.agent];
                const label = cursor.querySelector('span');
                let box = randomBox(block.cell, block, Math.random);
                gsap.set(el, boxOf(box));
                gsap.set(cursor, place(gripOf(box, [0.7, 0.7])));
                gsap.set(label, labelShift(place(gripOf(box, [0.7, 0.7]))));
                if (still) { gsap.set([el, cursor], { opacity: 1 }); return; }
                gsap.fromTo(el, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.3, delay: i * 0.05, ease: EASE_OUT });
                gsap.fromTo(cursor, { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.3, delay: 0.05 + i * 0.05, ease: EASE_OUT });
                const next = (wait) => {
                    const kinds = [...actionsFor(block, box, block.cell), 'paint'];
                    const kind = kinds[Math.floor(Math.random() * kinds.length)];
                    const from = box;
                    if (kind === 'move') box = randomBox(block.cell, block, Math.random, from);
                    if (kind === 'resize') box = grow(from, block, block.cell, Math.random);
                    const grip = { resize: CORNER, type: CARET }[kind] || [0.7, 0.7];
                    const tl = gsap.timeline({ onComplete: () => ctx.add(() => next(Math.random() * 0.1)) });
                    play(tl, { kind, at: wait, reach: 0.14, time: 0.3 + Math.random() * 0.16, from, to: box, grip },
                        { el, cursor, label, place, round: block.round, radius: radiusOf(block) });
                };
                next(0.3 + i * 0.06);
            });
        });
        return () => ctx.kill(); // положение оставляем: сборка начинается с того же кадра
    }, [building, config]);

    useEffect(() => {
        if (!building || calm()) return undefined;
        const tick = () => keepLabelsApart(AGENTS.map(({ id }) => cursorEls.current[id]).filter(Boolean));
        gsap.ticker.add(tick);
        return () => gsap.ticker.remove(tick);
    }, [building]);

    // Ответ пришёл: меряем настоящий виджет и раскладываем блоки по стартовым местам
    useLayoutEffect(() => {
        if (!building || !config) { setPlan(null); setPainted(false); return; }
        if (calm()) {
            callbacks.current.onWork({ done: STEPS.map((_, i) => i), busy: [] });
            callbacks.current.onDone();
            return;
        }
        const root = ghost.current.getBoundingClientRect();
        const targets = separate([...ghost.current.querySelectorAll('[data-part]')].map((el, i) => {
            const r = contentRect(el);
            const part = el.dataset.part;
            return {
                key: `${part}${i}`,
                ...typedText(el, r, scale),
                agent: AGENT_OF[part],
                round: part === 'icon' || part === 'action',
                x: (r.left - root.left) / scale, y: (r.top - root.top) / scale, w: r.width / scale, h: r.height / scale,
            };
        }).filter((t) => t.w > 2 && t.h > 2));
        setPlan({ targets, scattered: scatter(targets, width, height) });
    }, [building, config]); // eslint-disable-line react-hooks/exhaustive-deps

    // Сборка: все агенты работают разом, потом от курсора разливается цвет и проявляется виджет
    useLayoutEffect(() => {
        if (!plan) return undefined;
        const { targets, scattered } = plan;
        const cursor = (id) => cursorEls.current[id];
        const place = ({ x, y }) => fromCenter(x, y, width, height, scale);
        const labelAt = (point) => {
            const p = place(point);
            const { left, up } = labelSide(p);
            const l = left ? p.x - LABEL.w - 8 : p.x;
            const t = up ? p.y - LABEL.h - 2 : p.y;
            return { l, t, r: l + LABEL.w + LABEL.x, b: t + LABEL.h + LABEL.y };
        };
        const script = chaos({ scattered, targets, agents: AGENTS.map((a) => a.id), width, height, labelAt });

        // Шаг готов, когда его последний блок встал на место
        const lastOf = { grid: 0, text: 0, icon: 0 };
        script.events.forEach((e) => { if (e.kind === 'home') lastOf[e.part] = Math.max(lastOf[e.part], e.at + e.reach + e.time + (e.typing || 0)); });
        const done = [0];
        const report = () => callbacks.current.onWork({ done: [...done], busy: STEPS.map((_, i) => i).filter((i) => !done.includes(i)) });

        const ctx = gsap.context(() => {
            const all = scattered.map((b) => blockEls.current[b.key]);
            scattered.forEach((b) => gsap.set(blockEls.current[b.key], boxOf(b)));
            const tl = gsap.timeline();
            tl.call(report, null, 0.01);

            // Заготовки гаснут раньше, чем появятся блоки: слои не накладываются
            tl.to(Object.values(idleEls.current), { opacity: 0, scale: 0.9, duration: 0.16, ease: EASE_IN }, 0);
            tl.to(AGENTS.map(({ id }) => cursor(id)), { opacity: 1, scale: 1, duration: 0.12 }, 0);
            tl.fromTo(all, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.22, ease: EASE_OUT, stagger: { amount: 0.08 } }, 0.17);

            script.events.forEach((event) => {
                const block = targets.find((t) => t.key === event.key);
                const label = cursor(event.agent).querySelector('span');
                play(tl, event, { el: block && blockEls.current[block.key], cursor: cursor(event.agent), label, place, round: block?.round, radius: block && radiusOf(block) });
                if (event.kind !== 'splash') return;
                // Примерка: цвет ложится на плитку и уходит, подходящий будет в конце
                const at = event.at + event.reach;
                const { x, y } = event.end;
                tl.set(paint.current, { background: `color-mix(in srgb, ${anyPaint()} 45%, transparent)`, opacity: 1 }, at);
                tl.fromTo(paint.current, { clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${Math.ceil(Math.hypot(width, height))}px at ${x}px ${y}px)`, duration: 0.45, ease: 'power2.out', immediateRender: false }, at);
                tl.to(paint.current, { opacity: 0, duration: 0.25 }, at + 0.55);
            });
            Object.entries(lastOf).forEach(([id, at]) => tl.call(() => { done.push(STEP_OF[id]); report(); }, null, Math.max(0.02, at)));

            // Цвет растекается кругом от курсора. Начинается, пока последние блоки ещё встают
            const drop = { x: width * 0.5, y: height * 0.45 };
            const pour = Math.max(script.colorFree, script.settled - 0.7, 1.9);
            tl.to(cursor('color'), { ...place(drop), duration: 0.3, ease: EASE_MOVE }, pour);
            tl.to(cursor('color').querySelector('span'), { ...labelShift(place(drop)), duration: 0.2 }, pour);
            tl.to(cursor('color'), { scale: 0.8, duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.inOut' }, pour + 0.3);
            tl.call(() => setPainted(true), null, pour + 0.39);
            tl.set(paint.current, { background: backgroundOf(config.style), opacity: 1 }, pour + 0.38);
            tl.fromTo(paint.current, { clipPath: `circle(0px at ${drop.x}px ${drop.y}px)` }, {
                clipPath: `circle(${Math.ceil(Math.hypot(width, height) * 0.62)}px at ${drop.x}px ${drop.y}px)`, duration: 0.55, ease: 'power2.inOut', immediateRender: false,
            }, pour + 0.38);

            // Сначала гаснут блоки, потом проявляется виджет: скелет и текст не накладываются
            const finish = Math.max(pour + 0.95, script.settled + 0.1);
            tl.to(AGENTS.map(({ id }) => cursor(id)), { opacity: 0, scale: 0.6, duration: 0.22, ease: EASE_IN, stagger: 0.03 }, finish);
            tl.call(() => { done.push(STEP_OF.color); report(); }, null, finish);
            tl.to(all, { opacity: 0, duration: 0.16, stagger: { amount: 0.06 } }, finish);
            tl.to(ghost.current, { opacity: 1, duration: 0.3, ease: 'power1.out' }, finish + 0.23);
            tl.call(() => callbacks.current.onDone(), null, finish + 0.55);
        });
        return () => ctx.kill();
    }, [plan]); // eslint-disable-line react-hooks/exhaustive-deps

    const style = config?.style;
    const background = style && backgroundOf(style);
    const ink = painted && style ? inkFor(style.bg, style.bg2) : undefined;
    const paintedBlock = ink ? `color-mix(in srgb, ${ink} 22%, transparent)` : undefined;

    return (
        <div className={styles.stage}>
            <div className={styles.scaler} style={{ width: width * scale, height: height * scale }}>
                <div style={{ width, height, transform: `scale(${scale})`, transformOrigin: '0 0', position: 'relative' }}>
                    {building ? (
                        <>
                            <div ref={paint} className={styles.paint} style={{ background, borderRadius: style?.radius, opacity: 0 }} />
                            {config && (
                                <div ref={ghost} className={styles.ghost} style={{ opacity: 0 }} aria-hidden="true">
                                    <CustomWidget config={config} data={data} />
                                </div>
                            )}
                            {plan?.scattered.map((b) => (
                                <Block key={b.key} block={b} painted={paintedBlock} ink={ink} innerRef={(el) => { blockEls.current[b.key] = el; }} />
                            ))}
                        </>
                    ) : children}
                </div>
                {building && (
                    <>
                        <div className={styles.idle} style={{ width: IDLE_SIZE[0], height: IDLE_SIZE[1] }} aria-hidden="true">
                            {IDLE_BLOCKS.map((b) => <Block key={b.key} block={b} innerRef={(el) => { idleEls.current[b.key] = el; }} />)}
                        </div>
                        <div className={styles.cursors} aria-hidden="true">
                            {AGENTS.map((agent) => (
                                <div key={agent.id} ref={(el) => { cursorEls.current[agent.id] = el; }} className={styles.cursor} style={{ color: agent.color, opacity: 0 }}>
                                    <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M2 2L18 8.5L11 11L8.5 18Z" fill="currentColor" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" /></svg>
                                    <span>{agent.name}</span>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
