import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  buildArchiveYearCards,
  formatMonthDay,
  formatWordCount,
  groupPostsByMonth,
} from '../docs/.vitepress/theme/archive-groups.js'
import { buildPostsArtifacts, countPostWords } from '../docs/.vitepress/posts-plugin.js'

test('归档年月倒序、只出现有文章月份，月内沿用索引顺序且计数正确', () => {
  const posts = [
    { id: 'a', created_at: '2025-03-03' }, { id: 'b', created_at: '2026-01-01' },
    { id: 'c', created_at: '2025-12-20' }, { id: 'd', created_at: '2025-03-03' },
  ]
  const original = structuredClone(posts)
  const groups = groupPostsByMonth(posts)
  assert.deepEqual(groups.map(g => [g.year, g.count]), [['2026', 1], ['2025', 3]])
  assert.deepEqual(groups[1].months.map(m => m.key), ['2025-12', '2025-03'])
  assert.deepEqual(groups[1].months[1].posts.map(p => p.id), ['a', 'd'])
  assert.deepEqual(posts, original)
  assert.deepEqual(groupPostsByMonth([]), [])
})

test('年度月份卡片生成固定 1–12 月宫格、区分有/无文章态、汇总真实字数并在缺失时降级为“—”', () => {
  const posts = [
    { id: 'p1', number: 'p1', title: '十一月文章', created_at: '2026-11-02', wordCount: 6200 },
    { id: 'p2', number: 'p2', title: '十月文章', created_at: '2026-10-25', wordCount: 5300 },
    { id: 'p3', number: 'p3', title: '旧年无字数字段', created_at: '2025-04-08' },
  ]
  const cards = buildArchiveYearCards(posts)
  assert.equal(cards.length, 2)

  // 2026 年：2 篇、2 个活跃月、11500 字 -> 1.2 万字；仅 10 月与 11 月为 hasPosts=true。
  const y2026 = cards[0]
  assert.equal(y2026.year, '2026')
  assert.equal(y2026.count, 2)
  assert.equal(y2026.activeMonthCount, 2)
  assert.equal(y2026.wordCount, 11500)
  assert.equal(y2026.wordCountText, '1.2 万字')
  assert.equal(y2026.monthSlots.length, 12)
  assert.deepEqual(
    y2026.monthSlots.filter(s => s.hasPosts).map(s => [s.month, s.count]),
    [['10', 1], ['11', 1]]
  )
  assert.equal(y2026.monthSlots[0].hasPosts, false)
  assert.equal(y2026.months[0].posts[0].monthDay, '11-02')

  // 2025 年：无 wordCount 字段时稳妥降级为 null / “—”，绝不编造数据。
  const y2025 = cards[1]
  assert.equal(y2025.wordCount, null)
  assert.equal(y2025.wordCountText, '—')
  assert.equal(y2025.months[0].posts[0].monthDay, '04-08')

  assert.equal(formatMonthDay('2026-11-02'), '11-02')
  assert.equal(formatMonthDay('invalid'), '—')
  assert.equal(formatWordCount(0), '—')
  assert.equal(formatWordCount(null), '—')
  assert.equal(formatWordCount(1234), '1,234 字')
  assert.equal(formatWordCount(12500), '1.3 万字')
  assert.ok(countPostWords('# 标题\n\n你好 **VitePress** 2026!') === 6)
})

test('构建期文章索引包含真实 wordCount，且生产归档页已输出年度月份宫格卡片与总览弹窗样式', () => {
  const { index } = buildPostsArtifacts()
  assert.ok(index.length >= 6)
  for (const item of index) {
    assert.ok(typeof item.wordCount === 'number' && item.wordCount > 100, `文章应包含有效字数：${item.number}`)
  }

  const archiveHtml = fs.readFileSync(new URL('../docs/.vitepress/dist/archive.html', import.meta.url), 'utf8')
  const cssDir = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')

  // 归档页 SSR 渲染年度宫格卡片与 1–12 月份徽章，不再渲染旧树状 archive-tree。
  assert.ok(archiveHtml.includes('class="archive-year-grid"'))
  assert.ok(archiveHtml.includes('class="year-month-grid"'))
  assert.match(archiveHtml, /class="[^"]*\bis-active\b[^"]*\bmonth-badge\b[^"]*"/)
  assert.match(archiveHtml, /class="[^"]*\bis-empty\b[^"]*\bmonth-badge\b[^"]*"[^>]*\bdisabled\b/)
  assert.equal(archiveHtml.includes('class="archive-tree"'), false)
  assert.match(allCss, /\.archive-modal\{/)
  assert.match(allCss, /\.archive-dialog\{/)
  assert.match(allCss, /\.archive-stats-grid\{/)
})
