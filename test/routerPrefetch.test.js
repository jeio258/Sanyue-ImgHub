import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
vi.mock('@/utils/axios', () => ({ default: { get: (...args) => get(...args) } }));
vi.mock('overlayscrollbars', () => ({ OverlayScrollbars: { plugin: () => ({}) } }));

// 首屏内联脚本与 router 都会发起 sessionCheck。两条路径必须共用一次请求，
// 否则首屏多一次往返，也就失去了并行优化的意义。
describe('首屏会话预取', () => {
    beforeEach(() => {
        vi.resetModules();
        get.mockReset();
        get.mockResolvedValue({ data: { valid: false, adminRequired: true, userRequired: true } });
        delete window.__siteEntryBootstrap;
        window.history.replaceState({}, '', '/');
    });

    const load = async () => import('@/router/index.js');

    it('首页预取 user 会话', async () => {
        const { prefetchSession } = await load();
        prefetchSession();
        expect(get).toHaveBeenCalledTimes(1);
    });

    it('管理页预取 admin 会话', async () => {
        window.history.replaceState({}, '', '/dashboard');
        const { prefetchSession } = await load();
        prefetchSession();
        expect(get).toHaveBeenCalledTimes(1);
    });

    it('复用内联脚本提前发起的请求，不再重复发起', async () => {
        window.__siteEntryBootstrap = {
            sessionReady: Promise.resolve({ valid: true, adminRequired: true, userRequired: true }),
        };
        const { prefetchSession } = await load();
        prefetchSession();
        await vi.waitFor(() => expect(get).not.toHaveBeenCalled());
    });
});
