import { createI18n } from 'vue-i18n'
import zhCN from './zh-CN.json'
// 英文包按需加载：默认语言随主包下发，另一种语言不进首屏

const LOCALE_KEY = 'app-locale'
const FALLBACK_LOCALE = 'zh-CN'
const SUPPORTED_LOCALES = new Set(['zh-CN', 'en'])

function normalizeLocale(locale) {
  return SUPPORTED_LOCALES.has(locale) ? locale : null
}

function getStoredLocale() {
  return normalizeLocale(localStorage.getItem(LOCALE_KEY))
}

export function resolveInitialLocale(defaultLocale) {
  return getStoredLocale() || normalizeLocale(defaultLocale) || FALLBACK_LOCALE
}

const loadedLocales = new Set([FALLBACK_LOCALE])

const i18n = createI18n({
  legacy: true,
  locale: getStoredLocale() || FALLBACK_LOCALE,
  fallbackLocale: FALLBACK_LOCALE,
  messages: { 'zh-CN': zhCN }
})

async function ensureMessages(locale) {
  if (loadedLocales.has(locale)) return
  if (locale === 'en') {
    const messages = await import('./en.json')
    i18n.global.setLocaleMessage('en', messages.default || messages)
    loadedLocales.add('en')
  }
}

function applyLocale(locale) {
  i18n.global.locale = locale
  document.documentElement.lang = locale === 'zh-CN' ? 'zh-CN' : 'en'
}

export async function initializeLocale(defaultLocale) {
  const locale = resolveInitialLocale(defaultLocale)
  // 初始化时先备好语言包再应用，避免首屏出现回退语言闪烁
  await ensureMessages(locale)
  applyLocale(locale)
  return locale
}

export async function setLocale(locale) {
  const normalizedLocale = normalizeLocale(locale) || FALLBACK_LOCALE
  // 用户主动切换立即生效并持久化；语言包未就绪时由 fallbackLocale 兜底
  applyLocale(normalizedLocale)
  localStorage.setItem(LOCALE_KEY, normalizedLocale)
  await ensureMessages(normalizedLocale)
}

export { LOCALE_KEY, getStoredLocale }
export default i18n
