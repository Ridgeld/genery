// Плитки главного экрана: какие виджеты добавлены, в каком порядке стоят плитки и какого они размера.
// Раскладка хранится на устройстве (localStorage), между устройствами её переносит sync/sync.js.
import { useEffect, useState } from 'react';
import { SIZES } from './custom/config.js';
import { customIdOf, getCustomWidget, isCustomType, useCustomWidgets } from './custom/store.js';
import {
    deleteFolder, folderIdOf, folderType, folderWith, getFolder, getFolders, isFolderType, placeInFolder, updateFolder, useFolders,
} from './folders/store.js';

const LAYOUT_KEY = 'genery.homeLayout';
const OLD_WIDGETS_KEY = 'genery.homeWidgets'; // первая версия: только список виджетов

export const WIDGET_PREFIX = 'widget:';
export const widgetId = (type) => `${WIDGET_PREFIX}${type}`;
export const isWidgetId = (id) => id.startsWith(WIDGET_PREFIX);
export const widgetType = (id) => id.slice(WIDGET_PREFIX.length);

// Каталог виджетов, которые можно добавить на главный экран
export const WIDGET_CATALOG = [
    {
        type: 'lesson-qr',
        name: 'QR текущего урока',
        description: 'QR аудитории, где идёт пара',
        sizes: ['1x1', '2x2'],
    },
];

// Размеры плитки виджета: у кастомных любые, у удалённых — undefined, и плитка пропадает с экрана
export const sizesOfType = (type) => {
    if (isFolderType(type)) return getFolder(folderIdOf(type)) ? SIZES : undefined;
    if (isCustomType(type)) return getCustomWidget(customIdOf(type)) ? SIZES : undefined;
    return WIDGET_CATALOG.find((w) => w.type === type)?.sizes;
};

const readJson = (key) => {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
};

const PENDING_KEY = 'genery.homeLayoutPending'; // плитки, добавленные до первой сборки раскладки

// Раскладку меняют главная, экран создания и синхронизация, поэтому о записи сообщаем подписчикам
const listeners = new Set();
export const subscribeLayout = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};
const emit = (replaced) => listeners.forEach((l) => l(replaced));

function saveLayout(items, { replaced = false } = {}) {
    try {
        localStorage.setItem(LAYOUT_KEY, JSON.stringify(items));
        localStorage.removeItem(PENDING_KEY);
    } catch (error) {
        console.error('Не удалось сохранить раскладку', error);
    }
    emit(replaced);
}

const isTile = (i) => i && typeof i.id === 'string';
/** Сохранённая раскладка; [], если главную ещё не открывали */
export const getLayout = () => [readJson(LAYOUT_KEY), readJson(PENDING_KEY)]
    .flatMap((list) => (Array.isArray(list) ? list.filter(isTile) : []));
/** Размер плитки виджета на главном экране или в папке; undefined, если её там нет */
export const homeSizeOf = (type) => {
    const id = widgetId(type);
    return [...getLayout(), ...(folderWith(id)?.items || [])].find((i) => i.id === id)?.size;
};
/** Заменяет раскладку: пришли изменения с другого устройства */
export const replaceLayout = (items) => saveLayout(items.filter(isTile).map(({ id, size }) => (size ? { id, size } : { id })), { replaced: true });

// Вторая вкладка изменила главную. Виджеты и папки её сторы уже перечитали: они подписались раньше
const SHARED_KEYS = [LAYOUT_KEY, 'genery.customWidgets', 'genery.folders'];
window.addEventListener('storage', (e) => {
    if (SHARED_KEYS.includes(e.key)) emit(true);
});

/**
 * Раскладка = массив [{ id, size }] в порядке показа.
 * baseTiles — встроенные плитки экрана: [{ id, sizes: ['1x1', '2x2'] }], первый размер — по умолчанию.
 */
const sizesOfTile = (id, baseTiles) => {
    if (isWidgetId(id)) return sizesOfType(widgetType(id));
    return baseTiles.find((t) => t.id === id)?.sizes;
};

function buildLayout(baseTiles) {
    const sizesOf = (id) => sizesOfTile(id, baseTiles);

    let saved = readJson(LAYOUT_KEY);
    if (!Array.isArray(saved)) {
        const oldWidgets = readJson(OLD_WIDGETS_KEY);
        saved = [
            ...baseTiles.map((t) => ({ id: t.id })),
            ...(Array.isArray(oldWidgets) ? oldWidgets.map((type) => ({ id: widgetId(type) })) : []),
            ...(readJson(PENDING_KEY) || []),
        ];
    }

    const seen = new Set();
    const items = [];
    for (const item of saved) {
        const sizes = item && sizesOf(item.id);
        if (!sizes || seen.has(item.id) || folderWith(item.id)) continue;
        seen.add(item.id);
        items.push({ id: item.id, size: sizes.includes(item.size) ? item.size : sizes[0] });
    }
    // Новые встроенные плитки, которых ещё нет в сохранённой раскладке, — в конец
    for (const tile of baseTiles) {
        if (!seen.has(tile.id) && !folderWith(tile.id)) items.push({ id: tile.id, size: tile.sizes[0] });
    }
    // Папка всегда стоит на экране, иначе её содержимое не достать
    for (const { id } of Object.values(getFolders())) {
        if (!seen.has(widgetId(folderType(id)))) items.push({ id: widgetId(folderType(id)), size: '1x1' });
    }
    return items;
}

// Экран создания меняет раскладку, когда главная не открыта, поэтому пишем прямо в сохранённую
export function addWidgetToHome(type, size) {
    const item = { id: widgetId(type), size };
    const saved = readJson(LAYOUT_KEY);
    // Раскладки ещё нет: её соберёт главная, а новую плитку добавит в конец
    if (Array.isArray(saved)) saveLayout([...saved, item]);
    else localStorage.setItem(PENDING_KEY, JSON.stringify([...(readJson(PENDING_KEY) || []), item]));
}
export function setHomeWidgetSize(type, size) {
    const id = widgetId(type);
    const folder = folderWith(id);
    if (folder) {
        updateFolder(folder.id, { items: folder.items.map((i) => (i.id === id ? { ...i, size } : i)) });
        return;
    }
    const saved = readJson(LAYOUT_KEY);
    if (!Array.isArray(saved)) return;
    saveLayout(saved.map((i) => (i.id === id ? { ...i, size } : i)));
}

export function useHomeLayout(baseTiles) {
    const [items, setItems] = useState(() => buildLayout(baseTiles));

    useEffect(() => saveLayout(items), [items]);

    // Раскладку заменили снаружи (другое устройство или вкладка) — показываем новую
    useEffect(() => subscribeLayout((replaced) => {
        if (replaced) setItems(buildLayout(baseTiles));
    }), [baseTiles]);

    // Виджет удалили насовсем — убираем и плитку; то, что лежит в папке, на главной не показываем
    const custom = useCustomWidgets();
    const folders = useFolders();
    useEffect(() => {
        setItems((list) => {
            const next = list.filter((i) => sizesOfTile(i.id, baseTiles) && !folderWith(i.id));
            return next.length === list.length ? list : next;
        });
        for (const folder of Object.values(folders)) {
            const kept = folder.items.filter((i) => sizesOfTile(i.id, baseTiles));
            if (kept.length !== folder.items.length) updateFolder(folder.id, { items: kept });
        }
    }, [custom, folders, baseTiles]);

    // Все добавленные виджеты: и на экране, и в папках
    const placed = [...items, ...Object.values(folders).flatMap((f) => f.items)];
    const widgets = placed.filter((i) => isWidgetId(i.id)).map((i) => widgetType(i.id));
    const defaultSize = (id) => {
        const type = isWidgetId(id) ? widgetType(id) : '';
        return custom[isCustomType(type) ? customIdOf(type) : '']?.config.size || sizesOfTile(id, baseTiles)?.[0] || '1x1';
    };

    const addWidget = (type) => setItems((list) => {
        const id = widgetId(type);
        if (list.some((i) => i.id === id) || folderWith(id)) return list;
        return [...list, { id, size: defaultSize(id) }];
    });

    const removeWidget = (type) => {
        const id = widgetId(type);
        if (folderWith(id)) placeInFolder({ id }, null);
        setItems((list) => list.filter((i) => i.id !== id));
    };

    /** Кладёт плитку в папку с главного экрана, из другой папки или из каталога */
    const moveToFolder = (id, folderId) => {
        if (!getFolder(folderId) || folderWith(id)?.id === folderId) return;
        placeInFolder(placed.find((i) => i.id === id) || { id, size: defaultSize(id) }, folderId);
        setItems((list) => list.filter((i) => i.id !== id));
    };

    // Возвращаем плитки на экран сразу за папкой, в которой они лежали
    const insertAfterFolder = (list, folderId, returned) => {
        const rest = list.filter((i) => !returned.some((r) => r.id === i.id));
        const at = rest.findIndex((i) => i.id === widgetId(folderType(folderId)));
        rest.splice(at < 0 ? rest.length : at + 1, 0, ...returned);
        return rest;
    };

    const takeOut = (id) => {
        const folder = folderWith(id);
        if (!folder) return;
        const item = folder.items.find((i) => i.id === id);
        placeInFolder(item, null);
        setItems((list) => insertAfterFolder(list, folder.id, [item]));
    };

    /** Разбирает папку: виджеты возвращаются на экран, сама папка исчезает */
    const dissolveFolder = (folderId) => {
        const folder = getFolder(folderId);
        if (!folder) return;
        deleteFolder(folderId);
        setItems((list) => insertAfterFolder(list, folderId, folder.items).filter((i) => i.id !== widgetId(folderType(folderId))));
    };

    return { items, setItems, widgets, addWidget, removeWidget, moveToFolder, takeOut, dissolveFolder };
}
