/**
 * 非阻塞延迟加载 Maple Mono NF CN 扩展字库与 Nerd Font 样式声明，以及侧栏诗句字形静默预热。
 * 调用方：
 * - Layout.vue onMounted：空闲期调度注入扩展字体样式表（SSR 不接触 DOM，避免 hydration 不一致）；
 * - Header.vue 侧栏诗句选句阶段：按当前待展示单句提前静默预热对应分包，减少逐字打字遇到生僻字/非常用字时的 FOUT 闪烁。
 * 为什么这样做：扩展汉字与 Nerd Font 36 段 unicode-range 规则约 82 KB，拆出后可显著减小首屏阻塞 CSS；
 * 常规诗句仅触发当前句命中的常用分包预热，只有真正含扩展生僻字的诗句才提前注入扩展样式，首屏零额外负担。
 */
export const EXTENDED_FONTS_HREF = '/fonts/maple-mono-nf-cn/maple-mono-nf-cn-extended.css'

const LINK_ATTR = 'data-maple-extended-fonts'
const DEFAULT_POEM_FONT_SPEC = '400 12px "Maple Mono NF CN"'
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

/**
 * 针对即将展示的单条侧栏诗句静默预热所需字形分包（非阻塞、失败静默降级）。
 * - 常规句（needsExtended 为 false）：不提前注入扩展样式，仅用原生 document.fonts.load 预热当前句命中的 cjk-common 分包；
 * - 含生僻字句（needsExtended 为 true）：立即幂等注入扩展样式表，并在样式表就绪后触发 document.fonts.load 预热对应扩展分包。
 */
export function preloadPoemFontGlyphs(
  text,
  {
    extendedFontsHref = '',
    needsExtended = false,
    fontSpec = DEFAULT_POEM_FONT_SPEC,
    doc = typeof document !== 'undefined' ? document : null,
  } = {}
) {
  const uniqueText = [...new Set(Array.from(String(text || '')))].join('')
  if (!uniqueText || !doc) return false

  const triggerFontLoad = () => {
    if (typeof doc.fonts?.load !== 'function') return
    try {
      Promise.resolve(doc.fonts.load(fontSpec, uniqueText)).catch(() => {})
    } catch {
      // 忽略异常环境下的字体预热错误，保证侧栏打字主流程不受影响。
    }
  }

  if (needsExtended && extendedFontsHref) {
    const link = ensureExtendedFontsLoaded(extendedFontsHref, doc)
    // 若扩展样式表刚刚插入且尚未解析完毕，待 onload 后再补一次 fonts.load 以覆盖新注册的扩展 @font-face。
    if (link && !link.sheet && typeof link.addEventListener === 'function') {
      link.addEventListener('load', triggerFontLoad, { once: true })
    }
  }

  triggerFontLoad()
  return true
}

/** 仅用于单元测试重置模块级状态。 */
export function resetExtendedFontsState() {
  injectedHref = ''
}
