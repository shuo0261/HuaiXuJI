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
