import React, { useContext, useEffect, useState } from 'react';
import styles from './Schedule.module.scss';
import { ElementContext } from '../../providers/ElementProvider.jsx';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../../firebase.js';
import { useAuth } from '../../providers/Authprovired.jsx';
import { useNavigate } from 'react-router-dom';
import AlertNotification from '../../components/notifictions/AlertNotification/AlertNotification.jsx';
import AddTimetable from '../../components/modal-windows/add/timetable/AddTimetable.jsx';
import InitialTimetable from './InitialTimetable.js';
import { WeekStrip, LessonRow, CheckIcon, PenIcon, TrashIcon, PlusIcon, lessonTitle } from './ScheduleParts.jsx';

function isLightColor(color) {
    if (!color) return false;
    let c = color;
    if (typeof c === 'string' && c.startsWith('#')) {
        let r = 0, g = 0, b = 0;
        if (c.length === 4) {
            r = parseInt(c[1] + c[1], 16);
            g = parseInt(c[2] + c[2], 16);
            b = parseInt(c[3] + c[3], 16);
        } else if (c.length >= 7) {
            r = parseInt(c.slice(1, 3), 16);
            g = parseInt(c.slice(3, 5), 16);
            b = parseInt(c.slice(5, 7), 16);
        }
        return (r * 299 + g * 587 + b * 114) / 1000 > 150;
    }
    return false;
}

function EditTimetable({ id, handleEdit, initialDay = 0 }) {
    const { theme, setElementColors } = useContext(ElementContext);
    const [timetable, setTimetable] = useState([]);
    const [activeDay, setActiveDay] = useState(initialDay);
    const [isShow, setIsShow] = useState(false);
    const [editLesson, setEditLesson] = useState(null);
    const [alertProp, setAlertProp] = useState({
        isShow: false,
        title: 'Заголовок',
        text: 'текст',
        firstButtonName: 'Отмена',
        secondButtonName: 'Удалить'
    });

    const [ownerId, setOwnerId] = useState();
    const { authUser } = useAuth();
    const navigateTo = useNavigate();

    useEffect(() => {
        const fetchGroupOwner = async () => {    
            try {
                const groupDocRef = doc(db, 'groups', id, 'info', 'info');
                const groupDoc = await getDoc(groupDocRef);
                if (groupDoc.exists()) {
                    setOwnerId(groupDoc.data().owner);
                }
            } catch (error) {
                console.error('Error fetching group data:', error);
            }
        };

        if (id) fetchGroupOwner();
    }, [id]);

    const fetchGroupData = async () => {
        if (id) {
            try {
                const timetableDocRef = doc(db, 'groups', id, 'info', 'timetable');
                const docSnap = await getDoc(timetableDocRef);

                if (docSnap.exists()) {
                    const timetableData = docSnap.data();
                    setTimetable(timetableData.timetable || []);
                } else {
                    await setDoc(timetableDocRef, { timetable: InitialTimetable });
                    setTimetable(InitialTimetable);
                }
            } catch (error) {
                console.error('Error fetching timetable data:', error);
                setTimetable([]);
            }
        }
    };

    useEffect(() => {
        fetchGroupData();
    }, [id]);

    useEffect(() => {
        setElementColors({
            iconColor: theme.icon_color,
            titleColor: theme.text_first_color,
            showArrow: true,
            arrowColor: theme.text_first_color,
            arrowLink: () => handleEdit(),
            isHeaderBackground: true,
            headerBackground: theme.background_color,
            isHeader: true,
            isFooter: true,
            footerBackground: theme.background_color,
            activeElementIndex: 2,
            background: theme.background_color
        });
        document.body.style.background = theme.background_color;
        // handleEdit пересоздаётся у родителя на каждом рендере, поэтому в зависимостях только тема
    }, [theme]);

    const removeLesson = async (dayIndex, lessonIndex) => {
        const updatedTimetable = [...timetable];
        if (updatedTimetable[dayIndex] && updatedTimetable[dayIndex].lessons) {
            updatedTimetable[dayIndex].lessons.splice(lessonIndex, 1);
            setTimetable(updatedTimetable);

            const timetableDocRef = doc(db, 'groups', id, 'info', 'timetable');
            await setDoc(timetableDocRef, { timetable: updatedTimetable }, { merge: true });
        }
    };

    const handleOpenAdd = () => {
        setEditLesson(null);
        setIsShow(true);
    };

    const handleOpenEdit = (lesson, lessonIndex) => {
        setEditLesson({
            ...lesson,
            lessonIndex
        });
        setIsShow(true);
    };

    const handleClose = async () => {
        setIsShow(false);
        setEditLesson(null);
    };

    const handleSaveSuccess = (updatedTimetable) => {
        setTimetable(updatedTimetable);
    };

    const askRemove = (lesson, lessonIndex) => {
        setAlertProp({
            isShow: true,
            title: 'Удалить урок?',
            text: `«${lessonTitle(lesson)}» в ${lesson.timeStart} исчезнет из расписания`,
            firstButtonName: 'Отмена',
            secondButtonName: 'Удалить',
            firstButtonOnClick: () => setAlertProp((p) => ({ ...p, isShow: false })),
            secondButtonOnClick: async () => {
                setAlertProp((p) => ({ ...p, isShow: false }));
                await removeLesson(activeDay, lessonIndex);
            }
        });
    };

    const lessons = (timetable && timetable[activeDay]?.lessons) || [];

    return (
        <>
            <AlertNotification
                title={alertProp.title}
                text={alertProp.text}
                isShow={alertProp.isShow}
                firstButtonName={alertProp.firstButtonName}
                secondButtonName={alertProp.secondButtonName}
                firstButtonOnClick={alertProp.firstButtonOnClick}
                secondButtonOnClick={alertProp.secondButtonOnClick}
            />

            {/* Modal for adding and editing lesson with Google-style ClockTimePicker */}
            <AddTimetable
                activeDay={activeDay}
                id={id}
                isShow={isShow}
                close={handleClose}
                editLesson={editLesson}
                onSaveSuccess={handleSaveSuccess}
            />

            <div className={styles.screen} style={{ color: theme.text_first_color }}>
                {/* Шапка */}
                <div className={`${styles.card} ${styles.header}`} style={{ background: theme.element_first_color }}>
                    <div className={styles['header-top']}>
                        <div className={styles.chip} style={{ background: theme.element_second_color }}>Редактирование</div>
                        <div className={styles.spacer} />
                        <button
                            className={`${styles['icon-button']} ${styles.large}`}
                            style={{ background: theme.first_color }}
                            onClick={handleEdit}
                            aria-label="Готово"
                        >
                            <CheckIcon color="#fff" />
                        </button>
                    </div>
                    <div className={styles.title}>Расписание</div>
                    <div className={styles['edit-hint']}>Нажмите на урок, чтобы изменить его</div>
                </div>

                <WeekStrip timetable={timetable} activeDay={activeDay} onSelect={setActiveDay} theme={theme} />

                {lessons.map((lesson, lessonIndex) => (
                    <LessonRow
                        key={lessonIndex}
                        lesson={lesson}
                        theme={theme}
                        onClick={() => handleOpenEdit(lesson, lessonIndex)}
                    >
                        <div className={styles['row-actions']}>
                            <button
                                className={styles['icon-button']}
                                style={{ background: theme.element_second_color }}
                                onClick={(e) => { e.stopPropagation(); handleOpenEdit(lesson, lessonIndex); }}
                                aria-label="Изменить урок"
                            >
                                <PenIcon color={theme.text_first_color} size={18} />
                            </button>
                            <button
                                className={styles['icon-button']}
                                style={{ background: theme.element_second_color }}
                                onClick={(e) => { e.stopPropagation(); askRemove(lesson, lessonIndex); }}
                                aria-label="Удалить урок"
                            >
                                <TrashIcon color={theme.third_color && theme.third_color.startsWith('#') ? theme.third_color : '#FF4365'} />
                            </button>
                        </div>
                    </LessonRow>
                ))}

                {timetable && timetable.length > 0 && (
                    <button
                        className={styles['add-lesson']}
                        style={{ borderColor: theme.element_second_color, color: theme.text_first_color }}
                        onClick={handleOpenAdd}
                        aria-label="Добавить урок"
                    >
                        <PlusIcon color={theme.text_first_color} />
                    </button>
                )}
            </div>
        </>
    );
}

export default EditTimetable;
