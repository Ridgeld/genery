import React, { useContext, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { db } from '../../../../firebase.js';
import { useAuth } from '../../../providers/Authprovired.jsx';
import ShowInfo from '../../modal-windows/show-info/ShowInfo.jsx';
import { RoomsData } from '../../../pages/timetable/RoomsInfo.js';
import { findCurrentLesson, roomQrUrl } from '../../../functions/lessons/currentLesson.js';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import styles from './LessonQrWidget.module.scss';

// Светлый ли цвет (для градиента берём первый цвет) — чтобы подобрать цвет текста
const isLight = (color) => {
    const hex = typeof color === 'string' ? color.match(/#([a-fA-F0-9]{6}|[a-fA-F0-9]{3})\b/) : null;
    if (!hex) return false;
    let h = hex[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 150;
};

const formatLeft = (minutes) => {
    if (minutes < 60) return `${minutes} мин`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} ч ${m} мин` : `${h} ч`;
};

// Плитка 1x1 главного экрана: QR аудитории текущей (или следующей) пары основной группы
function LessonQrWidget() {
    const { authUser } = useAuth();
    const navigateTo = useNavigate();
    const groupId = authUser?.mainGroup;
    const { theme } = useContext(ElementContext);

    // Цвета плитки берём из текущей темы, как у остальных плиток главного экрана
    const background = theme?.block_first_color || theme?.first_color || '#299CFF';
    const tileStyle = {
        background,
        color: isLight(background) ? '#0A0B10' : '#FFFFFF',
        border: theme?.block_border_color && theme.block_border_color !== 'none' ? `2px solid ${theme.block_border_color}` : 'none',
    };

    const [timetable, setTimetable] = useState(null);
    const [now, setNow] = useState(() => new Date());
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        if (!groupId) return;
        let cancelled = false;
        getDoc(doc(db, 'groups', groupId, 'info', 'timetable'))
            .then((snap) => { if (!cancelled) setTimetable(snap.exists() ? snap.data().timetable || [] : []); })
            .catch((error) => {
                console.error('LessonQrWidget: не удалось загрузить расписание', error);
                if (!cancelled) setTimetable([]);
            });
        return () => { cancelled = true; };
    }, [groupId]);

    // Пересчитываем текущую пару раз в 30 секунд
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 30 * 1000);
        return () => clearInterval(id);
    }, []);

    if (!groupId) {
        return (
            <div className={`${styles.widget} ${styles.empty}`} style={tileStyle} onClick={() => navigateTo('/group-list')}>
                <div className={styles.label}>QR урока</div>
                <div className={styles.message}>Выберите основную группу</div>
            </div>
        );
    }

    if (timetable === null) {
        return <div className={`${styles.widget} ${styles.loading}`} style={tileStyle} />;
    }

    const { status, lesson, minutesLeft } = findCurrentLesson(timetable, now);

    if (status === 'none' || !lesson?.room) {
        return (
            <div className={`${styles.widget} ${styles.empty}`} style={tileStyle} onClick={() => navigateTo(`/timetable/${groupId}`)}>
                <div className={styles.label}>QR урока</div>
                <div className={styles.message}>{status === 'none' ? 'На сегодня пар больше нет' : 'У пары не указана аудитория'}</div>
            </div>
        );
    }

    const roomDetails = RoomsData[lesson.room] || { info: '', sticker: 'mobla.png' };

    return (
        <>
            <ShowInfo
                isShow={isOpen}
                header={`${lesson.name}, ауд. ${lesson.room}`}
                sticker={roomDetails.sticker}
                room={lesson.room}
                info={roomDetails.info}
                onCloseWindow={() => setIsOpen(false)}
            />
            <div className={styles.widget} style={tileStyle} onClick={() => setIsOpen(true)} title={lesson.name}>
                <div className={styles.header}>
                    <span className={styles.room}>{lesson.room}</span>
                    <span className={styles.meta}>
                        {status === 'now' ? `ещё ${formatLeft(minutesLeft)}` : `через ${formatLeft(minutesLeft)}`}
                    </span>
                </div>
                <div className={styles.qr}>
                    <QRCodeSVG
                        value={roomQrUrl(lesson.room)}
                        size={256}
                        bgColor="#FFFFFF"
                        fgColor="#0A0B10"
                        level="M"
                        marginSize={0}
                    />
                </div>
            </div>
        </>
    );
}

export default LessonQrWidget;
