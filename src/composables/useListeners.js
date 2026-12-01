/**
 * 事件监听登记表，保证注册与解绑成对。
 *
 * 重构前 8 个组件各写一遍 addEventListener/removeEventListener 样板，
 * TransformMedia.vue 用 AbortSignal 的做法是更好的范式；这里提供等价能力，
 * 且允许 options API 组件显式调用 offAll()。
 */
export function useListeners() {
    const disposers = [];

    /**
     * 注册监听并返回解绑函数。
     * target 可能为空（如 ref 未就绪），此时静默跳过并返回空函数。
     */
    function listen(target, type, handler, options) {
        if (!target || typeof target.addEventListener !== 'function') return () => {};

        target.addEventListener(type, handler, options);
        let removed = false;
        const off = () => {
            if (removed) return;
            removed = true;
            target.removeEventListener(type, handler, options);
        };
        disposers.push(off);
        return off;
    }

    function offAll() {
        while (disposers.length) {
            const off = disposers.pop();
            try {
                off();
            } catch {
                // 单个解绑失败不应阻断其余清理
            }
        }
    }

    return { listen, offAll };
}
