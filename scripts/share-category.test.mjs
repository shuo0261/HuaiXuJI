import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  extractShareOriginLabel,
  isSameOriginAsset,
  resolveShareUrl,
  wrapTextLines,
} from '../docs/.vitepress/theme/post-share.js'

test('分享链接优先使用正式站点域名，缺省时兼容当前访问域名与相对路径兜底', () => {
  assert.equal(
    resolveShareUrl({ slug: 'about-huaixuji', siteUrl: 'https://demo-blog.example.org', currentOrigin: 'http://localhost:5173' }),
    'https://demo-blog.example.org/post/about-huaixuji.html',
  )
  assert.equal(
    resolveShareUrl({ slug: 'about-huaixuji', siteUrl: '', currentOrigin: 'https://demo-blog.example.org' }),
    'https://demo-blog.example.org/post/about-huaixuji.html',
  )
  assert.equal(
    resolveShareUrl({ slug: 'about-huaixuji', siteUrl: '', currentOrigin: 'file://' }),
    '/post/about-huaixuji.html',
  )
  assert.equal(extractShareOriginLabel('https://demo-blog.example.org/post/about-huaixuji.html'), 'demo-blog.example.org')
  assert.equal(extractShareOriginLabel('/post/about-huaixuji.html'), '')
})

test('同源资源判断准确区分本地路径、同源链接与外链，防止 Canvas 污染', () => {
  assert.equal(isSameOriginAsset('/images/covers/1.jpg', 'https://demo-blog.example.org'), true)
  assert.equal(isSameOriginAsset('https://demo-blog.example.org/images/covers/1.jpg', 'https://demo-blog.example.org'), true)
  assert.equal(isSameOriginAsset('https://cdn.other.test/pic.png', 'https://demo-blog.example.org'), false)
  assert.equal(isSameOriginAsset('//cdn.other.test/pic.png', 'https://demo-blog.example.org'), false)
})

test('分享卡片文本折行支持中英文混排并在超出最大行数时追加省略号', () => {
  const measure = (str) => Array.from(str).length * 10
  assert.deepEqual(wrapTextLines('短标题', 100, measure, 2), ['短标题'])
  const wrapped = wrapTextLines('槐序霁博客文章分享卡片超长标题自动折行省略测试文案', 80, measure, 2)
  assert.equal(wrapped.length, 2)
  assert.ok(wrapped[1].endsWith('…'))
  assert.ok(measure(wrapped[0]) <= 80 && measure(wrapped[1]) <= 80)
})

test('构建产物中分类页小屏已改为多行自然换行，且文章页包含分享按钮入口', () => {
  const distDir = new URL('../docs/.vitepress/dist/', import.meta.url)
  const cssDir = new URL('assets/', distDir)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')
  assert.match(allCss, /@media\s*\(max-width:\s*767px\)[\s\S]*#category \.category-options\{[^}]*flex-wrap:wrap/)
  assert.doesNotMatch(allCss, /#category \.category-options\{[^}]*overflow:auto hidden/)

  const postHtml = fs.readFileSync(new URL('post/about-huaixuji.html', distDir), 'utf8')
  assert.ok(postHtml.includes('post-share-trigger'))
  assert.ok(postHtml.includes('分享文章'))
})
