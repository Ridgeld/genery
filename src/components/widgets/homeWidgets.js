// Плитки главного экрана: какие виджеты добавлены, в каком порядке стоят плитки и какого они размера.
// Пока храним раскладку на устройстве (localStorage) — PWA-виджеты, этап MVP.
import { useEffect, useState } from 'react';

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

const readJson = (key) => {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
};

/**
 * Раскладка = массив [{ id, size }] в порядке показа.
 * baseTiles — встроенные плитки экрана: [{ id, sizes: ['1x1', '2x2'] }], первый размер — по умолчанию.
 */
function buildLayout(baseTiles) {
    const sizesOf = (id) => {
        if (isWidgetId(id)) return WIDGET_CATALOG.find((w) => w.type === widgetType(id))?.sizes;
        return baseTiles.find((t) => t.id === id)?.sizes;
    };

    let saved = readJson(LAYOUT_KEY);
    if (!Array.isArray(saved)) {
        const oldWidgets = readJson(OLD_WIDGETS_KEY);
        saved = [
            ...baseTiles.map((t) => ({ id: t.id })),
            ...(Array.isArray(oldWidgets) ? oldWidgets.map((type) => ({ id: widgetId(type) })) : []),
        ];
    }

    const seen = new Set();
    const items = [];
    for (const item of saved) {
        const sizes = item && sizesOf(item.id);
        if (!sizes || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push({ id: item.id, size: sizes.includes(item.size) ? item.size : sizes[0] });
    }
    // Новые встроенные плитки, которых ещё нет в сохранённой раскладке, — в конец
    for (const tile of baseTiles) {
        if (!seen.has(tile.id)) items.push({ id: tile.id, size: tile.sizes[0] });
    }
    return items;
}

export function useHomeLayout(baseTiles) {
    const [items, setItems] = useState(() => buildLayout(baseTiles));

    useEffect(() => {
        localStorage.setItem(LAYOUT_KEY, JSON.stringify(items));
    }, [items]);

    const widgets = items.filter((i) => isWidgetId(i.id)).map((i) => widgetType(i.id));

    const addWidget = (type) => setItems((list) => {
        const id = widgetId(type);
        if (list.some((i) => i.id === id)) return list;
        const sizes = WIDGET_CATALOG.find((w) => w.type === type)?.sizes || ['1x1'];
        return [...list, { id, size: sizes[0] }];
    });

    const removeWidget = (type) => setItems((list) => list.filter((i) => i.id !== widgetId(type)));

    return { items, setItems, widgets, addWidget, removeWidget };
}
