import React, { useState } from "react";
import { IconButton } from "../../bento/Bento.jsx";
import styles from "../AuthScreen.module.scss";
import avatars from "./Avatars.js";

const SHOWN = 6; // выбранный и пять рядом
const COPIES = ['avatars/10.png', 'avatars/11.png']; // те же картинки, что 8 и 4
const pool = avatars.map((a) => a.src).filter((src) => !COPIES.includes(src));

// Оригиналы весят около мегабайта, для выбора берём уменьшенные
const small = (src) => src.replace('avatars/', 'avatars/small/').replace('.png', '.jpg');

const shuffled = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
};
export const randomAvatars = () => shuffled(pool).slice(0, SHOWN);

/** Первый в списке выбран. onChange получает новый список */
export default function AvatarPicker({ list, onChange }) {
    const [chosen, ...others] = list;
    const [seen, setSeen] = useState(list);

    const pick = (src) => onChange(list.map((item) => (item === src ? chosen : item === chosen ? src : item)));

    // Сначала показываем тех, кого ещё не было, потом начинаем заново
    const showOthers = () => {
        const count = SHOWN - 1;
        const free = pool.filter((src) => src !== chosen);
        const fresh = shuffled(free.filter((src) => !seen.includes(src)));
        const next = [...fresh, ...shuffled(free.filter((src) => !fresh.includes(src) && !others.includes(src)))].slice(0, count);
        setSeen(fresh.length > count ? [...seen, ...next] : [chosen, ...next]);
        onChange([chosen, ...next]);
    };

    return (
        <div className={styles.avatars}>
            <img className={styles.chosen} src={small(chosen)} alt='Выбранный аватар'/>
            <div className={styles.options}>
                {others.map((src) => (
                    <button key={src} type='button' aria-label={`Выбрать аватар ${pool.indexOf(src) + 1}`} onClick={() => pick(src)}>
                        <img src={small(src)} alt=''/>
                    </button>
                ))}
                <IconButton icon='shuffle' label='Показать другие аватары' className={styles.shuffle} onClick={showOthers}/>
            </div>
        </div>
    )
}
