import React, { useContext, useEffect, useMemo, useState } from 'react';
import styles from './Schedule.module.scss';
import { ElementContext } from '../../providers/ElementProvider.jsx';
import '../../themes/default.scss';
import { useNavigate, useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../../firebase.js';
import { useAuth } from '../../providers/Authprovired.jsx';
import EditTimetable from './EditTimetable.jsx';
import ShowInfo from '../../components/modal-windows/show-info/ShowInfo.jsx';
import { RoomsData } from './RoomsInfo.js';
import RiveAnimation from '../../components/rive/RiveAnimation.jsx';

import {
    WEEKDAYS, MONTHS, toMinutes, pluralLessons, pluralMinutes, todayIndex, dateForDay,
    lessonTitle, QrIcon, PenIcon, PinIcon, WeekStrip, LessonRow
} from './ScheduleParts.jsx';

// Экран расписания в модульной сетке (макет «04 · Расписание» в Figma-файле MVP).

function Timetable() {
    const { theme, setElementColors } = useContext(ElementContext);
    const { id } = useParams();
    const { authUser } = useAuth();
    const navigateTo = useNavigate();

    const [activeDay, setActiveDay] = useState();
    const [timetable, setTimetable] = useState([]);
    const [ownerId, setOwnerId] = useState();
    const [groupName, setGroupName] = useState('');
    const [isEdit, setIsEdit] = useState(false);
    const [isQRshow, setIsQRShow] = useState(false);
    const [QRinfo, setQRinfo] = useState({});
    const [now, setNow] = useState(() => new Date());

    // Обновляем «сейчас» раз в 30 секунд, чтобы прогресс урока двигался
    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 30000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const today = todayIndex();
        if (timetable && timetable.length > 0 && timetable[today]) {
            setActiveDay(today);
        } else if (timetable && timetable.length > 0) {
            setActiveDay(0);
        }
    }, [timetable]);

    useEffect(() => {
        const fetchGroupInfo = async () => {
            try {
                const groupDoc = await getDoc(doc(db, 'groups', id, 'info', 'info'));
                if (groupDoc.exists()) {
                    const data = groupDoc.data();
                    setOwnerId(data.owner);
                    setGroupName(data.name || '');
                } else {
                    console.error('Group not found');
                }
            } catch (error) {
                console.error('Error fetching group data:', error);
            }
        };
        if (id) fetchGroupInfo();
    }, [id]);

    const fetchTimetable = async () => {
        if (!id) {
            console.error('ID группы не указан');
            setTimetable([]);
            return;
        }
        try {
            const docSnap = await getDoc(doc(db, 'groups', id, 'info', 'timetable'));
            setTimetable(docSnap.exists() ? docSnap.data().timetable || [] : []);
        } catch (error) {
            console.error('Error fetching timetable:', error);
            setTimetable([]);
        }
    };

    useEffect(() => {
        fetchTimetable();
    }, [id]);

    useEffect(() => {
        if (isEdit) return; // шапку на время редактирования настраивает EditTimetable
        setElementColors({
            iconColor: theme.icon_color,
            titleColor: theme.text_first_color,
            showArrow: true,
            arrowColor: theme.text_first_color,
            arrowLink: () => navigateTo(`/group/${id}`),
            isHeaderBackground: true,
            headerBackground: theme.background_color,
            isHeader: true,
            isFooter: true,
            footerBackground: theme.background_color,
            activeElementIndex: 2,
            background: theme.background_color
        });
        document.body.style.background = theme.background_color;
    }, [theme, isEdit]);

    const handleEditDone = async () => {
        setIsEdit(false);
        await fetchTimetable();
    };

    const handleShowRoomQR = (room) => {
        if (!room) return;
        const roomDetails = RoomsData[room] || { info: '', sticker: 'mobla.png' };
        setQRinfo({
            header: `Аудитория ${room}`,
            info: roomDetails.info,
            sticker: roomDetails.sticker,
            room
        });
        setIsQRShow(true);
    };

    const lessons = useMemo(
        () => (timetable && activeDay !== undefined && timetable[activeDay]?.lessons) || [],
        [timetable, activeDay]
    );
    const isToday = activeDay === todayIndex();
    const nowMin = now.getHours() * 60 + now.getMinutes();

    // Какой урок показать крупно и в каком состоянии
    const focus = useMemo(() => {
        if (!lessons.length) return null;
        if (!isToday) return { index: 0, label: 'Первый урок', state: 'future' };

        for (let i = 0; i < lessons.length; i++) {
            const start = toMinutes(lessons[i].timeStart);
            const end = toMinutes(lessons[i].timeEnd);
            if (start === null || end === null) continue;
            if (nowMin >= start && nowMin < end) {
                return {
                    index: i,
                    label: `Сейчас · ${i + 1} урок`,
                    state: 'now',
                    progress: (nowMin - start) / (end - start),
                    hint: `Осталось ${pluralMinutes(end - nowMin)}`
                };
            }
            if (nowMin < start) {
                return {
                    index: i,
                    label: i === 0 ? 'Скоро' : 'Перемена',
                    state: 'soon',
                    hint: `Начнётся через ${pluralMinutes(start - nowMin)}`
                };
            }
        }
        return { index: -1, label: 'На сегодня всё', state: 'done' };
    }, [lessons, isToday, nowMin]);

    const isPast = (lesson) => {
        if (!isToday) return false;
        const end = toMinutes(lesson.timeEnd);
        return end !== null && nowMin >= end;
    };

    const focusLesson = focus && focus.index >= 0 ? lessons[focus.index] : null;
    const nextLesson = focus && focus.index >= 0 ? lessons[focus.index + 1] : null;
    const lastLesson = lessons[lessons.length - 1];

    const activeDate = activeDay !== undefined ? dateForDay(activeDay) : new Date();
    const subtitle = `${WEEKDAYS[activeDay ?? todayIndex()]}, ${activeDate.getDate()} ${MONTHS[activeDate.getMonth()]}`
        + (lessons.length ? ` · ${pluralLessons(lessons.length)}` : '');

    const muted = theme.element_second_color;
    const textColor = theme.text_first_color;
    const isOwner = ownerId && authUser && ownerId === authUser._id;

    if (isEdit) {
        return <EditTimetable id={id} handleEdit={handleEditDone} initialDay={activeDay ?? 0} />;
    }

    return (
        <div className={styles.screen} style={{ color: textColor }}>
            <ShowInfo
                isShow={isQRshow}
                header={QRinfo.header}
                sticker={QRinfo.sticker}
                room={QRinfo.room}
                info={QRinfo.info}
                onCloseWindow={() => setIsQRShow(false)}
            />

            {/* Шапка */}
            <div className={`${styles.card} ${styles.header}`} style={{ background: theme.element_first_color }}>
                <div className={styles['header-top']}>
                    {groupName && (
                        <div className={styles.chip} style={{ background: muted }}>{groupName}</div>
                    )}
                    <div className={styles.spacer} />
                    {isOwner && (
                        <button
                            className={styles['icon-button']}
                            style={{ background: muted }}
                            onClick={() => setIsEdit(true)}
                            aria-label="Редактировать расписание"
                        >
                            <PenIcon color={textColor} />
                        </button>
                    )}
                </div>
                <div className={styles.title}>Расписание</div>
                <div className={styles.subtitle} style={{ opacity: 0.6 }}>{subtitle}</div>
            </div>

            {/* Дни недели */}
            <WeekStrip timetable={timetable} activeDay={activeDay} onSelect={setActiveDay} theme={theme} />

            {lessons.length === 0 ? (
                <div className={`${styles.card} ${styles.empty}`} style={{ background: theme.element_first_color }}>
                    <RiveAnimation name="schedule-empty" className={styles['empty-rive']} />
                    <div className={styles['empty-title']}>Уроков нет</div>
                    <div style={{ opacity: 0.6 }}>
                        {isOwner ? 'Добавьте уроки через кнопку с карандашом' : 'В этот день можно отдохнуть'}
                    </div>
                </div>
            ) : (
                <>
                    {/* Главная карточка */}
                    <div className={`${styles.card} ${styles.now}`} style={{ background: theme.first_color }}>
                        {/* Rive: public/animations/lesson-now.riv, слой под контентом карточки */}
                        <RiveAnimation name="lesson-now" className={styles['now-rive']} />
                        <div className={styles['now-top']}>
                            <div className={styles.chip} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}>
                                {focus.label}
                            </div>
                            <div className={styles.spacer} />
                            {focusLesson?.room && (
                                <button
                                    className={`${styles['icon-button']} ${styles.large}`}
                                    style={{ background: '#fff' }}
                                    onClick={() => handleShowRoomQR(focusLesson.room)}
                                    aria-label="QR-код аудитории"
                                >
                                    <QrIcon color="#111317" size={22} />
                                </button>
                            )}
                        </div>
                        <div className={styles['now-name']}>
                            {focusLesson ? lessonTitle(focusLesson) : 'Уроки закончились'}
                        </div>
                        <div className={styles['now-meta']}>
                            {focusLesson ? (
                                <>
                                    <span>{focusLesson.timeStart} - {focusLesson.timeEnd}</span>
                                    {focusLesson.room && (
                                        <span className={styles.room}><PinIcon color="#fff" />{focusLesson.room}</span>
                                    )}
                                </>
                            ) : (
                                <span>Последний закончился в {lastLesson?.timeEnd}</span>
                            )}
                        </div>
                        {focus.state === 'now' && (
                            <div className={styles.progress}>
                                <div
                                    className={styles['progress-fill']}
                                    style={{ width: `${Math.min(100, Math.max(0, focus.progress * 100))}%` }}
                                />
                            </div>
                        )}
                        {focus.hint && <div className={styles['now-hint']}>{focus.hint}</div>}
                    </div>

                    {/* Компактные плитки */}
                    <div className={styles.tiles}>
                        <div className={`${styles.card} ${styles.tile}`} style={{ background: theme.second_color, color: '#111317' }}>
                            <span className={styles['tile-label']}>Далее</span>
                            <span className={styles['tile-value']}>
                                {nextLesson ? `${lessonTitle(nextLesson)}, ${nextLesson.timeStart}` : 'Свободно'}
                            </span>
                        </div>
                        <div className={`${styles.card} ${styles.tile}`} style={{ background: theme.element_first_color }}>
                            <span className={styles['tile-label']}>{isToday ? 'Сегодня' : WEEKDAYS[activeDay]}</span>
                            <span className={styles['tile-value']}>
                                {pluralLessons(lessons.length)} до {lastLesson?.timeEnd}
                            </span>
                        </div>
                    </div>

                    {/* Все уроки */}
                    <div className={styles['list-title']}>Все уроки</div>
                    {lessons.map((lesson, i) => (
                        <LessonRow
                            key={i}
                            lesson={lesson}
                            theme={theme}
                            past={isPast(lesson)}
                            highlighted={focus && focus.index === i && focus.state === 'now'}
                            onClick={() => handleShowRoomQR(lesson.room)}
                        >
                            {lesson.room && (
                                <button
                                    className={styles['icon-button']}
                                    style={{ background: muted }}
                                    onClick={(e) => { e.stopPropagation(); handleShowRoomQR(lesson.room); }}
                                    aria-label="QR-код аудитории"
                                >
                                    <QrIcon color={textColor} size={18} />
                                </button>
                            )}
                        </LessonRow>
                    ))}
                </>
            )}
        </div>
    );
}

export default Timetable;
