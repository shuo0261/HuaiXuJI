import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DEFAULT_SIDEBAR_POEM, parseSidebarPoemsText } from './theme/poem-typewriter.js'

const defaultPoemsFile = fileURLToPath(new URL('../sidebar-poems.txt', import.meta.url))

/**
 * 构建期读取站主维护的侧栏诗句/语录纯文本文件（docs/sidebar-poems.txt）。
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
 * VitePress 虚拟模块插件：向客户端注入 virtual:sidebar-poems（极小静态数组，零运行时 HTTP 请求）。
 * 开发模式下监听 docs/sidebar-poems.txt 变更自动热更新，方便站主边改边看。
 */
export function sidebarPoemsPlugin(filePath = defaultPoemsFile) {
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
        return `export default ${JSON.stringify(loadSidebarPoems(filePath))}`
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
