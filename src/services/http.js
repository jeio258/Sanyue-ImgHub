/**
 * 接口层统一入口。
 *
 * 前缀约定（不要改动，改了会打坏 dev 环境）：
 *   dev  : axios baseURL='/api'、fetchWithAuth 自带 '/api'，调用方再传 '/api/xxx'，
 *          由 devServer 的 pathRewrite '^/api' → '' 抵消一层，最终到达 /api/xxx。
 *          外部因此看到 '/api/api/xxx'，这是有意为之。
 *   prod : baseURL='/'，'/api/xxx' 直接可用。
 * 结论：所有调用点统一传 '/api/...'，不要因为看到双斜杠就去"修"。
 */
import axiosInstance from '@/utils/axios';
import fetchWithAuth from '@/utils/fetchWithAuth';

export { axiosInstance, fetchWithAuth };

/** 从 Response 读取 JSON；非 2xx 抛出带 status 的错误，便于调用方统一定位。 */
export async function readJSON(response) {
    if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        try {
            error.body = await response.clone().json();
        } catch {
            // 非 JSON 错误体（后端有 text/plain 端点）忽略
        }
        throw error;
    }
    return response.json();
}

/** POST 表单或 JSON 的便捷封装，返回解析后的 JSON。 */
export async function postJSON(url, payload, options = {}) {
    const response = await fetchWithAuth(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        body: JSON.stringify(payload),
        ...options,
    });
    return readJSON(response);
}

/** GET 并解析 JSON。 */
export async function getJSON(url, options = {}) {
    const response = await fetchWithAuth(url, { method: 'GET', ...options });
    return readJSON(response);
}

/** 构造带查询串的 URL，跳过 undefined/null，避免出现 `?a=&b=undefined`。 */
export function withQuery(path, params = {}) {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '') return;
        search.append(key, String(value));
    });
    const query = search.toString();
    return query ? `${path}?${query}` : path;
}
