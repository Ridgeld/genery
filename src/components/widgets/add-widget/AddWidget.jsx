import React, { useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import { WIDGET_CATALOG } from '../homeWidgets.js';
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

const WIDGET_ICONS = { 'lesson-qr': QrIcon };

// Плитка «+» в конце сетки главного экрана и шторка со списком виджетов
function AddWidget({ widgets, onAdd, onRemove }) {
    const { theme } = useContext(ElementContext);
    const [isOpen, setIsOpen] = useState(false);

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

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        className={styles.backdrop}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        onClick={() => setIsOpen(false)}
                    >
                        <motion.div
                            className={styles.sheet}
                            style={{ background: theme.element_first_color, color: theme.text_first_color }}
                            initial={{ y: '100%' }}
                            animate={{ y: 0 }}
                            exit={{ y: '100%' }}
                            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className={styles.handle} style={{ background: theme.element_second_color }} />
                            <div className={styles.title}>Виджеты</div>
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
                                            <div className={styles.description}>{item.description} · {item.sizes.join(' или ')}</div>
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
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}

export default AddWidget;
