import { describe, expect, it } from 'vitest';
import { formatBytes } from '@/utils/format';

// 合并前四处实现精度不同，这里锁定每种调用点使用的精度，防止合并后显示变化。
describe('formatBytes', () => {
    it('字节不带小数', () => {
        expect(formatBytes(512, { digits: 2 })).toBe('512 B');
        expect(formatBytes(1023, { digits: 1 })).toBe('1023 B');
    });

    it('KB 及以上按 digits 进位', () => {
        expect(formatBytes(1536, { digits: 2 })).toBe('1.5 KB');
        expect(formatBytes(1536, { digits: 1 })).toBe('1.5 KB');
        expect(formatBytes(1048576 * 1.234, { digits: 2 })).toBe('1.23 MB');
        expect(formatBytes(1048576 * 1.234, { digits: 1 })).toBe('1.2 MB');
    });

    it('unitDigits 可覆盖单个单位的精度（FileListItem 用）', () => {
        const opts = { unitDigits: { KB: 1, MB: 2 } };
        expect(formatBytes(1536, opts)).toBe('1.5 KB');
        expect(formatBytes(1048576 * 1.234, opts)).toBe('1.23 MB');
    });

    it('非法与零值返回 fallback', () => {
        expect(formatBytes(0, { fallback: '-' })).toBe('-');
        expect(formatBytes(-1, { fallback: '' })).toBe('');
        expect(formatBytes(NaN)).toBe('0 B');
        expect(formatBytes(undefined)).toBe('0 B');
    });

    it('进位到 GB / TB', () => {
        expect(formatBytes(1024 ** 3)).toBe('1 GB');
        expect(formatBytes(1024 ** 4)).toBe('1 TB');
    });
});
