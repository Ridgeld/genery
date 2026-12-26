import React, { useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db, storage } from '../../../firebase.js';
import { useAuth } from "../../providers/Authprovired.jsx";
import SlipNotification from '../../components/notifictions/SlipNotification/SlipNotification.jsx';
import AlertNotification from '../../components/notifictions/AlertNotification/AlertNotification.jsx';
import { BentoPage, Field, IconButton, MainButton } from '../../components/bento/Bento.jsx';
import bento from '../../components/bento/Bento.module.scss';
import colorCircles from '../../themes/ColorCircles.js';
import ProfileHero from './ProfileHero.jsx';
import useSlip from './useSlip.js';
import styles from './Profile.module.scss';

function EditProfile({fetchUserPreferences, onSaved, onBack}){
    const { authUser, setAuthUser } = useAuth();
    const [name, setName] = useState(authUser.name || '');
    const [biography, setBiography] = useState('')
    const [photo, setPhoto] = useState(null);
    const [cover, setCover] = useState(authUser.cover);
    const [userColors, setUserColors] = useState([]);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isAskingLeave, setIsAskingLeave] = useState(false);
    const [isChanged, setIsChanged] = useState(false);
    const [slip, showSlip] = useSlip();
    const photoInput = useRef(null);

    useEffect(() => {
        let isGone = false;
        const loadProfile = async () => {
            try {
                const docSnap = await getDoc(doc(db, 'users', authUser._id, 'info', 'preferences'));
                if (isGone || !docSnap.exists()) return;
                const userData = docSnap.data();
                setName(userData.name || '')
                setBiography(userData.biography || '');
                setCover(userData.cover)
                setUserColors(userData.boughtColors || []);
                setIsLoaded(true);
            } catch (error) {
                console.error('Не удалось загрузить профиль', error);
                if (!isGone) showSlip('Не удалось загрузить профиль, проверьте интернет');
            }
        };

        loadProfile();
        return () => { isGone = true; };
    }, [authUser._id])

    const colors = colorCircles.filter((circle) => userColors.includes(circle.name)).flatMap((circle) => circle.colors);

    const photoUrl = useMemo(() => photo && URL.createObjectURL(photo), [photo]);
    useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

    const change = (setValue) => (value) => {
        setValue(value);
        setIsChanged(true);
    };

    const handleBack = () => {
        if (isChanged) setIsAskingLeave(true);
        else onBack();
    };

    const handleDataChange = async (e) => {
        e.preventDefault();
        if (isSaving) return;
        const cleanName = name.trim();
        if (!cleanName) {
            showSlip('Введите имя');
            return;
        }
        // Без сети запись в Firestore не падает, а ждёт бесконечно
        if (!navigator.onLine) {
            showSlip('Нет связи, проверьте интернет');
            return;
        }
        setIsSaving(true);
        try {
            const changes = { name: cleanName, biography: biography.trim() };
            if (cover) changes.cover = cover;
            // Фото пишем, только если выбрали новое: иначе затрём сохранённое старым
            if (photo) {
                const timestamp = new Date().toISOString();
                const storageRef = ref(storage, `users_photo/${authUser._id}/${timestamp}_${photo.name}`);
                await uploadBytes(storageRef, photo);
                changes.photo = await getDownloadURL(storageRef);
            }
            const userDocRef = doc(db, 'users', authUser._id, 'info', 'preferences');
            await setDoc(userDocRef, changes, { merge: true });
            await fetchUserPreferences();
            setAuthUser((user) => user && ({
                ...user,
                name: changes.name,
                cover: changes.cover || user.cover,
                avatar: changes.photo || user.avatar,
            }));
            onSaved();
        } catch (error) {
            console.error("Error updating document: ", error);
            setIsSaving(false);
            showSlip('Не удалось сохранить, проверьте интернет');
        }
    };

    return(
        <BentoPage as='form' onSubmit={handleDataChange} noValidate>
            <SlipNotification isShow={slip.isShow} text={slip.text}/>
            <AlertNotification
                isShow={isAskingLeave}
                title='Выйти без сохранения?'
                text='Изменения в профиле пропадут'
                firstButtonName='Остаться'
                secondButtonName='Выйти'
                firstButtonOnClick={(e) => { e.preventDefault(); setIsAskingLeave(false); }}
                secondButtonOnClick={(e) => { e.preventDefault(); onBack(); }}/>
            <header className={styles.header}>
                <IconButton icon='back' label='Назад' onClick={handleBack}/>
                <b>Профиль</b>
            </header>
            <ProfileHero
                cover={cover}
                photo={photoUrl || authUser.avatar}
                action={<IconButton icon='camera' label='Сменить фото' className={styles.corner} onClick={() => photoInput.current.click()}/>}>
                <div className={styles.colors} role='group' aria-label='Цвет обложки'>
                    {colors.map((color, index) => (
                        <button
                            key={color}
                            type='button'
                            aria-label={`Цвет обложки ${index + 1}`}
                            aria-pressed={cover === color}
                            onClick={() => change(setCover)(color)}>
                            <i style={{ background: color }}/>
                        </button>
                    ))}
                </div>
            </ProfileHero>
            <input
                ref={photoInput}
                type='file'
                accept='image/*'
                hidden
                onChange={(e) => e.target.files[0] && change(setPhoto)(e.target.files[0])}/>
            <section className={bento.card} data-tile>
                <Field label='Имя' autoComplete='nickname' value={name} onChange={(e) => change(setName)(e.target.value)}/>
                <Field label='О себе' area placeholder='Чем занимаешься и что любишь' value={biography} onChange={(e) => change(setBiography)(e.target.value)}/>
            </section>
            <span className={styles.spacer}/>
            <MainButton icon='check' busy={isSaving && 'Сохраняем…'} disabled={isSaving || !isLoaded}>Сохранить</MainButton>
        </BentoPage>
    )
}
export default EditProfile
