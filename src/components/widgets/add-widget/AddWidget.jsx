import React, { useContext, useState } from 'react';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import { useNavigate } from 'react-router-dom';
import { WIDGET_CATALOG, widgetId } from '../homeWidgets.js';
import Glyph from '../custom/Glyph.jsx';
import { TYPES, inkFor } from '../custom/config.js';
import { customType, deleteCustomWidget, useCustomWidgets } from '../custom/store.js';
import { DEFAULT_NAME, folderWith } from '../folders/store.js';
import Sheet from '../../../motion/Sheet.jsx';
import styles from './AddWidget.module.scss';

const PlusIcon = ({ color }) => (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 2V18M2 10H18" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
);

const MinusIcon = ({ color }) => (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M2 10H18" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
);

const QrIcon = ({ color }) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="3" y="3" width="7" height="7" rx="1.5" stroke={color} strokeWidth="2" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" stroke={color} strokeWidth="2" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" stroke={color} strokeWidth="2" />
        <path d="M14 14H17V17H14V14ZM18 18H21V21H18V18ZM14 19H16V21H14V19ZM19 14H21V16H19V14Z" fill={color} />
    </svg>
);

const TrashIcon = ({ color }) => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 7H20M9 7V4H15V7M6.5 7L7.5 20H16.5L17.5 7M10 11V16M14 11V16" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const FolderIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M2.5 7A3 3 0 0 1 5.5 4H9.2C10 4 10.7 4.3 11.3 4.9L12.8 6.4H18.5A3 3 0 0 1 21.5 9.4V17A3 3 0 0 1 18.5 20H5.5A3 3 0 0 1 2.5 17Z" />
    </svg>
);

const WIDGET_ICONS = { 'lesson-qr': QrIcon };

// Плитка «+» в конце сетки главного экрана и шторка со списком виджетов
function AddWidget({ widgets, onAdd, onRemove, onCreateFolder }) {
    const { theme } = useContext(ElementContext);
    const [isOpen, setIsOpen] = useState(false);
    const [confirmId, setConfirmId] = useState(null); // виджет, который просят удалить насовсем
    const navigateTo = useNavigate();
    const custom = Object.values(useCustomWidgets()).sort((a, b) => b.createdAt - a.createdAt);
    // Виджет может лежать в папке: подписываем, где его искать
    const placeOf = (type) => {
        const folder = folderWith(widgetId(type));
        return folder ? ` · в папке «${folder.name || DEFAULT_NAME}»` : '';
    };
    const close = () => { setIsOpen(false); setConfirmId(null); };

    return (
        <>
            <button
                className={styles.tile}
                style={{ borderColor: theme.element_second_color, color: theme.text_first_color }}
                onClick={() => setIsOpen(true)}
                aria-label="Добавить виджет"
            >
                <PlusIcon color={theme.text_first_color} />
            </button>

            <Sheet
                open={isOpen}
                onClose={close}
                backdropClassName={styles.backdrop}
                className={styles.sheet}
                label="Виджеты"
                style={{ background: theme.element_first_color, color: theme.text_first_color }}
            >
                <div className={styles.grip} data-sheet-grip>
                    <div className={styles.handle} style={{ background: theme.element_second_color }} />
                    <div className={styles.title}>Виджеты</div>
                </div>
                <button className={styles.create} onClick={() => navigateTo('/create')}>
                    <Glyph name="sparkle" />
                    <span>
                        <b>Создать свой</b>
                        <small>Опиши словами, и он соберётся</small>
                    </span>
                    <PlusIcon color="#FFFFFF" />
                </button>
                <button
                    className={styles.create}
                    style={{ background: theme.element_second_color, color: theme.text_first_color }}
                    onClick={() => { close(); onCreateFolder(); }}
                >
                    <FolderIcon />
                    <span>
                        <b>Новая папка</b>
                        <small>Собери в неё любые виджеты</small>
                    </span>
                    <PlusIcon color={theme.text_first_color} />
                </button>
                {custom.map(({ id, config }) => {
                    const type = customType(id);
                    const added = widgets.includes(type);
                    if (confirmId === id) {
                        return (
                            <div key={id} className={styles.row}>
                                <div className={styles.info}>
                                    <div className={styles.name}>Удалить «{config.title}»?</div>
                                    <div className={styles.description}>Вместе с записями, вернуть не получится</div>
                                </div>
                                <button className={styles.confirm} style={{ background: theme.element_second_color }} onClick={() => setConfirmId(null)}>Нет</button>
                                <button className={`${styles.confirm} ${styles.danger}`} onClick={() => { deleteCustomWidget(id); setConfirmId(null); }}>Удалить</button>
                            </div>
                        );
                    }
                    return (
                        <div key={id} className={styles.row}>
                            <div className={styles.preview} style={{ background: config.style.bg, color: inkFor(config.style.bg) }}>
                                <Glyph name={config.style.glyph === 'none' ? 'sparkle' : config.style.glyph} style={{ width: 22 }} />
                            </div>
                            <div className={styles.info}>
                                <div className={styles.name}>{config.title}</div>
                                <div className={styles.description}>{TYPES[config.type].name}{placeOf(type)}</div>
                            </div>
                            <button className={styles.action} style={{ background: 'transparent' }} onClick={() => setConfirmId(id)} aria-label={`Удалить «${config.title}» насовсем`}>
                                <TrashIcon color={theme.text_first_color} />
                            </button>
                            <button
                                className={styles.action}
                                style={{ background: added ? theme.element_second_color : '#299CFF' }}
                                onClick={() => (added ? onRemove(type) : onAdd(type))}
                                aria-label={added ? 'Убрать с главного экрана' : 'Добавить на главный экран'}
                            >
                                {added ? <MinusIcon color={theme.text_first_color} /> : <PlusIcon color="#FFFFFF" />}
                            </button>
                        </div>
                    );
                })}
                {WIDGET_CATALOG.map((item) => {
                    const added = widgets.includes(item.type);
                    const Icon = WIDGET_ICONS[item.type];
                    return (
                        <div key={item.type} className={styles.row}>
                            <div className={styles.preview} style={{ background: theme.block_first_color || theme.first_color }}>
                                {Icon && <Icon color={theme.text_third_color || '#FFFFFF'} />}
                            </div>
                            <div className={styles.info}>
                                <div className={styles.name}>{item.name}</div>
                                <div className={styles.description}>{item.description} · {item.sizes.join(' или ')}{placeOf(item.type)}</div>
                            </div>
                            <button
                                className={styles.action}
                                style={{ background: added ? theme.element_second_color : theme.first_color }}
                                onClick={() => (added ? onRemove(item.type) : onAdd(item.type))}
                                aria-label={added ? 'Убрать с главного экрана' : 'Добавить на главный экран'}
                            >
                                {added ? <MinusIcon color="#FFFFFF" /> : <PlusIcon color="#FFFFFF" />}
                            </button>
                        </div>
                    );
                })}
            </Sheet>
        </>
    );
}

export default AddWidget;
