/** 元素全屏，含旧前缀回退。合并 AdminDashBoard 与 FileCard 的两份实现。 */
export function requestElementFullscreen(element) {
    if (!element) return false;
    const request = element.requestFullscreen
        || element.webkitRequestFullscreen
        || element.mozRequestFullScreen
        || element.msRequestFullscreen;
    if (!request) return false;

    try {
        const result = request.call(element);
        // 标准 API 返回 Promise，需吞掉用户拒绝导致的 rejection
        if (result && typeof result.catch === 'function') result.catch(() => {});
        return true;
    } catch {
        return false;
    }
}

/** 敏感串打码，保留首尾若干字符。合并 SysCogUpload 与 SysCogAI 两份实现。 */
export function maskSecret(value, keep = 4) {
    const text = String(value ?? '');
    if (!text) return '';
    if (text.length <= keep * 2) return '*'.repeat(text.length);
    return `${text.slice(0, keep)}****${text.slice(-keep)}`;
}
