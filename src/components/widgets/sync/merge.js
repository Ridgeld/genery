// Трёхстороннее слияние: base — то, что было при последней синхронизации, local — на этом устройстве, remote — в аккаунте.
// Меняли с одной стороны — берём её. Меняли с обеих — сливаем по полям и по элементам списков,
// а если изменили одно и то же значение, остаётся local: оно сохраняется последним.

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (o, key) => Object.prototype.hasOwnProperty.call(o, key);
const isKeyedList = (v) => Array.isArray(v) && v.every((i) => isObject(i) && typeof i.id === 'string');

export function isEqual(a, b) {
    if (a === b) return true;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => isEqual(v, b[i]));
    if (isObject(a) && isObject(b)) {
        const keys = Object.keys(a);
        return keys.length === Object.keys(b).length && keys.every((k) => has(b, k) && isEqual(a[k], b[k]));
    }
    return false;
}

/** Ключ удалён там, где его нет, хотя он был в base. Удаление побеждает правку */
const survives = (inBase, inLocal, inRemote) => (inLocal && inRemote) || (!inBase && (inLocal || inRemote));

function mergeObjects(base, local, remote) {
    const result = {};
    for (const key of new Set([...Object.keys(remote), ...Object.keys(local)])) {
        const inLocal = has(local, key);
        const inRemote = has(remote, key);
        if (!survives(has(base, key), inLocal, inRemote)) continue;
        const value = inLocal && inRemote
            ? merge(has(base, key) ? base[key] : undefined, local[key], remote[key])
            : (inLocal ? local : remote)[key];
        Object.defineProperty(result, key, { value, enumerable: true, writable: true, configurable: true });
    }
    return result;
}

/** Списки элементов с id: дела, траты, плитки. Порядок берём у той стороны, которая его меняла */
function mergeLists(base, local, remote) {
    const mapOf = (list) => new Map(list.map((i) => [i.id, i]));
    const [b, l, r] = [base, local, remote].map(mapOf);
    const orderOf = (list, other) => list.map((i) => i.id).filter((id) => b.has(id) && other.has(id));
    const localMoved = !isEqual(orderOf(local, b), orderOf(base, l));
    const [main, extra] = localMoved ? [local, remote] : [remote, local];
    const alive = (id) => survives(b.has(id), l.has(id), r.has(id));

    const ids = [...new Set(main.map((i) => i.id))].filter(alive);
    // То, что есть только в другом списке, ставим после того же соседа, что и там
    let previous = null;
    for (const { id } of extra) {
        if (!alive(id)) continue;
        if (!ids.includes(id)) ids.splice(previous === null ? 0 : ids.indexOf(previous) + 1, 0, id);
        previous = id;
    }
    return ids.map((id) => (l.has(id) && r.has(id) ? merge(b.get(id), l.get(id), r.get(id)) : l.get(id) || r.get(id)));
}

export function merge(base, local, remote) {
    if (isEqual(local, remote) || isEqual(base, remote)) return local;
    if (isEqual(base, local)) return remote;
    if (isObject(local) && isObject(remote)) return mergeObjects(isObject(base) ? base : {}, local, remote);
    if (isKeyedList(local) && isKeyedList(remote)) return mergeLists(isKeyedList(base) ? base : [], local, remote);
    // Общего прошлого нет (первый вход на этом устройстве) — главным считаем аккаунт
    return base === undefined ? remote : local;
}

/**
 * Состояние целиком: { widgets, folders, layout }.
 * После слияния плитка может оказаться в двух папках сразу — оставляем её в первой.
 * Дубли «папка и главная» убирает сборка раскладки: содержимое папок на главной не показывается.
 */
export function mergeState(base, local, remote) {
    const merged = merge(base || undefined, local, remote);
    const placed = new Set();
    let changed = false;
    const folders = Object.fromEntries(Object.entries(merged.folders).map(([id, folder]) => {
        const items = folder.items.filter((i) => !placed.has(i.id) && placed.add(i.id));
        if (items.length === folder.items.length) return [id, folder];
        changed = true;
        return [id, { ...folder, items }];
    }));
    return changed ? { ...merged, folders } : merged;
}
