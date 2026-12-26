import React, { useEffect, useRef } from 'react';
import Glyph from '../widgets/custom/Glyph.jsx';
import Icon from '../bento/icons.jsx';
import { BentoPage, MainButton, cx } from '../bento/Bento.jsx';
import bento from '../bento/Bento.module.scss';
import styles from './AuthScreen.module.scss';

/**
 * Каркас экранов входа: плитка с заголовком, карточка с полями, ссылка на соседний экран.
 * hero — что показать в плитке вместо большого глифа; link — { hint, label, glyph, onClick }.
 */
export default function AuthScreen({ title, text, color = 'blue', hero, error, done, submit, busy, onSubmit, link, children }) {
    const errorRef = useRef(null);

    // На маленьком экране с клавиатурой ошибка может оказаться выше видимой части
    useEffect(() => {
        if (error) errorRef.current?.scrollIntoView({ block: 'nearest' });
    }, [error]);

    return (
        <BentoPage as="main">
            <section className={cx(bento.tile, bento[color], styles.hero, hero && styles.withContent)} data-tile>
                <div className={styles.logo}><Glyph name="sparkle" /><span>Genery.open</span></div>
                {!hero && <div className={styles.glyph}><Glyph name="sparkle" data-spin /></div>}
                <div>
                    <h1 className={bento.title}>{title}</h1>
                    {text && <p>{text}</p>}
                </div>
                {hero}
            </section>
            <form className={bento.card} onSubmit={onSubmit} noValidate data-tile>
                <div role="alert" ref={errorRef}>
                    {error && <p className={bento.error}><Icon name="warning" />{error}</p>}
                </div>
                <div role="status">
                    {done && <p className={styles.done}><Icon name="check" />{done}</p>}
                </div>
                {children}
                {submit && <MainButton busy={busy}>{submit}</MainButton>}
            </form>
            <button type="button" className={cx(bento.tile, bento.row, bento.plain)} onClick={link.onClick} data-tile>
                <span><small>{link.hint}</small><b>{link.label}</b></span>
                <Glyph name={link.glyph || 'sparkle'} />
            </button>
        </BentoPage>
    );
}
