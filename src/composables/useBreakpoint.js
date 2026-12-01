import { computed } from 'vue';
import { useWindowSize } from '@vueuse/core';

/**
 * 统一移动端断点判定。
 *
 * 重构前 10+ 处各自读 window.innerWidth，阈值在 768/769 之间混用，
 * 比较符在 < / <= / > 之间混用，且多数不是响应式的（只在 mounted 读一次）。
 * 这里统一为「宽度 <= breakpoint 视为移动端」，并保持响应式。
 */
export const DEFAULT_BREAKPOINT = 768;

export function useBreakpoint(breakpoint = DEFAULT_BREAKPOINT) {
    const { width } = useWindowSize();
    const isMobile = computed(() => width.value <= breakpoint);
    const isDesktop = computed(() => !isMobile.value);
    return { width, isMobile, isDesktop };
}
