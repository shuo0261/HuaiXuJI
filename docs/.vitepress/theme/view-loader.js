/**
 * 全站路由视图注册表与按需预加载单例。
 *
 * 谁调用这里：
 * - Layout.vue：SSR/首屏水合阶段获取异步组件包装器，站内切页阶段等待目标视图分包就绪后再切换，避免主内容区短暂空白。
 * - RouterLink.vue：用户在链接上悬停、聚焦或按下时提前拉取目标视图分包，与 VitePress 页面数据并行下载，消除首跳等待。
 *
 * 注意：
 * - 保持各非首页视图为静态字面量 dynamic import，确保 VitePress 生产构建继续独立拆包（Post.*.js 等）且不增大首屏 theme chunk。
 */
import { defineAsyncComponent } from 'vue'
import Home from './views/Home.vue'
import { createViewLoader, resolveViewName } from './view-transition.js'

const viewLoader = createViewLoader(
  {
    post: () => import('./views/Post.vue'),
    archive: () => import('./views/Archive.vue'),
    category: () => import('./views/Category.vue'),
    tag: () => import('./views/Tag.vue'),
    friend: () => import('./views/Friend.vue'),
    about: () => import('./views/About.vue'),
    search: () => import('./views/Search.vue'),
    notFound: () => import('./views/NotFound.vue'),
  },
  {
    syncViews: { home: Home },
    defineAsync: defineAsyncComponent,
  }
)

export { resolveViewName }
export const { getAsyncView, getCachedView, loadView, preloadViewByPath } = viewLoader
