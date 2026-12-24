import React, { useContext, useRef } from 'react';
import { ElementContext } from '../../../providers/ElementProvider.jsx';
import HomeGrid from '../../home-grid/HomeGrid.jsx';
import { CheckIcon, PlusIcon } from '../custom/CustomWidget.jsx';
import { contrast, inkFor } from '../custom/config.js';
import { MiniCard, widgetsCount } from './FolderTile.jsx';
import { inkOf, tintOf } from './color.js';
import { DEFAULT_NAME, FRONTS, NAME_MAX, updateFolder } from './store.js';
import Sheet from '../../../motion/Sheet.jsx';
import styles from './FolderSheet.module.scss';

const icon = (path) => function Icon() {
    return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={path} />
        </svg>
    );
};
const CloseIcon = icon('M6 6L18 18M18 6L6 18');
const BackIcon = icon('M15 5L8 12L15 19');
const PencilIcon = icon('M4 20L5 15.5L15.8 4.7C16.6 3.9 17.9 3.9 18.7 4.7L19.3 5.3C20.1 6.1 20.1 7.4 19.3 8.2L8.5 19L4 20Z');
const UngroupIcon = icon('M4 9V6A2 2 0 0 1 6 4H9M15 4H18A2 2 0 0 1 20 6V9M20 15V18A2 2 0 0 1 18 20H15M9 20H6A2 2 0 0 1 4 18V15M9 12H15');

function Settings({ folder, colors, onDissolve }) {
    const set = (patch) => updateFolder(folder.id, patch);
    return (
        <div className={styles.settings}>
            <input
                value={folder.name}
                maxLength={NAME_MAX}
                placeholder={DEFAULT_NAME}
                aria-label="Название папки"
                onFocus={(e) => e.target.select()}
                onChange={(e) => set({ name: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
            />
            <div className={styles.colors} role="group" aria-label="Цвет папки">
                {colors.map((value, i) => (
                    <button key={value} type="button" className={styles.color} style={{ background: value, color: inkOf(value) }}
                        aria-label={`Цвет ${i + 1}`} aria-pressed={folder.color === value} onClick={() => set({ color: value })}>
                        {folder.color === value && <CheckIcon size={18} />}
                    </button>
                ))}
            </div>
            <div className={styles.fronts} role="group" aria-label="Карман">
                {FRONTS.map(({ id, name }) => (
                    <button key={id} type="button" className={folder.front === id ? styles.chosen : ''} aria-pressed={folder.front === id} onClick={() => set({ front: id })}>{name}</button>
                ))}
            </div>
            <button type="button" className={styles.dissolve} onClick={onDissolve}>
                <UngroupIcon />
                <span>Разобрать папку<small>Виджеты вернутся на главный экран</small></span>
            </button>
        </div>
    );
}

/** Какие виджеты положить в папку. options = [{ id, note }] */
function Picker({ options, infoOf, onPick }) {
    if (!options.length) return <p className={styles.empty}>Все виджеты уже в этой папке</p>;
    return options.map(({ id, note }) => {
        const info = infoOf(id);
        return (
            <button key={id} type="button" className={styles.option} onClick={() => onPick(id)} aria-label={`Положить в папку: ${info.name}`}>
                <MiniCard info={info} className={styles.mini} />
                <span>{info.name}<small>{note}</small></span>
                <i><PlusIcon /></i>
            </button>
        );
    });
}

/**
 * Открытая папка: живые виджеты на такой же сетке, как на главной, настройка и добавление.
 * colors — цвета, доступные пользователю.
 * mode: 'view' | 'edit' | 'add'. covered — поверх открыта шторка виджета, Escape закрывает её, а не папку.
 */
export default function FolderSheet({ folder, colors, mode, setMode, covered, renderTile, getSizes, infoOf, options, onPick, onTakeOut, onDissolve, canEdit, onEdit, onClose }) {
    const { theme } = useContext(ElementContext);
    const sheetRef = useRef(null);
    const accent = folder && (contrast(tintOf(folder.color), theme.element_first_color) < 1.5 ? theme.text_first_color : tintOf(folder.color));

    return (
        <Sheet
            ref={sheetRef}
            open={Boolean(folder)}
            onClose={onClose}
            escape={!covered}
            backdropClassName={styles.backdrop}
            className={styles.sheet}
            label={folder?.name || DEFAULT_NAME}
            style={{ background: theme.element_first_color, color: theme.text_first_color, '--accent': accent, '--on-accent': accent && inkFor(accent) }}
        >
            {folder && (
                <>
                    <div className={styles.header} data-sheet-grip>
                        {mode === 'add' && <button type="button" className={styles.icon} onClick={() => setMode('view')} aria-label="Назад к папке"><BackIcon /></button>}
                        <h2>
                            {mode === 'add' ? 'Что положить' : folder.name || DEFAULT_NAME}
                            {mode !== 'add' && <small>{widgetsCount(folder.items.length)}</small>}
                        </h2>
                        {mode === 'view' && <button type="button" className={styles.icon} onClick={() => setMode('edit')} aria-label="Настроить папку" title="Настроить папку"><PencilIcon /></button>}
                        {mode === 'edit' && <button type="button" className={`${styles.icon} ${styles.done}`} onClick={() => setMode('view')} aria-label="Готово" title="Готово"><CheckIcon size={20} /></button>}
                        <button type="button" className={styles.icon} onClick={onClose} aria-label="Закрыть"><CloseIcon /></button>
                    </div>

                    {mode === 'edit' && <Settings folder={folder} colors={colors} onDissolve={onDissolve} />}
                    {mode === 'add' ? <Picker options={options} infoOf={infoOf} onPick={onPick} /> : (
                        <HomeGrid
                            inSheet
                            scrollRef={sheetRef}
                            editing={mode === 'edit'}
                            onEditingChange={(on) => setMode(on ? 'edit' : 'view')}
                            items={folder.items}
                            onChange={(items) => updateFolder(folder.id, { items })}
                            getSizes={getSizes}
                            renderTile={renderTile}
                            canRemove={() => true}
                            removeLabel="Вернуть на главный экран"
                            onRemove={onTakeOut}
                            canEdit={canEdit}
                            onEdit={onEdit}
                            footer={(
                                <button type="button" className={styles.add} onClick={() => setMode('add')} aria-label="Положить виджет в папку">
                                    <PlusIcon />
                                    {!folder.items.length && <span>Положить виджет</span>}
                                </button>
                            )}
                        />
                    )}
                </>
            )}
        </Sheet>
    );
}
