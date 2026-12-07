import axios from 'axios';

// 默认 30s 超时，避免后端无响应时请求永久挂起；长任务调用方可显式传 { timeout: 0 } 覆盖。
// 已知需要长超时的接口：POST /api/manage/quota、POST /api/manage/dedup/scan、/api/manage/batch/index/*。
const instance = axios.create({
  baseURL: process.env.NODE_ENV === 'production' ? '/' : '/api',
  withCredentials: true, // 始终携带 Cookie（HttpOnly session cookie）
  timeout: 30000,
});

// 读取 authCode：只从当前页面 URL 的 ?authCode= 参数取（分享链接入口）。
// 原实现还读 localStorage.authCode，但全仓没有任何写入点，属于死分支，已移除。
// 不把 URL 中的 authCode 持久化，避免凭证长期留在本地。
function readAuthCode() {
  try {
    return new URLSearchParams(window.location.search).get('authCode') || '';
  } catch (e) {
    return '';
  }
}

// withAuthCode 契约：调用点只需标记，由拦截器统一补 authCode header；取不到时不写、不报错。
instance.interceptors.request.use(config => {
  if (config.withAuthCode === true) {
    const authCode = readAuthCode();
    if (authCode) {
      config.headers = config.headers || {};
      config.headers.authCode = authCode;
    }
  }
  return config;
});

// 惰性加载 401 处理器，避免 axios.js 顶层依赖 store/router 造成循环引用。
let unauthorizedHandlerPromise = null;
function getUnauthorizedHandler() {
  if (!unauthorizedHandlerPromise) {
    unauthorizedHandlerPromise = import('./fetchWithAuth').then(mod => mod.handleUnauthorized);
  }
  return unauthorizedHandlerPromise;
}

// 401 统一清会话并跳转；sessionCheck 只清状态、不跳转，由路由守卫决定目标并保留过期提示。
instance.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      const isSessionProbe = String(error.config?.url || '').includes('/api/auth/sessionCheck');
      getUnauthorizedHandler()
        .then(handleUnauthorized => handleUnauthorized({
          skipRedirect: isSessionProbe,
          url: error.config?.url || '',
        }))
        .catch(() => {
          // 处理器加载失败不影响原始错误继续抛出
        });
    }
    // 401 不能吞掉，必须继续 reject，调用方才能置错或展示失败状态。
    return Promise.reject(error);
  }
);

export default instance;
