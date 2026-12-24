import React, { useContext, useEffect, useState } from 'react';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import Glyph from './Glyph.jsx';
import { FONTS, contrast, ensureFont, inkFor, parseDay } from './config.js';
import {
    countOf, daysUntil, entriesOf, formatNumber, lastDays, marksOf, noteOf, plural, shortNumber,
    streakOf, today, todosOf, toggleMark, weekSums, withCount,
} from './data.js';
import { useWeather } from './weather.js';
import styles from './CustomWidget.module.scss';

const DAY = ['день', 'дня', 'дней'];
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const VALUE_SIZE = { '1x1': { s: 30, m: 40, l: 52 }, '2x1': { s: 38, m: 52, l: 68 }, '2x2': { s: 54, m: 76, l: 100 } };
const TITLE_SIZE = { '1x1': { s: 12, m: 14, l: 15 }, '2x1': { s: 13, m: 15, l: 17 }, '2x2': { s: 14, m: 17, l: 20 } };
const CHAR_WIDTH = { noto: 0.6, rounded: 0.6, wide: 0.84, serif: 0.56, mono: 0.62 };

export const PlusIcon = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
        <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
);
export const CheckIcon = ({ size = 18 }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
        <path d="M5 12.5L10 17.5L19.5 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

function useNow(ms) {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), ms);
        return () => clearInterval(id);
    }, [ms]);
    return now;
}

const stop = (handler) => (e) => {
    e.stopPropagation();
    handler();
};

const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const dayMonth = (iso) => parseDay(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

/* ---------- каркас плитки: положение, цвет, шрифт и отступы берутся из конфига ---------- */

function Tile({ config, size, value, title, caption, extra, action, side, body, onOpen }) {
    const { style } = config;
    useEffect(() => ensureFont(style.font), [style.font]);

    const { theme } = useContext(ElementContext);
    const ink = inkFor(style.bg, style.bg2);
    // Белая плитка на белом экране и чёрная на чёрном сливаются с фоном: даём тонкий контур
    const page = theme.background_color;
    const blends = /^#[0-9a-f]{6}$/i.test(page) && contrast(style.bg, page) < 1.15;
    const split = Boolean(side) && size === '2x1';
    const width = ({ '1x1': 147 }[size] || 304) - style.padding * 2;
    const text = value === undefined ? '' : String(value);
    const available = split ? width * 0.42 : width - (size === '2x1' && style.align === 'center' ? 96 : 0);
    const valueSize = Math.min(VALUE_SIZE[size][style.scale], available / (Math.max(1, text.length) * CHAR_WIDTH[style.font]));

    // Фигура и кнопка встают в свободные от текста углы
    const mirrored = style.align === 'right';
    const far = style.layout === 'top' ? 'bottom' : 'top';
    let glyphSide = mirrored ? 'left' : 'right';
    let glyphY = far;
    let actionY = 'bottom';
    let actionX = mirrored ? 'left' : 'right';
    if (action && style.align === 'center') {
        actionY = far;
        actionX = 'left';
    } else if (action && far === 'bottom') {
        if (size === '1x1') glyphSide = mirrored ? 'right' : 'left';
        else glyphY = 'top';
    }
    if (split) glyphSide = mirrored ? 'right' : 'left';
    const corner = (y, x) => ({ [y]: style.padding, [x]: style.padding });

    return (
        <div
            className={[
                styles.tile, styles[`size-${size}`], styles[`layout-${style.layout}`], styles[`align-${style.align}`],
                split ? styles.split : '', blends ? styles.outlined : '', onOpen ? styles.clickable : '',
            ].join(' ')}
            style={{
                background: style.bg2 ? `linear-gradient(145deg, ${style.bg}, ${style.bg2})` : style.bg,
                color: ink,
                borderRadius: style.radius,
                padding: style.padding,
                '--widget-font': FONTS[style.font].family,
                '--widget-bg': style.bg,
            }}
            onClick={onOpen}
            data-widget-type={config.type}
        >
            {style.grain && <div className={styles.grain} />}
            {style.glyph !== 'none' && !(body && size === '1x1') && (
                <span className={styles.glyph} style={corner(glyphY, glyphSide)} data-part="icon">
                    <Glyph name={style.glyph} />
                </span>
            )}
            {caption && style.layout !== 'top' && <div className={styles.caption} style={{ fontSize: TITLE_SIZE[size][style.scale] }} data-part="caption">{caption}</div>}
            <div className={styles.content}>
                {value !== undefined && <div className={styles.value} style={{ fontSize: valueSize }} data-part="value">{text}</div>}
                {title && (
                    <div
                        className={`${styles.title} ${action && size !== '2x2' && style.align !== 'center' && style.layout !== 'top' ? styles.besideAction : ''}`}
                        style={{ fontSize: TITLE_SIZE[size][style.scale] }}
                        data-part="title"
                    >
                        {title}
                    </div>
                )}
                {body}
                {extra}
            </div>
            {split && side}
            {action && <button type="button" className={styles.action} style={corner(actionY, actionX)} onClick={stop(action.run)} aria-label={action.label} data-part="action">{action.icon}</button>}
        </div>
    );
}

/* ---------- готовые блоки ---------- */

function Weather(props) {
    const { config, size } = props;
    const { weather, error } = useWeather(config.options.city);
    const city = weather?.place.name || config.options.city;
    if (error) return <Tile {...props} title={`${error}: ${city}`} />;

    const day = weather?.days[0];
    const line = weather
        ? [weather.condition, size === '1x1' ? null : `ощущается ${weather.feels}°`].filter(Boolean).join(' · ')
        : 'Загружаю погоду';
    return (
        <Tile
            {...props}
            caption={size === '1x1' ? null : city}
            value={weather ? `${weather.temp}°` : '--°'}
            title={size === '1x1' || config.style.layout === 'top' ? `${city}${weather?.condition ? `, ${lower(weather.condition)}` : ''}` : line}
            extra={size === '2x2' && day && (
                <div className={styles.cells}>
                    {weather.days.slice(1, 4).map((d) => (
                        <div key={d.date} className={styles.cell} data-part="item">
                            <span>{WEEKDAYS[parseDay(d.date).getDay()]}</span>
                            <b>{d.max}°</b>
                            <span>{d.min}°</span>
                        </div>
                    ))}
                </div>
            )}
        />
    );
}

function Counter(props) {
    const { config, size, data, onData } = props;
    const { goal, step } = config.options;
    const count = countOf(config, data);
    const value = goal ? `${shortNumber(count)}/${shortNumber(goal)}` : formatNumber(count);
    return (
        <Tile
            {...props}
            value={value}
            title={config.title}
            action={{ icon: <PlusIcon />, label: `Добавить ${step}`, run: () => onData(withCount(config, data, count + step)) }}
            extra={goal > 0 && size !== '1x1' && (
                <div className={styles.progress} data-part="item">
                    <div style={{ width: `${Math.min(100, (count / goal) * 100)}%` }} />
                </div>
            )}
        />
    );
}

function Countdown(props) {
    const { config, size } = props;
    useNow(60 * 1000);
    const left = daysUntil(config.options.date);
    const until = /^до\s/i.test(config.title);
    const word = plural(left, DAY);
    let title = until ? `${word} ${lower(config.title)}` : `${word} · ${config.title}`;
    if (left === 0) title = config.title;
    if (left < 0) title = `${word} назад · ${config.title}`;
    return (
        <Tile
            {...props}
            value={left === 0 ? 'Сегодня' : Math.abs(left)}
            title={title}
            extra={size !== '1x1' && <div className={styles.sub} data-part="item">{dayMonth(config.options.date)}</div>}
        />
    );
}

function TodoList({ items, limit, onToggle }) {
    // Сначала несделанные, чтобы на маленькой плитке было видно, что осталось
    const visible = [...items].sort((a, b) => a.done - b.done).slice(0, limit);
    return (
        <div className={styles.todos}>
            {visible.map((item) => (
                <button type="button" key={item.id} className={`${styles.todo} ${item.done ? styles.done : ''}`} onClick={stop(() => onToggle(item.id))} data-part="item">
                    <span className={styles.box}>{item.done && <CheckIcon size={12} />}</span>
                    <span className={styles.todoText}>{item.text}</span>
                </button>
            ))}
            {items.length === 0 && <div className={styles.sub} data-part="item">Нажми, чтобы добавить дела</div>}
        </div>
    );
}

function Todo(props) {
    const { config, size, data, onData } = props;
    const items = todosOf(config, data);
    const toggle = (id) => onData({ ...data, items: items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) });
    const list = <TodoList items={items} limit={size === '2x2' ? 4 : 3} onToggle={toggle} />;
    return (
        <Tile
            {...props}
            value={`${items.filter((i) => i.done).length}/${items.length}`}
            title={config.title}
            side={size === '2x1' ? list : null}
            extra={size === '2x2' ? list : null}
        />
    );
}

function Bars({ sums }) {
    const max = Math.max(...sums, 1);
    return (
        <div className={styles.bars} data-part="item">
            {sums.map((sum, i) => <div key={i} style={{ height: `${Math.max(8, (sum / max) * 100)}%`, opacity: sum ? 1 : 0.3 }} />)}
        </div>
    );
}

function Expenses(props) {
    const { config, size, data } = props;
    const sums = weekSums(data);
    const total = sums.reduce((a, b) => a + b, 0);
    const title = entriesOf(data).length || size === '1x1' ? `${config.options.currency} · ${lower(config.title)}` : 'Нажми, чтобы записать трату';
    return (
        <Tile
            {...props}
            value={size === '1x1' ? shortNumber(total) : formatNumber(total)}
            title={title}
            side={size === '2x1' ? <Bars sums={sums} /> : null}
            extra={size === '2x2' ? <Bars sums={sums} /> : null}
        />
    );
}

function Habit(props) {
    const { config, size, data, onData } = props;
    const streak = streakOf(data);
    const marks = marksOf(data);
    const isDone = Boolean(marks[today()]);
    return (
        <Tile
            {...props}
            value={size === '1x1' ? streak : `${streak} ${plural(streak, DAY)}`}
            title={size === '1x1' ? `${plural(streak, DAY)} · ${config.title}` : config.title}
            action={{
                icon: isDone ? <CheckIcon /> : <PlusIcon />,
                label: isDone ? 'Снять отметку за сегодня' : 'Отметить сегодня',
                run: () => onData(toggleMark(data, today())),
            }}
            extra={size !== '1x1' && (
                <div className={styles.dots} data-part="item">
                    {lastDays().map((day) => <span key={day} className={marks[day] ? styles.marked : ''} />)}
                </div>
            )}
        />
    );
}

function Note(props) {
    const { config, size, data } = props;
    const text = noteOf(config, data);
    const fontSize = { '1x1': 14, '2x1': 17, '2x2': 22 }[size] + { s: -2, m: 0, l: 4 }[config.style.scale];
    const lines = { '1x1': 4, '2x1': 3, '2x2': 7 }[size];
    return (
        <Tile
            {...props}
            title={config.title}
            body={<div className={styles.note} style={{ fontSize, WebkitLineClamp: lines }} data-part="value">{text || 'Нажми, чтобы написать'}</div>}
        />
    );
}

function Clock(props) {
    const now = useNow(1000);
    return (
        <Tile
            {...props}
            value={now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
            title={now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}
        />
    );
}

const BLOCKS = { weather: Weather, counter: Counter, countdown: Countdown, todo: Todo, expenses: Expenses, habit: Habit, note: Note, clock: Clock };

/** Плитка кастомного виджета. size — размер на сетке, onOpen — нажатие на плитку, onData — новые данные */
function CustomWidget({ config, size = config.size, data, onData = () => {}, onOpen }) {
    const Block = BLOCKS[config.type];
    return <Block config={config} size={size} data={data || {}} onData={onData} onOpen={onOpen} />;
}

export default CustomWidget;
