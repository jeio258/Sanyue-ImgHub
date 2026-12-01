import { describe, expect, it, vi } from 'vitest';
import { useAsyncTask } from '@/composables/useAsyncTask';
import { useListeners } from '@/composables/useListeners';
import { getEnum, getJSON, remove, setJSON } from '@/utils/storage';

describe('useAsyncTask', () => {
    it('任务结束后复位 pending', async () => {
        const { pending, run } = useAsyncTask();
        await run(async () => 'done');
        expect(pending.value).toBe(false);
    });

    it('exclusive 模式下并发调用被丢弃', async () => {
        const { run } = useAsyncTask({ exclusive: true });
        let release;
        const first = run(() => new Promise(resolve => { release = resolve; }));
        const second = await run(async () => 'second');

        expect(second).toBeUndefined();
        release('first');
        expect(await first).toBe('first');
    });

    it('捕获错误并记录，不向外抛', async () => {
        const { error, run } = useAsyncTask();
        const result = await run(async () => { throw new Error('boom'); });
        expect(result).toBeUndefined();
        expect(error.value?.message).toBe('boom');
    });

    it('rethrow 时向外抛', async () => {
        const { run } = useAsyncTask();
        await expect(run(async () => { throw new Error('boom'); }, { rethrow: true })).rejects.toThrow('boom');
    });
});

describe('useListeners', () => {
    it('offAll 解绑全部监听且可重复调用', () => {
        const { listen, offAll } = useListeners();
        const target = new EventTarget();
        const handler = vi.fn();

        listen(target, 'ping', handler);
        target.dispatchEvent(new Event('ping'));
        expect(handler).toHaveBeenCalledTimes(1);

        offAll();
        target.dispatchEvent(new Event('ping'));
        expect(handler).toHaveBeenCalledTimes(1);

        expect(() => offAll()).not.toThrow();
    });

    it('target 为空时静默跳过', () => {
        const { listen } = useListeners();
        expect(() => listen(null, 'x', () => {})).not.toThrow();
    });
});

describe('storage', () => {
    it('读写 JSON 并支持 fallback', () => {
        setJSON('probe-key', { a: 1 });
        expect(getJSON('probe-key')).toEqual({ a: 1 });
        expect(getJSON('missing-key', { b: 2 })).toEqual({ b: 2 });
        remove('probe-key');
        expect(getJSON('probe-key', null)).toBeNull();
    });

    it('损坏的 JSON 回退默认值', () => {
        localStorage.setItem('broken-key', '{not json');
        expect(getJSON('broken-key', 'fallback')).toBe('fallback');
        remove('broken-key');
    });

    it('getEnum 只接受白名单值', () => {
        localStorage.setItem('enum-key', 'list');
        expect(getEnum('enum-key', ['card', 'list'], 'card')).toBe('list');
        localStorage.setItem('enum-key', 'weird');
        expect(getEnum('enum-key', ['card', 'list'], 'card')).toBe('card');
        remove('enum-key');
    });
});
