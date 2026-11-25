/**
 * 纯前端文章检索工具（Search 视图与单测共用，不依赖外部搜索服务）。
 * 支持按标题、摘要、分类、标签进行多关键词即时过滤，并按匹配位置给出轻量相关度排序。
 */

/** 将查询词规范化为去重的小写关键词列表；空串或纯空白返回空数组。 */
export function tokenizeQuery(rawQuery) {
  const normalized = String(rawQuery || '').trim().toLowerCase()
  if (!normalized) return []
  return [...new Set(normalized.split(/\s+/u).filter(Boolean))]
}

/**
 * 过滤文章列表：所有关键词均须命中标题、摘要、分类或标签之一（AND 匹配）。
 * 排序策略：标题命中 > 分类/标签命中 > 摘要命中；同分保持原始日期倒序，不修改入参数组。
 */
export function searchPosts(posts, rawQuery) {
  const terms = tokenizeQuery(rawQuery)
  if (!terms.length || !Array.isArray(posts) || !posts.length) return []

  const matched = []
  posts.forEach((post, index) => {
    const title = String(post.title || '').toLowerCase()
    const description = String(post.description || '').toLowerCase()
    const category = String(post.milestone?.title || '').toLowerCase()
    const tags = Array.isArray(post.labels)
      ? post.labels.map((label) => String(label?.name || '').toLowerCase())
      : []

    let score = 0
    for (const term of terms) {
      let termScore = 0
      if (title.includes(term)) termScore = Math.max(termScore, 4)
      if (category.includes(term) || tags.some((tag) => tag.includes(term))) {
        termScore = Math.max(termScore, 2)
      }
      if (description.includes(term)) termScore = Math.max(termScore, 1)
      if (!termScore) return
      score += termScore
    }
    matched.push({ post, score, index })
  })

  matched.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.index - b.index))
  return matched.map((entry) => entry.post)
}
