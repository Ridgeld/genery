import React, { useContext, useState } from 'react';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import { CheckIcon, PlusIcon } from './CustomWidget.jsx';
import { contrast, inkFor, parseDay } from './config.js';
import {
    countOf, entriesOf, formatNumber, lastDays, marksOf, newId, noteOf, plural, streakOf, today, todosOf, toggleMark, withCount,
} from './data.js';
import { useWeather } from './weather.js';
import Sheet from '../../../motion/Sheet.jsx';
import styles from './WidgetSheet.module.scss';

const PencilIcon = () => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
        <path d="M4 20L5 15.5L15.8 4.7C16.6 3.9 17.9 3.9 18.7 4.7L19.3 5.3C20.1 6.1 20.1 7.4 19.3 8.2L8.5 19L4 20Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
);
const CloseIcon = ({ size = 18 }) => (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
        <path d="M6 6L18 18M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
);
const MinusIcon = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
        <path d="M5 12H19" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
);

function AddRow({ placeholder, onAdd, inputMode, extra }) {
    const [value, setValue] = useState('');
    const submit = (e) => {
        e.preventDefault();
        if (value.trim() && onAdd(value.trim()) !== false) setValue('');
    };
    return (
        <form className={styles.add} onSubmit={submit}>
            <input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} aria-label={placeholder} inputMode={inputMode} maxLength={80} />
            {extra}
            <button type="submit" className={styles.round} aria-label="Добавить" disabled={!value.trim()}><PlusIcon /></button>
        </form>
    );
}

function TodoEditor({ config, data, onData }) {
    const items = todosOf(config, data);
    const save = (next) => onData({ ...data, items: next });
    return (
        <>
            <div className={styles.list}>
                {items.map((item) => (
                    <div key={item.id} className={styles.row}>
                        <button type="button" className={`${styles.check} ${item.done ? styles.checked : ''}`} aria-label={item.done ? 'Вернуть в список' : 'Отметить сделанным'}
                            onClick={() => save(items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)))}>
                            {item.done && <CheckIcon size={14} />}
                        </button>
                        <span className={item.done ? styles.doneText : styles.rowText}>{item.text}</span>
                        <button type="button" className={styles.ghost} aria-label={`Удалить: ${item.text}`} onClick={() => save(items.filter((i) => i.id !== item.id))}><CloseIcon size={14} /></button>
                    </div>
                ))}
            </div>
            <AddRow placeholder="Новое дело" onAdd={(text) => save([...items, { id: newId(), text, done: false }])} />
        </>
    );
}

function ExpensesEditor({ config, data, onData }) {
    const [note, setNote] = useState('');
    const entries = entriesOf(data);
    const add = (value) => {
        const amount = Number(value.replace(/[\s\u00A0]/g, '').replace(',', '.'));
        if (!Number.isFinite(amount) || amount <= 0) return false;
        onData({ ...data, entries: [{ id: newId(), amount, note: note.trim(), day: today() }, ...entries] });
        setNote('');
        return true;
    };
    return (
        <>
            <AddRow
                placeholder={`Сумма, ${config.options.currency}`}
                inputMode="decimal"
                onAdd={add}
                extra={<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="На что" aria-label="На что" maxLength={40} />}
            />
            <div className={styles.list}>
                {entries.slice(0, 30).map((entry) => (
                    <div key={entry.id} className={styles.row}>
                        <span className={styles.rowText}>{entry.note || 'Без подписи'}<small>{parseDay(entry.day)?.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</small></span>
                        <b>{formatNumber(entry.amount)} {config.options.currency}</b>
                        <button type="button" className={styles.ghost} aria-label="Удалить трату" onClick={() => onData({ ...data, entries: entries.filter((i) => i.id !== entry.id) })}><CloseIcon size={14} /></button>
                    </div>
                ))}
            </div>
        </>
    );
}

function CounterEditor({ config, data, onData }) {
    const { goal, step } = config.options;
    const count = countOf(config, data);
    return (
        <div className={styles.counter}>
            <button type="button" className={styles.round} aria-label={`Убрать ${step}`} disabled={!count} onClick={() => onData(withCount(config, data, count - step))}><MinusIcon /></button>
            <div><b>{formatNumber(count)}</b>{goal > 0 && <span>из {formatNumber(goal)}</span>}</div>
            <button type="button" className={styles.round} aria-label={`Добавить ${step}`} onClick={() => onData(withCount(config, data, count + step))}><PlusIcon /></button>
        </div>
    );
}

function HabitEditor({ data, onData }) {
    const marks = marksOf(data);
    const streak = streakOf(data);
    return (
        <>
            <p className={styles.text}>{streak ? `Серия: ${streak} ${plural(streak, ['день', 'дня', 'дней'])}` : 'Отметь сегодня, чтобы начать серию'}</p>
            <div className={styles.week}>
                {lastDays().map((day) => {
                    const date = parseDay(day);
                    return (
                        <button type="button" key={day} aria-pressed={Boolean(marks[day])} aria-label={date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
                            className={`${styles.day} ${marks[day] ? styles.checked : ''}`} onClick={() => onData(toggleMark(data, day))}>
                            <span>{date.toLocaleDateString('ru-RU', { weekday: 'short' })}</span>
                            <b>{date.getDate()}</b>
                        </button>
                    );
                })}
            </div>
        </>
    );
}

function NoteEditor({ config, data, onData }) {
    return <textarea className={styles.note} value={noteOf(config, data)} maxLength={500} rows={6} placeholder="Текст заметки" aria-label="Текст заметки" onChange={(e) => onData({ ...data, text: e.target.value })} />;
}

function CountdownEditor({ config, onConfig }) {
    return (
        <label className={styles.field}>
            Дата
            <input type="date" value={config.options.date} onChange={(e) => e.target.value && onConfig({ ...config, options: { date: e.target.value } })} />
        </label>
    );
}

function WeatherDetails({ config }) {
    const { weather, error } = useWeather(config.options.city);
    if (error) return <p className={styles.text}>{error}: {config.options.city}</p>;
    if (!weather) return <p className={styles.text}>Загружаю погоду</p>;
    return (
        <div className={styles.list}>
            <p className={styles.text}>{weather.place.name}: {weather.temp}°, ощущается {weather.feels}°</p>
            {weather.days.map((d, i) => (
                <div key={d.date} className={styles.row}>
                    <span className={styles.rowText}>{i === 0 ? 'Сегодня' : parseDay(d.date).toLocaleDateString('ru-RU', { weekday: 'long' })}<small>{d.condition}</small></span>
                    <b>{d.max}° / {d.min}°</b>
                </div>
            ))}
            <a className={styles.credit} href="https://open-meteo.com/" target="_blank" rel="noreferrer">Данные: Open-Meteo</a>
        </div>
    );
}

const EDITORS = {
    todo: TodoEditor, expenses: ExpensesEditor, counter: CounterEditor, habit: HabitEditor, note: NoteEditor, countdown: CountdownEditor, weather: WeatherDetails,
};

/** Шторка виджета: данные целиком и переход к доработке. widget = { config, data } | null */
export default function WidgetSheet({ widget, onData, onConfig, onRefine, onClose }) {
    const { theme } = useContext(ElementContext);
    // Белый виджет на светлой шторке: кнопки берут цвет текста, иначе их не видно
    const bg = widget?.config.style.bg;
    const accent = bg && contrast(bg, theme.element_first_color) < 1.5 ? theme.text_first_color : bg;
    const Editor = widget && EDITORS[widget.config.type];

    return (
        <Sheet
            open={Boolean(widget)}
            onClose={onClose}
            backdropClassName={styles.backdrop}
            className={styles.sheet}
            label={widget?.config.title}
            style={{ background: theme.element_first_color, color: theme.text_first_color, '--accent': accent, '--on-accent': accent && inkFor(accent) }}
        >
            {widget && (
                <>
                    <div className={styles.header} data-sheet-grip>
                        <h2>{widget.config.title}</h2>
                        <button type="button" className={styles.icon} onClick={onRefine} aria-label="Доработать виджет" title="Доработать виджет"><PencilIcon /></button>
                        <button type="button" className={styles.icon} onClick={onClose} aria-label="Закрыть"><CloseIcon /></button>
                    </div>
                    {Editor && <Editor config={widget.config} data={widget.data} onData={onData} onConfig={onConfig} />}
                </>
            )}
        </Sheet>
    );
}
