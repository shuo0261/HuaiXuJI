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

/**
 * 轻量读取本地图片文件头的像素尺寸（仅读二进制头部，不引入重型图像解码库）。
 * 支持 WebP（VP8X / VP8L / VP8）、PNG 与 JPEG；无法识别时返回 null，前端自动使用 CSS 默认尺寸兜底。
 */
export function readImageDimensions(filePath) {
  try {
    const fd = fs.openSync(filePath, 'r')
    try {
      const head = Buffer.alloc(64)
      const bytesRead = fs.readSync(fd, head, 0, head.length, 0)
      if (bytesRead < 24) return null

      // PNG：IHDR 固定位于偏移 16..23
      if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) {
        const width = head.readUInt32BE(16)
        const height = head.readUInt32BE(20)
        return width > 0 && height > 0 ? { width, height, ratio: Number((width / height).toFixed(4)) } : null
      }

      // WebP：RIFF....WEBP 后的 VP8X / VP8L / VP8 块
      if (head.toString('ascii', 0, 4) === 'RIFF' && head.toString('ascii', 8, 12) === 'WEBP') {
        const chunk = head.toString('ascii', 12, 16)
        let width = 0
        let height = 0
        if (chunk === 'VP8X' && bytesRead >= 30) {
          width = 1 + (head[24] | (head[25] << 8) | (head[26] << 16))
          height = 1 + (head[27] | (head[28] << 8) | (head[29] << 16))
        } else if (chunk === 'VP8L' && bytesRead >= 25) {
          const bits = head.readUInt32LE(21)
          width = (bits & 0x3fff) + 1
          height = ((bits >> 14) & 0x3fff) + 1
        } else if (chunk === 'VP8 ' && bytesRead >= 30) {
          width = head.readUInt16LE(26) & 0x3fff
          height = head.readUInt16LE(28) & 0x3fff
        }
        return width > 0 && height > 0 ? { width, height, ratio: Number((width / height).toFixed(4)) } : null
      }

      // JPEG：顺次扫描 SOF0/SOF2 帧头
      if (head[0] === 0xff && head[1] === 0xd8) {
        const full = fs.readFileSync(filePath)
        let offset = 2
        while (offset + 8 < full.length) {
          if (full[offset] !== 0xff) break
          const marker = full[offset + 1]
          if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
            const height = full.readUInt16BE(offset + 5)
            const width = full.readUInt16BE(offset + 7)
            return width > 0 && height > 0 ? { width, height, ratio: Number((width / height).toFixed(4)) } : null
          }
          const len = full.readUInt16BE(offset + 2)
          if (len < 2) break
          offset += 2 + len
        }
      }
      return null
    } finally {
      fs.closeSync(fd)
    }
  } catch {
    return null
  }
}

/**
 * 构建期收集背景池与立绘池的像素宽高与文件字节数元数据（支持 WebP/PNG/JPEG）。
 * 供前端按屏幕档位（大屏/中屏/小屏）综合分辨率、长宽比与体积筛选合适候选项，并在选中立绘后归一化视觉体量。
 */
export function collectImageMetadata(
  imagePaths,
  topDirectory = imagesDirectory,
  subDirectory = portraitsDirectory
) {
  const meta = {}
  for (const urlPath of imagePaths) {
    let decoded = urlPath
    try {
      decoded = decodeURIComponent(urlPath)
    } catch {
      decoded = urlPath
    }
    const isSubdir = decoded.startsWith('/img/portraits/')
    const fileName = decoded.replace(/^\/img\/(?:portraits\/)?/, '')
    if (!fileName || fileName.includes('/') || fileName.includes('\\')) continue
    const diskPath = path.join(isSubdir ? subDirectory : topDirectory, fileName)
    const dims = readImageDimensions(diskPath)
    if (!dims) continue
    // 记录实际文件字节数，方便小屏档位在同分辨率下继续避开偏重素材（读取异常时省略该字段，保持向后兼容）。
    let bytes = 0
    try {
      bytes = fs.statSync(diskPath).size
    } catch {
      bytes = 0
    }
    meta[urlPath] = bytes > 0 ? { ...dims, bytes } : dims
  }
  return meta
}

/** 保持既有导出名兼容：默认收集立绘池元数据。 */
export function collectPortraitMetadata(
  portraitPaths = collectPortraitPaths(),
  topDirectory = imagesDirectory,
  subDirectory = portraitsDirectory
) {
  return collectImageMetadata(portraitPaths, topDirectory, subDirectory)
}

/** 将构建清单作为一个极小的虚拟模块交给 Layout，不额外请求清单或预加载整个图片池。 */
export function backgroundImagesPlugin() {
  const paths = collectBackgroundPaths()
  const portraitPaths = collectPortraitPaths()
  const portraitMeta = collectImageMetadata(portraitPaths)
  const backgroundMeta = collectImageMetadata(paths)
  const moduleId = 'virtual:background-images'
  const resolvedId = `\0${moduleId}`
  return {
    name: 'huaixu-background-images',
    resolveId(id) {
      if (id === moduleId) return resolvedId
    },
    load(id) {
      if (id === resolvedId) {
        return [
          `export const portraitImages = ${JSON.stringify(portraitPaths)}`,
          `export const portraitMeta = ${JSON.stringify(portraitMeta)}`,
          `export const backgroundMeta = ${JSON.stringify(backgroundMeta)}`,
          `export default ${JSON.stringify(paths)}`,
        ].join('\n')
      }
    },
  }
}
