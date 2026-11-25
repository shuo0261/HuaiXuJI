import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'
import MarkdownIt from 'markdown-it'
import { formatUpdatedDate } from './theme/utils.js'

const defaultPostsDir = fileURLToPath(new URL('../posts/', import.meta.url))
const defaultPublicDir = fileURLToPath(new URL('../public/', import.meta.url))
const mdParser = new MarkdownIt({ html: true, linkify: false })

/** 校验 YYYY-MM-DD 是否为真实存在的公历日期（防止 2026-02-30 等无效日期）。 */
function isValidCalendarDate(literal) {
  if (typeof literal !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(literal)) return false
  const date = new Date(`${literal}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === literal
}

/**
 * 校验 Frontmatter 的发布日期：兼容 YYYY-MM-DD 字符串、ISO 字符串与 YAML 自动解析的 Date 对象。
 * 若 YAML 原始字面值是 YYYY-MM-DD，会回读原文校验公历合法性，拦截被 js-yaml 静默滚月（如 2 月 30 日）的错误日期。
 */
function isValidPublishDate(value, rawFrontmatter) {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) return false
    const literalMatch = rawFrontmatter.match(/^date[ \t]*:[ \t]*(\d{4}-\d{2}-\d{2})[ \t]*(?:#.*)?\r?$/m)
    return literalMatch ? isValidCalendarDate(literalMatch[1]) : true
  }
  if (typeof value !== 'string') return false
  const text = value.trim()
  if (!text) return false
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return isValidCalendarDate(text)
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/.test(text)) {
    const datePart = text.slice(0, 10)
    return isValidCalendarDate(datePart) && Number.isFinite(new Date(text).getTime())
  }
  return false
}

/** 判断地址是否外部协议或 data URI（校验阶段不发起网络请求）。 */
function isExternalUrl(url) {
  return /^(?:https?:\/\/|\/\/|data:|mailto:|tel:)/i.test(url)
}

/**
 * 将文章中引用的本地资源路径解析到 public 目录下的绝对路径。
 * 兼容站内根路径（/images/...）与相对文章路由 /post/<slug>.html 的写法（../images/...）。
 * 拒绝越出 public 目录的路径穿越。
 */
function resolveLocalAsset(rawSrc, publicDir) {
  const cleaned = String(rawSrc || '').trim().split(/[?#]/)[0]
  if (!cleaned || isExternalUrl(cleaned)) return null
  let decoded
  try {
    decoded = decodeURIComponent(cleaned)
  } catch {
    return { valid: false, reason: `本地资源路径编码无效：${rawSrc}` }
  }
  // 相对路径按发布后的文章路径 /post/<slug>.html 归一化，确保 ../images/... 与站点实际路由一致。
  const normalizedSitePath = decoded.startsWith('/')
    ? path.posix.normalize(decoded)
    : path.posix.normalize(path.posix.join('/post/', decoded))
  if (!normalizedSitePath.startsWith('/')) {
    return { valid: false, reason: `本地资源路径越界：${rawSrc}` }
  }
  const rootDir = path.resolve(publicDir)
  const targetPath = path.resolve(rootDir, normalizedSitePath.slice(1))
  if (!targetPath.startsWith(rootDir + path.sep) && targetPath !== rootDir) {
    return { valid: false, reason: `本地资源路径越界：${rawSrc}` }
  }
  return { valid: true, targetPath }
}

/** 使用 markdown-it 解析正文真实图片 token，自动跳过代码块与行内代码中的示例图片写法。 */
function extractMarkdownImageSrcs(content) {
  const srcs = []
  const walk = (tokens = []) => {
    for (const token of tokens) {
      if (token.type === 'image') {
        const src = token.attrGet('src')
        if (src) srcs.push(src)
      }
      if (token.children?.length) walk(token.children)
    }
  }
  walk(mdParser.parse(content || '', {}))
  return srcs
}

/**
 * 构建前文章校验入口（prepare-build.mjs 与单测共用）。
 * 校验项：文件名格式、slug 合法性与唯一性、必填 title/date 及日期合法性、可选 updated/tags、封面与正文局部资源存在性。
 * 发现任何错误时汇总中文明细并抛出异常，阻断生产构建。
 */
export function validatePosts({ postsDir = defaultPostsDir, publicDir = defaultPublicDir } = {}) {
  if (!fs.existsSync(postsDir)) {
    throw new Error(`[文章校验失败] 文章目录不存在：${postsDir}`)
  }

  const files = fs.readdirSync(postsDir).filter((file) => file.endsWith('.md')).sort()
  const errors = []
  const seenSlugs = new Map()

  for (const file of files) {
    const fileMatch = file.match(/^(\d{4}-\d{2}-\d{2})-([^/]+)\.md$/)
    if (!fileMatch) {
      errors.push(`${file}：文件名必须符合 YYYY-MM-DD-slug.md 规范`)
      continue
    }

    const [, fileDate, slug] = fileMatch
    if (!isValidCalendarDate(fileDate)) {
      errors.push(`${file}：文件名前缀日期无效（${fileDate}）`)
    }

    if (!/^[\p{L}\p{N}_-]+$/u.test(slug)) {
      errors.push(`${file}：slug 仅允许字母、数字、中文、下划线与连字符（当前：${slug}）`)
    } else {
      const slugKey = slug.normalize('NFC').toLowerCase()
      if (seenSlugs.has(slugKey)) {
        errors.push(`${file}：slug「${slug}」与 ${seenSlugs.get(slugKey)} 重复`)
      } else {
        seenSlugs.set(slugKey, file)
      }
    }

    const fullPath = path.join(postsDir, file)
    let parsed
    try {
      // 传空选项绕过 gray-matter 缓存，确保拿到原始 frontmatter 文本用于严格日期校验。
      parsed = matter(fs.readFileSync(fullPath, 'utf8'), {})
    } catch (error) {
      errors.push(`${file}：Frontmatter YAML 解析失败（${error.message}）`)
      continue
    }

    const { data, content, matter: rawFrontmatter } = parsed
    if (typeof data.title !== 'string' || !data.title.trim()) {
      errors.push(`${file}：缺少必填字段 title（非空字符串）`)
    }
    if (data.date === undefined || data.date === null || data.date === '') {
      errors.push(`${file}：缺少必填字段 date`)
    } else if (!isValidPublishDate(data.date, rawFrontmatter)) {
      errors.push(`${file}：发布日期 date 格式无效或不是合法公历日期`)
    }

    if (data.updated !== undefined && data.updated !== null && data.updated !== '') {
      if (!formatUpdatedDate(data.updated, rawFrontmatter)) {
        errors.push(`${file}：更新时间 updated 必须为合法的 YYYY-MM-DD 公历日期`)
      }
    }

    if (data.tags !== undefined && data.tags !== null) {
      if (!Array.isArray(data.tags) || data.tags.some((tag) => typeof tag !== 'string' || !tag.trim())) {
        errors.push(`${file}：tags 必须为非空字符串数组`)
      }
    }

    if (data.cover !== undefined && data.cover !== null && data.cover !== '') {
      if (typeof data.cover !== 'string') {
        errors.push(`${file}：cover 必须为字符串路径或 URL`)
      } else {
        const resolved = resolveLocalAsset(data.cover, publicDir)
        if (resolved) {
          if (!resolved.valid) errors.push(`${file}：封面 ${resolved.reason}`)
          else if (!fs.existsSync(resolved.targetPath) || !fs.statSync(resolved.targetPath).isFile()) {
            errors.push(`${file}：封面本地图片不存在（${data.cover}）`)
          }
        }
      }
    }

    for (const imgSrc of extractMarkdownImageSrcs(content)) {
      const resolved = resolveLocalAsset(imgSrc, publicDir)
      if (!resolved) continue
      if (!resolved.valid) {
        errors.push(`${file}：正文图片 ${resolved.reason}`)
      } else if (!fs.existsSync(resolved.targetPath) || !fs.statSync(resolved.targetPath).isFile()) {
        errors.push(`${file}：正文引用的本地图片不存在（${imgSrc}）`)
      }
    }
  }

  if (errors.length) {
    throw new Error(`[文章校验失败] 共发现 ${errors.length} 处问题：\n- ${errors.join('\n- ')}`)
  }
  return { count: files.length }
}
