import React from 'react';
import styles from './Schedule.module.scss';

// Общие части экрана расписания и экрана редактирования.

export const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const WEEKDAYS = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

export const toMinutes = (time) => {
    if (!time || typeof time !== 'string') return null;
    const [h, m] = time.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
};

const plural = (n, one, few, many) => {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} ${one}`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} ${few}`;
    return `${n} ${many}`;
};
export const pluralLessons = (n) => plural(n, 'урок', 'урока', 'уроков');
export const pluralMinutes = (n) => plural(n, 'минуту', 'минуты', 'минут');

// Понедельник = 0
export const todayIndex = () => {
    const d = new Date().getDay();
    return d === 0 ? 6 : d - 1;
};

export const dateForDay = (dayIndex) => {
    const date = new Date();
    date.setDate(date.getDate() + (dayIndex - todayIndex()));
    return date;
};

export const lessonTitle = (lesson) => (lesson?.name && lesson.name.trim()) || 'Окно';

// Цвет темы может быть градиентом, а для обводки нужен сплошной цвет
export const solidAccent = (theme) => {
    const c = theme.first_color || '';
    if (c.startsWith('#') || c.startsWith('rgb')) return c;
    const match = c.match(/#[0-9a-fA-F]{6}/g);
    return match ? match[match.length - 1] : '#299CFF';
};

// Иконки (SVG, без эмодзи)
export const QrIcon = ({ color, size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="3" y="3" width="7" height="7" rx="2" stroke={color} strokeWidth="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" stroke={color} strokeWidth="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" stroke={color} strokeWidth="2" />
        <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 19h2M19 14h2" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
);
export const PenIcon = ({ color, size = 20 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        <path d="m13.5 6.5 4 4" stroke={color} strokeWidth="2" />
    </svg>
);
export const PinIcon = ({ color, size = 18 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z" stroke={color} strokeWidth="2" />
        <circle cx="12" cy="9.5" r="2.5" stroke={color} strokeWidth="2" />
    </svg>
);
export const CheckIcon = ({ color, size = 22 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="m5 12.5 4.5 4.5L19 7.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);
export const TrashIcon = ({ color, size = 18 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);
export const PlusIcon = ({ color, size = 22 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 5v14M5 12h14" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
);

// Полоса дней недели. Сегодняшний день помечен обводкой.
export function WeekStrip({ timetable, activeDay, onSelect, theme }) {
    if (!timetable || timetable.length === 0) return null;
    const today = todayIndex();
    const accent = solidAccent(theme);
    return (
        <div className={`${styles.card} ${styles.week}`} style={{ background: theme.element_first_color }}>
            {timetable.map((dayData, index) => {
                const active = activeDay === index;
                return (
                    <button
                        key={index}
                        className={styles.day}
                        onClick={() => onSelect(index)}
                        style={{
                            background: active ? theme.first_color : theme.element_second_color,
                            color: active ? '#fff' : theme.text_first_color,
                            borderColor: index === today && !active ? accent : 'transparent'
                        }}
                    >
                        <span className={styles['day-name']}>{dayData.day}</span>
                        <span className={styles['day-date']}>{dateForDay(index).getDate()}</span>
                    </button>
                );
            })}
        </div>
    );
}

// Строка урока: время, цвет предмета, название и кабинет, справа слот под кнопки.
export function LessonRow({ lesson, theme, past, highlighted, onClick, children }) {
    return (
        <div
            className={`${styles.lesson} ${past ? styles.past : ''}`}
            style={{
                background: theme.element_first_color,
                borderColor: highlighted ? solidAccent(theme) : 'transparent'
            }}
            onClick={onClick}
        >
            <div className={styles['lesson-time']}>
                <span className={styles['lesson-start']}>{lesson.timeStart}</span>
                <span className={styles['lesson-end']}>{lesson.timeEnd}</span>
            </div>
            <div className={styles['lesson-color']} style={{ background: lesson.color || theme.first_color }} />
            <div className={styles['lesson-info']}>
                <span className={styles['lesson-name']}>{lessonTitle(lesson)}</span>
                <span className={styles['lesson-room']}>{lesson.room ? `каб. ${lesson.room}` : 'Без кабинета'}</span>
            </div>
            {children}
        </div>
    );
}
