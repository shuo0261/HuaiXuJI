/**
 * 文章详情页长文阅读增强纯函数模块（由 Post.vue 与单元测试共同调用）。
 *
 * 职责：
 * 1. 基于构建期 posts-plugin.js 输出的 wordCount 计算预计阅读时长（约 320 字/分钟，向上取整，最少 1 分钟）；
 * 2. 以正文容器区域（.post-body）坐标与当前滚动位置计算 0%–100% 阅读进度；
 * 3. 基于 virtual:posts-index（日期倒序）计算文末“上一篇 / 下一篇”与同标签/同分类相关文章推荐；
 * 4. 判定文章正文内的可放大内容插图并提取灯箱展示所需的地址与图注，排除装饰图标、头像、封面及超链接图。
 */

export const READING_WORDS_PER_MINUTE = 320

const EXCLUDED_IMAGE_CLASS = /\b(?:no-lightbox|emoji|icon|avatar|decoration|ui-icon)\b/i
const EXCLUDED_ANCESTOR_SELECTOR = 'a[href], .post-header, .cover, .article-comments, .post-navigation, .post-related, .post-actions'

/**
 * 估算文章阅读分钟数（向上取整，最少 1 分钟）。
 * 缺省或非法字数统一兜底为 1 分钟，确保详情页元信息稳定渲染。
 */
export function estimateReadingMinutes(wordCount, wordsPerMinute = READING_WORDS_PER_MINUTE) {
  const count = Number(wordCount)
  const wpm = Number(wordsPerMinute)
  if (!Number.isFinite(count) || count <= 0) return 1
  if (!Number.isFinite(wpm) || wpm <= 0) return 1
  return Math.max(1, Math.ceil(count / wpm))
}

/** 格式化文章详情页元信息展示文案，如“约 4 分钟阅读”。 */
export function formatReadingTime(wordCount, wordsPerMinute = READING_WORDS_PER_MINUTE) {
  return `约 ${estimateReadingMinutes(wordCount, wordsPerMinute)} 分钟阅读`
}

/**
 * 计算正文区域阅读进度（0–100，保留一位小数）：
 * - 以正文容器顶部为起点，正文底部进入视口底边为 100% 终点，避开评论区高度拉偏进度；
 * - 若正文比单屏视口更短，则顶部为 0%、开始向下滚动后直接到达 100%。
 */
export function calculateReadingProgress({
  scrollY = 0,
  articleTop = 0,
  articleHeight = 0,
  viewportHeight = 0,
} = {}) {
  const y = Number(scrollY)
  const top = Number(articleTop)
  const height = Number(articleHeight)
  const vh = Number(viewportHeight)
  if (!Number.isFinite(y) || !Number.isFinite(top) || !Number.isFinite(height) || !Number.isFinite(vh) || height <= 0) {
    return 0
  }
  const start = Math.max(0, top)
  const end = top + height - Math.max(0, vh)
  if (end <= start) {
    return y <= 0 ? 0 : 100
  }
  const ratio = (y - start) / (end - start)
  return Math.round(Math.min(100, Math.max(0, ratio * 100)) * 10) / 10
}

/**
 * 复用日期倒序文章索引计算相邻文章：
 * - previous 指较旧一篇（index + 1）；
 * - next 指较新一篇（index - 1）；
 * 边界或未找到当前文章时不生成虚假方向。
 */
export function getAdjacentPosts(posts, currentNumber) {
  if (!Array.isArray(posts) || !posts.length || currentNumber === undefined || currentNumber === null || currentNumber === '') {
    return { previous: null, next: null }
  }
  const target = String(currentNumber)
  const index = posts.findIndex((item) => String(item?.number) === target)
  if (index < 0) return { previous: null, next: null }
  return {
    previous: posts[index + 1] || null,
    next: posts[index - 1] || null,
  }
}

/**
 * 筛选文末相关文章推荐（默认 3 篇，排除当前文章）：
 * - 每个重合标签 +3 分，同分类 +2 分；
 * - 按匹配分倒序排列，同分沿用索引原有发布时间倒序（较新优先）；
 * - 匹配不足时，得分为 0 的最新文章自然顺位补齐至目标数量。
 */
export function getRelatedPosts(posts, currentPost, limit = 3) {
  if (!Array.isArray(posts) || !posts.length || !currentPost?.number || limit <= 0) return []
  const currentId = String(currentPost.number)
  const currentCategory = String(currentPost.milestone?.title || '').trim()
  const currentTags = new Set(
    (Array.isArray(currentPost.labels) ? currentPost.labels : [])
      .map((label) => String(label?.name || '').trim())
      .filter(Boolean)
  )

  const scored = []
  posts.forEach((candidate, order) => {
    if (!candidate?.number || String(candidate.number) === currentId) return
    let score = 0
    const category = String(candidate.milestone?.title || '').trim()
    if (currentCategory && category && category === currentCategory) {
      score += 2
    }
    const labels = Array.isArray(candidate.labels) ? candidate.labels : []
    for (const label of labels) {
      const name = String(label?.name || '').trim()
      if (name && currentTags.has(name)) score += 3
    }
    scored.push({ candidate, score, order })
  })

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.order - b.order))
  return scored.slice(0, limit).map((item) => item.candidate)
}

/**
 * 判断点击目标是否为文章正文内允许灯箱放大的内容插图：
 * 仅放行位于正文容器内、拥有有效图片地址且非装饰/头像/超链接包裹的 <img> 元素。
 */
export function isLightboxEligibleImage(img, container) {
  if (!img || !container) return false
  if (String(img.tagName || '').toUpperCase() !== 'IMG') return false
  if (typeof container.contains === 'function' && !container.contains(img)) return false

  const src = String(img.getAttribute?.('data-src') || img.currentSrc || img.getAttribute?.('src') || img.src || '').trim()
  if (!src) return false

  if (img.hasAttribute?.('data-no-lightbox') || img.getAttribute?.('aria-hidden') === 'true') return false
  const className = String(img.getAttribute?.('class') ?? img.className ?? '')
  if (EXCLUDED_IMAGE_CLASS.test(className)) return false
  if (typeof img.closest === 'function' && img.closest(EXCLUDED_ANCESTOR_SELECTOR)) return false

  return true
}

/** 从合法的正文图片节点提取灯箱预览数据（src、alt 与去除装饰符的图注）。 */
export function extractLightboxPayload(img) {
  if (!img) return null
  const src = String(img.getAttribute?.('data-src') || img.currentSrc || img.getAttribute?.('src') || img.src || '').trim()
  if (!src) return null
  const alt = String(img.getAttribute?.('alt') || img.alt || '').trim()
  const rawCaption = img.closest?.('.img-box')?.querySelector?.('.title')?.textContent || ''
  const caption = String(rawCaption).replace(/^\s*◭\s*/, '').trim() || alt
  return { src, alt, caption }
}
