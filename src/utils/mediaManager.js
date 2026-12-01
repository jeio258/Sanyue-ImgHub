// 全局媒体管理器：解决多媒体并发、暂停仍出声、生命周期失控等问题

// 音频播放模式：'stop' | 'sequence' | 'loop'
let audioPlayMode = 'stop';

function isMediaEl(el) {
  return el && (el.tagName === 'AUDIO' || el.tagName === 'VIDEO');
}

/**
 * 当前文档内的全部媒体元素。
 *
 * 这里不做「注册表」：原实现的 registerMedia/unregisterMedia 从未被任何组件调用，
 * registry 永久为空，导致 hardStopAll 与切后台保护实际空转。
 * 直接查询 DOM 不需要调用方配合，也不会因组件漏调 unregister 而泄漏引用。
 */
function collectMediaElements() {
  return Array.from(document.querySelectorAll('audio, video')).filter(isMediaEl);
}

/**
 * 硬停止：比 pause 更彻底
 * - pause
 * - 清 src 并 load，确保 Safari/iOS 不再继续输出音轨
 */
export function hardStop(el) {
  if (!isMediaEl(el)) return;

  try { el.pause(); } catch (e) {}
  try { el.currentTime = 0; } catch (e) {}

  // 关键：Safari/iOS 上，pause 后仍可能"幽灵出声"，必须断开 src
  try { el.removeAttribute('src'); } catch (e) {}
  try { el.load?.(); } catch (e) {}
}

/** 硬停当前文档内所有媒体，除 except 指定的元素 */
export function hardStopAll(except = null) {
  for (const el of collectMediaElements()) {
    if (except && el === except) continue;
    hardStop(el);
  }
}

// 页面切后台/锁屏：全部硬停（非常关键）
let installed = false;
export function installGlobalMediaGuards() {
  if (installed) return;
  installed = true;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hardStopAll(null);
  });

  window.addEventListener('pagehide', () => hardStopAll(null));
}

// 音频播放模式管理
export function getAudioPlayMode() {
  return audioPlayMode;
}

export function setAudioPlayMode(mode) {
  if (['stop', 'sequence', 'loop'].includes(mode)) {
    audioPlayMode = mode;
  }
}
