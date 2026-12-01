/**
 * Element Plus 按需安装：替代 app.use(ElementPlus) 全量注册。
 *
 * 全量注册的 install 实际提供这些全局能力（见 node_modules/element-plus/es/make-installer.mjs
 * 与各组件 index.mjs）：
 *   $message / $msgbox / $messageBox / $alert / $confirm / $prompt / $notify / $loading
 *   v-loading 指令（以及 click-outside 等内部指令）
 *
 * 本项目实际使用：$message、$confirm、$loading、v-loading。
 * 若将来要用 $msgbox/$alert/$prompt/$notify，必须在此补齐，否则调用处会抛
 * "xxx is not a function"（历史上 $message、$confirm 各漏过一次）。
 * test/elementPlusCompat.test.js 会断言已挂载的方法，防止再次遗漏。
 * 样式由 main.js 引入，保持本文件为纯 JS 便于单测。
 */
import { ElMessage, ElMessageBox, ElLoading } from 'element-plus';

export default {
    install(app) {
        app.config.globalProperties.$message = ElMessage;
        app.config.globalProperties.$confirm = ElMessageBox.confirm;
        app.config.globalProperties.$loading = ElLoading.service;
        app.directive('loading', ElLoading.directive);
    },
};
