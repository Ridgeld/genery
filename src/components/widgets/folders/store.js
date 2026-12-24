// Папки главного экрана. Папка стоит на сетке как обычный виджет, а её содержимое лежит здесь:
// { id, name, color, front, items: [{ id, size }], createdAt }. items — те же плитки, что и на главной.
// Плитка живёт в одном месте: либо на главной, либо в одной из папок.
import { useSyncExternalStore } from 'react';
import { isFolderColor } from './color.js';

const KEY = 'genery.folders';
const TYPE_PREFIX = 'folder-';
export const folderType = (id) => `${TYPE_PREFIX}${id}`;
export const isFolderType = (type) => typeof type === 'string' && type.startsWith(TYPE_PREFIX);
export const folderIdOf = (type) => type.slice(TYPE_PREFIX.length);

export const NAME_MAX = 24;
export const DEFAULT_NAME = 'Папка';
const DEFAULT_COLOR = '#0040F9';
export const FRONTS = [
    { id: 'glass', name: 'Матовый карман' },
    { id: 'solid', name: 'Плотный карман' },
];
function normalizeFolder(raw) {
    const items = Array.isArray(raw.items) ? raw.items.filter((i) => i && typeof i.id === 'string') : [];
    return {
        id: raw.id,
        name: typeof raw.name === 'string' ? raw.name.slice(0, NAME_MAX) : DEFAULT_NAME,
        color: isFolderColor(raw.color) ? raw.color : DEFAULT_COLOR,
        front: FRONTS.some((f) => f.id === raw.front) ? raw.front : 'glass',
        items: items.map(({ id, size }) => ({ id, size })),
        createdAt: Number(raw.createdAt) || 0,
    };
}

const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
};

function load(saved = read()) {
    try {
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
        return Object.fromEntries(Object.values(saved)
            .filter((f) => f && typeof f.id === 'string')
            .map((f) => [f.id, normalizeFolder(f)]));
    } catch {
        return {};
    }
}

let folders = load();
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

function commit(next) {
    folders = next;
    try {
        localStorage.setItem(KEY, JSON.stringify(folders));
    } catch (error) {
        console.error('Не удалось сохранить папки', error);
    }
    emit();
}

// Вторая вкладка изменила папки
window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
        folders = load();
        emit();
    }
});

export const subscribeFolders = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

/** Заменяет все папки: пришли изменения с другого устройства */
export const replaceFolders = (next) => commit(load(next));
export const getFolder = (id) => folders[id];
export const getFolders = () => folders;
export const useFolders = () => useSyncExternalStore(subscribeFolders, () => folders);
/** Папка, в которой лежит плитка */
export const folderWith = (tileId) => Object.values(folders).find((f) => f.items.some((i) => i.id === tileId));

/** colors — цвета, доступные пользователю */
export function createFolder(colors) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    // Новой папке даём цвет, которого ещё нет на экране
    const used = Object.values(folders).map((f) => f.color);
    const free = colors.filter(isFolderColor);
    const color = free.find((c) => !used.includes(c)) || free[0] || DEFAULT_COLOR;
    commit({ ...folders, [id]: { id, name: DEFAULT_NAME, color, front: 'glass', items: [], createdAt: Date.now() } });
    return id;
}

export function updateFolder(id, patch) {
    if (!folders[id]) return;
    commit({ ...folders, [id]: { ...folders[id], ...patch } });
}

export function deleteFolder(id) {
    const { [id]: _removed, ...rest } = folders;
    commit(rest);
}

/** Убирает плитку из всех папок и, если указана папка, кладёт её туда */
export function placeInFolder(item, folderId) {
    commit(Object.fromEntries(Object.values(folders).map((f) => {
        const items = f.items.filter((i) => i.id !== item.id);
        return [f.id, { ...f, items: f.id === folderId ? [...items, item] : items }];
    })));
}
