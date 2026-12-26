// Общие части экранов входа и профиля: страница с плитками, поле, кнопки, навигация.
import React, { useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ElementContext } from '../../providers/ElementProvider.jsx';
import { contrast } from '../widgets/custom/config.js';
import { EASE_MOVE, EASE_OUT, calm, gsap } from '../../motion/core.js';
import Sheet from '../../motion/Sheet.jsx';
import Icon from './icons.jsx';
import styles from './Bento.module.scss';

const isDark = (color) => /^#[0-9a-f]{6}$/i.test(color || '') && contrast(color, '#FFFFFF') > 4.5;
export const pageColor = (theme) => (isDark(theme.background_color) ? '#0A0B10' : '#ECEDEF');
export const cx = (...names) => names.filter(Boolean).join(' ');

/** Страница поверх старой шапки и меню. nav — раздел, отмеченный в нижнем меню. Плитки с data-tile появляются по очереди */
export function BentoPage({ as: Tag = 'div', nav, className, children, ...rest }) {
    const { theme, setElementColors } = useContext(ElementContext);
    const ref = useRef(null);
    const dark = isDark(theme.background_color);

    useEffect(() => {
        setElementColors((colors) => ({ ...colors, isHeader: false, isFooter: false, background: theme.background_color }));
        document.body.style.background = pageColor(theme);
        return () => { document.body.style.background = theme.background_color; };
    }, [theme, setElementColors]);

    useLayoutEffect(() => {
        const context = gsap.context(() => {
            const still = calm();
            gsap.from('[data-tile]', { y: still ? 0 : 16, opacity: 0, duration: 0.35, stagger: 0.05, ease: EASE_OUT, clearProps: 'transform,opacity' });
            if (!still && ref.current.querySelector('[data-spin]')) {
                gsap.from('[data-spin]', { rotation: -90, duration: 0.7, ease: EASE_MOVE, clearProps: 'transform' });
            }
        }, ref);
        return () => context.revert();
    }, []);

    return (
        <div ref={ref} className={cx(styles.theme, styles.page, dark && styles.dark)}>
            <Tag className={cx(styles.column, nav && styles.withNav, className)} {...rest}>{children}</Tag>
            {nav && <BottomNav active={nav} />}
        </div>
    );
}

/** Нижняя шторка с заголовком и крестиком в цветах этих экранов */
export function BentoSheet({ open, title, onClose, children }) {
    const { theme } = useContext(ElementContext);
    return (
        <Sheet
            open={open}
            onClose={onClose}
            label={title}
            backdropClassName={styles.backdrop}
            className={cx(styles.theme, styles.sheet, isDark(theme.background_color) && styles.dark)}
        >
            <div className={styles.sheetHeader} data-sheet-grip>
                <h2>{title}</h2>
                <IconButton icon="close" label="Закрыть" onClick={onClose} />
            </div>
            {children}
        </Sheet>
    );
}

const SECTIONS = [
    { icon: 'home', label: 'Главная', link: '#/menu' },
    { icon: 'search', label: 'Поиск', link: '#/search' },
    { icon: 'chat', label: 'Чаты', link: '#/chats' },
    { icon: 'picture', label: 'Посты', link: '#/posts' },
    { icon: 'menu', label: 'Меню', link: '#/list-menu' },
];

function BottomNav({ active }) {
    return (
        <nav className={styles.nav} aria-label="Разделы">
            {SECTIONS.map(({ icon, label, link }) => (
                <a key={link} href={link} aria-label={label} className={icon === active ? styles.active : undefined}><Icon name={icon} /></a>
            ))}
        </nav>
    );
}

export function IconButton({ icon, label, className, ...rest }) {
    return <button type="button" className={cx(styles.iconButton, className)} aria-label={label} title={label} {...rest}><Icon name={icon} /></button>;
}

/** Поле с подписью. area — многострочное, растёт вместе с текстом */
export function Field({ label, type = 'text', area = false, invalid = false, ...rest }) {
    const id = useId();
    const [isShown, setIsShown] = useState(false);
    const isPassword = type === 'password';
    const areaRef = useRef(null);

    useLayoutEffect(() => {
        const el = areaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
    }, [rest.value]);

    return (
        <div className={cx(styles.field, invalid && styles.invalid, isPassword && styles.withButton)}>
            <label htmlFor={id}>{label}</label>
            {area
                ? <textarea id={id} ref={areaRef} rows={3} aria-invalid={invalid} {...rest} />
                : <input id={id} type={isPassword && isShown ? 'text' : type} aria-invalid={invalid} {...rest} />}
            {isPassword && (
                <IconButton
                    icon={isShown ? 'eyeOff' : 'eye'}
                    label={isShown ? 'Скрыть пароль' : 'Показать пароль'}
                    className={styles.reveal}
                    onClick={() => setIsShown(!isShown)}
                />
            )}
        </div>
    );
}

/** Главная кнопка: тёмная таблетка с голубой внутри. busy — подпись на время отправки */
export function MainButton({ icon = 'arrow', busy, children, ...rest }) {
    return (
        <button type="submit" className={styles.mainButton} disabled={Boolean(busy)} {...rest}>
            <b>{busy || children}</b>
            <i>{busy ? <span className={styles.spinner} /> : <Icon name={icon} />}</i>
        </button>
    );
}
