import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

test('分层字体体系启用 GuDianMingChaoTi 展示体、常规阅读体与等宽技术体', () => {
  const cssDir = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')

  assert.match(allCss, /@font-face\{[^}]*font-family:GuDianMingChaoTi/)
  assert.match(allCss, /--font-family-display:[^;]*GuDianMingChaoTi/)
  assert.match(allCss, /--font-family-base:[^;]*sans-serif/)
  assert.match(allCss, /--font-family-mono:[^;]*Maple Mono NF CN/)
})

test('宣纸柔光氛围背景层已恢复且具备柔光遮罩与细纸纹层次', () => {
  const cssDir = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')

  assert.doesNotMatch(allCss, /#bg\{[^}]*background-image:\s*none\s*!important/)
  assert.match(allCss, /#bg:before\{[^}]*radial-gradient/)
  assert.match(allCss, /#bg:after\{[^}]*repeating-linear-gradient/)
})

test('首页轻画报卡片包含文章缩略封面且首篇为高优先级加载', () => {
  const indexHtml = fs.readFileSync(new URL('../docs/.vitepress/dist/index.html', import.meta.url), 'utf8')
  assert.ok(indexHtml.includes('class="post-thumb"'))
  assert.match(indexHtml, /class="post-thumb"[\s\S]*loading="eager"[\s\S]*fetchpriority="high"/)
  assert.match(indexHtml, /class="post-thumb"[\s\S]*loading="lazy"/)
})
