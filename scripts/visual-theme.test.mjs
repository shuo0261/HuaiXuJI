import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

test('全站保持统一的本地 Maple Mono NF CN 字体体系与轻薄卡片阴影', () => {
  const cssDir = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')

  assert.match(allCss, /--font-family-base:[^;]*Maple Mono NF CN/)
  assert.doesNotMatch(allCss, /--font-family-display:/)
  assert.match(allCss, /--card-radius:\s*8px/)
})

test('背景层保持纯米白细纸纹，隐藏彩色背景图且无多余柔光遮罩', () => {
  const cssDir = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')

  assert.match(allCss, /#bg\{[^}]*background-image:none!important/)
  assert.match(allCss, /#bg:after\{[^}]*repeating-linear-gradient/)
  assert.doesNotMatch(allCss, /#bg:before\{/)
})

test('首页保持无框极简文字流与共享指示条，不渲染缩略封面卡片并保留分类/标签直达', () => {
  const indexHtml = fs.readFileSync(new URL('../docs/.vitepress/dist/index.html', import.meta.url), 'utf8')
  assert.ok(indexHtml.includes('class="post-indicator"'))
  assert.equal(indexHtml.includes('class="post-thumb"'), false)
  assert.match(indexHtml, /\/category\.html\?category=/)
  assert.match(indexHtml, /\/tag\.html\?tag=/)
})
