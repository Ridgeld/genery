// Общая логика «какой сейчас урок» для страницы расписания и виджетов главного экрана.

// Ссылка, которая зашивается в QR аудитории (та же, что в окне ShowInfo на странице расписания)
export const roomQrUrl = (room) => `https://sgp.kstu.kg/kstu/${room}`;

const toMinutes = (time) => {
    if (!time || typeof time !== 'string') return null;
    const [h, m] = time.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
};

// Индекс дня в массиве расписания: 0 — понедельник ... 6 — воскресенье
export const todayIndex = (date = new Date()) => {
    const day = date.getDay();
    return day === 0 ? 6 : day - 1;
};

/**
 * Находит урок, идущий сейчас, или ближайший следующий сегодня.
 * timetable — массив дней [{ day, lessons: [{ name, timeStart, timeEnd, room, color }] }]
 * Возвращает { status: 'now' | 'next' | 'none', lesson?, minutesLeft? }
 */
export function findCurrentLesson(timetable, date = new Date()) {
    const day = Array.isArray(timetable) ? timetable[todayIndex(date)] : null;
    const lessons = (day?.lessons || [])
        .map((lesson) => ({ lesson, start: toMinutes(lesson.timeStart), end: toMinutes(lesson.timeEnd) }))
        .filter((l) => l.start !== null && l.end !== null)
        .sort((a, b) => a.start - b.start);

    const now = date.getHours() * 60 + date.getMinutes();

    const current = lessons.find((l) => now >= l.start && now < l.end);
    if (current) return { status: 'now', lesson: current.lesson, minutesLeft: current.end - now };

    const next = lessons.find((l) => l.start > now);
    if (next) return { status: 'next', lesson: next.lesson, minutesLeft: next.start - now };

    return { status: 'none' };
}
