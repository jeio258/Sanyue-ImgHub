/**
 * 剪贴板写入。
 *
 * 统一前的实现有 7 份，行为不一致：两处没有 catch（失败时点击毫无反应）、
 * 两处无条件弹"复制成功"（失败也报成功）、其余各自写一套降级。
 * 这里收敛成一份：优先 Clipboard API，不可用或被拒时降级到 execCommand，
 * 统一返回是否成功，由调用方决定文案。
 *
 * 返回 Promise<boolean>，不会抛出。
 */
export async function copyText(text) {
    const value = String(text ?? '');
    if (!value) return false;

    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(value);
            return true;
        } catch {
            // 权限被拒或非安全上下文，继续走降级
        }
    }

    return legacyCopy(value);
}

// execCommand 已废弃，但 HTTP 部署下 Clipboard API 不可用，仍需兜底。
function legacyCopy(value) {
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    try {
        textarea.select();
        return document.execCommand('copy');
    } catch {
        return false;
    } finally {
        // 异常路径也必须移除，否则残留节点会被 App 的 MutationObserver 观察到
        textarea.remove();
    }
}
