const { defineConfig } = require('@vue/cli-service');
const AutoImport = require('unplugin-auto-import/webpack').default
const Components = require('unplugin-vue-components/webpack').default
const { ElementPlusResolver } = require('unplugin-vue-components/resolvers');
const CompressionPlugin = require("compression-webpack-plugin")
const path = require('path');

module.exports = defineConfig({
  // 生产不产出 sourcemap：省掉整包 .map 体积与误公开源码的风险，dist 里也不再有 .map 被压缩插件二次处理。
  productionSourceMap: false,
  chainWebpack: config => {
    // 首屏资源独立输出内容哈希，不依赖主应用的运行时和样式加载器。
    const entryDirectory = path.resolve(__dirname, 'src/entry');
    config.module.rule('js').exclude.add(entryDirectory);
    config.module.rule('css').exclude.add(entryDirectory);
    config.module.rule('entry-loader-assets')
      .test(/entry-loader\.(css|js)$/)
      .include.add(entryDirectory).end()
      .type('asset/resource')
      .set('generator', { filename: 'entry/[name].[contenthash:8][ext]' });
    // 字体必须独立成文件：内联成 base64 会撑大入口 HTML，也无法被 gzip/单独缓存
    config.module.rule('fonts')
      .set('type', 'asset/resource')
      .set('generator', { filename: 'fonts/[name].[contenthash:8][ext]' });
    config.plugin('html').tap(options => {
      // 显式输出入口脚本，避免 CDN 延迟执行打乱主题、加载动画与应用的启动顺序。
      options[0].inject = false;
      options[0].entryConfigUrl = process.env.NODE_ENV === 'production' ? '/api/userConfig' : '/api/api/userConfig';
      return options;
    });
  },
  configureWebpack: {
    // 分包：把 vue/element/媒体库拆成可长期缓存的独立 chunk，避免每次业务改动让首屏大包整体失效。
    optimization: {
      // 运行时单独成块：业务 chunk 的 hash 不随模块 ID 变化而抖动，配合下面的分包才能吃到长缓存。
      runtimeChunk: 'single',
      splitChunks: {
        cacheGroups: {
          // vue 全家桶单独成包：版本最稳定，缓存命中率最高。
          chunkVue: {
            name: 'chunk-vue',
            test: /[\\/]node_modules[\\/](@?vue|vue-router|vuex|vue-i18n|@intlify)[\\/]/,
            priority: 30,
            chunks: 'initial',
          },
          // element-plus 单独成包：main.js 全量注册使其必然进首屏，隔离后可独立缓存、不随业务代码失效。
          chunkElement: {
            name: 'chunk-element',
            test: /[\\/]node_modules[\\/](element-plus|@element-plus|dayjs|lodash-es|async-validator|@floating-ui)[\\/]/,
            priority: 20,
            chunks: 'initial',
          },
          // 图表/播放器/压缩等重型库只在异步路由里用，抽成 async 包避免拖累首屏。
          // 注意：不要为 plyr/chart.js/jszip 建共享异步组。
          // 共享组会被 webpack 当作“多个异步入口的公共依赖”而提前预取，
          // 导致首屏在关键资源之后仍去下载媒体库，挤压 FCP。保持默认按需切分即可。
          // 兜底：其余三方依赖仍走 initial 的 vendors 包。
          chunkVendors: {
            name: 'chunk-vendors',
            test: /[\\/]node_modules[\\/]/,
            priority: -10,
            chunks: 'initial',
          },
        },
      },
    },
    // 构建预算守卫：超出阈值只告警不阻断，用于及时发现首屏包体回退。
    performance: {
      hints: 'warning',
      maxEntrypointSize: 1024000,
      maxAssetSize: 600000,
    },
    plugins: [
      // 只压缩真实文本产物：不再给 .map/.ttf 等生成无意义的 .gz。
      new CompressionPlugin({
        test: /\.(js|css|html|svg)$/i,
        threshold: 10240,
        minRatio: 0.8,
      }),
      AutoImport({
        resolvers: [ElementPlusResolver()],
      }),
      Components({
        resolvers: [ElementPlusResolver()],
      }),
    ],
  },
  devServer: {
    port: 3000,
    proxy: {
      '/api': {
        target: process.env.VUE_APP_BACKEND_URL,
        changeOrigin: true,
        pathRewrite: {
          '^/api': '',
        },
      },
    },
  },
  // 收窄 transpileDependencies 会让依赖不再降级编译，有旧浏览器风险，本次保持 true 不动。
  transpileDependencies: true,
});
