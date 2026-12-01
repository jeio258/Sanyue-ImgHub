import { describe, expect, it } from 'vitest';
import { formatBytes, formatDateTime, truncateMiddle } from '@/utils/format';
import { formatClock, formatDateKey, padDatePart } from '@/utils/date';
import { basename, encodePathSegments, isFolderItem } from '@/utils/path';

describe('formatBytes', () => {
    it('按 1024 进位并保留单位', () => {
        expect(formatBytes(0)).toBe('0 B');
        expect(formatBytes(512)).toBe('512 B');
        expect(formatBytes(1024)).toBe('1.0 KB');
        expect(formatBytes(1536)).toBe('1.5 KB');
        expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    });

    it('非法输入回退到 fallback 而不是 NaN', () => {
        expect(formatBytes(NaN)).toBe('0 B');
        expect(formatBytes(-1)).toBe('0 B');
        expect(formatBytes(undefined)).toBe('0 B');
        expect(formatBytes(null, { fallback: '—' })).toBe('—');
    });

    it('digits 可配置', () => {
        expect(formatBytes(1536, { digits: 0 })).toBe('2 KB');
    });
});

describe('truncateMiddle', () => {
    it('不超长时原样返回', () => {
        expect(truncateMiddle('short.png', 24)).toBe('short.png');
    });

    it('超长时保留头尾并使用统一省略符', () => {
        const result = truncateMiddle('abcdefghijklmnopqrstuvwxyz.png', 16);
        expect(result).toContain('…');
        expect(result).not.toContain('...');
        expect(result.length).toBeLessThanOrEqual(16);
    });

    it('max 过小时只返回省略符，不越界', () => {
        expect(truncateMiddle('abcdefg', 1)).toBe('…');
        expect(truncateMiddle('abcdefg', 0)).toBe('abcdefg');
    });
});

describe('formatDateTime', () => {
    it('空值与非法日期返回空串', () => {
        expect(formatDateTime(null)).toBe('');
        expect(formatDateTime('')).toBe('');
        expect(formatDateTime('not-a-date')).toBe('');
    });

    it('dateOnly 只输出日期', () => {
        const text = formatDateTime('2024-05-06T07:08:09', { dateOnly: true });
        expect(text).not.toContain(':');
    });
});

describe('date utils', () => {
    it('padDatePart 补齐两位', () => {
        expect(padDatePart(5)).toBe('05');
        expect(padDatePart(12)).toBe('12');
    });

    it('formatDateKey 使用本地时间输出 YYYY-MM-DD', () => {
        expect(formatDateKey(new Date(2024, 0, 9))).toBe('2024-01-09');
        expect(formatDateKey('bad')).toBe('');
    });

    it('formatClock 输出到秒', () => {
        expect(formatClock(new Date(2024, 0, 9, 3, 4, 5))).toBe('2024-01-09 03:04:05');
    });
});

describe('path utils', () => {
    it('basename 忽略末尾斜杠', () => {
        expect(basename('a/b/c.png')).toBe('c.png');
        expect(basename('a/b/')).toBe('b');
        expect(basename('')).toBe('');
    });

    it('encodePathSegments 逐段编码并保留分隔符', () => {
        expect(encodePathSegments('a b/中文.png')).toBe('a%20b/%E4%B8%AD%E6%96%87.png');
        expect(encodePathSegments('x/y')).toBe('x/y');
    });

    it('isFolderItem 优先使用后端字段', () => {
        expect(isFolderItem({ isFolder: true, name: 'a.png' })).toBe(true);
        expect(isFolderItem({ isFolder: false, name: 'a' })).toBe(false);
    });

    it('isFolderItem 回退到无扩展名判定', () => {
        expect(isFolderItem({ name: 'photos' })).toBe(true);
        expect(isFolderItem({ name: 'p.png' })).toBe(false);
        expect(isFolderItem('dir/')).toBe(true);
        expect(isFolderItem(null)).toBe(false);
    });
});
