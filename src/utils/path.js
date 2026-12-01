/**
 * 路径处理。
 *
 * 合并前重复实现：
 * - basename：AdminDashBoard ×2、PublicBrowse ×2、FileListItem ×2、FileCard、FolderCard
 * - encodePathSegments：AdminDashBoard 与 utils/aiTags.js
 * - isFolderItem：AdminDashBoard、FileListItem、PublicBrowse/fileManager 三套不同规则
 */

/** 取路径末段，忽略末尾斜杠与空段 */
export function basename(path) {
    const parts = String(path ?? '').split('/').filter(Boolean);
    return parts.length ? parts[parts.length - 1] : '';
}

/**
 * 逐段编码路径。接口层要求保留 '/' 作为分隔，只对每段编码，
 * 避免整串 encodeURIComponent 把分隔符也编码掉。
 */
export function encodePathSegments(path) {
    return String(path ?? '')
        .split('/')
        .map(segment => encodeURIComponent(segment))
        .join('/');
}

/**
 * 判定列表项是否为文件夹。
 * 优先使用后端返回的显式字段，回退到「不含扩展名的裸目录名」判定，
 * 避免各处用扩展名白名单猜测。
 */
export function isFolderItem(item, currentPath = '') {
    if (!item) return false;
    if (typeof item.isFolder === 'boolean') return item.isFolder;
    if (item.isDirectory === true) return true;

    const name = typeof item === 'string' ? item : (item.name ?? '');
    if (!name) return false;
    if (name.endsWith('/')) return true;
    // 相对当前目录的裸名没有扩展名时视为目录（与后端 list 的目录项形态一致）
    const relative = currentPath && name.startsWith(`${currentPath}/`)
        ? name.slice(currentPath.length + 1)
        : name;
    const last = basename(relative);
    return Boolean(last) && !last.includes('.');
}
