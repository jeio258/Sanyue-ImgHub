import { describe, expect, it, vi } from 'vitest';
import elementPlusOndemand from '@/plugins/element-plus-ondemand';

// 全量 app.use(ElementPlus) 的 install 会挂一批原型方法；按需安装必须覆盖项目实际使用的那几个。
// 历史上 $message（登录提示）与 $confirm（删除确认）各漏过一次，导致界面"点了没反应"。
describe('Element Plus 按需安装', () => {
    const createApp = () => ({ config: { globalProperties: {} }, directive: vi.fn() });

    it('挂载项目使用的全局方法', () => {
        const app = createApp();
        elementPlusOndemand.install(app);

        expect(typeof app.config.globalProperties.$message).toBe('function');
        expect(typeof app.config.globalProperties.$confirm).toBe('function');
        expect(typeof app.config.globalProperties.$loading).toBe('function');
    });

    it('注册 v-loading 指令', () => {
        const app = createApp();
        elementPlusOndemand.install(app);

        expect(app.directive).toHaveBeenCalledWith('loading', expect.anything());
    });

    it('$confirm 可通过返回 Promise 的调用方式使用', async () => {
        const app = createApp();
        elementPlusOndemand.install(app);

        // 只断言可调用且返回 thenable，不真正弹窗
        const result = app.config.globalProperties.$confirm('message', 'title');
        expect(typeof result.then).toBe('function');
        result.catch(() => {});
    });
});
