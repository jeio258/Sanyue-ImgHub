import { createRouter, createWebHistory } from 'vue-router'
import { ElMessage } from 'element-plus'
import store from '../store'
import axios from '@/utils/axios'
import i18n from '@/locales'
import { OverlayScrollbars } from 'overlayscrollbars'

const SESSION_CACHE_TTL = 30000
const sessionCache = new Map()

// sessionCheck 30 秒内存缓存 + in-flight Promise 复用，避免每次导航都请求后端。
function checkSession(authType) {
  const now = Date.now()
  const cached = sessionCache.get(authType)
  const loggedIn = authType === 'admin' ? store.state.adminLoggedIn : store.state.userLoggedIn
  const required = authType === 'admin' ? cached?.data?.adminRequired : cached?.data?.userRequired

  // 登录后 30 秒内可能命中旧的“未登录”缓存，丢弃以避免刚登录又被弹回登录页。
  if (cached?.data && !cached.data.valid && required && loggedIn) {
    sessionCache.delete(authType)
  } else if (cached?.data && now - cached.at < SESSION_CACHE_TTL) {
    return Promise.resolve(cached.data)
  }

  if (cached?.promise) return cached.promise

  // 首屏内联脚本已提前发起同一请求时直接复用，省掉一次重复往返。
  // 只能复用一次：该 promise 是页面加载那一刻的快照（登录前通常 valid:false），
  // 若长期保留，登录后守卫会一直读到旧结果，导致登录成功却进不去后台。
  const early = window.__siteEntryBootstrap?.sessionReady;
  if (early) window.__siteEntryBootstrap.sessionReady = null
  const promise = (early || axios.get('/api/auth/sessionCheck', { withCredentials: true }).then(res => res.data))
    .then(raw => {
    const data = raw || {}
    sessionCache.set(authType, { data, at: Date.now(), promise: null })
    return data
  }).catch(err => {
    // 失败结果不缓存，下一次导航可以立即重试。
    sessionCache.delete(authType)
    throw err
  })

  sessionCache.set(authType, { ...(cached || {}), promise })
  return promise
}

// 首屏预取会话：在 app.use(router) 之前发起，与会配置请求并行，省掉一个串行 RTT。
// 按当前地址判断需要哪种会话；判断不出时预取 user，管理域守卫会各自补一次 admin 检查。
const ADMIN_ROUTE_PATHS = ['/dashboard', '/customerConfig', '/systemConfig']

/**
 * 主动作废某个域的会话缓存。
 * 登录成功后调用：避免守卫命中登录前的 valid:false 结果，也避免依赖 30 秒过期。
 */
export function invalidateSession(authType) {
  sessionCache.delete(authType)
}

export function prefetchSession() {
  const path = window.location.pathname
  const authType = ADMIN_ROUTE_PATHS.some(prefix => path === prefix || path.startsWith(`${prefix}/`))
    ? 'admin'
    : 'user'
  // 失败由守卫按正常流程处理，这里只负责提前发起
  checkSession(authType).catch(() => {})
}

// 503/5xx 表示服务端故障而不是未登录，不能清登录态。
function isServiceUnavailable(error) {
  return (error?.response?.status || 0) >= 500
}

// 网络层失败（超时、断线、请求被中止）拿不到 response，不能作为「未登录」的证据。
function isNetworkFailure(error) {
  return !error?.response
}

// 会话探测因网络故障失败时只跳转、不清登录态：
// 刚登录成功时会话必然有效，此时清状态会把用户踢回登录页且只能靠刷新恢复。
function redirectWithoutClearingStatus(to, targetName, next) {
  if (to?.name === targetName) return next()
  return next({ name: targetName })
}

// 缺少服务不可用文案时按当前语言回退，避免直接展示 i18n key。
function showServiceUnavailable() {
  let message
  try {
    message = i18n.global.te('common.serviceUnavailable')
      ? i18n.global.t('common.serviceUnavailable')
      : (i18n.global.locale === 'zh-CN' ? '服务暂时不可用，请稍后重试' : 'Service temporarily unavailable, please try again later')
  } catch (e) {
    message = '服务暂时不可用，请稍后重试'
  }
  ElMessage.error(message)
}

function denyAdminAccess(to, wasLoggedIn, next) {
  store.commit('setAdminLoggedIn', false)
  if (to.name === 'adminLogin') return next()
  if (wasLoggedIn) ElMessage.error(i18n.global.t('login.authRequired'))
  next({ name: 'adminLogin' })
}

function denyUserAccess(to, wasLoggedIn, next) {
  store.commit('setUserLoggedIn', false)
  if (to.name === 'login') return next()
  if (wasLoggedIn) ElMessage.error(i18n.global.t('login.authRequired'))
  next({ name: 'login' })
}

// 通用的管理员认证守卫
const adminAuthGuard = (to, from, next) => {
  // 在请求前记录，避免 401 拦截器清状态后丢失“会话过期”提示。
  const wasLoggedIn = store.state.adminLoggedIn
  checkSession('admin').then(data => {
    // 不需要管理端认证，直接放行
    if (!data.adminRequired) {
      store.commit('beginAdminAccess', { required: false, fresh: !['dashboard', 'systemConfig', 'customerConfig'].includes(from.name) })
      store.commit('setAdminLoggedIn', true)
      return next()
    }

    // 需要认证，检查是否有有效的 admin session
    if (data.valid && data.authType === 'admin') {
      store.commit('beginAdminAccess', { required: true, fresh: false })
      store.commit('setAdminLoggedIn', true)
      return next()
    }

    // 需要认证但没有有效 session，跳转登录；只有之前已登录才提示错误
    denyAdminAccess(to, wasLoggedIn, next)
  }).catch(error => {
    // 503/5xx 提示服务不可用并放行，保留登录态，避免把服务故障误判为未登录。
    if (isServiceUnavailable(error)) {
      showServiceUnavailable()
      return next()
    }
    if (isNetworkFailure(error)) {
      showServiceUnavailable()
      return redirectWithoutClearingStatus(to, 'adminLogin', next)
    }
    denyAdminAccess(to, wasLoggedIn, next)
  })
}

// 通用的用户认证守卫
const userAuthGuard = (to, from, next) => {
  // 在请求前记录，避免 401 拦截器清状态后丢失“会话过期”提示。
  const wasLoggedIn = store.state.userLoggedIn
  checkSession('user').then(data => {
    // 不需要用户端认证，直接放行
    if (!data.userRequired) {
      store.commit('setUserLoggedIn', true)
      return next()
    }

    // 需要认证，检查是否有有效 session（user 或 admin 都可以）
    if (data.valid) {
      store.commit('setUserLoggedIn', true)
      return next()
    }

    // 需要认证但没有有效 session，跳转登录；只有之前已登录才提示错误
    denyUserAccess(to, wasLoggedIn, next)
  }).catch(error => {
    // 503/5xx 提示服务不可用并放行，保留登录态，避免把服务故障误判为未登录。
    if (isServiceUnavailable(error)) {
      showServiceUnavailable()
      return next()
    }
    if (isNetworkFailure(error)) {
      showServiceUnavailable()
      return redirectWithoutClearingStatus(to, 'login', next)
    }
    denyUserAccess(to, wasLoggedIn, next)
  })
}

const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('../views/UploadHome.vue'),
    beforeEnter: userAuthGuard
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/Login.vue')
  },
  {
    path: '/dashboard',
    name: 'dashboard',
    component: () => import('../views/AdminDashBoard.vue'),
    beforeEnter: adminAuthGuard
  },
  {
    path: '/customerConfig',
    name: 'customerConfig',
    component: () => import('../views/CustomerConfig.vue'),
    beforeEnter: adminAuthGuard
  },
  {
    path: '/systemConfig',
    name: 'systemConfig',
    component: () => import('../views/SystemConfig.vue'),
    beforeEnter: adminAuthGuard
  },
  {
    path: '/adminLogin',
    name: 'adminLogin',
    component: () => import('../views/AdminLogin.vue'),
  },
  {
    path: '/blockimg',
    name: 'blockimg',
    component: () => import('../views/BlockImage.vue'),
  },
  {
    path: '/whiteliston',
    name: 'whiteliston',
    component: () => import('../views/WhiteListOn.vue'),
  },
  {
    path: '/browse/:dir*',
    name: 'publicBrowse',
    component: () => import('../views/PublicBrowse.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'notFound',
    component: () => import('../views/NotFound.vue'),
  },
]

const router = createRouter({
  history: createWebHistory(process.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (!['dashboard', 'customerConfig', 'systemConfig'].includes(to.name)) return false
    if (to.path === from.path && (to.name !== 'systemConfig' || to.hash === from.hash)) return false

    const position = { ...(savedPosition || { left: 0, top: 0 }), behavior: 'instant' }
    const scroller = OverlayScrollbars(document.body)?.elements().scrollOffsetElement
    if (scroller && scroller !== document.scrollingElement) {
      scroller.scrollTo(position)
      return false
    }
    return position
  }
})

export default router
