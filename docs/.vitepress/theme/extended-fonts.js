/**
 * 非阻塞延迟加载 Maple Mono NF CN 扩展字库与 Nerd Font 样式声明。
 * 调用方：Layout.vue onMounted（仅客户端阶段执行，SSR 不接触 DOM，避免 hydration 不一致）。
 * 为什么这样做：扩展汉字与 Nerd Font 36 段 unicode-range 规则约 82 KB，拆出后可显著减小首屏阻塞 CSS；
 * 空闲期以独立 <link rel="stylesheet"> 注入，带幂等标识防止重复请求，且仅在页面出现对应生僻字/图符时下载 woff2。
 */
const LINK_ATTR = 'data-maple-extended-fonts'
let injectedHref = ''

/** 立即幂等注入扩展字体 stylesheet link；无 DOM 环境或已注入时安全跳过。 */
export function ensureExtendedFontsLoaded(href, doc = typeof document !== 'undefined' ? document : null) {
  if (!href || !doc?.head) return null
  const existing = doc.head.querySelector(`link[${LINK_ATTR}]`)
  if (existing) {
    injectedHref = existing.getAttribute('href') || href
    return existing
  }
  if (injectedHref === href && typeof document !== 'undefined' && doc === document) return null
  const link = doc.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  link.setAttribute(LINK_ATTR, '1')
  doc.head.appendChild(link)
  injectedHref = href
  return link
}

/** 在浏览器空闲阶段触发扩展字体样式注入，避开首屏关键渲染与主脚本抢占带宽；返回取消函数。 */
export function scheduleExtendedFontsLoad(href, doc = typeof document !== 'undefined' ? document : null) {
  if (!href || !doc?.head) return () => {}
  if (doc.head.querySelector(`link[${LINK_ATTR}]`)) return () => {}

  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(() => ensureExtendedFontsLoaded(href, doc), { timeout: 1500 })
    return () => window.cancelIdleCallback(id)
  }
  const timer = setTimeout(() => ensureExtendedFontsLoaded(href, doc), 200)
  return () => clearTimeout(timer)
}

/** 仅用于单元测试重置模块级状态。 */
export function resetExtendedFontsState() {
  injectedHref = ''
}
