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

test('背景层在暖米纸纹之上支持小/中/大屏三档水印适配，并在文章页收敛避让', () => {
  const cssDir = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')

  assert.doesNotMatch(allCss, /#bg\{[^}]*background-image:none!important/)
  assert.match(allCss, /#bg\.has-art:before\{[^}]*--bg-art-image/)
  assert.match(allCss, /#bg\.has-art\.is-portrait:before\{[^}]*--bg-portrait-mobile-width/)
  assert.match(allCss, /#bg\.has-art\.is-portrait:before\{[^}]*background-size:contain/)
  assert.match(allCss, /#bg\.has-art\.is-portrait:before\{[^}]*mix-blend-mode:multiply/)
  assert.match(allCss, /@media\s*\(min-width:\s*768px\)\{#bg\.has-art:before\{[^}]*\}#bg\.has-art\.is-portrait:before\{[^}]*--bg-portrait-width/)
  assert.match(allCss, /@media\s*\(min-width:\s*1200px\)\{#bg\.has-art:before\{[^}]*\}#bg\.has-art\.is-portrait:before\{/)
  assert.match(allCss, /@media\s*\(min-width:\s*1024px\)\s*and\s*\(max-height:\s*760px\)/)
  assert.match(allCss, /#bg\.has-art\.is-post-view:before\{/)
  assert.match(allCss, /#bg\.has-art\.is-portrait\.is-post-view:before\{opacity:0?\.12\}/)
  assert.match(
    allCss,
    /@media\s*\(min-width:\s*768px\)\{[^@]*#bg\.has-art\.is-portrait:before\{[^}]*opacity:0?\.16[^}]*\}[^@]*#bg\.has-art\.is-portrait\.is-post-view:before\{opacity:0?\.16\}/
  )
  assert.match(
    allCss,
    /@media\s*\(min-width:\s*1200px\)\{[^@]*#bg\.has-art\.is-portrait:before\{[^}]*opacity:0?\.21[^}]*\}[^@]*#bg\.has-art\.is-portrait\.is-post-view:before\{opacity:0?\.21\}/
  )
  // 1600px 以上文章页显式复用 --bg-portrait-* 尺寸/站位与 0.21 透明度，避免被通用 .is-post-view 压小或挤入右下角，
  // 仅以温和上限（42vw/660px、82vh）和提前左侧柔边克制避让右侧目录。
  assert.match(
    allCss,
    /@media\s*\(min-width:\s*1600px\)\{[^@]*#bg\.has-art\.is-portrait\.is-post-view:before\{[^}]*width:var\(--bg-portrait-width,\s*min\(48vw,\s*720px\)\)[^}]*right:var\(--bg-portrait-right,[^}]*bottom:var\(--bg-portrait-bottom,[^}]*max-width:min\(42vw,\s*660px\)[^}]*max-height:min\(82vh,\s*calc\(100vh - 48px\)\)[^}]*opacity:0?\.21[^}]*mask-image:linear-gradient\(to left,rgba\(0,0,0,\.96\) 56%/
  )
  assert.match(allCss, /#bg:after\{[^}]*repeating-linear-gradient/)
})

test('首页保持去横线无框极简文字流、手账侧栏细节与温润指示条，不渲染缩略封面卡片与热度噪音', () => {
  const indexHtml = fs.readFileSync(new URL('../docs/.vitepress/dist/index.html', import.meta.url), 'utf8')
  const cssDir = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')

  assert.ok(indexHtml.includes('class="post-indicator"'))
  assert.ok(indexHtml.includes('class="brand-poem"'))
  assert.ok(indexHtml.includes('class="sidebar-dock"'))
  assert.ok(indexHtml.includes('href="/feed.xml"'))
  assert.equal(indexHtml.includes('class="post-thumb"'), false)
  assert.equal(indexHtml.includes('class="post-views"'), false)
  assert.match(indexHtml, /\/category\.html\?category=/)
  assert.match(indexHtml, /\/tag\.html\?tag=/)
  assert.doesNotMatch(allCss, /#home \.content \.post-summary\{[^}]*border-bottom:1px solid/)
  assert.match(allCss, /--post-hover-bg:/)
})
