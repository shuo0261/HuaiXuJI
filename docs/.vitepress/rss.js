import fs from 'node:fs'
import path from 'node:path'
import { readPostSources } from './post-source.js'
import site, { getSiteUrl } from './site.js'

/**
 * 转义 XML 1.0 特殊字符并剔除非法的控制字符，防止文章标题或摘要破坏 feed.xml 结构。
 */
export function escapeXml(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** 拼接正式地址或保留根相对路径（siteUrl 留空时避免伪造域名）。 */
function resolveFeedLink(pagePath, siteUrl) {
  if (!siteUrl) return pagePath
  return new URL(pagePath, `${siteUrl}/`).href
}

/** 解析有效发布日期；无法解析时返回 null，避免向 RSS 写入 Invalid Date。 */
function parseValidDate(value) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isFinite(date.getTime()) ? date : null
}

/** 提取文章摘要：优先使用 Frontmatter description，缺失时回退正文首段可见文本。 */
function extractDescription(post) {
  const explicit = String(post.data?.description || '').trim()
  if (explicit) return explicit
  const firstLine = String(post.content || '')
    .trim()
    .split('\n')
    .find((line) => line.trim() && !line.trim().startsWith('<'))
  return firstLine ? firstLine.trim() : ''
}

/**
 * 生成标准 RSS 2.0 XML 字符串（由生产构建阶段与单元测试共同调用）。
 * 文章按发布日期倒序输出；支持空文章列表和缺省域名边界场景。
 */
export function buildRssXml({ posts = [], siteMeta = site, siteUrl = getSiteUrl() } = {}) {
  const normalizedUrl = siteUrl ? getSiteUrl(siteUrl) : ''
  const sorted = [...posts]
    .map((post) => ({ ...post, pubDate: parseValidDate(post.data?.date) }))
    .sort((a, b) => (b.pubDate?.getTime() || 0) - (a.pubDate?.getTime() || 0))

  const channelLink = resolveFeedLink('/', normalizedUrl)
  const selfLink = resolveFeedLink('/feed.xml', normalizedUrl)
  const latestDate = sorted.find((post) => post.pubDate)?.pubDate

  const itemsXml = sorted.map((post) => {
    const title = String(post.data?.title || '未命名文章')
    const link = resolveFeedLink(`/post/${post.slug}.html`, normalizedUrl)
    const description = extractDescription(post)
    const categories = [
      post.data?.category,
      ...(Array.isArray(post.data?.tags) ? post.data.tags : []),
    ]
      .map((item) => String(item || '').trim())
      .filter(Boolean)
    const uniqueCategories = [...new Set(categories)]

    const lines = [
      '    <item>',
      `      <title>${escapeXml(title)}</title>`,
      `      <link>${escapeXml(link)}</link>`,
      `      <guid isPermaLink="${normalizedUrl ? 'true' : 'false'}">${escapeXml(link)}</guid>`,
    ]
    if (post.pubDate) lines.push(`      <pubDate>${post.pubDate.toUTCString()}</pubDate>`)
    if (description) lines.push(`      <description>${escapeXml(description)}</description>`)
    for (const category of uniqueCategories) {
      lines.push(`      <category>${escapeXml(category)}</category>`)
    }
    lines.push('    </item>')
    return lines.join('\n')
  })

  const channelLines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(siteMeta.title)}</title>`,
    `    <link>${escapeXml(channelLink)}</link>`,
    `    <description>${escapeXml(siteMeta.description)}</description>`,
    '    <language>zh-Hans</language>',
    `    <atom:link href="${escapeXml(selfLink)}" rel="self" type="application/rss+xml" />`,
  ]
  if (latestDate) channelLines.push(`    <lastBuildDate>${latestDate.toUTCString()}</lastBuildDate>`)
  if (itemsXml.length) channelLines.push(...itemsXml)
  channelLines.push('  </channel>', '</rss>', '')

  return channelLines.join('\n')
}

/**
 * VitePress buildEnd 钩子调用：在生产构建产物目录写出 feed.xml，
 * 与 robots.txt / sitemap 共用 site.js 域名与 post-source.js 文章列表。
 */
export function writeRss({ outDir }, siteUrl = getSiteUrl()) {
  const xml = buildRssXml({ posts: readPostSources(), siteMeta: site, siteUrl })
  fs.writeFileSync(path.join(outDir, 'feed.xml'), xml, 'utf8')
}
