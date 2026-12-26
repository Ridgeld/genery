import React, { useEffect, useState } from 'react';
import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { useNavigate } from 'react-router-dom';
import { db } from '../../../firebase.js';
import { useAuth } from "../../providers/Authprovired.jsx";
import SlipNotification from '../../components/notifictions/SlipNotification/SlipNotification.jsx';
import AlertNotification from '../../components/notifictions/AlertNotification/AlertNotification.jsx';
import ImageViewer from '../../components/modal-windows/image-viewer/ImageViewer.jsx';
import Glyph from '../../components/widgets/custom/Glyph.jsx';
import { formatNumber, plural } from '../../components/widgets/custom/data.js';
import { BentoPage, IconButton, cx } from '../../components/bento/Bento.jsx';
import bento from '../../components/bento/Bento.module.scss';
import Post from '../posts/Post.jsx';
import ProfileHero, { profileLink } from './ProfileHero.jsx';
import useSlip from './useSlip.js';
import styles from './Profile.module.scss';

const toPost = (snapshot) => {
    const data = snapshot.data();
    return {
        ...data,
        id: snapshot.id,
        time: new Date(data.timestamp).getTime() || 0,
        date: new Date(data.timestamp).toLocaleDateString('ru-RU', { day: '2-digit', month: 'long' }),
    };
};

function OtherUserProfile({id}){
    const { authUser } = useAuth();
    const navigateTo = useNavigate()
    const [status, setStatus] = useState('loading'); // loading → ready | missing | error
    const [userData, setUserData] = useState(null);
    const [posts, setPosts] = useState([]);
    const [isFollowBusy, setIsFollowBusy] = useState(false);
    const [postToDelete, setPostToDelete] = useState(null);
    const [slip, showSlip] = useSlip();
    const [viewData, setViewData] = useState({ isShow: false, images: [], index: 0 });

    useEffect(() => {
        let isGone = false;
        setStatus('loading');
        getDoc(doc(db, 'users', id, 'info', 'preferences')).then((docSnap) => {
            if (isGone) return;
            if (docSnap.exists()) setUserData({ ...docSnap.data(), followers: docSnap.data().followers || [] });
            setStatus(docSnap.exists() ? 'ready' : 'missing');
        }).catch((error) => {
            console.error('Не удалось загрузить профиль', error);
            if (!isGone) setStatus('error');
        });
        return () => { isGone = true; };
    }, [id])

    useEffect(() => {
        setPosts([]);
        return onSnapshot(
            query(collection(db, 'posts'), where('userId', '==', id)),
            (snapshot) => setPosts(snapshot.docs.map(toPost).sort((a, b) => b.time - a.time)),
            (error) => console.error('Не удалось загрузить посты', error),
        );
    }, [id]);

    const openViewer = (images, index = 0) => setViewData({ isShow: true, images, index });

    const deletePost = async () => {
        const postId = postToDelete;
        setPostToDelete(null);
        try {
            await deleteDoc(doc(db, 'posts', postId));
            showSlip('Пост удалён');
        } catch (error) {
            console.error('Error deleting post: ', error);
            showSlip('Не удалось удалить пост');
        }
    };

    const isFollowed = Boolean(userData?.followers.includes(authUser._id));

    const followUser = async () => {
        if (isFollowBusy) return;
        // Без сети запись в Firestore не падает, а ждёт бесконечно
        if (!navigator.onLine) {
            showSlip('Нет связи, проверьте интернет');
            return;
        }
        setIsFollowBusy(true);
        try {
            const edit = isFollowed ? arrayRemove : arrayUnion;
            await updateDoc(doc(db, 'users', id, 'info', 'preferences'), { followers: edit(authUser._id) });
            await updateDoc(doc(db, 'users', authUser._id, 'info', 'preferences'), { subscribes: edit(id) });
            setUserData((data) => ({
                ...data,
                followers: isFollowed ? data.followers.filter((f) => f !== authUser._id) : [...data.followers, authUser._id],
            }));
        } catch (error) {
            console.error('Error updating subscription:', error);
            showSlip('Не получилось, попробуйте ещё раз');
        } finally {
            setIsFollowBusy(false);
        }
    };

    const copyLink = async () => {
        try {
            await navigator.clipboard.writeText(profileLink(id));
            showSlip('Ссылка на профиль скопирована');
        } catch {
            showSlip('Не удалось скопировать ссылку');
        }
    }

    const followers = userData?.followers.length || 0;

    return(
        <BentoPage nav='menu'>
            <ImageViewer {...viewData} onClose={() => setViewData((data) => ({ ...data, isShow: false }))}/>
            <SlipNotification isShow={slip.isShow} text={slip.text}/>
            <AlertNotification
                isShow={Boolean(postToDelete)}
                title='Удаление поста'
                text='Вы действительно хотите удалить пост?'
                firstButtonName='Отмена'
                secondButtonName='Удалить'
                firstButtonOnClick={() => setPostToDelete(null)}
                secondButtonOnClick={deletePost}/>
            <header className={styles.header}>
                <IconButton icon='back' label='Назад' onClick={() => navigateTo('/posts')}/>
                <i/>
                {status === 'ready' && <IconButton icon='link' label='Скопировать ссылку на профиль' onClick={copyLink}/>}
            </header>
            {status === 'loading' && <div className={cx(bento.tile, styles.person, styles.loading)} role='status' aria-label='Загружаем профиль'/>}
            {(status === 'missing' || status === 'error') && (
                <button type='button' className={cx(bento.tile, bento.row, bento.plain)} onClick={() => navigateTo('/search')}>
                    <span>
                        <small>{status === 'missing' ? 'Пользователь не найден' : 'Не удалось загрузить профиль, проверьте интернет'}</small>
                        <b>Открыть поиск</b>
                    </span>
                    <Glyph name='asterisk'/>
                </button>
            )}
            {status === 'ready' && (
                <>
                    <ProfileHero {...userData} onPhotoClick={() => openViewer(userData.photo)}/>
                    <div className={styles.pair}>
                        <button type='button' className={cx(styles.pill, !isFollowed && styles.accent)} aria-pressed={isFollowed} disabled={isFollowBusy} onClick={followUser}>
                            {isFollowed ? 'Отписаться' : 'Подписаться'}
                        </button>
                        <button type='button' className={styles.pill} onClick={() => navigateTo(`/chat/${id}_${authUser._id}`)}>Сообщение</button>
                    </div>
                    <button type='button' className={cx(bento.tile, bento.plain, styles.stat)} onClick={() => navigateTo(`/subscribers/${id}?isGroup=false`)}>
                        <Glyph name='star'/>
                        <strong>{formatNumber(followers)}</strong>
                        <small>{plural(followers, ['подписчик', 'подписчика', 'подписчиков'])}</small>
                    </button>
                    {posts.length > 0 && <h2 className={styles.subtitle}>Посты</h2>}
                    <div className={styles.posts}>
                        {posts.map((post) => (
                            <Post
                                key={post.id}
                                postId={post.id}
                                groupOwnerId={post.groupOwnerId}
                                userId={post.userId}
                                userName={post.userName}
                                userPhoto={post.userPhoto}
                                postData={post.date}
                                postText={post.text}
                                postPhotos={post.photos}
                                likesArray={post.likesArray || []}
                                photoClick={openViewer}
                                postAction={(action, postId) => action === 'delete' && setPostToDelete(postId)}/>
                        ))}
                    </div>
                </>
            )}
        </BentoPage>
    )
}
export default OtherUserProfile
