/**
 * 剪贴板写入，带旧浏览器降级。
 * 合并前四份重复实现：AdminDashBoard ×2、PublicBrowse、FileDetailDialog、UploadHistory。
 */
export async function copyText(text) {
    const value = String(text ?? '');

    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(value);
            return true;
        } catch {
            // 权限被拒时继续走降级
        }
    }

    // execCommand 已废弃，但非安全上下文（HTTP）下 clipboard API 不可用，仍需兜底。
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
