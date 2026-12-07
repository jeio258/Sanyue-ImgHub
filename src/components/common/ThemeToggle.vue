<template>
    <!--
        合并自 ToggleDark.vue 与 dashboard/AdminToggleDark.vue：
        两者模板与逻辑逐行相同，差异只有图标尺寸、mask 的 id、颜色变量与容器边框。
        原先两份都用 id="themeToggle"，同时挂载时 getElementById 会取到错误节点，
        这里改为实例唯一的 mask id 与 class 选择器。
    -->
    <div
      class="theme-toggle"
      :class="variant === 'flat' ? 'theme-toggle--flat' : 'theme-toggle--glass'"
      @click="handleToggleClick"
    >
      <transition name="icon-fade" mode="out-in">
        <svg
          v-if="!isAuto"
          key="sun-moon"
          class="theme_toggle_svg"
          :class="{ 'dark': isDark }"
          :width="svgSize"
          :height="svgSize"
          viewBox="0 0 24 24"
          fill="none"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          stroke="currentColor"
        >
          <mask :id="maskId">
            <rect x="0" y="0" width="100%" height="100%" fill="white"></rect>
            <circle
              class="theme_toggle_circle1"
              fill="black"
              :cx="isDark ? '50%' : '100%'"
              :cy="isDark ? '23%' : '0%'"
              :r="isDark ? '9' : '5'"
            ></circle>
          </mask>
          <circle
            class="theme_toggle_circle2"
            cx="12"
            cy="12"
            :r="isDark ? '9' : '5'"
            :mask="`url(#${maskId})`"
          ></circle>
          <g class="theme_toggle_g" stroke="currentColor" :opacity="isDark ? 0 : 1">
            <line x1="12" y1="1" x2="12" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line>
            <line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
          </g>
        </svg>
        <font-awesome-icon
          v-else
          key="auto-mode"
          icon="circle-half-stroke"
          class="auto-icon"
          :style="autoIconStyle"
        />
      </transition>
    </div>
</template>

<script>
// mask id 必须全站唯一，否则同名 mask 会互相覆盖
let instanceSeq = 0;

export default {
  name: 'ThemeToggle',
  props: {
    /** glass：带玻璃边框与底色（页面上）；flat：无边框（管理端 header） */
    variant: {
      type: String,
      default: 'glass',
      validator: value => ['glass', 'flat'].includes(value),
    },
    /** 图标尺寸档位，对应原两份实现的 1.5em / 1.3em */
    size: {
      type: String,
      default: 'md',
      validator: value => ['md', 'sm'].includes(value),
    },
  },
  data() {
    instanceSeq += 1;
    return {
      maskId: `themeMask${instanceSeq}`,
    };
  },
  computed: {
    // 直接派生自 store：避免组件各存一份副本导致图标与页面实际主题不一致
    isDark() {
      return this.$store.getters.useDarkMode;
    },
    isAuto() {
      return !this.$store.getters.cusDarkMode;
    },
    svgSize() {
      return this.size === 'sm' ? '1.3em' : '1.5em';
    },
    autoIconStyle() {
      const color = this.variant === 'flat' ? 'var(--admin-theme-toggle-color)' : 'var(--theme-toggle-color)';
      return `font-size: ${this.svgSize}; color: ${color};`;
    },
  },
  methods: {
    handleToggleClick() {
      // 三种状态循环：亮色 -> 暗色 -> 跟随系统 -> 亮色
      // 只提交 store，图标状态由 computed 派生，不再手动改本地副本
      if (this.isAuto) {
        this.$store.commit('setCusDarkMode', true);
        this.$store.commit('setUseDarkMode', false);
      } else if (!this.isDark) {
        this.$store.commit('setCusDarkMode', true);
        this.$store.commit('setUseDarkMode', true);
      } else {
        this.$store.commit('setCusDarkMode', false);
      }
    },
  },
};
</script>

<style scoped>
.theme-toggle {
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  transition: background-color 0.25s ease, border-color 0.25s ease, transform 0.25s ease;
}

/* 页面上：玻璃质感 */
.theme-toggle--glass {
  border: 1px solid var(--glass-border);
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 12px;
  background-color: var(--glass-bg);
  box-shadow: none;
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
}
.theme-toggle--glass:hover {
  border-color: var(--glass-border-hover);
}
@media (max-width: 768px) {
  .theme-toggle--glass {
    width: 2rem;
    height: 2rem;
  }
}

/* 管理端 header：无边框，尺寸由外部布局决定 */
.theme-toggle--flat {
  border: 0;
}

.theme_toggle_circle1 {
  transition: cx 0.5s ease-in-out, cy 0.5s ease-in-out, r 0.5s ease-in-out;
}

.theme_toggle_circle2 {
  transition: all 0.5s ease-in-out;
  fill: var(--theme-toggle-bg-color);
}

.theme_toggle_svg {
  transition: transform 0.5s cubic-bezier(0.68, -0.55, 0.27, 1.55);
  color: var(--theme-toggle-color);
}
.dark.theme_toggle_svg {
  transform: rotate(40deg);
}

.theme_toggle_g {
  transition: opacity 0.5s ease-in-out;
}

/* 切换使用独立旋转和缩放，避免深色图标的 transform 覆盖进出场。 */
.icon-fade-enter-active,
.icon-fade-leave-active {
  transition: opacity 0.3s ease-in-out, rotate 0.3s ease-in-out, scale 0.3s ease-in-out;
}

.icon-fade-enter-from {
  opacity: 0;
  scale: 0.8;
  rotate: -90deg;
}

.icon-fade-leave-to {
  opacity: 0;
  scale: 0.8;
  rotate: 90deg;
}

.icon-fade-enter-to,
.icon-fade-leave-from {
  opacity: 1;
  scale: 1;
  rotate: 0deg;
}

.auto-icon {
  display: inline-block;
}
</style>
