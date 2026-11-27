/**
 * 友链页“本站信息”名片数据构建与安全复制工具（由 Friend.vue 与单元测试共用）。
 *
 * 职责：
 * 1. 基于 site.js / config.js 与客户端当前 origin 组装本站互换友链信息，未确认域名时不伪造地址；
 * 2. 格式化简洁易读的纯文本复制内容（跳过空字段）；
 * 3. 提供 Clipboard API + textarea execCommand 回退复制，屏蔽无权限或非安全上下文异常。
 */

function normalizeHttpOrigin(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return ''
  try {
    const parsed = new URL(raw.trim())
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.origin : ''
  } catch {
    return ''
  }
}

/** 将站内相对资源路径解析为完整地址（若已知正式域名或当前访问 origin），否则保留相对路径。 */
function resolveAssetUrl(assetPath, origin) {
  const raw = String(assetPath || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw
  if (raw.startsWith('/') && !raw.startsWith('//') && origin) {
    return `${origin}${raw}`
  }
  return raw
}

/**
 * 组装友链页“本站信息”名片结构：
 * - 域名优先取 site.js 配置的正式域名，其次在浏览器端回退当前访问 origin，SSR 留空不输出虚假网址；
 * - 头像优先取显式配置的 aboutOpts.avatar，未配置时复用本地 defaultShareImage（如 /assets/apple-touch-icon.png）。
 */
export function buildSiteFriendCard({
  title = '',
  subtitle = '',
  siteUrl = '',
  avatar = '',
  defaultAvatar = '/assets/apple-touch-icon.png',
  currentOrigin = '',
} = {}) {
  const name = String(title || '').trim()
  const description = String(subtitle || '').trim()
  const origin = normalizeHttpOrigin(siteUrl) || normalizeHttpOrigin(currentOrigin)
  const avatarUrl = resolveAssetUrl(avatar || defaultAvatar, origin)

  const fields = []
  if (name) fields.push({ key: 'name', label: '名称', value: name })
  if (description) fields.push({ key: 'description', label: '简介', value: description })
  if (origin) fields.push({ key: 'url', label: '链接', value: origin, isLink: true })
  if (avatarUrl) fields.push({ key: 'avatar', label: '头像', value: avatarUrl, isLink: /^https?:\/\//i.test(avatarUrl) })
  // 页面名片仅保留简洁展示项（名称与简介），链接与头像不在界面单独罗列，由一键复制一并带入剪贴板。
  const displayFields = fields.filter((item) => item.key !== 'url' && item.key !== 'avatar')

  return {
    name,
    description,
    url: origin,
    avatar: avatarUrl,
    fields,
    displayFields,
  }
}

/** 生成“一键复制本站信息”的规范多行纯文本。 */
export function formatSiteFriendCopyText(card) {
  const fields = Array.isArray(card?.fields) ? card.fields : []
  return fields
    .filter((item) => item?.label && item?.value)
    .map((item) => `${item.label}：${item.value}`)
    .join('\n')
}

/**
 * 复制文本到剪贴板：优先使用现代 navigator.clipboard.writeText，
 * 不可用或被拒时自动回退至隐藏 textarea + document.execCommand('copy')，始终返回布尔结果而不抛未捕获异常。
 */
export async function copyTextSafely(text, nav = typeof navigator !== 'undefined' ? navigator : null, doc = typeof document !== 'undefined' ? document : null) {
  const content = String(text || '')
  if (!content) return false
  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(content)
      return true
    } catch {
      // 权限受限或非安全上下文时继续尝试传统回退。
    }
  }
  if (!doc?.createElement || !doc?.body || typeof doc.execCommand !== 'function') {
    return false
  }
  const textarea = doc.createElement('textarea')
  textarea.value = content
  textarea.setAttribute?.('readonly', '')
  if (textarea.style) {
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
  }
  doc.body.appendChild(textarea)
  try {
    textarea.select?.()
    return Boolean(doc.execCommand('copy'))
  } catch {
    return false
  } finally {
    textarea.remove?.()
  }
}
