// Синхронизация главного экрана между устройствами одного аккаунта: раскладка, свои виджеты с данными, папки.
//
// Экраны по-прежнему работают с localStorage, поэтому всё открывается сразу и без сети.
// Копия лежит в аккаунте одним документом widgetSync/{uid}: { state: JSON, rev, updatedAt }.
// Один документ, а не по штуке на виджет: раскладка, папки и виджеты ссылаются друг на друга и должны приходить вместе.
// base — состояние на момент последней синхронизации, по нему видно, что изменилось здесь, а что на другом устройстве.
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDocFromServer, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../../../../firebase.js';
import { getCustomWidgets, replaceCustomWidgets, subscribeWidgets } from '../custom/store.js';
import { getFolders, replaceFolders, subscribeFolders } from '../folders/store.js';
import { getLayout, replaceLayout, subscribeLayout } from '../homeWidgets.js';
import { isEqual, mergeState } from './merge.js';

const COLLECTION = 'widgetSync';
const META_KEY = 'genery.sync'; // { uid, base, sent }: чьи данные на устройстве и что уже синхронизировано
const STASH_PREFIX = 'genery.sync.stash.'; // данные другого аккаунта, который входил на этом устройстве
const SAVE_DELAY_MS = 800;
const RETRY_MIN_MS = 5000;
const RETRY_MAX_MS = 120000;
const MAX_BYTES = 900000; // предел документа Firestore — 1 МБ
const EMPTY = { widgets: {}, folders: {}, layout: [] };

const readJson = (key) => {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
const writeJson = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { console.error('Синхронизация: нет места на устройстве', error); }
};

const readLocal = () => JSON.parse(JSON.stringify({ widgets: getCustomWidgets(), folders: getFolders(), layout: getLayout() }));

function writeLocal(state) {
    const now = readLocal();
    // Раскладка последней: она ссылается на виджеты и папки
    if (!isEqual(now.widgets, state.widgets)) replaceCustomWidgets(state.widgets);
    if (!isEqual(now.folders, state.folders)) replaceFolders(state.folders);
    if (!isEqual(now.layout, state.layout)) replaceLayout(state.layout);
}

function parseState(snapshot) {
    if (!snapshot.exists()) return null;
    const { state, rev } = snapshot.data();
    const { widgets, folders, layout } = JSON.parse(state);
    return { rev: rev || 0, state: { widgets: widgets || {}, folders: folders || {}, layout: layout || [] } };
}

// Пока палец на экране, чужие изменения не показываем: плитку могут перетаскивать
let pressed = false;
let waiting = [];
const release = () => {
    pressed = false;
    setTimeout(() => {
        if (pressed) return;
        waiting.forEach((resolve) => resolve());
        waiting = [];
    }, 300);
};
const untilReleased = () => (pressed ? new Promise((resolve) => { waiting.push(resolve); }) : Promise.resolve());

/** На устройстве лежат данные другого аккаунта — откладываем их и достаём данные вошедшего */
function switchAccount(uid) {
    const meta = readJson(META_KEY);
    if (!meta?.uid || meta.uid === uid) return;
    writeJson(STASH_PREFIX + meta.uid, { state: readLocal(), base: meta.base });
    const stash = readJson(STASH_PREFIX + uid);
    writeJson(META_KEY, { uid, base: stash?.base || null });
    writeLocal(stash?.state || EMPTY);
    localStorage.removeItem(STASH_PREFIX + uid);
}

/**
 * В виджетах личное: траты, заметки, дела. Пока правила Firestore разрешают читать чужие документы, ничего не отправляем.
 * Проверяем на документе, который не принадлежит никому: сервер обязан отказать.
 */
async function isPrivate() {
    try {
        await getDocFromServer(doc(db, COLLECTION, 'privacy-check'));
        return false;
    } catch (error) {
        if (error.code === 'permission-denied') return true;
        throw error;
    }
}

function syncAccount(uid) {
    const ref = doc(db, COLLECTION, uid);
    let stopped = false;
    let remote; // { rev, state }; undefined — сервер ещё не ответил, null — в аккаунте пусто
    let shown = null; // какой remote уже показан на устройстве
    let unlisten = () => {};
    let timer = null;
    let retryDelay = RETRY_MIN_MS;
    let running = false;
    let again = false;

    const schedule = (delay) => {
        clearTimeout(timer);
        if (!stopped) timer = setTimeout(step, delay);
    };
    const saveBase = (base) => writeJson(META_KEY, { uid, base });
    const stop = () => {
        stopped = true;
        clearTimeout(timer);
        unlisten();
        cleanups.forEach((off) => off());
    };

    /** Показывает общее состояние, не теряя того, что изменили, пока оно собиралось */
    const accept = (merged, before) => {
        const next = mergeState(before, readLocal(), merged);
        writeLocal(next);
        // Сторы приводят данные к своему виду, поэтому запоминаем то, что получилось на устройстве
        saveBase(isEqual(next, merged) ? readLocal() : merged);
    };

    const push = async () => {
        const before = readLocal();
        const { base } = readJson(META_KEY) || {};
        const saved = await runTransaction(db, async (transaction) => {
            const snapshot = await transaction.get(ref);
            const found = parseState(snapshot);
            const current = found?.state;
            // Прошлая запись дошла, а ответ потерялся: это наши же изменения, а не чужие
            const { sent } = readJson(META_KEY) || {};
            const known = sent && isEqual(sent, current) ? sent : base;
            const result = current ? mergeState(known, before, current) : before;
            if (current && isEqual(result, current)) return found;
            const state = JSON.stringify(result);
            if (new Blob([state]).size > MAX_BYTES) throw Object.assign(new Error('Слишком много данных в виджетах'), { code: 'too-large' });
            writeJson(META_KEY, { uid, base, sent: result });
            const rev = (found?.rev || 0) + 1;
            transaction.set(ref, { state, rev, updatedAt: serverTimestamp() });
            return { rev, state: result };
        });
        await untilReleased();
        if (stopped) return;
        // За это время могла прийти версия новее — её покажет следующий шаг
        if (!remote || remote.rev <= saved.rev) {
            remote = saved;
            shown = saved;
        }
        accept(saved.state, before);
    };

    const syncOnce = async () => {
        if (remote === undefined) {
            if (!await isPrivate()) {
                console.warn('Синхронизация виджетов выключена: правила Firestore открывают чужие данные. Нужны правила для widgetSync.');
                stop();
                return;
            }
            if (!stopped) listen();
            return;
        }
        await untilReleased();
        if (stopped) return;
        const { base } = readJson(META_KEY) || {};
        const local = readLocal();
        if (!remote || !base || !isEqual(local, base)) await push();
        else if (remote !== shown) {
            shown = remote;
            accept(remote.state, base);
        }
    };

    async function step() {
        if (stopped) return;
        if (running) {
            again = true;
            return;
        }
        running = true;
        again = false;
        try {
            await syncOnce();
            retryDelay = RETRY_MIN_MS;
        } catch (error) {
            if (error.code === 'permission-denied' || error.code === 'too-large') {
                console.error('Синхронизация виджетов остановлена', error);
                stop();
            } else {
                schedule(retryDelay); // нет сети: изменения ждут на устройстве
                retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
            }
        } finally {
            running = false;
            if (again) schedule(0);
        }
    }

    function listen() {
        unlisten();
        unlisten = onSnapshot(ref, (snapshot) => {
            if (snapshot.metadata.fromCache) return; // без сети «документа нет» ничего не значит
            try {
                const next = parseState(snapshot);
                if (next && remote && next.rev < remote.rev) return; // устаревший ответ: мы уже сохранили новее
                remote = next;
            } catch (error) {
                console.error('Синхронизация: данные аккаунта не читаются', error);
                stop();
                return;
            }
            schedule(0);
        }, (error) => {
            if (error.code === 'permission-denied') {
                console.error('Синхронизация виджетов остановлена', error);
                stop();
                return;
            }
            remote = undefined; // подписка закрылась: начнём заново
            schedule(retryDelay);
        });
    }

    const onLocalChange = () => remote !== undefined && schedule(SAVE_DELAY_MS);
    const onOnline = () => schedule(0);
    // Приложение сворачивают — отправляем сразу; вернулись — догоняем
    const onVisibility = () => schedule(0);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    const cleanups = [
        subscribeWidgets(onLocalChange),
        subscribeFolders(onLocalChange),
        subscribeLayout(onLocalChange),
        () => window.removeEventListener('online', onOnline),
        () => document.removeEventListener('visibilitychange', onVisibility),
    ];
    schedule(0);
    return stop;
}

let started = false;
export function startWidgetSync() {
    if (started) return;
    started = true;
    window.addEventListener('pointerdown', () => { pressed = true; }, true);
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    window.addEventListener('blur', release);

    let stop = () => {};
    onAuthStateChanged(auth, (user) => {
        stop();
        stop = () => {};
        if (!user || user.isAnonymous) return;
        switchAccount(user.uid);
        stop = syncAccount(user.uid);
    });
}
