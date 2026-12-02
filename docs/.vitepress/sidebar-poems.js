import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DEFAULT_SIDEBAR_POEM, parseSidebarPoemsText } from './theme/poem-typewriter.js'

const defaultPoemsFile = fileURLToPath(new URL('../public/sidebar-poems.txt', import.meta.url))
const defaultPrimaryFontCss = fileURLToPath(new URL('./theme/assets/maple-mono-nf-cn.css', import.meta.url))

/**
 * 解析 CSS 字体文件中指定字重的全部 unicode-range 码点集合（供构建期比对诗句生僻字使用）。
 * 调用方：collectExtendedPoemChars（构建期，不进入客户端包体）。
 */
function parsePrimaryFontCodepoints(cssText, targetWeight = '400') {
  const codepoints = new Set()
  const faceRe = /@font-face\s*\{([^}]*)\}/g
  let match
  while ((match = faceRe.exec(cssText)) !== null) {
    const body = match[1]
    const weight = (body.match(/font-weight:\s*(\d+)/) || [])[1] || '400'
    if (weight !== targetWeight) continue
    const rangeMatch = body.match(/unicode-range:\s*([^;]+);/)
    if (!rangeMatch) continue
    for (const part of rangeMatch[1].split(',')) {
      const token = part.trim()
      const range = token.match(/^U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$/)
      if (!range) continue
      const start = parseInt(range[1], 16)
      const end = range[2] ? parseInt(range[2], 16) : start
      for (let cp = start; cp <= end; cp++) codepoints.add(cp)
    }
  }
  return codepoints
}

/**
 * 构建期扫描诗句池中未落在首屏字体样式（maple-mono-nf-cn.css）覆盖范围内的生僻字符。
 * 为什么这样做：仅将实际出现在诗句中的极少量扩展字（当前仅 6 字）注入客户端虚拟模块，
 * 避免向浏览器打包 6763 字常用字表，同时让侧栏在抽中含生僻字诗句时能提前精准预热扩展分包。
 */
export function collectExtendedPoemChars(poems, primaryCssPath = defaultPrimaryFontCss) {
  if (!Array.isArray(poems) || !poems.length) return ''
  try {
    if (!fs.existsSync(primaryCssPath)) return ''
    const primaryCodepoints = parsePrimaryFontCodepoints(fs.readFileSync(primaryCssPath, 'utf8'), '400')
    if (!primaryCodepoints.size) return ''
    const rareChars = new Set()
    for (const entry of poems) {
      if (!Array.isArray(entry)) continue
      for (const line of entry) {
        for (const ch of Array.from(String(line || ''))) {
          if (!primaryCodepoints.has(ch.codePointAt(0))) {
            rareChars.add(ch)
          }
        }
      }
    }
    return [...rareChars].join('')
  } catch {
    return ''
  }
}

/**
 * 构建期读取站主维护的侧栏诗句/语录纯文本文件（docs/public/sidebar-poems.txt）。
 * 该文件同时会随静态构建原样输出为 dist/sidebar-poems.txt，供客户端运行期热拉取；
 * 文件缺失、读取异常、全为空行/注释或解析结果为空时，稳妥回退至默认诗句，避免侧栏出现空白。
 */
export function loadSidebarPoems(filePath = defaultPoemsFile, fallbackPoem = DEFAULT_SIDEBAR_POEM) {
  const fallback =
    Array.isArray(fallbackPoem) && fallbackPoem.length
      ? fallbackPoem.map((line) => String(line || '').trim()).filter(Boolean)
      : [...DEFAULT_SIDEBAR_POEM]
  const safeFallback = fallback.length ? fallback : [...DEFAULT_SIDEBAR_POEM]

  try {
    if (!fs.existsSync(filePath)) return [safeFallback]
    const raw = fs.readFileSync(filePath, 'utf8')
    const parsed = parseSidebarPoemsText(raw)
    return parsed.length ? parsed : [safeFallback]
  } catch {
    return [safeFallback]
  }
}

/**
 * VitePress 虚拟模块插件：向客户端注入 virtual:sidebar-poems（静态数组 + 极小扩展生僻字集合，零运行时 HTTP 请求）。
 * 开发模式下监听 docs/sidebar-poems.txt 变更自动热更新，方便站主边改边看。
 */
export function sidebarPoemsPlugin(filePath = defaultPoemsFile, primaryCssPath = defaultPrimaryFontCss) {
  const moduleId = 'virtual:sidebar-poems'
  const resolvedId = `\0${moduleId}`
  const normalizedTarget = filePath.replace(/\\/g, '/')

  return {
    name: 'huaixu-sidebar-poems',
    resolveId(id) {
      if (id === moduleId) return resolvedId
    },
    load(id) {
      if (id === resolvedId) {
        const poems = loadSidebarPoems(filePath)
        const extendedChars = collectExtendedPoemChars(poems, primaryCssPath)
        return `export const extendedPoemChars = ${JSON.stringify(extendedChars)}\nexport default ${JSON.stringify(poems)}`
      }
    },
    handleHotUpdate(ctx) {
      if (ctx.file.replace(/\\/g, '/') === normalizedTarget) {
        const mod = ctx.server.moduleGraph.getModuleById(resolvedId)
        return mod ? [mod] : undefined
      }
    },
  }
}
