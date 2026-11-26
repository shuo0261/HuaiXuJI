/** Archive 展示阶段按发布日期分组；输入仍是 posts.js 的同一份索引，不改变月内文章顺序或 URL。 */
export function groupPostsByMonth(posts) {
  const years = new Map()
  for (const post of posts) {
    const [year, month] = post.created_at.split('-')
    if (!years.has(year)) years.set(year, { year, count: 0, months: new Map() })
    const group = years.get(year)
    if (!group.months.has(month)) group.months.set(month, { month, key: `${year}-${month}`, posts: [] })
    group.count++
    group.months.get(month).posts.push(post)
  }
  return [...years.values()].sort((a, b) => b.year.localeCompare(a.year)).map(year => ({
    ...year, months: [...year.months.values()].sort((a, b) => b.month.localeCompare(a.month)),
  }))
}

/** 从 YYYY-MM-DD 提取“MM-DD”月日标签供年度总览条目展示；异常日期稳妥降级为“—”。 */
export function formatMonthDay(dateStr) {
  const match = String(dateStr || '').match(/^\d{4}-(\d{2}-\d{2})$/)
  return match ? match[1] : '—'
}

/** 格式化年度累计字数；无有效字数数据源时稳妥降级为“—”，不编造数值。 */
export function formatWordCount(total) {
  const n = Number(total)
  if (!Number.isFinite(n) || n <= 0) return '—'
  if (n >= 10000) return `${(Math.round(n / 1000) / 10).toFixed(1)} 万字`
  return `${Math.round(n).toLocaleString('en-US')} 字`
}

/**
 * 构建归档页年度卡片与年度总览面板所需结构（调用方：Archive.vue 与单元测试）。
 * - 复用 groupPostsByMonth 保持年份与月份倒序、月内文章顺序不变；
 * - 为每年补齐 1–12 月固定宫格槽位（有文章高亮可交互，无文章置灰禁用）；
 * - 仅汇总真实存在的 wordCount，全部缺失时返回 null 并由 formatWordCount 降级为“—”。
 */
export function buildArchiveYearCards(posts) {
  return groupPostsByMonth(posts).map((yearGroup) => {
    const monthMap = new Map(yearGroup.months.map((m) => [m.month, m]))
    let wordSum = 0
    let hasWordCount = false

    const months = yearGroup.months.map((m) => ({
      ...m,
      posts: m.posts.map((post) => {
        const wc = Number(post?.wordCount)
        if (Number.isFinite(wc) && wc > 0) {
          wordSum += wc
          hasWordCount = true
        }
        return {
          ...post,
          monthDay: formatMonthDay(post?.created_at),
        }
      }),
    }))

    const monthSlots = Array.from({ length: 12 }, (_, idx) => {
      const monthNum = idx + 1
      const month = String(monthNum).padStart(2, '0')
      const matched = monthMap.get(month)
      const count = matched ? matched.posts.length : 0
      return {
        month,
        label: `${monthNum}月`,
        key: `${yearGroup.year}-${month}`,
        count,
        hasPosts: count > 0,
      }
    })

    const wordCount = hasWordCount ? wordSum : null
    return {
      year: yearGroup.year,
      count: yearGroup.count,
      activeMonthCount: months.length,
      wordCount,
      wordCountText: formatWordCount(wordCount),
      monthSlots,
      months,
    }
  })
}
