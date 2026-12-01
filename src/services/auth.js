import { axiosInstance, fetchWithAuth } from './http';

/**
 * 认证接口。
 *
 * 重构前同一语义存在两套客户端与两种提示：
 * - 登出：AdminHeader 用裸 fetch 并手拼 '/api/api/auth/logout'，UploadHome 用 axios。
 * - 登录：Login/AdminLogin 各自写一份 minDelay + catch 包装。
 */

/** 用户端单密码登录，返回 axios 响应（后端返回纯文本 'Login success'） */
export function login(authCode) {
    return axiosInstance.post('/api/auth/login', { authCode });
}

/** 管理端用户名+密码登录，后端返回 { success: true } */
export function adminLogin(username, password) {
    return axiosInstance.post('/api/auth/adminLogin', { username, password });
}

/** 登出。authType: 'admin' | 'user'。走后端销毁会话 Cookie。 */
export function logout(authType) {
    return fetchWithAuth('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ authType }),
    });
}

/**
 * 会话探测。返回 { valid, authType, adminRequired, userRequired }。
 * 注意：该端点 401 时不应触发跳转，由 axios 拦截器按 URL 自行判定 skipRedirect。
 */
export function sessionCheck() {
    return axiosInstance.get('/api/auth/sessionCheck', { withCredentials: true });
}
