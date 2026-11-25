import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { validatePosts } from '../docs/.vitepress/post-validator.js'

function createFixture(files = {}, publicFiles = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'huaixu-post-validator-'))
  const postsDir = path.join(root, 'posts')
  const publicDir = path.join(root, 'public')
  fs.mkdirSync(postsDir, { recursive: true })
  fs.mkdirSync(publicDir, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(postsDir, name), content, 'utf8')
  }
  for (const [relPath, content] of Object.entries(publicFiles)) {
    const target = path.join(publicDir, relPath)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content)
  }
  return {
    postsDir,
    publicDir,
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  }
}

test('仓库现有正式文章全部通过构建前 frontmatter 与资源校验', () => {
  const result = validatePosts()
  assert.ok(result.count > 0)
})

test('正常文章（含合法封面、正文本地图片、外链图片与代码块内示例图片）校验通过', () => {
  const fixture = createFixture(
    {
      '2026-11-01-valid-post.md': `---
title: 正常文章
date: 2026-11-01
updated: 2026-11-02
tags: [Vue, VitePress]
cover: /images/covers/ok.png?vw=800&vh=450
---

正文图：![本地图](/images/posts/pic.webp)
相对路径图：![相对图](../images/posts/pic.webp)
外链图：![外链](https://cdn.example.invalid/demo.png)

\`\`\`markdown
![代码块中的示例图不应触发报错](/images/posts/not-exist-in-code-block.webp)
\`\`\`
`,
    },
    {
      'images/covers/ok.png': 'fake-png',
      'images/posts/pic.webp': 'fake-webp',
    },
  )
  try {
    assert.deepEqual(validatePosts(fixture), { count: 1 })
  } finally {
    fixture.cleanup()
  }
})

test('缺少必填字段 title 或 date 时阻断构建并输出中文错误', () => {
  const fixture = createFixture({
    '2026-11-01-missing-title.md': '---\ndate: 2026-11-01\n---\n正文\n',
    '2026-11-02-missing-date.md': '---\ntitle: 缺少日期\n---\n正文\n',
  })
  try {
    assert.throws(
      () => validatePosts(fixture),
      (err) => err.message.includes('缺少必填字段 title') && err.message.includes('缺少必填字段 date'),
    )
  } finally {
    fixture.cleanup()
  }
})

test('日期格式非法或非真实公历日期（含 2 月 30 日）时报错', () => {
  const fixture = createFixture({
    '2026-11-01-bad-date.md': '---\ntitle: 日期格式错\ndate: not-a-date\n---\n正文\n',
    '2026-11-02-feb-30.md': '---\ntitle: 不存在的日期\ndate: 2026-02-30\n---\n正文\n',
  })
  try {
    assert.throws(
      () => validatePosts(fixture),
      (err) => err.message.includes('2026-11-01-bad-date.md') && err.message.includes('2026-11-02-feb-30.md'),
    )
  } finally {
    fixture.cleanup()
  }
})

test('重复 slug（含大小写不敏感碰撞）与非法文件名时报错', () => {
  const fixture = createFixture({
    '2026-11-01-Hello-World.md': '---\ntitle: 文章一\ndate: 2026-11-01\n---\n正文\n',
    '2026-11-02-hello-world.md': '---\ntitle: 文章二\ndate: 2026-11-02\n---\n正文\n',
    'invalid-filename.md': '---\ntitle: 文件名缺日期\ndate: 2026-11-03\n---\n正文\n',
  })
  try {
    assert.throws(
      () => validatePosts(fixture),
      (err) => err.message.includes('重复') && err.message.includes('YYYY-MM-DD-slug.md'),
    )
  } finally {
    fixture.cleanup()
  }
})

test('引用不存在的本地封面或正文图片时报错', () => {
  const fixture = createFixture({
    '2026-11-01-broken-assets.md': `---
title: 缺失本地图片
date: 2026-11-01
cover: /images/covers/missing.webp
---

![缺失插图](/images/posts/missing.png)
`,
  })
  try {
    assert.throws(
      () => validatePosts(fixture),
      (err) => err.message.includes('封面本地图片不存在') && err.message.includes('正文引用的本地图片不存在'),
    )
  } finally {
    fixture.cleanup()
  }
})
