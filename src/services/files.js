import { fetchWithAuth, readJSON, withQuery } from './http';
import { encodePathSegments } from '@/utils/path';

/**
 * 文件管理接口。
 *
 * 路径编码有三套后端约定，必须逐端点区分，统一任意一种都会导致 500 或找不到文件：
 *   1. delete / block / white / move：后端 decodeURIComponent 后按 '/' 分段 ⇒ 前端逐段编码。
 *   2. tags：后端把整个 path 当 fileId ⇒ 前端整串编码（'/' 变 %2F）。
 *   3. rename / metadata：后端不解码 ⇒ 前端传原始 fileId，编码反而破坏。
 * 已知边界：fileId 自身含 '%' 时第 3 类会让后端 decodeURIComponent 抛错，属后端行为，前端不改。
 */
const encodeSegments = encodePathSegments;
const encodeWhole = fileId => encodeURIComponent(String(fileId ?? ''));
const encodeRaw = fileId => String(fileId ?? '');

/** 文件/目录列表，管理端 */
export async function fetchFileList(params = {}) {
    const response = await fetchWithAuth(withQuery('/api/manage/list', params));
    return readJSON(response);
}

/** 索引与统计信息（totalFiles / channelStats 为计数） */
export async function fetchListInfo(params = {}) {
    const response = await fetchWithAuth(withQuery('/api/manage/list', { action: 'info', ...params }));
    return readJSON(response);
}

/** 删除单个文件；folder=true 表示删除目录 */
export async function deleteFile(fileId, { folder = false } = {}) {
    const url = `/api/manage/delete/${encodeSegments(fileId)}${folder ? '?folder=true' : ''}`;
    const response = await fetchWithAuth(url, { method: 'GET' });
    return readJSON(response);
}

/** 批量删除；后端返回 207 部分成功结构 */
export async function deleteFiles(fileIds) {
    const response = await fetchWithAuth('/api/manage/delete/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileIds }),
    });
    return readJSON(response);
}

/** 移动到目标目录 */
export async function moveFile(fileId, targetPath) {
    const response = await fetchWithAuth(withQuery(`/api/manage/move/${encodeSegments(fileId)}`, { dist: targetPath }), {
        method: 'POST',
    });
    return readJSON(response);
}

/** 重命名（后端读 newFileId，路径参数不解码） */
export async function renameFile(fileId, newFileId) {
    const response = await fetchWithAuth(`/api/manage/rename/${encodeRaw(fileId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newFileId }),
    });
    return readJSON(response);
}

/** 更新元数据（FileName / FileType / ExpiresAt），409 表示文件已过期 */
export async function updateFileMetadata(fileId, metadata) {
    const response = await fetchWithAuth(`/api/manage/metadata/${encodeRaw(fileId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(metadata),
    });
    return readJSON(response);
}

/** 封禁 / 加白：后端返回 { success, listType } */
export async function setAccessStatus(fileId, action) {
    if (action !== 'block' && action !== 'white') {
        throw new Error(`unsupported access action: ${action}`);
    }
    const response = await fetchWithAuth(`/api/manage/${action}/${encodeSegments(fileId)}`, { method: 'GET' });
    return readJSON(response);
}

/** 读取单文件标签 */
export async function fetchTags(fileId) {
    const response = await fetchWithAuth(`/api/manage/tags/${encodeWhole(fileId)}`);
    return readJSON(response);
}

/** 写入单文件标签；action 缺省由后端决定 */
export async function saveTags(fileId, { action, tags, repairIndex } = {}) {
    const response = await fetchWithAuth(`/api/manage/tags/${encodeWhole(fileId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, tags, repairIndex }),
    });
    return readJSON(response);
}

/** 批量写标签，返回 207 部分成功结构 */
export async function saveTagsBatch({ fileIds, tags, action, repairIndexIds } = {}) {
    const response = await fetchWithAuth('/api/manage/tags/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileIds, tags, action, repairIndexIds }),
    });
    return readJSON(response);
}

/** 应用 AI 产出的标签 */
export async function applyTags(items) {
    const response = await fetchWithAuth('/api/manage/tags/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
    });
    return readJSON(response);
}

/** 标签自动补全 */
export async function autocompleteTags(prefix, limit = 10) {
    const response = await fetchWithAuth(withQuery('/api/manage/tags/autocomplete', { prefix, limit }));
    return readJSON(response);
}

/** 容量统计。后端 GET 返回 quotaStats、POST（重建索引）返回 channelStats，键名不同，此处归一。 */
export async function fetchQuota({ refresh = false } = {}) {
    const response = await fetchWithAuth('/api/manage/quota', refresh ? { method: 'POST' } : { method: 'GET' });
    const data = await readJSON(response);
    return { ...data, stats: data.quotaStats || data.channelStats || {} };
}
