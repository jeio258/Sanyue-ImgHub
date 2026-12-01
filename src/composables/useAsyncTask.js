import { ref } from 'vue';

/**
 * 统一异步任务状态。替代此前 30+ 处手写的
 * `if (loading) return; loading = true; try { ... } finally { loading = false }`。
 *
 * exclusive 为真时并发调用会被丢弃（多数保存/加载按钮需要这种语义）；
 * 为假时允许并发，仅维护计数。
 */
export function useAsyncTask({ exclusive = true } = {}) {
    const pending = ref(false);
    const error = ref(null);
    let activeCount = 0;

    async function run(task, { rethrow = false } = {}) {
        if (exclusive && activeCount > 0) return undefined;

        activeCount += 1;
        pending.value = true;
        error.value = null;
        try {
            return await task();
        } catch (cause) {
            error.value = cause;
            if (rethrow) throw cause;
            return undefined;
        } finally {
            activeCount -= 1;
            if (activeCount <= 0) {
                activeCount = 0;
                pending.value = false;
            }
        }
    }

    return { pending, error, run };
}
