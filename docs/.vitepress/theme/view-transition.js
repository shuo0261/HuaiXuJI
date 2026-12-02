/**
 * 视图路由映射与异步组件缓存/预加载核心逻辑（纯 JS，可直接在 Node 单测运行）。
 *
 * 谁调用这里：
 * - view-loader.js 组装真实 .vue 视图加载器后，供 Layout.vue（换页防白屏）与 RouterLink.vue（悬停/按下预加载）共用。
 *
 * 为什么这么处理：
 * - 非首页视图（Post/Search/Archive 等）均通过 defineAsyncComponent 拆包以保持首屏轻量；
 * - 若直接把未解析的异步组件交给 <component :is>，首次点击时旧视图会立刻卸载，主内容区在分包下载期间出现约 0.5–1.5 秒空白；
 * - 此处提供去重加载与已解析组件缓存，让 Layout 在目标分包就绪前保留上一页画面，并允许 RouterLink 在用户悬停/按下时提前拉取分包。
 */

const EXACT_VIEW_MAP = {
  '/archive': 'archive',
  '/category': 'category',
  '/tag': 'tag',
  '/friend': 'friend',
  '/about': 'about',
  '/search': 'search',
}

/**
 * 归一化站内路径：去掉 query/hash、.html 后缀与尾部斜杠，便于路由分发与预加载共用同一规则。
 */
export function normalizeViewPath(path) {
  const cleaned = String(path || '')
    .replace(/[?#].*$/, '')
    .replace(/\.html$/, '')
    .replace(/\/+$/, '')
  return cleaned || '/'
}

/**
 * 根据 VitePress route.path 与 isNotFound 标记映射目标视图标识。
 */
export function resolveViewName(path, isNotFound = false) {
  if (isNotFound) return 'notFound'
  try {
    const normalized = normalizeViewPath(path)
    if (/^\/post\//.test(normalized)) return 'post'
    return EXACT_VIEW_MAP[normalized] || 'home'
  } catch {
    return 'home'
  }
}

/**
 * 创建带去重与失败可重试能力的视图加载器实例。
 *
 * @param {Record<string, () => Promise<any>>} loaders 异步视图导入函数映射
 * @param {{ syncViews?: Record<string, any>, defineAsync?: (loader: Function) => any }} [options]
 */
export function createViewLoader(loaders = {}, options = {}) {
  const syncViews = options.syncViews || {}
  const defineAsync = typeof options.defineAsync === 'function' ? options.defineAsync : null

  // 已解析完成的真实组件缓存；Home 等同步视图在初始化时即视为就绪。
  const cache = new Map(Object.entries(syncViews))
  // 正在下载中的分包 Promise 去重表，避免悬停 + 点击重复触发同一 import。
  const pending = new Map()
  // SSR 与首屏水合所需的 defineAsyncComponent 包装器缓存。
  const asyncComponents = new Map()

  for (const [name, loader] of Object.entries(loaders)) {
    if (defineAsync && typeof loader === 'function') {
      asyncComponents.set(name, defineAsync(loader))
    }
  }

  /** 获取 SSR/首次水合使用的视图组件（同步视图直接返回，其余返回 defineAsyncComponent 包装器）。 */
  function getAsyncView(name) {
    if (name in syncViews) return syncViews[name]
    if (asyncComponents.has(name)) return asyncComponents.get(name)
    return syncViews.home || null
  }

  /** 读取已完成解析的视图组件；未命中时返回 null，表示需要异步下载分包。 */
  function getCachedView(name) {
    return cache.has(name) ? cache.get(name) : null
  }

  /**
   * 加载并缓存指定视图组件；并发调用共享同一 Promise，失败后自动清理挂起状态允许重试。
   */
  function loadView(name) {
    if (cache.has(name)) return Promise.resolve(cache.get(name))
    if (pending.has(name)) return pending.get(name)

    const loader = loaders[name]
    if (typeof loader !== 'function') {
      return Promise.resolve(syncViews.home || null)
    }

    let raw
    try {
      raw = loader()
    } catch (err) {
      return Promise.reject(err)
    }

    const task = Promise.resolve(raw)
      .then((mod) => {
        const component = mod && typeof mod === 'object' && 'default' in mod ? mod.default : mod
        if (component) cache.set(name, component)
        return component
      })
      .finally(() => {
        pending.delete(name)
      })

    pending.set(name, task)
    return task
  }

  /**
   * 按目标站内路径静默预加载对应视图分包（由 RouterLink 在悬停/聚焦/按下时触发）。
   * 预加载异常会被安全吞掉，避免弱网悬停产生未捕获 Promise 拒绝。
   */
  function preloadViewByPath(path) {
    const name = resolveViewName(path, false)
    if (cache.has(name)) return null
    return loadView(name).catch(() => null)
  }

  return {
    getAsyncView,
    getCachedView,
    loadView,
    preloadViewByPath,
  }
}
