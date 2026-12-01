import store from '@/store'
import router from '@/router'

const DEFAULT_TIMEOUT_MS = 30000;
const ADMIN_ROUTE_NAMES = new Set(['dashboard', 'customerConfig', 'systemConfig', 'adminLogin']);

let isRedirecting = false;

// 判断当前是否处于管理域路由，401 时据此选择 /adminLogin 或 /login。
function isAdminDomainRoute(route) {
    if (!route) return false;
    return ADMIN_ROUTE_NAMES.has(route.name) || route.path === '/admin' || route.path?.startsWith('/admin/');
}

// 统一的 401 处理：清会话状态（axios 与 fetch 共用），并按当前路由跳转对应登录页。
export function handleUnauthorized({ skipRedirect = false } = {}) {
    const current = router.currentRoute?.value || null;
    // 拿不到当前路由时按管理域处理，与原有“统一跳 /adminLogin”的行为保持一致。
    const adminDomain = current ? isAdminDomainRoute(current) : true;

    // 并发 401 只处理第一次：清状态与跳转都放在重入检查之后，避免同一轮里重复 commit。
    if (skipRedirect || isRedirecting) return;

    // 按域清理会话状态：管理域清 admin、其它清 user，避免一次 401 把两套登录态都打掉。
    store.commit(adminDomain ? 'setAdminLoggedIn' : 'setUserLoggedIn', false);

    const target = adminDomain ? '/adminLogin' : '/login';
    if (current && current.path === target) return;

    isRedirecting = true;
    router.push(target).catch(() => {
        // 重复导航等失败无需冒泡
    }).finally(() => {
        isRedirecting = false;
    });
}

// 创建超时 signal；环境支持时用原生 AbortSignal.timeout。
function createTimeoutSignal(ms) {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        return AbortSignal.timeout(ms);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
        const reason = typeof DOMException === 'function'
            ? new DOMException('The operation timed out.', 'TimeoutError')
            : new Error('TimeoutError');
        controller.abort(reason);
    }, ms);
    if (timer && typeof timer.unref === 'function') timer.unref();
    return controller.signal;
}


export default async function fetchWithAuth(url, options = {}) {
    // 开发环境下添加 /api 前缀
    url = process.env.NODE_ENV === 'production' ? url : `/api${url}`;

    // 默认 30s 超时；调用方可用 options.timeout 覆盖，传 0 表示禁用超时（长任务）。
    const { timeout = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...fetchOptions } = options;
    const timeoutMs = Number(timeout);

    // 确保包含凭据（HttpOnly Cookie 会自动携带）
    fetchOptions.credentials = 'include';

    fetchOptions.headers = {
        ...options.headers,
    };

    // 调用方已提供 signal 时直接透传，不再叠加超时：避免改变其 signal 结构，也让取消语义保持单一来源。
    const signal = externalSignal
        || (Number.isFinite(timeoutMs) && timeoutMs > 0 ? createTimeoutSignal(timeoutMs) : null);
    if (signal) fetchOptions.signal = signal;

    const response = await fetch(url, fetchOptions);

    if (response.status === 401) {
        // 与 axios 拦截器走同一套清理/跳转逻辑，按当前路由决定登录页。
        handleUnauthorized();
    }

    return response;
}
