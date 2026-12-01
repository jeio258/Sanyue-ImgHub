<template>
    <div class="container">
        <AdminHeader active-tab="systemConfig" />
        <SysConfigTabs
            data-entry="left"
            :activeIndex="activeIndex"
            @update:activeIndex="requestTabChange"
            v-model:isCollapse="isSidebarCollapse"
        />
        <!-- 根据锚点动态渲染子页面 -->
        <!-- ref="currentCog"：异步化后需要直接取到当前子页实例，才能在切换前询问 hasUnsavedChanges -->
        <component :is="currentComponent" ref="currentCog" data-entry-children="up" :class="['main-container', { 'collapsed': isSidebarCollapse }]" />
    </div>
</template>
<script>
import { defineAsyncComponent, h, resolveComponent } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import AdminHeader from '@/components/dashboard/AdminHeader.vue';
import SysConfigTabs from '@/components/config/SysConfigTabs.vue';
// 改为 defineAsyncComponent 异步引入：原来 6 个设置页静态 import（约 8084 行）让路由懒加载失效，进设置页要一次性下载全部
import backgroundManager from '@/mixins/backgroundManager';

// 极简 loading 占位：复用已存在的 el-skeleton，不新增任何样式，避免切 Tab 时出现空白
const SysCogLoading = {
    name: 'SysCogLoading',
    render() {
        return h(resolveComponent('el-skeleton'), { rows: 6, animated: true });
    }
};

// 记录每个设置页正在进行的 chunk 加载：异步组件挂载前 $refs 只是占位组件，改造后需要等它落地再询问未保存改动
const pendingLoads = new Map();

// 异步组件工厂：只有切到对应 Tab 才下载该页 chunk，同时保留未保存改动检查所需的“加载完成”信号
const asyncCog = (name, loader) => defineAsyncComponent({
    loader: () => {
        const loading = loader();
        pendingLoads.set(name, loading);
        // 无论成功失败都清掉 pending，避免守卫一直等待
        loading.then(() => pendingLoads.delete(name), () => pendingLoads.delete(name));
        return loading;
    },
    loadingComponent: SysCogLoading,
    delay: 0 // 立即显示占位：这些 chunk 较大，默认 200ms 延迟会先白屏
});

const SysCogStatus = asyncCog('status', () => import('@/components/config/SysCogStatus.vue'));
const SysCogUpload = asyncCog('upload', () => import('@/components/config/SysCogUpload.vue'));
const SysCogSecurity = asyncCog('security', () => import('@/components/config/SysCogSecurity.vue'));
const SysCogPage = asyncCog('page', () => import('@/components/config/SysCogPage.vue'));
const SysCogOthers = asyncCog('others', () => import('@/components/config/SysCogOthers.vue'));
const SysCogAI = asyncCog('ai', () => import('@/components/config/SysCogAI.vue'));

export default {
    name: 'SystemConfig',
    mixins: [backgroundManager],
    data() {
        return {
            activeIndex: 'status',
            isSidebarCollapse: false,
            // 守卫进行中标记：避免 activeIndex 与 $route.hash 互相驱动时重复弹窗
            tabGuardPending: false
        }
    },
    watch: {
        // 监听锚点变化
        '$route.hash': {
            immediate: true,
            handler(newHash) {
                const hash = newHash.replace('#', '');
                // 由导航（前进/后退）引起的锚点变化同样先过未保存改动守卫，避免直接丢弃编辑
                if (this.$refs.currentCog && hash !== this.activeIndex) {
                    if (this.tabGuardPending) {
                        // 已有守卫在处理中：把锚点恢复为当前 Tab，避免渲染出未确认的页面
                        const current = `#${this.activeIndex}`;
                        if (this.$route.hash !== current) this.$router.push({ hash: current });
                        return;
                    }
                    this.requestTabChange(hash);
                    return;
                }
                this.activeIndex = hash;
            }
        },
        activeIndex(newIndex) {
            // 更新锚点
            const hash = `#${newIndex}`;
            this.$router.push({ hash });
        }
    },
    components: {
        AdminHeader,
        SysConfigTabs,
        SysCogStatus,
        SysCogUpload,
        SysCogSecurity,
        SysCogPage,
        SysCogOthers,
        SysCogAI
    },
    computed: {
        // 根据锚点动态返回对应的组件
        currentComponent() {
            const hash = this.$route.hash.replace('#', '');
            switch (hash) {
                case 'status':
                    return SysCogStatus;
                case 'upload':
                    return SysCogUpload;
                case 'security':
                    return SysCogSecurity;
                case 'page':
                    return SysCogPage;
                case 'others':
                    return SysCogOthers;
                case 'ai':
                    return SysCogAI;
                default:
                    return SysCogStatus;
            }
        }
    },
    methods: {
        // Tab 切换统一入口：先询问未保存改动，再真正切换，保证用户取消时旧实例还没被卸载、编辑内容不丢
        async requestTabChange(nextIndex) {
            if (!nextIndex || nextIndex === this.activeIndex) return;
            if (this.tabGuardPending) return; // 已有守卫在等用户确认，忽略连点
            this.tabGuardPending = true;
            try {
                if (!await this.ensureNoUnsavedChanges()) {
                    // 用户选择留在当前 Tab：把锚点恢复回去（当前组件实例未被换掉，未保存内容保住）
                    const hash = `#${this.activeIndex}`;
                    if (this.$route.hash !== hash) this.$router.push({ hash });
                    return;
                }
                this.activeIndex = nextIndex;
            } finally {
                this.tabGuardPending = false;
            }
        },
        // 等当前 Tab 的异步 chunk 落地并挂载：$refs 在异步组件加载完成前只是 loading 占位，需要“加载后再询问”
        async waitCogMounted() {
            const pending = pendingLoads.get(this.activeIndex);
            if (!pending) return;
            ElMessage.info(this.$t('common.loading')); // 仍在加载时给出提示，而不是去调用不存在的成员
            try {
                await pending;
            } catch (e) {
                return; // 加载失败交给异步组件自身的错误分支，这里不再抛错
            }
            await this.$nextTick(); // 等挂载完成、$refs 指向真实实例
        },
        // 未保存改动检查：沿用子组件 unsavedSettings mixin 的 hasUnsavedChanges 语义，异步加载期间做空值保护
        async ensureNoUnsavedChanges() {
            await this.waitCogMounted(); // 加载期间先等组件落地，避免拿到占位组件就去调 hasUnsavedChanges
            const cog = this.$refs.currentCog;
            // 空值保护：chunk 还没落地时 $refs 为空，直接放行（此时不可能有编辑内容）
            if (!cog) return true;
            if (typeof cog.hasUnsavedChanges !== 'boolean') return true; // 仍是 loading 占位组件，无编辑可丢，也不做鸭子类型调用
            if (!cog.hasUnsavedChanges) return true;
            try {
                await ElMessageBox.confirm(
                    this.$t('floatingSave.unsaved'),
                    this.$t('common.info'),
                    {
                        confirmButtonText: this.$t('common.confirm'),
                        cancelButtonText: this.$t('common.cancel'),
                        type: 'warning'
                    }
                );
                return true;
            } catch (e) {
                return false; // 取消/关闭弹窗 = 留在当前 Tab，保住未保存内容
            }
        },
        // 设置默认锚点
        setDefaultHash() {
            const defaultHash = '#status'; // 默认锚点
            window.location.hash = defaultHash;
            this.activeIndex = defaultHash.replace('#', '');
        },
    },
    mounted() {
        // 初始化背景图
        this.initializeBackground('adminBkImg', '.container', false, true);

        // 如果 URL 中没有锚点，则设置默认锚点
        if (!window.location.hash) {
            this.setDefaultHash();
        }
    },
}
</script>
<style scoped>
.container {
    background: var(--admin-container-bg-color);
    min-height: 100vh;
    font-family: 'Arial', sans-serif;
    color: var(--admin-container-color);
    margin: 0;
    padding: 0;
    overflow-x: hidden;
}

.main-container {
  padding: 20px;
  margin-top: 60px;
  transition: margin-left 0.3s ease, width 0.3s ease; /* 添加过渡效果 */
  width: calc(100% - 280px); /* 默认宽度（侧边栏展开时） */
  margin-left: 170px; /* 默认左边距（侧边栏展开时） */
}

.main-container :deep(.first-title) {
  margin-top: 0;
}

.main-container.collapsed {
  width: calc(100% - 150px); /* 折叠时的宽度 */
  margin-left: 80px; /* 折叠时的左边距 */
}

/* 移动端不压缩内容，但让出折叠侧边栏宽度 */
@media (max-width: 768px) {
  .main-container,
  .main-container.collapsed {
    width: auto;
    margin-left: 65px;
    margin-right: 15px;
    margin-top: 0;
    padding: 12px;
    min-height: calc(100vh - 76px);
    box-sizing: border-box;
  }
}
</style>
