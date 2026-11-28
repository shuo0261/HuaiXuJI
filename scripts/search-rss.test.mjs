import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { searchPosts, tokenizeQuery } from '../docs/.vitepress/theme/post-search.js'
import { buildRssXml, escapeXml, writeRss } from '../docs/.vitepress/rss.js'
import { readPostSources } from '../docs/.vitepress/post-source.js'
import site from '../docs/.vitepress/site.js'

const samplePosts = [
  {
    id: 'nginx-deploy',
    number: 'nginx-deploy',
    title: 'Xubuntu 与 Nginx 静态部署指南',
    description: '记录反向代理、HTTPS 与缓存配置。',
    milestone: { title: '运维' },
    labels: [{ name: 'Nginx' }, { name: 'Linux' }],
  },
  {
    id: 'writing-guide',
    number: 'writing-guide',
    title: 'Markdown 写作规范',
    description: '涵盖封面、摘要以及 Nginx 图片路径示例。',
    milestone: { title: '文档' },
    labels: [{ name: 'Markdown' }, { name: '写作' }],
  },
  {
    id: 'artalk-mysql',
    number: 'artalk-mysql',
    title: 'Artalk 评论部署实践',
    description: '使用 Docker 与 MySQL 搭建自托管评论服务。',
    milestone: { title: '运维' },
    labels: [{ name: 'Artalk' }, { name: 'Docker' }],
  },
]

test('搜索支持标题、摘要、分类、标签过滤，多词 AND 匹配并保持标题优先排序', () => {
  assert.deepEqual(tokenizeQuery('   '), [])
  assert.deepEqual(searchPosts(samplePosts, ''), [])
  assert.deepEqual(searchPosts(samplePosts, '   '), [])

  // 标题命中（nginx-deploy）应排在仅摘要命中（writing-guide）之前。
  const nginxMatches = searchPosts(samplePosts, 'nginx')
  assert.deepEqual(nginxMatches.map((item) => item.id), ['nginx-deploy', 'writing-guide'])

  // 分类 + 标签组合关键词（大小写不敏感）。
  const comboMatches = searchPosts(samplePosts, '运维 DOCKER')
  assert.deepEqual(comboMatches.map((item) => item.id), ['artalk-mysql'])

  // 摘要与中文关键词匹配，以及无匹配边界。
  assert.deepEqual(searchPosts(samplePosts, '反向代理').map((item) => item.id), ['nginx-deploy'])
  assert.deepEqual(searchPosts(samplePosts, '不存在的关键词'), [])
})

test('RSS 2.0 输出完整频道、按日期倒序、XML 特殊字符转义及正式域名链接', () => {
  assert.equal(escapeXml(`A & B <tag> "q" 's'`), 'A &amp; B &lt;tag&gt; &quot;q&quot; &apos;s&apos;')

  const xml = buildRssXml({
    siteMeta: { title: '槐序霁 <Blog>', description: '记录 & 分享 "日常"' },
    siteUrl: 'https://blog.example.com',
    posts: [
      {
        slug: 'older-post',
        data: { title: '旧文章 & 测试', date: '2026-10-01', category: '笔记', tags: ['Vue', '笔记'] },
        content: '首段回退摘要 <script>alert(1)</script>',
      },
      {
        slug: 'newer-post',
        data: { title: '新文章', date: '2026-11-02', description: '显式摘要 > 正文', category: '部署', tags: ['RSS'] },
        content: '正文内容',
      },
    ],
  })

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/)
  assert.match(xml, /<rss version="2\.0" xmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom">/)
  assert.match(xml, /<title>槐序霁 &lt;Blog&gt;<\/title>/)
  assert.match(xml, /<link>https:\/\/blog\.example\.com\/<\/link>/)
  assert.match(xml, /<description>记录 &amp; 分享 &quot;日常&quot;<\/description>/)
  assert.match(xml, /<atom:link href="https:\/\/blog\.example\.com\/feed\.xml" rel="self" type="application\/rss\+xml" \/>/)
  assert.match(xml, /<guid isPermaLink="true">https:\/\/blog\.example\.com\/post\/newer-post\.html<\/guid>/)
  assert.match(xml, /<description>显式摘要 &gt; 正文<\/description>/)
  assert.match(xml, /<description>首段回退摘要 &lt;script&gt;alert\(1\)&lt;\/script&gt;<\/description>/)
  // 新文章必须排在旧文章之前。
  assert.ok(xml.indexOf('newer-post.html') < xml.indexOf('older-post.html'))
  // 同名分类与标签只输出一次 <category>。
  assert.equal((xml.match(/<category>笔记<\/category>/g) || []).length, 1)
})

test('RSS 处理空文章列表与缺省域名边界，不抛错且产出合法 XML', () => {
  const emptyXml = buildRssXml({ posts: [], siteMeta: site, siteUrl: '' })
  assert.match(emptyXml, /<link>\/<\/link>/)
  assert.match(emptyXml, /<atom:link href="\/feed\.xml" rel="self" type="application\/rss\+xml" \/>/)
  assert.doesNotMatch(emptyXml, /<item>/)

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'huaixu-rss-'))
  try {
    writeRss({ outDir: dir }, '')
    const written = fs.readFileSync(path.join(dir, 'feed.xml'), 'utf8')
    assert.match(written, /<guid isPermaLink="false">\/post\//)
    for (const { slug } of readPostSources()) {
      assert.ok(written.includes(`/post/${slug}.html`), `feed.xml 缺少文章：${slug}`)
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('生产构建产物包含合法 feed.xml、搜索页面与 head alternate RSS 链接', () => {
  const distDir = new URL('../docs/.vitepress/dist/', import.meta.url)
  const feedXml = fs.readFileSync(new URL('feed.xml', distDir), 'utf8')
  assert.match(feedXml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/)
  assert.match(feedXml, /<rss version="2\.0"/)
  for (const { slug } of readPostSources()) {
    assert.ok(feedXml.includes(`/post/${slug}.html`), `构建产物 feed.xml 缺少文章：${slug}`)
  }

  const indexHtml = fs.readFileSync(new URL('index.html', distDir), 'utf8')
  assert.match(indexHtml, /<link rel="alternate" type="application\/rss\+xml"[^>]*href="[^"]*\/feed\.xml"/)

  const searchHtml = fs.readFileSync(new URL('search.html', distDir), 'utf8')
  assert.ok(searchHtml.includes('id="search"'))
  assert.ok(searchHtml.includes('id="site-search-input"'))
})
