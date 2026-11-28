import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import MarkdownIt from 'markdown-it'
import matter from 'gray-matter'
import { articleHeadings, assignHeadingIds } from '../docs/.vitepress/theme/article-headings.js'
import { coverFallback, localCovers, resolveArticleCover } from '../docs/.vitepress/theme/article-covers.js'
import {
  calculateReadingProgress,
  estimateReadingMinutes,
  extractLightboxPayload,
  formatReadingTime,
  getAdjacentPosts,
  getRelatedPosts,
  isLightboxEligibleImage,
} from '../docs/.vitepress/theme/post-reading.js'
import * as dateUtils from '../docs/.vitepress/theme/utils.js'

test('可选更新时间只接受有效日期，兼容 YAML Date；缺省及无效值不抛异常且不产生展示值', () => {
  assert.equal(typeof dateUtils.formatUpdatedDate, 'function')
  const format = dateUtils.formatUpdatedDate
  for (const date of ['2026-10-26', '2024-02-29', '1970-01-01']) assert.equal(format(date), date)
  assert.equal(format(new Date('2026-10-26T00:00:00Z')), '2026-10-26')
  for (const [literal, expected] of [['2026-10-26', '2026-10-26'], ['2026-02-30', ''], ['2026-10-26T00:00:00Z', '']]) {
    const raw = `---\nupdated: ${literal}\n---\n`
    matter(raw) // 模拟构建阶段已有解析缓存，文章索引仍需拿到原始日期字面值。
    const parsed = matter(raw, {})
    assert.equal(format(parsed.data.updated, parsed.matter), expected)
  }
  for (const value of [undefined, null, '', 'wrong', '2026-2-3', '2026-02-29', '2026-04-31', '2026-13-01', '2026-10-26T00:00:00Z', 123, true, [], {}, new Date(NaN)]) {
    assert.equal(format(value), '', String(value))
  }
})

test('目录与渲染锚点一致，处理中文、格式、重复、保留字尾及纯符号', () => {
  const body = '## 中文 标题\n\n### **Bold** 和 `Code`\n\n## 重复\n\n### 重复\n\n## 重复-2\n\n## !!!\n\n#### 其他'
  const toc = articleHeadings(body)
  assert.deepEqual(toc.map(item => item.id), ['中文-标题', 'bold-和-code', '重复', '重复-2', '重复-2-2', 'section'])
  assert.deepEqual(toc.map(item => item.level), [2, 3, 2, 3, 2, 2])
  const md = new MarkdownIt({ html: true, linkify: false })
  md.core.ruler.after('inline', 'test_anchors', state => assignHeadingIds(state.tokens))
  const html = md.render(body)
  for (const item of toc) assert.ok(html.includes(`id="${item.id}"`))
  assert.deepEqual(articleHeadings(body), toc)
  assert.equal(articleHeadings('正文，没有章节').length, 0)
  assert.equal(articleHeadings('## 仅一节').length, 1)
})

test('显式本地/HTTPS封面优先，默认按slug稳定映射，不随文章顺序变化', () => {
  const slugs = ['about-huaixuji', 'markdown-writing-guide', 'huaixuji-deployment-guide']
  const defaults = slugs.map(coverFallback)
  assert.equal(new Set(defaults).size, 3)
  assert.ok(defaults.every(src => localCovers.includes(src)))
  assert.deepEqual([...slugs].reverse().map(coverFallback).reverse(), defaults)
  for (const src of ['/images/my-cover.webp', 'https://img.example.com/covers/a.webp?v=1']) {
    assert.equal(resolveArticleCover(src, slugs[0]), src)
  }
  assert.equal(resolveArticleCover('', slugs[0]), defaults[0])
})

test('封面解析不发fetch/HEAD，三篇正式文章绑定不同且存在的本地封面', async () => {
  const original = globalThis.fetch
  const calls = []
  globalThis.fetch = async (...args) => { calls.push(args); throw new Error('封面不能进行跨域探测') }
  try {
    for (const src of ['', '/images/my-cover.webp', 'https://img.example.com/covers/a.webp']) {
      assert.equal(await resolveArticleCover(src, 'future-post'), src || coverFallback('future-post'))
    }
    const covers = ['about-huaixuji', 'markdown-writing-guide', 'huaixuji-deployment-guide'].map(slug => {
      const raw = fs.readFileSync(new URL(`../docs/posts/2026-10-25-${slug}.md`, import.meta.url), 'utf8')
      const cover = raw.match(/^cover: "([^"]+)"/m)?.[1]
      assert.ok(cover?.startsWith('/images/covers/'), `${slug} 应使用本地封面`)
      assert.ok(fs.existsSync(new URL(`../docs/public${cover}`, import.meta.url)))
      return cover
    })
    assert.equal(new Set(covers).size, 3)
    assert.equal(calls.length, 0)
  } finally { globalThis.fetch = original }
})

test('预计阅读时间按 320 字/分钟向上取整且最少 1 分钟，阅读进度按正文区域收敛在 0–100', () => {
  assert.equal(estimateReadingMinutes(0), 1)
  assert.equal(estimateReadingMinutes(-20), 1)
  assert.equal(estimateReadingMinutes(Number.NaN), 1)
  assert.equal(estimateReadingMinutes(1), 1)
  assert.equal(estimateReadingMinutes(320), 1)
  assert.equal(estimateReadingMinutes(321), 2)
  assert.equal(estimateReadingMinutes(1280), 4)
  assert.equal(formatReadingTime(950), '约 3 分钟阅读')

  // 正文区位于 y=400..3400（高度 3000），视口高 1000 → 滚动起点 400、终点 2400。
  assert.equal(calculateReadingProgress({ scrollY: 0, articleTop: 400, articleHeight: 3000, viewportHeight: 1000 }), 0)
  assert.equal(calculateReadingProgress({ scrollY: 400, articleTop: 400, articleHeight: 3000, viewportHeight: 1000 }), 0)
  assert.equal(calculateReadingProgress({ scrollY: 1400, articleTop: 400, articleHeight: 3000, viewportHeight: 1000 }), 50)
  assert.equal(calculateReadingProgress({ scrollY: 2400, articleTop: 400, articleHeight: 3000, viewportHeight: 1000 }), 100)
  assert.equal(calculateReadingProgress({ scrollY: 3200, articleTop: 400, articleHeight: 3000, viewportHeight: 1000 }), 100)
  // 超短文章在顶部为 0%，滚动后即 100%。
  assert.equal(calculateReadingProgress({ scrollY: 0, articleTop: 200, articleHeight: 500, viewportHeight: 900 }), 0)
  assert.equal(calculateReadingProgress({ scrollY: 40, articleTop: 200, articleHeight: 500, viewportHeight: 900 }), 100)
})

test('文末上下篇按日期倒序索引衔接，相关推荐按标签与分类加权排序并自动按最新文章补齐', () => {
  const posts = [
    { number: 'p1', title: '最新文章', milestone: { title: '折腾' }, labels: [{ name: 'Nginx' }, { name: 'Linux' }] },
    { number: 'p2', title: '次新文章', milestone: { title: '随笔' }, labels: [{ name: '日记' }] },
    { number: 'p3', title: '同标签文章', milestone: { title: '教程' }, labels: [{ name: 'Nginx' }, { name: 'HTTPS' }] },
    { number: 'p4', title: '同分类同标签', milestone: { title: '折腾' }, labels: [{ name: 'Linux' }] },
    { number: 'p5', title: '仅同分类', milestone: { title: '折腾' }, labels: [{ name: 'Docker' }] },
    { number: 'p6', title: '最旧文章', milestone: { title: '随笔' }, labels: [{ name: '生活' }] },
  ]

  // 日期倒序下，previous 为较旧一篇（index + 1），next 为较新一篇（index - 1）。
  assert.deepEqual(
    { prev: getAdjacentPosts(posts, 'p1').previous?.number, next: getAdjacentPosts(posts, 'p1').next },
    { prev: 'p2', next: null }
  )
  assert.deepEqual(
    { prev: getAdjacentPosts(posts, 'p3').previous?.number, next: getAdjacentPosts(posts, 'p3').next?.number },
    { prev: 'p4', next: 'p2' }
  )
  assert.deepEqual(
    { prev: getAdjacentPosts(posts, 'p6').previous, next: getAdjacentPosts(posts, 'p6').next?.number },
    { prev: null, next: 'p5' }
  )
  assert.deepEqual(getAdjacentPosts(posts, 'missing'), { previous: null, next: null })

  // p1（分类 折腾，标签 Nginx/Linux）：p4 得 5 分（同分类+同标签）> p3 得 3 分（同标签）> p5 得 2 分（同分类）。
  assert.deepEqual(
    getRelatedPosts(posts, posts[0], 3).map((item) => item.number),
    ['p4', 'p3', 'p5']
  )

  // p2（分类 随笔，标签 日记）仅 p6 同分类（2 分），其余按最新文章 p1、p3 顺位补齐至 3 篇且排除自身。
  assert.deepEqual(
    getRelatedPosts(posts, posts[1], 3).map((item) => item.number),
    ['p6', 'p1', 'p3']
  )
})

test('正文灯箱仅放行正文区有效内容插图并提取图注，排除封面、图标、超链接及容器外图片', () => {
  const makeImg = ({ src = '/images/demo.webp', alt = '示例图', cls = 'img-zoomable', inContainer = true, ancestor = null, caption = '◭ 演示图注', hidden = false } = {}) => {
    const img = {
      tagName: 'IMG',
      src,
      alt,
      className: cls,
      getAttribute(name) {
        if (name === 'src' || name === 'data-src') return src
        if (name === 'alt') return alt
        if (name === 'class') return cls
        if (name === 'aria-hidden') return hidden ? 'true' : null
        return null
      },
      hasAttribute(name) {
        return name === 'data-no-lightbox' && cls.includes('no-lightbox')
      },
      closest(selector) {
        if (selector === '.img-box' && caption !== null) {
          return { querySelector: () => ({ textContent: caption }) }
        }
        return ancestor && selector.includes(ancestor) ? {} : null
      },
    }
    const container = { contains: (node) => inContainer && node === img }
    return { img, container }
  }

  const valid = makeImg()
  assert.equal(isLightboxEligibleImage(valid.img, valid.container), true)
  assert.deepEqual(extractLightboxPayload(valid.img), {
    src: '/images/demo.webp',
    alt: '示例图',
    caption: '演示图注',
  })

  // 排除容器外（封面/头像）、装饰图标、超链接包裹图片与无 src 图片。
  assert.equal(isLightboxEligibleImage(makeImg({ inContainer: false }).img, makeImg({ inContainer: false }).container), false)
  const icon = makeImg({ cls: 'icon' })
  assert.equal(isLightboxEligibleImage(icon.img, icon.container), false)
  const linked = makeImg({ ancestor: 'a[href]' })
  assert.equal(isLightboxEligibleImage(linked.img, linked.container), false)
  const emptySrc = makeImg({ src: '' })
  assert.equal(isLightboxEligibleImage(emptySrc.img, emptySrc.container), false)
})

test('构建产物文章页包含预计阅读时间、顶部进度条、上下篇与相关推荐及正文灯箱标记，且不影响首页与主样式体积', () => {
  const distDir = new URL('../docs/.vitepress/dist/', import.meta.url)
  const postHtml = fs.readFileSync(new URL('post/markdown-writing-guide.html', distDir), 'utf8')
  const indexHtml = fs.readFileSync(new URL('index.html', distDir), 'utf8')

  // 文章页 SSR 输出阅读时长、顶部进度条语义容器、上下篇导航、延伸阅读推荐及正文可放大图片类。
  assert.match(postHtml, /class="reading-time"/)
  assert.match(postHtml, /约\s*\d+\s*分钟阅读/)
  assert.match(postHtml, /class="reading-progress"[^>]*role="progressbar"/)
  assert.match(postHtml, /class="post-navigation"/)
  assert.match(postHtml, /class="post-related"/)
  assert.match(postHtml, /class="img-zoomable"/)

  // 首页不挂载文章阅读进度条与延伸阅读区，维持零首屏负担。
  assert.equal(indexHtml.includes('class="reading-progress"'), false)
  assert.equal(indexHtml.includes('class="post-related"'), false)

  // 主样式保持唯一一份且包含珊瑚色阅读进度线、延伸阅读与灯箱弹窗规则。
  const assetsDir = new URL('assets/', distDir)
  const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'))
  assert.equal(cssFiles.length, 1)
  const builtCss = fs.readFileSync(new URL(cssFiles[0], assetsDir), 'utf8')
  assert.match(builtCss, /#post \.reading-progress-bar\{[^}]*background-color:var\(--purple\)/)
  assert.match(builtCss, /#post \.post-related\{/)
  assert.match(builtCss, /\.article-lightbox\{/)
  assert.match(builtCss, /cursor:zoom-in!important/)
  // 全站移动端正文列表（ol/ul 及嵌套列表）采用 padding-left 悬挂缩进、紧凑行高与清晰条目间距，且严守 180 KB 预算。
  assert.match(builtCss, /\.markdown :is\(ol,ul\)>li::marker\{[^}]*font-variant-numeric:tabular-nums/)
  assert.match(
    builtCss,
    /@media\s*\(max-width:\s*767px\)\{[\s\S]*\.markdown ol\{margin:12px 0;padding-left:1\.75em\}[\s\S]*\.markdown ul\{margin:12px 0;padding-left:1\.35em\}[\s\S]*\.markdown :is\(ol,ul\) li\{line-height:1\.78;padding-left:2px\}[\s\S]*\.markdown :is\(ol,ul\) li\+li\{margin-top:6px\}[\s\S]*\.markdown :is\(ol,ul\) li :is\(ol,ul\)\{margin:6px 0 2px;padding-left:1\.25em\}/
  )
  assert.ok(builtCss.length < 180_000, `主样式超出 180 KB 预算：${builtCss.length} B`)
})
