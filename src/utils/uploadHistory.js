import { getJSON, remove, setJSON } from './storage';

/**
 * 上传历史存储。
 *
 * 原实现分散在两处且写法不同：
 * - UploadForm.saveToHistory：读 → push → 写
 * - UploadHistory.deleteItem/clearHistory：用组件内的 allHistory 快照整体覆盖
 * 后者会用过期快照覆盖期间新增的记录（上传完成与删除历史同时发生时，删掉的记录会复活）。
 * 这里统一为「每次操作都读最新值」，单线程内同步执行，因此是原子的。
 */
const KEY = 'uploadHistory';

export function readHistory() {
    const value = getJSON(KEY, []);
    return Array.isArray(value) ? value : [];
}

export function appendHistory(record) {
    const history = readHistory();
    history.push(record);
    setJSON(KEY, history);
    return history;
}

/** 按 time 唯一键删除，time 是该结构的既有主键契约 */
export function removeHistory(time) {
    const next = readHistory().filter(item => item.time !== time);
    setJSON(KEY, next);
    return next;
}

export function clearHistory() {
    remove(KEY);
    return [];
}
