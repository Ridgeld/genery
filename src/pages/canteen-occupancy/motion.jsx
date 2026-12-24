// Система движения панели управления поверх общего слоя src/motion (GSAP).
// Правила: быстро (120–450 мс), списки сдвигаются вместе с зазором, при «уменьшить движение» — без анимаций.
import { useId, useLayoutEffect, useRef } from 'react';
import { Motion } from '../../motion/Motion.jsx';
import { EASE_OUT, EASE_POP, SLOW, calm, gsap } from '../../motion/core.js';

const numberText = (v) => Math.round(v).toLocaleString('ru-RU');

// Контейнер, элементы Item в котором при открытии всплывают по очереди
export function Stagger({ children, className, style, step = 0.05 }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (calm()) return undefined;
    const tween = gsap.fromTo(ref.current.querySelectorAll(':scope > [data-item]'), { opacity: 0, y: 12 }, {
      opacity: 1, y: 0, duration: SLOW, ease: EASE_OUT, stagger: step, clearProps: 'opacity,transform',
    });
    return () => { tween.revert(); };
  }, [step]);
  return <div ref={ref} className={className} style={style}>{children}</div>;
}

export function Item({ children, className, style }) {
  return <div data-item className={className} style={style}>{children}</div>;
}

// Строка списка внутри Presence: раскрывается и схлопывается вместе с зазором gap между строками
export function Row({ gap = 0, style, exit, children, ...rest }) {
  const from = { height: 0, opacity: 0, marginBottom: -gap };
  return (
    <Motion from={from} exit={{ ...from, ...exit }} duration={0.28} style={{ overflow: 'hidden', ...style }} {...rest}>
      {children}
    </Motion>
  );
}

// Число, которое «докручивается» до нового значения. Пишем прямо в узел: страница не перерисовывается на каждом кадре
export function AnimatedNumber({ value, duration = 0.7, format = numberText }) {
  const ref = useRef(null);
  const shown = useRef(value);
  const show = useRef(format);
  show.current = format;
  const isNumber = typeof value === 'number' && !Number.isNaN(value);

  useLayoutEffect(() => {
    if (!isNumber || typeof shown.current !== 'number' || shown.current === value || calm()) { shown.current = value; return undefined; }
    const state = { v: shown.current };
    const draw = () => { shown.current = state.v; ref.current.textContent = show.current(state.v); };
    draw();
    const tween = gsap.to(state, { v: value, duration, ease: EASE_OUT, onUpdate: draw });
    return () => { tween.kill(); };
  }, [value, duration, isNumber]);

  return <span ref={ref} className="num-anim">{isNumber ? format(value) : value}</span>;
}

// Полоска, которая растёт от нуля и плавно меняет длину. value — от 0 до 1
export function Bar({ value, delay = 0, style }) {
  const ref = useRef(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const tween = gsap.to(ref.current, { scaleX: value, duration: calm() ? 0 : 0.8, delay: first.current ? delay : 0, ease: EASE_OUT });
    first.current = false;
    return () => { tween.kill(); };
  }, [value, delay]);
  return <i ref={ref} style={{ transform: 'scaleX(0)', transformOrigin: 'left', ...style }} />;
}

// Кольцо прогресса, которое дорисовывается
export function Ring({ value, size = 120, stroke = 10, color = 'currentColor', trackOpacity = 0.2, children }) {
  const ref = useRef(null);
  const r = (size - stroke) / 2;
  const v = Math.max(0, Math.min(1, value || 0));
  useLayoutEffect(() => {
    const tween = gsap.to(ref.current, { strokeDashoffset: 1 - v, opacity: v ? 1 : 0, duration: calm() ? 0 : 1, ease: EASE_OUT }); // при нуле скруглённый конец рисовал бы точку
    return () => { tween.kill(); };
  }, [v]);
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        {/* Цвет — через style: так работает и CSS-переменная вида var(--c-ok) */}
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: color }} strokeOpacity={trackOpacity} strokeWidth={stroke} />
        <circle
          ref={ref}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          pathLength="1"
          style={{ stroke: color, strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 0 }}
          strokeWidth={stroke}
          strokeLinecap="round"
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{children}</div>
    </div>
  );
}

// Линия графика проявляется слева направо. Обрезаем, а не играем штрихом: длина линии при растянутом svg считается неточно
export function useReveal(ready = true) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!ready || !ref.current || calm()) return undefined;
    const tween = gsap.fromTo(ref.current, { clipPath: 'inset(-12% 100% -12% -2%)' }, {
      clipPath: 'inset(-12% -2% -12% -2%)', duration: 1.1, ease: EASE_OUT, clearProps: 'clipPath',
    });
    return () => { tween.revert(); };
  }, [ready]);
  return ref;
}

// Мини-график, который рисуется слева направо
export function Sparkline({ data, width = 260, height = 56, color = 'currentColor', fill = true, marker = true }) {
  const gid = `spk${useId().replace(/:/g, '')}`;
  const ready = Boolean(data && data.length > 1);
  const lines = useReveal(ready);
  const dot = useRef(null);
  useLayoutEffect(() => {
    if (!dot.current || calm()) return undefined;
    const tween = gsap.fromTo(dot.current, { scale: 0 }, { scale: 1, delay: 0.7, duration: 0.35, ease: EASE_POP, transformOrigin: '50% 50%' });
    return () => { tween.revert(); };
  }, [ready, marker]);
  if (!ready) return null;
  const max = Math.max(...data, 1);
  const X = (i) => (i / (data.length - 1)) * width;
  const Y = (v) => height - 4 - (v / max) * (height - 10);
  const d = data.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  const area = `${d} L${width} ${height} L0 ${height} Z`;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" style={{ display: 'block', overflow: 'visible' }}>
      <g ref={lines}>
        {fill && (
          <>
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={color} stopOpacity="0.32" />
                <stop offset="1" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${gid})`} />
          </>
        )}
        <path d={d} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </g>
      {marker && <circle ref={dot} cx={X(data.length - 1)} cy={Y(data[data.length - 1])} r="4" fill={color} />}
    </svg>
  );
}

// Маячок «на связи»: точка с расходящимся кольцом
export function Pulse({ color = 'currentColor', size = 8, on = true }) {
  return (
    <span className="pulse-dot" style={{ '--pc': color, width: size, height: size }} data-on={on ? '1' : '0'} />
  );
}
