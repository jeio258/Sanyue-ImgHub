import { computed } from 'vue';
import { useWindowSize } from '@vueuse/core';

/**
 * 统一的移动端断点判定。
 *
 * 统一前 22 处各自读 window.innerWidth：
 * - 阈值同为 768，但比较符混用 <、<=、>，导致 768px 这一像素宽度下
 *   一部分组件按移动端渲染、另一部分按桌面渲染；
 * - 多数只在该组件 mounted 时读一次，拖动窗口不会重新判定。
 *
 * 统一为「宽度 <= breakpoint 视为移动端」，并返回响应式结果。
 * 注意：PublicBrowse 的 600 断点与此不同 —— 它绑定瀑布流的 2 列阈值，
 * 属于 CSS 布局契约，不要并入这里。
 */
export const DEFAULT_BREAKPOINT = 768;

export function useBreakpoint(breakpoint = DEFAULT_BREAKPOINT) {
    const { width } = useWindowSize();
    const isMobile = computed(() => width.value <= breakpoint);
    return { width, isMobile, isDesktop: computed(() => !isMobile.value) };
}
