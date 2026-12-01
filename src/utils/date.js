/**
 * 日期/时间工具。
 *
 * 合并前重复实现（逐行相同，连变量名一致）：
 * - utils/format 相关的 padStart 补零链：upload/UploadHistory.vue 与 utils/tokenExpiration.js
 * - DAY_MS / padDatePart / formatDateKey：components/DateRangeCalendar.vue 与
 *   components/config/SysCogStatus.vue
 */
export const DAY_MS = 24 * 60 * 60 * 1000;

export function padDatePart(value) {
    return String(value).padStart(2, '0');
}

/** 本地日期键：YYYY-MM-DD（用于日历/统计分组） */
export function formatDateKey(date) {
    const value = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(value.getTime())) return '';
    return `${value.getFullYear()}-${padDatePart(value.getMonth() + 1)}-${padDatePart(value.getDate())}`;
}

/** date 输入框值：YYYY-MM-DD */
export function formatDateInput(date) {
    return formatDateKey(date);
}

/** 完整本地时间：YYYY-MM-DD HH:mm:ss */
export function formatClock(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${formatDateKey(date)} ${padDatePart(date.getHours())}:${padDatePart(date.getMinutes())}:${padDatePart(date.getSeconds())}`;
}

/** 按时间戳降序（新→旧）比较器，合并三处重复排序 */
export function byTimestampDesc(left, right) {
    const a = new Date(left?.metadata?.TimeStamp ?? left?.time ?? 0).getTime();
    const b = new Date(right?.metadata?.TimeStamp ?? right?.time ?? 0).getTime();
    return b - a;
}
