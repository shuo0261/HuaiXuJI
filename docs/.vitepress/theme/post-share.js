/**
 * 文章分享纯工具模块（PostShare 组件与单元测试共用）。
 * 负责分享链接规范化、同源图片判断与 Canvas 2D 中英文混排折行计算，不依赖外部库。
 */

/** 规范化 HTTP(S) origin，拒绝无效协议或本地 file://。 */
function normalizeHttpOrigin(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return ''
  try {
    const parsed = new URL(raw.trim())
    if (!['http:', 'https:'].includes(parsed.protocol)) return ''
    return parsed.origin
  } catch {
    return ''
  }
}

/**
 * 生成文章分享链接：
 * 1. 优先使用 site.js 中已配置的正式域名 siteUrl（如 https://demo-blog.example.org）；
 * 2. 否则兼容浏览器当前真实访问 origin（便于线上或预览环境即开即用）；
 * 3. 若均不可用则回退为根相对路径 /post/<slug>.html。
 */
export function resolveShareUrl({ slug, siteUrl = '', currentOrigin = '' } = {}) {
  const safeSlug = String(slug || '').trim()
  const pagePath = safeSlug ? `/post/${safeSlug}.html` : '/'
  const origin = normalizeHttpOrigin(siteUrl) || normalizeHttpOrigin(currentOrigin)
  return origin ? `${origin}${pagePath}` : pagePath
}

/** 提取分享卡片底部的简洁域名展示文案（例如 demo-blog.example.org）；相对路径时返回空串。 */
export function extractShareOriginLabel(shareUrl) {
  try {
    const parsed = new URL(shareUrl)
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.host : ''
  } catch {
    return ''
  }
}

/** 判断图片地址是否与当前页面同源（本地 / 路径始终同源，可直接安全绘入 Canvas）。 */
export function isSameOriginAsset(src, currentOrigin = '') {
  const text = String(src || '').trim()
  if (!text) return false
  if (text.startsWith('/') && !text.startsWith('//')) return true
  if (text.startsWith('data:')) return true
  const origin = normalizeHttpOrigin(currentOrigin)
  if (!origin) return false
  try {
    return new URL(text, origin).origin === origin
  } catch {
    return false
  }
}

/**
 * 按最大像素宽度对中英文混合文本折行，超出 maxLines 时在末行追加省略号。
 * 由 Canvas 绘制阶段传入 ctx.measureText(s).width 调用，同时便于 Node 单元测试。
 */
export function wrapTextLines(text, maxWidth, measureWidth, maxLines = 2) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim()
  if (!cleaned || maxWidth <= 0 || maxLines <= 0) return []

  const chars = Array.from(cleaned)
  const lines = []
  let current = ''

  for (let i = 0; i < chars.length; i++) {
    const next = current + chars[i]
    if (measureWidth(next) <= maxWidth || !current) {
      current = next
      continue
    }
    if (lines.length + 1 >= maxLines) {
      let truncated = current
      while (truncated.length > 1 && measureWidth(`${truncated}…`) > maxWidth) {
        truncated = truncated.slice(0, -1)
      }
      lines.push(`${truncated}…`)
      return lines
    }
    lines.push(current)
    current = chars[i].trim() ? chars[i] : ''
  }

  if (current) lines.push(current)
  return lines.slice(0, maxLines)
}
