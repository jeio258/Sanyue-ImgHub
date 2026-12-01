import { beforeEach, describe, expect, it } from 'vitest';
import { appendHistory, clearHistory, readHistory, removeHistory } from '@/utils/uploadHistory';

// 回归点：删除历史时曾用组件内快照整体覆盖存储，
// 会抹掉期间新增的记录（删除的记录"复活"/新记录丢失）。
describe('uploadHistory 存储', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it('追加后可按时间倒序读出', () => {
        appendHistory({ name: 'a.png', time: 1 });
        appendHistory({ name: 'b.png', time: 2 });
        expect(readHistory().map(i => i.name)).toEqual(['a.png', 'b.png']);
    });

    it('删除单条时保留期间新增的记录', () => {
        appendHistory({ name: 'old.png', time: 1 });
        // 组件持有过期快照的等价场景：删除前又写入一条
        appendHistory({ name: 'new.png', time: 2 });

        removeHistory(1);

        expect(readHistory().map(i => i.name)).toEqual(['new.png']);
    });

    it('清空后返回空数组', () => {
        appendHistory({ name: 'a.png', time: 1 });
        clearHistory();
        expect(readHistory()).toEqual([]);
    });

    it('存储内容损坏时回退为空数组而不是抛错', () => {
        localStorage.setItem('uploadHistory', '{broken');
        expect(readHistory()).toEqual([]);
    });

    it('非数组内容同样回退为空数组', () => {
        localStorage.setItem('uploadHistory', '{"a":1}');
        expect(readHistory()).toEqual([]);
    });
});
