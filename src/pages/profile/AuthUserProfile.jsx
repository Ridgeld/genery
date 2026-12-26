import React, { useCallback, useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { db } from '../../../firebase.js';
import { useAuth } from "../../providers/Authprovired.jsx";
import SlipNotification from '../../components/notifictions/SlipNotification/SlipNotification.jsx';
import ImageViewer from '../../components/modal-windows/image-viewer/ImageViewer.jsx';
import CustomWidget from '../../components/widgets/custom/CustomWidget.jsx';
import WidgetSheet from '../../components/widgets/custom/WidgetSheet.jsx';
import Glyph from '../../components/widgets/custom/Glyph.jsx';
import { formatNumber, plural } from '../../components/widgets/custom/data.js';
import { customType, updateCustomWidget, useCustomWidgets } from '../../components/widgets/custom/store.js';
import { homeSizeOf } from '../../components/widgets/homeWidgets.js';
import { BentoPage, IconButton, cx } from '../../components/bento/Bento.jsx';
import bento from '../../components/bento/Bento.module.scss';
import EditProfile from './EditProfile.jsx';
import ProfileHero, { profileLink } from './ProfileHero.jsx';
import useSlip from './useSlip.js';
import styles from './Profile.module.scss';

function AuthUserProfile({id}){
    const { authUser } = useAuth();
    const [userData, setUserData] = useState({
        name: authUser.name,
        photo: authUser.avatar,
        cover: authUser.cover,
    });
    const navigateTo = useNavigate()
    const [isEdit, setIsEdit] = useState(false)
    const [isPhotoOpen, setIsPhotoOpen] = useState(false)
    const [openWidget, setOpenWidget] = useState(null); // id виджета в шторке
    const [slip, showSlip] = useSlip();
    const widgets = useCustomWidgets();
    const closeWidget = useCallback(() => setOpenWidget(null), []);

    const fetchUserPreferences = async () => {
        const docSnap = await getDoc(doc(db, 'users', id, 'info', 'preferences'));
        if (docSnap.exists()) setUserData(docSnap.data());
    };
    useEffect(() => {
        fetchUserPreferences().catch((error) => {
            console.error('Не удалось загрузить профиль', error);
            showSlip('Не удалось загрузить профиль, проверьте интернет');
        });
    }, [])
    
    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(profileLink(id));
            showSlip('Ссылка на профиль скопирована');
        } catch {
            showSlip('Не удалось скопировать ссылку');
        }
    }

    if (isEdit) {
        return (
            <EditProfile
                key='edit'
                onSaved={() => { setIsEdit(false); showSlip('Изменения сохранены'); }}
                onBack={() => setIsEdit(false)}
                fetchUserPreferences={fetchUserPreferences}/>
        )
    }

    const isLoaded = userData.balance !== undefined || userData.followers !== undefined;
    const balance = userData.balance || 0;
    const followers = userData.followers?.length || 0;
    const myWidgets = Object.values(widgets).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    return(
        <BentoPage key='profile' nav='menu'>
            <SlipNotification isShow={slip.isShow} text={slip.text}/>
            <ImageViewer
                isShow={isPhotoOpen}
                images={userData.photo}
                index={0}
                onClose={() => setIsPhotoOpen(false)}/>
            <header className={styles.header}>
                <IconButton icon='back' label='Назад' onClick={() => navigateTo('/list-menu')}/>
                <i/>
                <IconButton icon='link' label='Скопировать ссылку на профиль' onClick={copyLink}/>
                <IconButton icon='settings' label='Настройки' onClick={() => navigateTo('/settings')}/>
            </header>
            <ProfileHero
                {...userData}
                onPhotoClick={() => setIsPhotoOpen(true)}
                action={<IconButton icon='pencil' label='Редактировать профиль' className={styles.corner} onClick={() => setIsEdit(true)}/>}/>
            <div className={styles.pair} data-tile>
                <section className={cx(bento.tile, bento.plain, styles.stat, balance > 999999 && styles.longNumber)}>
                    <Glyph name='asterisk'/>
                    <strong>{isLoaded ? formatNumber(balance) : '…'}</strong>
                    <small>{plural(balance, ['монета', 'монеты', 'монет'])}</small>
                </section>
                <button type='button' className={cx(bento.tile, bento.plain, styles.stat)} onClick={() => navigateTo(`/subscribers/${id}?isGroup=false`)}>
                    <Glyph name='star'/>
                    <strong>{isLoaded ? formatNumber(followers) : '…'}</strong>
                    <small>{plural(followers, ['подписчик', 'подписчика', 'подписчиков'])}</small>
                </button>
            </div>
            <h2 className={styles.subtitle} data-tile>Мои виджеты</h2>
            {myWidgets.length > 0 ? (
                <div className={styles.widgets} data-tile>
                    <div>
                        {myWidgets.map((widget) => {
                            const size = homeSizeOf(customType(widget.id)) || widget.config.size;
                            return (
                                <div key={widget.id} data-size={size}>
                                    <CustomWidget
                                        config={widget.config}
                                        data={widget.data}
                                        size={size}
                                        onData={(data) => updateCustomWidget(widget.id, { data })}
                                        onOpen={() => setOpenWidget(widget.id)}/>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : (
                <button type='button' className={cx(bento.tile, bento.plain, bento.row)} onClick={() => navigateTo('/create')} data-tile>
                    <span><small>Здесь пока пусто</small><b>Создать первый виджет</b></span>
                    <Glyph name='sparkle'/>
                </button>
            )}
            <WidgetSheet
                widget={openWidget && widgets[openWidget]}
                onData={(data) => updateCustomWidget(openWidget, { data })}
                onConfig={(config) => updateCustomWidget(openWidget, { config })}
                onRefine={() => navigateTo(`/create/${openWidget}`)}
                onClose={closeWidget}/>
        </BentoPage>
    )
}
export default AuthUserProfile
