/**
 * 文件大小格式化。
 *
 * 统一前的四处实现互不一致，同一文件在不同位置显示不同精度：
 * - UploadFileItem：KB 及以上保留 2 位，B 取整
 * - AdminDashBoard：KB 及以上保留 1 位
 * - FileListItem：KB 1 位、MB 2 位
 * - FileDetailDialog：KB 2 位、MB 2 位
 * 这里收敛成一份，精度通过参数表达，各调用点保持原有的显示精度不变。
 */
const SIZE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];

/**
 * @param {number} bytes
 * @param {{digits?: number, unitDigits?: Record<string, number>, fallback?: string}} options
 *   digits        KB 及以上的默认小数位
 *   unitDigits    按单位覆盖小数位，例如 { KB: 1, MB: 2 }
 *   fallback      非数字或 <= 0 时的返回值
 */
export function formatBytes(bytes, options = {}) {
    const { digits = 2, unitDigits = {}, fallback = '0 B' } = options;
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return fallback;

    let size = value;
    let unit = 0;
    while (size >= 1024 && unit < SIZE_UNITS.length - 1) {
        size /= 1024;
        unit += 1;
    }

    const name = SIZE_UNITS[unit];
    // 字节本身不带小数
    const precision = unit === 0 ? 0 : (unitDigits[name] ?? digits);
    return `${Number(size.toFixed(precision))} ${name}`;
}
