import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPostsArtifacts } from '../docs/.vitepress/posts-plugin.js'
import {
  ensureExtendedFontsLoaded,
  EXTENDED_FONTS_HREF,
  preloadPoemFontGlyphs,
  resetExtendedFontsState,
} from '../docs/.vitepress/theme/extended-fonts.js'
import {
  clearViewCountCache,
  PV_CACHE_TTL_MS,
  readCachedViewCounts,
  writeCachedViewCounts,
} from '../docs/.vitepress/theme/article-views.js'
import { createViewLoader, resolveViewName } from '../docs/.vitepress/theme/view-transition.js'

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const fontDir = path.join(root, 'docs/public/fonts/maple-mono-nf-cn')
const mapleCssPath = path.join(root, 'docs/.vitepress/theme/assets/maple-mono-nf-cn.css')
const mapleExtCssPath = path.join(fontDir, 'maple-mono-nf-cn-extended.css')

function countRangeCodepoints(rangeText) {
  const set = new Set()
  for (const part of rangeText.split(',')) {
    const token = part.trim()
    if (!token) continue
    const match = token.match(/^U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$/)
    assert.ok(match, `非法 unicode-range 片段：${token}`)
    const start = parseInt(match[1], 16)
    const end = match[2] ? parseInt(match[2], 16) : start
    for (let cp = start; cp <= end; cp++) set.add(cp)
  }
  return set
}

test('cjk-common 拆分为高频 core 与 02..05 五包，完整覆盖 6763 字且旧冗余整包已清理', () => {
  const css = fs.readFileSync(mapleCssPath, 'utf8')
  assert.doesNotMatch(css, /-cjk-common\.woff2/)
  assert.doesNotMatch(css, /-cjk-extended\.woff2/)

  for (const stale of [
    'MapleMono-NF-CN-Regular-cjk-common.woff2',
    'MapleMono-NF-CN-Bold-cjk-common.woff2',
    'MapleMono-NF-CN-Regular-cjk-extended.woff2',
    'MapleMono-NF-CN-Bold-cjk-extended.woff2',
  ]) {
    assert.equal(fs.existsSync(path.join(fontDir, stale)), false, `旧整包应已清理：${stale}`)
  }

  for (const style of ['Regular', 'Bold']) {
    const union = new Set()
    let total = 0
    for (const part of ['core', '02', '03', '04', '05']) {
      const file = `MapleMono-NF-CN-${style}-cjk-common-${part}.woff2`
      assert.ok(fs.existsSync(path.join(fontDir, file)), `缺少分包文件：${file}`)
      const re = new RegExp(`@font-face\\s*\\{[^}]*${file.replace(/\./g, '\\.')}[^}]*unicode-range:\\s*([^;]+);`)
      const match = css.match(re)
      assert.ok(match, `CSS 缺少分包声明：${file}`)
      const cps = countRangeCodepoints(match[1])
      total += cps.size
      for (const cp of cps) union.add(cp)
    }
    assert.equal(total, 6763, `${style} 分包不应存在重复码点`)
    assert.equal(union.size, 6763, `${style} 分包应完整覆盖 6763 个常用字`)
    const coreBytes = fs.statSync(path.join(fontDir, `MapleMono-NF-CN-${style}-cjk-common-core.woff2`)).size
    assert.ok(coreBytes < 400_000, `${style} 高频核心包应显著小于 400 KB，实际 ${coreBytes}`)
  }
})

test('构建期文章拆分：索引仅含摘要 HTML 与元数据不含正文，正文独立映射且按日期倒序', () => {
  const { index, bodies } = buildPostsArtifacts()
  assert.ok(index.length >= 6)
  for (let i = 1; i < index.length; i++) {
    assert.ok(index[i - 1].createdRaw >= index[i].createdRaw, '文章索引应保持发布日期倒序')
  }
  for (const item of index) {
    assert.equal('body' in item, false, `索引项不应携带正文全文：${item.number}`)
    assert.ok(item.descriptionHtml.includes('<p>'), `索引项应包含构建期预渲染摘要：${item.number}`)
    assert.ok(typeof bodies[item.number] === 'string' && bodies[item.number].length > 50)
  }
})

test('PV 短时缓存正确命中、拆分缺失键并在 TTL 过期后自动失效', () => {
  clearViewCountCache()
  const t0 = 1_700_000_000_000
  writeCachedViewCounts({ '/post/a.html': 12, '/post/b.html': 34 }, t0)

  const hit = readCachedViewCounts(['/post/a.html', '/post/c.html'], t0 + 10_000)
  assert.deepEqual(hit.hits, { '/post/a.html': 12 })
  assert.deepEqual(hit.missing, ['/post/c.html'])

  const expired = readCachedViewCounts(['/post/a.html'], t0 + PV_CACHE_TTL_MS + 1)
  assert.deepEqual(expired.hits, {})
  assert.deepEqual(expired.missing, ['/post/a.html'])
  clearViewCountCache()
})

test('生产构建产物已完成首屏 JS 瘦身、关闭 prefetchLinks、内联首页图标与 Fontello swap 兜底', () => {
  const distDir = path.join(root, 'docs/.vitepress/dist')
  const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')
  const chunksDir = path.join(distDir, 'assets/chunks')
  const chunkFiles = fs.readdirSync(chunksDir)
  const themeFile = chunkFiles.find((f) => f.startsWith('theme.') && f.endsWith('.js'))
  assert.ok(themeFile, '应存在 theme chunk')
  const themeJs = fs.readFileSync(path.join(chunksDir, themeFile), 'utf8')

  // 关闭 VitePress 默认链接预取，避免首页弱网批量排队拉取空壳 post_*.lean.js。
  assert.ok(indexHtml.includes('\\"prefetchLinks\\":false') || indexHtml.includes('"prefetchLinks":false'))

  // 首页仅用内联 SVG 图标，不触发 Fontello 字体下载；同时 Fontello CSS 具备 font-display:swap 兜底。
  assert.ok(indexHtml.includes('class="ui-icon'))
  assert.equal(/\bicon-(shop|inbox|bookmark-empty|tag|heart|universal-access|calendar)\b/.test(indexHtml), false)
  const cssFile = fs.readdirSync(path.join(distDir, 'assets')).find((f) => f.startsWith('style.') && f.endsWith('.css'))
  const allCss = fs.readFileSync(path.join(distDir, 'assets', cssFile), 'utf8')
  assert.match(allCss, /font-family:Fontello;[^}]*font-display:swap/)

  // 客户端首屏 theme chunk 不再打包 gray-matter/js-yaml、Buffer 垫片或整篇正文原文，且非首屏视图已拆包。
  assert.equal(themeJs.includes('YAMLException'), false)
  assert.equal(themeJs.includes('Buffer.from'), false)
  assert.ok(themeJs.length < 150_000, `theme chunk 应显著瘦身，当前 ${(themeJs.length / 1024).toFixed(1)} KB`)
  assert.ok(chunkFiles.some((f) => f.startsWith('Post.') && f.endsWith('.js')), 'Post 视图应已独立拆包')
  assert.ok(chunkFiles.some((f) => f.startsWith('Panel.') && f.endsWith('.js')), 'Panel 弹窗应已独立拆包')
})

test('扩展汉字与 Nerd Font 声明已剥离至延迟样式文件，支持幂等注入且不进入首屏阻塞 CSS', () => {
  const primaryCss = fs.readFileSync(mapleCssPath, 'utf8')
  const extCss = fs.readFileSync(mapleExtCssPath, 'utf8')

  // 首屏字体样式不含扩展汉字与 Nerd Font；独立扩展样式完整保留 36 段按需 @font-face 且全部声明 font-display: swap。
  assert.doesNotMatch(primaryCss, /-(?:nerd-symbols|cjk-extended-)/)
  const extFaces = extCss.match(/@font-face\s*\{[^}]*\}/g) || []
  assert.equal(extFaces.length, 36, `扩展字体样式应包含 36 段 @font-face，实际 ${extFaces.length}`)
  for (const face of extFaces) {
    assert.match(face, /font-display:\s*swap/)
    assert.match(face, /unicode-range:/)
    const fileMatch = face.match(/\/fonts\/maple-mono-nf-cn\/([^?']+\.woff2)/)
    assert.ok(fileMatch, '扩展字体声明应指向本地 woff2 分包')
    assert.ok(fs.existsSync(path.join(fontDir, fileMatch[1])), `扩展字体文件缺失：${fileMatch[1]}`)
  }

  // 验证生产构建：
  // 1) dist/assets/ 中仅存在一份主样式 style.*.css（避免 VitePress 1.6.x 误选第二份 CSS 导致整站漏引主样式）；
  // 2) 独立延迟扩展样式原样输出在 dist/fonts/maple-mono-nf-cn/maple-mono-nf-cn-extended.css；
  // 3) dist/ 下所有 HTML 均正确引用该 style.*.css，且首屏 HTML 不预加载扩展字体样式。
  const distDir = path.join(root, 'docs/.vitepress/dist')
  const assetsDir = path.join(distDir, 'assets')
  const assetCssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'))
  assert.equal(assetCssFiles.length, 1, `dist/assets/ 应只包含 1 份主样式 CSS，实际：${assetCssFiles.join(', ')}`)
  const mainStyleFile = assetCssFiles[0]
  assert.match(mainStyleFile, /^style\..+\.css$/, `唯一主样式应为 style.*.css，实际：${mainStyleFile}`)

  const distExtCssPath = path.join(distDir, 'fonts/maple-mono-nf-cn/maple-mono-nf-cn-extended.css')
  assert.ok(fs.existsSync(distExtCssPath), '应将延迟扩展字体样式输出到 dist/fonts/maple-mono-nf-cn/maple-mono-nf-cn-extended.css')

  const builtMainCss = fs.readFileSync(path.join(assetsDir, mainStyleFile), 'utf8')
  assert.doesNotMatch(builtMainCss, /-(?:nerd-symbols|cjk-extended-)/)
  assert.doesNotMatch(
    builtMainCss,
    /\.(?:VPNav|VPSidebar|aurora-card|aurora-link|aurora-clip|header-transform)|--aplayer-bg|hljs-ln-numbers|markdown-body/,
    '已清理的 VitePress 默认主题与历史废弃样式不应回流至主 CSS'
  )
  assert.ok(builtMainCss.length < 180_000, `剥离后首屏 style.css 应小于 180 KB，当前 ${(builtMainCss.length / 1024).toFixed(1)} KB`)

  const htmlFiles = []
  function collectHtml(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) collectHtml(full)
      else if (entry.name.endsWith('.html')) htmlFiles.push(full)
    }
  }
  collectHtml(distDir)
  assert.ok(htmlFiles.length > 0, 'dist/ 下应生成 HTML 页面')
  for (const htmlFile of htmlFiles) {
    const html = fs.readFileSync(htmlFile, 'utf8')
    const rel = path.relative(distDir, htmlFile)
    assert.ok(
      html.includes(`href="/assets/${mainStyleFile}"`),
      `${rel} 应引用主样式 /assets/${mainStyleFile}`
    )
    assert.equal(
      html.includes('maple-mono-nf-cn-extended'),
      false,
      `${rel} 首屏 HTML 不应预加载扩展字体样式`
    )
  }

  // 验证幂等注入与 SSR 安全：无 DOM 时返回 null；重复调用仅向 head 追加一次 link。
  resetExtendedFontsState()
  assert.equal(ensureExtendedFontsLoaded('/assets/ext.css', null), null)
  const links = []
  const mockDoc = {
    createElement(tag) {
      const attrs = new Map()
      return {
        tag,
        rel: '',
        href: '',
        setAttribute(k, v) { attrs.set(k, v) },
        getAttribute(k) { return k === 'href' ? this.href : attrs.get(k) },
        hasAttribute(k) { return attrs.has(k) },
      }
    },
    head: {
      querySelector() {
        return links.find((el) => el.hasAttribute('data-maple-extended-fonts')) || null
      },
      appendChild(el) {
        links.push(el)
        return el
      },
    },
  }
  const first = ensureExtendedFontsLoaded('/assets/ext.css', mockDoc)
  const second = ensureExtendedFontsLoaded('/assets/ext.css', mockDoc)
  assert.equal(links.length, 1)
  assert.equal(first, second)
  assert.equal(first.rel, 'stylesheet')
  assert.equal(first.href, '/assets/ext.css')
  resetExtendedFontsState()
})

test('侧栏诗句字形预热按需触发：常规句仅预热常用分包不拉取扩展 CSS，生僻字句才提前注入扩展样式并在就绪后预热', () => {
  resetExtendedFontsState()
  assert.equal(preloadPoemFontGlyphs('花非花，雾非雾。', { doc: null }), false)

  const links = []
  const fontLoadCalls = []
  const loadListeners = []
  const mockDoc = {
    createElement(tag) {
      const attrs = new Map()
      return {
        tag,
        rel: '',
        href: '',
        sheet: null,
        setAttribute(k, v) { attrs.set(k, v) },
        getAttribute(k) { return k === 'href' ? this.href : attrs.get(k) },
        hasAttribute(k) { return attrs.has(k) },
        addEventListener(type, fn) {
          if (type === 'load') loadListeners.push(fn)
        },
      }
    },
    head: {
      querySelector() {
        return links.find((el) => el.hasAttribute('data-maple-extended-fonts')) || null
      },
      appendChild(el) {
        links.push(el)
        return el
      },
    },
    fonts: {
      load(spec, text) {
        fontLoadCalls.push({ spec, text })
        return Promise.resolve([])
      },
    },
  }

  // 1) 常规诗句不触发扩展样式注入，但会去重调用 document.fonts.load 预热当前句命中的常用分包。
  assert.equal(
    preloadPoemFontGlyphs('花非花，雾非雾。', {
      extendedFontsHref: EXTENDED_FONTS_HREF,
      needsExtended: false,
      doc: mockDoc,
    }),
    true
  )
  assert.equal(links.length, 0, '常规诗句不应提前注入扩展字体样式')
  assert.equal(fontLoadCalls.length, 1)
  assert.equal(fontLoadCalls[0].text, '花非，雾。')

  // 2) 含扩展生僻字诗句立即幂等注入扩展样式表，并在 link onload 后再触发一次 fonts.load 预热生僻字分包。
  assert.equal(
    preloadPoemFontGlyphs('红酥手，黄縢酒，', {
      extendedFontsHref: EXTENDED_FONTS_HREF,
      needsExtended: true,
      doc: mockDoc,
    }),
    true
  )
  assert.equal(links.length, 1, '含生僻字诗句应立即注入扩展字体样式')
  assert.equal(links[0].href, EXTENDED_FONTS_HREF)
  assert.equal(fontLoadCalls.length, 2)
  assert.equal(loadListeners.length, 1)
  loadListeners[0]()
  assert.equal(fontLoadCalls.length, 3, '扩展样式表 onload 后应补触一次 fonts.load 以预热扩展 woff2')
  assert.equal(fontLoadCalls[2].text, '红酥手，黄縢酒')
  resetExtendedFontsState()
})

test('站内视图路由映射与异步分包加载器支持去重缓存、预加载与失败重试', async () => {
  assert.equal(resolveViewName('/'), 'home')
  assert.equal(resolveViewName('/index.html'), 'home')
  assert.equal(resolveViewName('/post/about-huaixuji.html?from=home#top'), 'post')
  assert.equal(resolveViewName('/search.html?q=vitepress'), 'search')
  assert.equal(resolveViewName('/archive.html'), 'archive')
  assert.equal(resolveViewName('/category'), 'category')
  assert.equal(resolveViewName('/tag/'), 'tag')
  assert.equal(resolveViewName('/friend.html'), 'friend')
  assert.equal(resolveViewName('/about.html'), 'about')
  assert.equal(resolveViewName('/post/missing.html', true), 'notFound')

  const HomeComp = { name: 'Home' }
  const PostComp = { name: 'Post' }
  const SearchComp = { name: 'Search' }
  let postCalls = 0
  let searchCalls = 0
  let resolvePost

  const loader = createViewLoader(
    {
      post: () => {
        postCalls += 1
        return new Promise((resolve) => {
          resolvePost = () => resolve({ default: PostComp })
        })
      },
      search: () => {
        searchCalls += 1
        if (searchCalls === 1) return Promise.reject(new Error('network blip'))
        return Promise.resolve({ default: SearchComp })
      },
    },
    {
      syncViews: { home: HomeComp },
      defineAsync: (fn) => ({ __async: fn }),
    }
  )

  // 同步首页直接命中缓存，不触发异步预加载。
  assert.equal(loader.getCachedView('home'), HomeComp)
  assert.equal(loader.preloadViewByPath('/'), null)

  // 并发悬停预加载与点击加载共享同一次 import，解析后写入缓存。
  assert.equal(loader.getCachedView('post'), null)
  const p1 = loader.preloadViewByPath('/post/demo.html')
  const p2 = loader.loadView('post')
  assert.equal(postCalls, 1)
  resolvePost()
  const [r1, r2] = await Promise.all([p1, p2])
  assert.equal(r1, PostComp)
  assert.equal(r2, PostComp)
  assert.equal(loader.getCachedView('post'), PostComp)
  assert.equal(loader.preloadViewByPath('/post/other.html'), null)

  // 预加载失败时安全吞错、不污染缓存，后续点击可正常重试成功。
  const failedPreload = await loader.preloadViewByPath('/search.html')
  assert.equal(failedPreload, null)
  assert.equal(loader.getCachedView('search'), null)
  const retried = await loader.loadView('search')
  assert.equal(retried, SearchComp)
  assert.equal(searchCalls, 2)
  assert.equal(loader.getCachedView('search'), SearchComp)
})
