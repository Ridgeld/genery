import React, { useContext } from 'react';
import { ElementContext } from '../../providers/ElementProvider.jsx';
import { cx, pageColor } from '../../components/bento/Bento.jsx';
import { coverStyle, isBlackCover } from '../../components/bento/cover.js';
import bento from '../../components/bento/Bento.module.scss';
import styles from './Profile.module.scss';

const LONG_NAME = 24;
const LONG_WORD = 13; // длиннее не помещается в строку крупным шрифтом

/** Ссылка на профиль, которую можно отправить другу */
export const profileLink = (id) => `${window.location.origin}${window.location.pathname}#/profile/${id}`;

/** Плитка в цвете обложки: фото, имя, о себе. action — кнопка в углу, children — всё, что ниже фото вместо имени */
export default function ProfileHero({ cover, photo, name, biography, onPhotoClick, action, children }) {
    const { theme } = useContext(ElementContext);
    const isLong = (name || '').length > LONG_NAME || (name || '').split(/[\s-]/).some((word) => word.length > LONG_WORD);

    return (
        <section className={cx(bento.tile, styles.hero, !children && styles.person, isBlackCover(cover) && styles.onBlack)} style={coverStyle(cover, pageColor(theme))} data-tile>
            <button type='button' className={styles.photo} aria-label={onPhotoClick ? 'Открыть фото' : 'Фото профиля'} onClick={onPhotoClick} disabled={!onPhotoClick}>
                {photo && <img src={photo} alt=''/>}
            </button>
            {action}
            {children || (
                <div>
                    <h1 className={cx(styles.name, isLong && styles.longName)}>{name}</h1>
                    {biography && <p className={styles.about}>{biography}</p>}
                </div>
            )}
        </section>
    )
}
