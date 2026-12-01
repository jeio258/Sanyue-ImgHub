/**
 * 跨模块共用的格式化工具。
 *
 * 合并前散落的重复实现（重构记录）：
 * - 文件大小：upload/UploadFileItem.vue、views/AdminDashBoard.vue、
 *   dashboard/FileListItem.vue、dashboard/FileDetailDialog.vue 各一份
 * - 时间展示：CustomerConfig、FileListItem、FileDetailDialog、SysCogSecurity、
 *   SysCogStatus、utils/fileExpiry 各一份
 * - 文件名截断：AdminDashBoard 两套（省略符不同）、UploadForm、FileListItem
 */
const SIZE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];

/**
 * 把字节数格式化为带单位的字符串。
 * @param {number} bytes
 * @param {{digits?: number, fallback?: string}} options digits 为小数位数
 */
export function formatBytes(bytes, { digits = 1, fallback = '0 B' } = {}) {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return fallback;

    let size = value;
    let unit = 0;
    while (size >= 1024 && unit < SIZE_UNITS.length - 1) {
        size /= 1024;
        unit += 1;
    }
    // 字节本身不应带小数
    const rendered = unit === 0 ? String(Math.round(size)) : size.toFixed(digits);
    return `${rendered} ${SIZE_UNITS[unit]}`;
}

/**
 * 时间戳/日期字符串格式化为本地时间文本。
 * locale 不传时使用浏览器默认，避免写死 'zh-CN' 导致语言切换后不跟随。
 */
export function formatDateTime(value, { locale, dateOnly = false, withSeconds = true } = {}) {
    if (value === null || value === undefined || value === '') return '';
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    const options = dateOnly
        ? { year: 'numeric', month: '2-digit', day: '2-digit' }
        : {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit',
            ...(withSeconds ? { second: '2-digit' } : {}),
        };
    return locale ? date.toLocaleString(locale, options) : date.toLocaleString(undefined, options);
}

/**
 * 文件名过长时保留头尾、中间省略。省略符统一为 …，避免出现 ... 与 … 混用。
 */
export function truncateMiddle(name, max = 24, ellipsis = '…') {
    const text = String(name ?? '');
    if (max <= 0 || text.length <= max) return text;

    const keep = max - ellipsis.length;
    if (keep <= 1) return ellipsis;

    const head = Math.ceil(keep * 0.6);
    const tail = keep - head;
    return `${text.slice(0, head)}${ellipsis}${tail > 0 ? text.slice(-tail) : ''}`;
}
