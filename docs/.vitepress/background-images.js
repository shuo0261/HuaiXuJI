import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const MAX_BACKGROUND_BYTES = 3_000_000
const imagesDirectory = fileURLToPath(new URL('../public/img/', import.meta.url))
const portraitsDirectory = fileURLToPath(new URL('../public/img/portraits/', import.meta.url))
const supportedExtension = /\.(jpe?g|png|webp|avif)$/i
// 约定立绘识别规则：放在 /img/portraits/ 下，或文件名包含 portrait / stand / 立绘（不区分大小写）。
const portraitKeyword = /(?:^|[-_\s.])(portrait|stand)(?:[-_\s.]|$)|立绘/i

/**
 * 判断图片路径是否按“角色立绘水印模式”渲染（由构建期与 Layout 选图阶段共用）。
 * 立绘模式使用 contain 完整保留人物轮廓，配合正片叠底自然融入暖米纸纹。
 */
export function isPortraitBackgroundPath(imagePath) {
  if (typeof imagePath !== 'string' || !imagePath) return false
  let decoded = imagePath
  try {
    decoded = decodeURIComponent(imagePath)
  } catch {
    decoded = imagePath
  }
  if (decoded.startsWith('/img/portraits/')) return true
  const fileName = decoded.split('/').pop() || ''
  const baseName = fileName.replace(supportedExtension, '')
  return portraitKeyword.test(baseName)
}

/**
 * VitePress 配置在启动开发服务和生产构建时调用；只扫描图片池顶层的普通文件。
 * 产出的虚拟模块供 Layout.vue 在桌面宽屏下渲染右侧淡雅半透明氛围层（#bg::before），
 * 移动端与窄屏保持纯净纸纹不加载图片；清单只保存访问路径，超大图片只提示并跳过，绝不改写或压缩用户原图。
 */
export function collectBackgroundPaths(directory = imagesDirectory, warn = console.warn, urlPrefix = '/img/') {
  if (!fs.existsSync(directory)) return []
  const paths = []
  const oversized = []
  const entries = fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (!entry.isFile() || !supportedExtension.test(entry.name)) continue
    if (fs.statSync(path.join(directory, entry.name)).size > MAX_BACKGROUND_BYTES) {
      oversized.push(entry.name)
      continue
    }
    paths.push(`${urlPrefix}${encodeURIComponent(entry.name)}`)
  }
  if (oversized.length) {
    warn(`[背景] 跳过 ${oversized.length} 张超过 3 MB 的图片：${oversized.slice(0, 3).join('、')}${oversized.length > 3 ? '…' : ''}`)
  }
  return paths
}

/**
 * 收集角色立绘池：优先读取 docs/public/img/portraits/，并合并顶层命名命中立绘约定的文件。
 * 当立绘池非空时，Layout 会优先展示右侧角色立绘水印；为空时平滑回退到顶层普通背景池。
 */
export function collectPortraitPaths(
  topDirectory = imagesDirectory,
  subDirectory = portraitsDirectory,
  warn = console.warn
) {
  const fromSubdir = collectBackgroundPaths(subDirectory, warn, '/img/portraits/')
  const fromTop = collectBackgroundPaths(topDirectory, () => {}, '/img/').filter(isPortraitBackgroundPath)
  return [...new Set([...fromSubdir, ...fromTop])]
}

/** 将构建清单作为一个极小的虚拟模块交给 Layout，不额外请求清单或预加载整个图片池。 */
export function backgroundImagesPlugin() {
  const paths = collectBackgroundPaths()
  const portraitPaths = collectPortraitPaths()
  const moduleId = 'virtual:background-images'
  const resolvedId = `\0${moduleId}`
  return {
    name: 'huaixu-background-images',
    resolveId(id) {
      if (id === moduleId) return resolvedId
    },
    load(id) {
      if (id === resolvedId) {
        return `export const portraitImages = ${JSON.stringify(portraitPaths)}\nexport default ${JSON.stringify(paths)}`
      }
    },
  }
}
