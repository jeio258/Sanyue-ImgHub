/**
 * localStorage 读写统一封装。
 *
 * 合并前散落的裸调用：store/index.js 的 safeStorage（未被复用）、
 * AdminDashBoard ×5、UploadHistory ×4、UploadForm、locales/index.js。
 * 隐私模式或配额溢出时 localStorage 会抛错，这里统一降级为内存副本，
 * 保证调用方不必各自写 try/catch。
 */
const memoryFallback = new Map();

function readRaw(key) {
    // localStorage 可用时以它为唯一真相：外部 clear() 后必须立刻反映为空，
    // 不能回落到内存副本，否则会读到已删除的旧值。
    try {
        return window.localStorage.getItem(key);
    } catch {
        return memoryFallback.get(key) ?? null;
    }
}

function writeRaw(key, value) {
    memoryFallback.set(key, value);
    try {
        window.localStorage.setItem(key, value);
        return true;
    } catch {
        return false;
    }
}

function removeRaw(key) {
    memoryFallback.delete(key);
    try {
        window.localStorage.removeItem(key);
        return true;
    } catch {
        return false;
    }
}

/** 读取 JSON，解析失败或缺失时返回 fallback（不会抛错） */
export function getJSON(key, fallback = null) {
    const raw = readRaw(key);
    if (raw === null || raw === '') return fallback;
    try {
        const parsed = JSON.parse(raw);
        return parsed === null || parsed === undefined ? fallback : parsed;
    } catch {
        return fallback;
    }
}

/** 写入 JSON，返回是否真正落到 localStorage */
export function setJSON(key, value) {
    try {
        return writeRaw(key, JSON.stringify(value));
    } catch {
        return false;
    }
}

export function getString(key, fallback = '') {
    const raw = readRaw(key);
    return raw === null ? fallback : raw;
}

export function setString(key, value) {
    return writeRaw(key, String(value));
}

/** 读取受限于枚举的选项，非法值回退默认 */
export function getEnum(key, allowed, fallback) {
    const value = getString(key, '');
    return allowed.includes(value) ? value : fallback;
}

export function remove(key) {
    return removeRaw(key);
}
