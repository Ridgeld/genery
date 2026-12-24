// Геометрия сцены сборки. У каждого блока есть своя ячейка, ячейки не пересекаются, и блок двигается только внутри своей:
// поэтому блоки не наслаиваются ни на старте, ни в движении.
const GAP = 3;
const STEP = 4;

const overlaps = (a, b, gap = 0) => a.l < b.r + gap && b.l < a.r + gap && a.t < b.b + gap && b.t < a.b + gap;

/** Прямоугольник самого содержимого: у текстовых блоков рамка шире букв и заходит под иконку */
export function contentRect(el) {
    const box = el.getBoundingClientRect();
    if (el.dataset.part === 'icon' || el.dataset.part === 'action' || el.dataset.part === 'item') return box;
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    if (!text.width || !text.height) return box;
    const left = Math.max(box.left, text.left);
    const top = Math.max(box.top, text.top);
    return { left, top, width: Math.min(box.right, text.right) - left, height: Math.min(box.bottom, text.bottom) - top };
}

/** Если блоки всё же задевают друг друга, подрезаем больший по короткой стороне пересечения */
export function separate(targets) {
    const list = targets.map((t) => ({ ...t }));
    for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
            const [big, small] = list[i].w * list[i].h >= list[j].w * list[j].h ? [list[i], list[j]] : [list[j], list[i]];
            const dx = Math.min(big.x + big.w, small.x + small.w) - Math.max(big.x, small.x) + GAP;
            const dy = Math.min(big.y + big.h, small.y + small.h) - Math.max(big.y, small.y) + GAP;
            if (dx <= 0 || dy <= 0) continue;
            if (dx < dy) {
                if (small.x + small.w / 2 < big.x + big.w / 2) big.x += dx;
                big.w -= dx;
            } else {
                if (small.y + small.h / 2 < big.y + big.h / 2) big.y += dy;
                big.h -= dy;
            }
        }
    }
    return list.filter((t) => t.w > 2 && t.h > 2);
}

/** Растим ячейки вокруг мест назначения по очереди, пока не упрутся в соседей или край плитки */
function cellsOf(targets, width, height) {
    const cells = targets.map((t) => ({ l: t.x, t: t.y, r: t.x + t.w, b: t.y + t.h }));
    let grown = true;
    while (grown) {
        grown = false;
        cells.forEach((cell, i) => {
            [['l', -STEP], ['r', STEP], ['t', -STEP], ['b', STEP]].forEach(([side, by]) => {
                const next = { ...cell, [side]: cell[side] + by };
                if (next.l < 0 || next.t < 0 || next.r > width || next.b > height) return;
                if (cells.some((other, j) => j !== i && overlaps(next, other, GAP))) return;
                cell[side] = next[side];
                grown = true;
            });
        });
    }
    return cells;
}

const between = (rnd, a, b) => a + (b - a) * rnd();
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];

/** Случайное место и размер внутри ячейки. Блок ходит только между такими местами, поэтому соседей не задевает */
export function randomBox({ l, t, r, b }, block, rnd, keepSize) {
    const maxW = r - l;
    const maxH = b - t;
    let w = keepSize ? keepSize.w : Math.min(maxW, block.w * between(rnd, 0.6, 1.2));
    let h = keepSize ? keepSize.h : Math.min(maxH, Math.max(8, block.h * between(rnd, 0.6, 1.15)));
    if (block.round && !keepSize) { w = Math.min(w, h, maxW, maxH); h = w; }
    return { x: l + (maxW - w) * rnd(), y: t + (maxH - h) * rnd(), w, h };
}

/** Точка, за которую агент держит блок: доли ширины и высоты */
export const gripOf = (box, [gx, gy]) => ({ x: box.x + box.w * gx, y: box.y + box.h * gy });
export const CORNER = [1, 1];
export const CARET = [1, 0.7];

/** Действия, которые заметны на этом блоке: в тесной ячейке нечего двигать, зато можно печатать и красить */
export function actionsFor(block, box, { l, t, r, b }) {
    const list = [];
    if (r - l - box.w > 14 || b - t - box.h > 14) list.push('move', 'move');
    if (r - l > 24) list.push('resize');
    if (!block.round) list.push('type');
    list.push('shape');
    return list;
}

/** Стартовые места: каждый блок где-то в своей ячейке, меньше настоящего */
export function scatter(targets, width, height, rnd = Math.random) {
    const cells = cellsOf(targets, width, height);
    return targets.map((t, i) => ({ ...t, ...randomBox(cells[i], t, rnd), cell: cells[i] }));
}

/**
 * Расписание сборки. Агенты работают одновременно и вразнобой: кто освободился, хватает любой свободный блок.
 * Один блок держит только один агент. Последнее действие с блоком ставит его на место, текст после этого допечатывается.
 * labelAt(point) — прямоугольник подписи у курсора: по нему выбираем действия, при которых подписи не закрывают друг друга.
 */
export function chaos({ scattered, targets, agents, width, height, labelAt, rnd = Math.random }) {
    const blocks = targets.map((target, i) => ({
        target, cell: scattered[i].cell, box: boxOnly(scattered[i]), free: 0.3,
        left: Math.min(4, Math.max(2, Math.round(15 / targets.length))), paints: 0,
    }));
    const crew = agents.map((id, i) => ({ id, free: 0.12 + i * 0.09, at: { x: width / 2, y: height / 2 }, last: null, tried: false }));
    const events = [];

    const crowd = (agent, point) => {
        const mine = labelAt(point);
        return crew.reduce((sum, other) => {
            if (other === agent) return sum;
            const box = labelAt(other.at);
            return sum + Math.max(0, Math.min(mine.r, box.r) - Math.max(mine.l, box.l)) * Math.max(0, Math.min(mine.b, box.b) - Math.max(mine.t, box.t));
        }, 0);
    };
    // Из нескольких случайных вариантов берём тот, где подписи меньше мешают друг другу
    const best = (agent, make) => {
        let win = null;
        for (let i = 0; i < 16; i++) {
            const option = make();
            const score = crowd(agent, option.end) + (option.from ? crowd(agent, gripOf(option.from, option.grip)) : 0);
            if (!win || score < win.score) win = { ...option, score };
            if (!score) break;
        }
        return win;
    };

    for (let guard = 0; guard < 400 && blocks.some((b) => b.left > 0); guard++) {
        const agent = crew.reduce((a, b) => (b.free < a.free ? b : a));
        const now = agent.free;
        const open = blocks.filter((b) => b.left > 0 && b.free <= now + 0.001);
        const paintable = agent.id === 'color' ? open.filter((b) => b.left > 1 && b.paints < 2) : [];

        if (agent.id === 'color' && !agent.tried && now > 0.9) { // примеряет цвет на всю плитку
            agent.tried = true;
            const { end } = best(agent, () => ({ end: { x: width * between(rnd, 0.2, 0.8), y: height * between(rnd, 0.2, 0.8) } }));
            events.push({ kind: 'splash', agent: agent.id, at: now, reach: 0.24, time: 0.4, end });
            Object.assign(agent, { free: now + 0.64, at: end });
            continue;
        }
        if (!open.length || (agent.id === 'color' && !paintable.length && open.length < 2)) { // всё занято: ищет, за что взяться
            const { end } = best(agent, () => ({ end: { x: width * between(rnd, 0.08, 0.92), y: height * between(rnd, 0.08, 0.92) } }));
            const time = between(rnd, 0.22, 0.36);
            events.push({ kind: 'roam', agent: agent.id, at: now, reach: time, time: 0, end });
            Object.assign(agent, { free: now + time, at: end });
            continue;
        }

        const act = best(agent, () => {
            const pool = paintable.length ? paintable : open;
            const fresh = pool.filter((b) => b !== agent.last);
            const block = pick(rnd, fresh.length ? fresh : pool);
            const { box, cell, target } = block;
            if (paintable.length) {
                const grip = [between(rnd, 0.3, 0.8), between(rnd, 0.3, 0.8)];
                return { block, kind: 'paint', from: box, to: box, grip, end: gripOf(box, grip) };
            }
            const kind = block.left === 1 ? 'home' : pick(rnd, actionsFor(target, box, cell));
            const grip = kind === 'resize' ? CORNER : kind === 'type' ? CARET : [between(rnd, 0.35, 0.85), between(rnd, 0.4, 0.85)];
            let to = box;
            if (kind === 'home') to = boxOnly(target);
            if (kind === 'move') to = randomBox(cell, target, rnd, box);
            if (kind === 'resize') to = grow(box, target, cell, rnd);
            return { block, kind, from: box, to, grip, end: gripOf(to, kind === 'home' && target.text ? CARET : grip) };
        });

        const { block, kind } = act;
        const start = gripOf(act.from, act.grip);
        const reach = Math.min(0.3, 0.12 + Math.hypot(start.x - agent.at.x, start.y - agent.at.y) / 1100);
        const time = { paint: 0.2, shape: 0.24, type: 0.42 }[kind] || between(rnd, 0.32, 0.46);
        const typing = kind === 'home' && block.target.text ? Math.min(0.7, Math.max(0.3, block.target.text.length * 0.045)) : 0;
        const end = now + reach + time + (typing && typing + 0.1);
        events.push({ kind, agent: agent.id, key: block.target.key, part: block.target.agent, at: now, reach, time, typing, from: act.from, to: act.to, grip: act.grip, end: act.end });
        Object.assign(block, { box: act.to, free: end });
        if (kind === 'paint') block.paints += 1; else block.left -= 1;
        Object.assign(agent, { free: end + between(rnd, 0, 0.08), at: act.end, last: block });
    }
    const settled = Math.max(...blocks.map((b) => b.free));
    const colorFree = crew.find((a) => a.id === 'color').free;
    // Блоки на местах, но агенты не замирают: ходят, пока разливается цвет
    crew.filter((a) => a.id !== 'color').forEach((agent) => {
        while (agent.free < settled + 0.15) {
            const { end } = best(agent, () => ({ end: { x: width * between(rnd, 0.08, 0.92), y: height * between(rnd, 0.08, 0.92) } }));
            const time = between(rnd, 0.28, 0.42);
            events.push({ kind: 'roam', agent: agent.id, at: agent.free, reach: time, time: 0, end });
            Object.assign(agent, { free: agent.free + time + 0.04, at: end });
        }
    });
    return { events, settled, colorFree };
}

const boxOnly = ({ x, y, w, h }) => ({ x, y, w, h });

/** Тянем за правый нижний угол: левый верхний стоит на месте, дальше ячейки блок не растёт */
export function grow(box, block, { r, b }, rnd) {
    const roomW = r - box.x;
    const roomH = b - box.y;
    if (block.round) {
        const side = Math.min(roomW, roomH, box.w > block.w * 0.9 ? block.w * 0.55 : block.w * 1.25);
        return { ...box, w: side, h: side };
    }
    const w = Math.min(roomW, box.w > block.w * 0.8 ? block.w * between(rnd, 0.35, 0.6) : block.w * between(rnd, 0.95, 1.3));
    return { ...box, w, h: Math.min(roomH, Math.max(8, block.h * between(rnd, 0.6, 1.2))) };
}
