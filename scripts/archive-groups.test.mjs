import test from 'node:test'
import assert from 'node:assert/strict'
import { groupPostsByMonth } from '../docs/.vitepress/theme/archive-groups.js'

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
