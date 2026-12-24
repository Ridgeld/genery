import { useContext, useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../../../firebase.js';
import { useAuth } from '../../../providers/Authprovired.jsx';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import colorCircles from '../../../themes/ColorCircles.js';

// Пока ни одного набора нет — те же цвета, что предлагает выбор цвета урока (AddTimetable)
const STARTER = ['#0040F9', '#FF4365', '#C3F82B', '#FF9F1C', '#2EC4B6', '#E71D36', '#7209B7'];

/** Цвета, доступные пользователю: купленные наборы, как у цвета урока и профиля */
export function useUserColors() {
    const { authUser } = useAuth();
    const { theme } = useContext(ElementContext);
    const [bought, setBought] = useState([]);
    const uid = authUser?._id;

    useEffect(() => {
        if (!uid) return undefined;
        let cancelled = false;
        getDoc(doc(db, 'users', uid, 'info', 'preferences'))
            .then((snap) => { if (!cancelled) setBought(snap.data()?.boughtColors || []); })
            .catch((error) => console.error('Не удалось загрузить цвета пользователя', error));
        return () => { cancelled = true; };
    }, [uid]);

    return useMemo(() => {
        const owned = colorCircles.filter((set) => bought.includes(set.name)).flatMap((set) => set.colors);
        return [...new Set(owned.length ? owned : [theme.first_color, ...STARTER])];
    }, [bought, theme.first_color]);
}
