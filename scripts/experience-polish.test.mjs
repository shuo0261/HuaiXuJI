import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { highlightCode, normalizeCodeLang } from '../docs/.vitepress/theme/code-highlight.js'
import { hexLuminance, isLightHexColor, resolveSegmentColor, SEGMENT_MORANDI_PALETTE } from '../docs/.vitepress/theme/segment-palette.js'

const stripTags = (html) => html
  .replace(/<[^>]+>/g, '')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&amp;/g, '&')

test('轻量代码高亮支持常见语言着色、保持纯文本原文不丢失，并避免无语言纯文本误着色', () => {
  assert.equal(normalizeCodeLang(''), 'plain')
  assert.equal(normalizeCodeLang('txt'), 'plain')
  assert.equal(normalizeCodeLang('javascript'), 'js')
  assert.equal(normalizeCodeLang('nginx'), 'config')
  assert.equal(normalizeCodeLang('yaml'), 'yaml')

  const samples = [
    ['js', `// 注释\nconst port = 8080\nexport const ok = "hello <world>"`],
    ['bash', `# 安装\nsudo apt update && nginx -t\necho "$HOME"`],
    ['yaml', `title: "槐序霁"\ndate: 2026-11-02\nenable: true`],
    ['nginx', `server {\n  listen 443 ssl;\n  proxy_pass http://127.0.0.1:23366;\n}`],
    ['json', `{"site": "槐序霁", "enable": true, "count": 6}`],
    ['html', `<!-- 注释 --><div class="card">Hello</div>`],
  ]

  for (const [lang, source] of samples) {
    const highlighted = highlightCode(source, lang)
    assert.ok(highlighted.includes('class="hljs-'), `${lang} 应产生语法高亮 span`)
    assert.equal(stripTags(highlighted), source, `${lang} 高亮还原后必须与原文逐字一致`)
  }

  const plain = highlightCode('const a = 1 < 2', '')
  assert.equal(plain, 'const a = 1 &lt; 2')
})

test('Segment 莫兰迪色板每项色值配合自动文字色均满足 WCAG AA（>= 4.5）对比度', () => {
  const darkLum = hexLuminance('#35404e')
  for (const color of SEGMENT_MORANDI_PALETTE) {
    const bgLum = hexLuminance(color)
    const fgLum = isLightHexColor(color) ? darkLum : 1
    const ratio = (Math.max(bgLum, fgLum) + 0.05) / (Math.min(bgLum, fgLum) + 0.05)
    assert.ok(ratio >= 4.5, `${color} 对比度 ${ratio.toFixed(2)} 低于 WCAG AA 4.5`)
  }
  assert.ok(SEGMENT_MORANDI_PALETTE.includes(resolveSegmentColor('#FAD689', '关于本站')))
})

test('构建产物已接入首页分类/标签直达参数、分类页默认首项、代码高亮与暖纸纹 OG', () => {
  const distDir = new URL('../docs/.vitepress/dist/', import.meta.url)

  const indexHtml = fs.readFileSync(new URL('index.html', distDir), 'utf8')
  assert.match(indexHtml, /\/category\.html\?category=/)
  assert.match(indexHtml, /\/tag\.html\?tag=/)

  // 分类页 SSR 默认选中首个分类并直接渲染文章结果，不再首屏停留在空选提示。
  const categoryHtml = fs.readFileSync(new URL('category.html', distDir), 'utf8')
  assert.ok(categoryHtml.includes('aria-pressed="true"'))
  assert.ok(categoryHtml.includes('class="category-selection"'))

  // 技术文章构建产物包含语法高亮 span。
  const guideHtml = fs.readFileSync(new URL('post/xubuntu-nginx-deployment.html', distDir), 'utf8')
  assert.ok(guideHtml.includes('class="hljs-'))

  // OG 源码已切换为暖米白纸纹 + 珊瑚红主题。
  const ogSource = fs.readFileSync(new URL('../docs/.vitepress/og.js', import.meta.url), 'utf8')
  assert.ok(ogSource.includes('#faf8f1') && ogSource.includes('#b04c42'))
})
