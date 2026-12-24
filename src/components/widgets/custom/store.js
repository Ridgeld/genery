// Хранилище кастомных виджетов на устройстве (localStorage). Между устройствами их переносит ../sync/sync.js.
// Запись: { id, config, data, createdAt }. config меняет генерация, data — сам пользователь (дела, траты, отметки).
import { useSyncExternalStore } from 'react';
import { normalizeConfig } from './config.js';

const KEY = 'genery.customWidgets';
const TYPE_PREFIX = 'custom-';
export const customType = (id) => `${TYPE_PREFIX}${id}`;
export const isCustomType = (type) => typeof type === 'string' && type.startsWith(TYPE_PREFIX);
export const customIdOf = (type) => type.slice(TYPE_PREFIX.length);

const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
};

function load(saved = read()) {
    try {
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
        return Object.fromEntries(Object.values(saved)
            .filter((w) => w && typeof w.id === 'string')
            .map((w) => [w.id, { ...w, config: normalizeConfig(w.config), data: w.data && typeof w.data === 'object' ? w.data : {} }]));
    } catch {
        return {};
    }
}

let widgets = load();
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

function commit(next) {
    widgets = next;
    try {
        localStorage.setItem(KEY, JSON.stringify(widgets));
    } catch (error) {
        console.error('Не удалось сохранить виджеты', error);
    }
    emit();
}

// Вторая вкладка изменила виджеты
window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
        widgets = load();
        emit();
    }
});

export const subscribeWidgets = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const getCustomWidgets = () => widgets;
/** Заменяет все виджеты: пришли изменения с другого устройства */
export const replaceCustomWidgets = (next) => commit(load(next));
export const getCustomWidget = (id) => widgets[id];
export const useCustomWidgets = () => useSyncExternalStore(subscribeWidgets, () => widgets);

export function createCustomWidget(config, data = {}) {
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    commit({ ...widgets, [id]: { id, config: normalizeConfig(config), data, createdAt: Date.now() } });
    return id;
}

export function updateCustomWidget(id, patch) {
    if (!widgets[id]) return;
    commit({ ...widgets, [id]: { ...widgets[id], ...patch } });
}

export function deleteCustomWidget(id) {
    const { [id]: _removed, ...rest } = widgets;
    commit(rest);
}
