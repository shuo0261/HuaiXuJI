import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { collectExtendedPoemChars, loadSidebarPoems } from '../docs/.vitepress/sidebar-poems.js'
import {
  countPoemChars,
  DEFAULT_SIDEBAR_POEM,
  isCompactPoem,
  nextPoemStep,
  parseSidebarPoemsText,
  pickRandomPoem,
  POEM_TYPEWRITER_TIMINGS,
  poemNeedsExtendedFont,
  slicePoemLines,
} from '../docs/.vitepress/theme/poem-typewriter.js'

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
  assert.match(allCss, /#bg\.has-art\.is-portrait:before\{[^}]*opacity:0?\.18/)
  assert.match(allCss, /#bg\.has-art\.is-post-view:before\{/)
  assert.match(allCss, /#bg\.has-art\.is-portrait\.is-post-view:before\{opacity:0?\.18\}/)
  assert.match(
    allCss,
    /@media\s*\(min-width:\s*768px\)\{[^@]*#bg\.has-art\.is-portrait:before\{[^}]*opacity:0?\.16[^}]*\}[^@]*#bg\.has-art\.is-portrait\.is-post-view:before\{opacity:0?\.16\}/
  )
  assert.match(
    allCss,
    /@media\s*\(min-width:\s*1200px\)\{[^@]*#bg\.has-art\.is-portrait:before\{[^}]*--bg-portrait-wide-inset:\s*clamp\(0px,\s*calc\(\(100vw - 1440px\)\s*\*\s*0?\.44\)\s*,\s*460px\)[^}]*right:calc\(var\(--bg-portrait-right,[^}]*\+ var\(--bg-portrait-wide-inset\)\)[^}]*opacity:0?\.21[^}]*mask-image:linear-gradient\(to left,rgba\(0,0,0,\.86\) 0%,rgba\(0,0,0,\.98\) 6%,rgba\(0,0,0,\.98\) 60%[^}]*\}[^@]*#bg\.has-art\.is-portrait\.is-post-view:before\{opacity:0?\.21\}/
  )
  // 1600px 以上文章页沿用 --bg-portrait-wide-inset 内收站位、原体量与 0.21 透明度，避免被通用 .is-post-view 压小或贴边空旷，
  // 仅以温和上限（44vw/700px、84vh）和提前左侧柔边克制避让右侧目录。
  assert.match(
    allCss,
    /@media\s*\(min-width:\s*1600px\)\{[^@]*#bg\.has-art\.is-portrait\.is-post-view:before\{[^}]*width:var\(--bg-portrait-width,\s*min\(44vw,\s*680px\)\)[^}]*right:calc\(var\(--bg-portrait-right,[^}]*\+ var\(--bg-portrait-wide-inset\)\)[^}]*bottom:var\(--bg-portrait-bottom,[^}]*max-width:min\(44vw,\s*700px\)[^}]*max-height:min\(84vh,\s*calc\(100vh - 48px\)\)[^}]*opacity:0?\.21[^}]*mask-image:linear-gradient\(to left,rgba\(0,0,0,\.86\) 0%,rgba\(0,0,0,\.96\) 6%,rgba\(0,0,0,\.96\) 50%/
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
  assert.ok(indexHtml.includes('class="home-tagline"'))
  assert.ok(indexHtml.includes('写开发、部署，也记一点日常。'))
  assert.ok(indexHtml.includes('href="/feed.xml"'))
  assert.equal(indexHtml.includes('test@example.com'), false, '默认构建不应暴露占位邮箱 test@example.com')
  assert.equal(indexHtml.includes('class="post-thumb"'), false)
  assert.equal(indexHtml.includes('class="post-views"'), false)
  assert.match(indexHtml, /\/category\.html\?category=/)
  assert.match(indexHtml, /\/tag\.html\?tag=/)
  assert.doesNotMatch(allCss, /#home \.content \.post-summary\{[^}]*border-bottom:1px solid/)
  assert.match(allCss, /--post-hover-bg:/)
})

test('标签页采用自然紧凑的 flex-start 流式布局与统一 gap，避免尾行标签被 space-between 或定列网格拉开', () => {
  const cssDir = new URL('../docs/.vitepress/dist/assets/', import.meta.url)
  const allCss = fs.readdirSync(cssDir)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(new URL(f, cssDir), 'utf8'))
    .join('\n')

  assert.doesNotMatch(allCss, /#tag[^{]*\.content\{[^}]*justify-content:space-between/)
  assert.doesNotMatch(allCss, /#tag \.page>ul\.content\{[^}]*display:grid/)
  assert.match(
    allCss,
    /#tag \.page>ul\.content\{[^}]*display:flex[^}]*flex-wrap:wrap[^}]*justify-content:flex-start[^}]*gap:10px 12px/
  )
  assert.match(allCss, /#tag \.page>ul\.content>li\{[^}]*margin:0/)
})

test('侧栏诗句循环逐字输入与退格删除按两行顺序流转，且构建产物保留固定行高防跳动与减弱动画兜底', () => {
  const lines = ['劝君莫惜金缕衣，', '劝君惜取少年时。']
  const total = countPoemChars(lines)
  assert.equal(total, 16)

  // 验证逐字切片与光标所在行：第 1 行阶段停在行 0，进入第 2 行后移至行 1。
  assert.deepEqual(slicePoemLines(lines, 0), { visibleLines: ['', ''], caretLineIndex: 0 })
  assert.deepEqual(slicePoemLines(lines, 3), { visibleLines: ['劝君莫', ''], caretLineIndex: 0 })
  assert.deepEqual(slicePoemLines(lines, 8), { visibleLines: ['劝君莫惜金缕衣，', ''], caretLineIndex: 0 })
  assert.deepEqual(slicePoemLines(lines, 10), { visibleLines: ['劝君莫惜金缕衣，', '劝君'], caretLineIndex: 1 })
  assert.deepEqual(slicePoemLines(lines, 16), { visibleLines: ['劝君莫惜金缕衣，', '劝君惜取少年时。'], caretLineIndex: 1 })

  // 完整模拟一轮“逐字输入 → 完整停顿 → 逆序逐字删除 → 空白停顿 → 重启输入”。
  let state = { count: 0, phase: 'typing' }
  for (let i = 1; i <= total; i++) {
    state = nextPoemStep(state, total)
    assert.equal(state.count, i)
    if (i < total) {
      assert.equal(state.phase, 'typing')
      assert.equal(state.delayMs, POEM_TYPEWRITER_TIMINGS.typeMs)
    } else {
      assert.equal(state.phase, 'deleting')
      assert.equal(state.delayMs, POEM_TYPEWRITER_TIMINGS.holdFullMs)
    }
  }
  for (let i = total - 1; i >= 0; i--) {
    state = nextPoemStep(state, total)
    assert.equal(state.count, i)
    if (i > 0) {
      assert.equal(state.phase, 'deleting')
      assert.equal(state.delayMs, POEM_TYPEWRITER_TIMINGS.deleteMs)
    } else {
      assert.equal(state.phase, 'typing')
      assert.equal(state.delayMs, POEM_TYPEWRITER_TIMINGS.holdEmptyMs)
    }
  }
  // 下一轮继续从第 1 字重新开始循环。
  assert.deepEqual(nextPoemStep(state, total), {
    count: 1,
    phase: 'typing',
    delayMs: POEM_TYPEWRITER_TIMINGS.typeMs,
  })

  // 构建产物校验：SSR 首页含完整诗句无障碍文案（与 sidebar-poems.txt 首条一致），
  // 主 CSS 固定单行最小高度防跳动、支持长句紧凑排版与回退字体栈，且首屏分包支持 prefers-reduced-motion。
  const distDir = new URL('../docs/.vitepress/dist/', import.meta.url)
  const indexHtml = fs.readFileSync(new URL('index.html', distDir), 'utf8')
  const firstPoem = loadSidebarPoems()[0]
  const expectedFirstText = firstPoem.join('')
  assert.ok(
    indexHtml.includes(`aria-label="站点寄语：${expectedFirstText}"`),
    `SSR 首页应以 sidebar-poems.txt 首条诗句渲染无障碍文案：${expectedFirstText}`
  )
  for (const part of firstPoem) {
    assert.ok(indexHtml.includes(part), `SSR 首页应包含首条诗句片段：${part}`)
  }

  const assetsDir = new URL('assets/', distDir)
  const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'))
  assert.equal(cssFiles.length, 1)
  const builtCss = fs.readFileSync(new URL(cssFiles[0], assetsDir), 'utf8')
  assert.ok(builtCss.length < 180_000, `主样式超出 180 KB 预算：${builtCss.length} B`)
  assert.match(builtCss, /\.site-header \.poem-line\{[^}]*min-height:1\.85em[^}]*overflow-wrap:anywhere/)
  assert.match(builtCss, /\.site-header \.poem-line\{[^}]*min-height:1\.65em/)
  assert.match(builtCss, /\.site-header \.brand-poem\.is-compact\{[^}]*font-size:11px/)
  assert.match(builtCss, /\.site-header \.brand-poem\{[^}]*Noto Sans Mono CJK SC[^}]*SimSun/)

  const chunksDir = new URL('assets/chunks/', distDir)
  const themeFile = fs.readdirSync(chunksDir).find((f) => f.startsWith('theme.') && f.endsWith('.js'))
  const themeJs = fs.readFileSync(new URL(themeFile, chunksDir), 'utf8')
  assert.ok(themeJs.includes('prefers-reduced-motion: reduce'))
  // 校验诗句池已随独立数据文件注入构建产物，且 dist/sidebar-poems.txt 已原样输出供线上热改。
  assert.ok(themeJs.includes('劝君莫惜金缕衣，') && themeJs.includes('劝君惜取少年时。'), '构建首屏应注入独立诗句数据文件条目')
  assert.ok(themeJs.includes('/sidebar-poems.txt'), '客户端首屏分包应支持运行期热拉取 /sidebar-poems.txt')
  assert.ok(fs.existsSync(new URL('sidebar-poems.txt', distDir)), '生产构建产物应原样输出 dist/sidebar-poems.txt')
})

test('侧栏诗句数据文件支持注释、单行与双行拆分、缺失/空内容默认回退，且随机抽句避开连续重复', () => {
  // 1) 真实维护文件 docs/public/sidebar-poems.txt 仅保留少量通用示例诗句，既支持轮换演示又不入库个人诗句库。
  const loaded = loadSidebarPoems()
  assert.ok(loaded.length >= 2 && loaded.length <= 10, `默认示例诗句文件应保留少量通用示例，当前 ${loaded.length}`)
  assert.deepEqual(loaded[0], [...DEFAULT_SIDEBAR_POEM])

  // 2) 文本解析：跳过注释与空行，清理隐形控制/零宽字符，支持半角/全角竖线拆分，单行切片同样补齐 2 行固定槽位防跳动。
  const parsed = parseSidebarPoemsText('\uFEFF# 注释\n\n  人间有\u200B味是清欢。 \n行到水穷处，｜坐看云起时。\n第一句|第二句|第三句\n')
  assert.deepEqual(parsed, [
    ['人间有味是清欢。'],
    ['行到水穷处，', '坐看云起时。'],
    ['第一句', '第二句 第三句'],
  ])
  assert.deepEqual(slicePoemLines(['人间有味是清欢。'], 4, 2), {
    visibleLines: ['人间有味', ''],
    caretLineIndex: 0,
  })

  // 3) 长句紧凑判定与生僻字判定纯函数校验。
  assert.equal(isCompactPoem(['劝君莫惜金缕衣，', '劝君惜取少年时。']), false)
  assert.equal(isCompactPoem(['弃我去者，昨日之日不可留；', '乱我心者，今日之日多烦忧。']), false)
  assert.equal(isCompactPoem(['愁云淡淡雨潇潇，暮暮复朝朝。']), true)
  assert.equal(isCompactPoem(['再拜陈三愿：一愿郎君千岁，二愿妾身常健，', '三愿如同梁上燕，岁岁长相见。']), true)
  assert.equal(poemNeedsExtendedFont(['红酥手，黄縢酒，', '满城春色宫墙柳。'], '縢釭窅髣髴飖'), true)
  assert.equal(poemNeedsExtendedFont(['人间有味是清欢。'], '縢釭窅髣髴飖'), false)

  // 4) 文件缺失、空文件或仅含注释时稳妥回退默认诗句。
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'huaixu-poems-'))
  try {
    assert.deepEqual(loadSidebarPoems(path.join(dir, 'missing.txt')), [[...DEFAULT_SIDEBAR_POEM]])
    const emptyFile = path.join(dir, 'empty.txt')
    fs.writeFileSync(emptyFile, '# 仅注释\n   \n', 'utf8')
    assert.deepEqual(loadSidebarPoems(emptyFile), [[...DEFAULT_SIDEBAR_POEM]])
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }

  // 5) 随机抽句在多条时避开上一条，单条或空列表不抛错。
  const pool = [
    ['劝君莫惜金缕衣，', '劝君惜取少年时。'],
    ['人间有味是清欢。'],
  ]
  const nextPick = pickRandomPoem(pool, { excludeIndex: 0, random: () => 0 })
  assert.equal(nextPick.index, 1)
  assert.deepEqual(nextPick.lines, ['人间有味是清欢。'])
  assert.deepEqual(pickRandomPoem([], { random: () => 0 }).lines, [...DEFAULT_SIDEBAR_POEM])
})

test('docs/public/sidebar-poems.txt 全量数据无格式异常且全部字符均被本地 Maple Mono NF CN 字库完整覆盖', () => {
  const poemsPath = new URL('../docs/public/sidebar-poems.txt', import.meta.url)
  const raw = fs.readFileSync(poemsPath, 'utf8')
  const seen = new Set()

  for (const [idx, rawLine] of raw.replace(/^\uFEFF/, '').split(/\r?\n/).entries()) {
    const lineNo = idx + 1
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue
    assert.equal(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF\u00A0\u3000]/.test(rawLine), false, `第 ${lineNo} 行含异常控制/空白字符`)
    const pipeCount = (rawLine.match(/[|｜]/g) || []).length
    assert.ok(pipeCount <= 1, `第 ${lineNo} 行存在多个 | 分隔符：${rawLine}`)
    const rawParts = rawLine.trim().split(/[|｜]/)
    assert.equal(rawParts.some((p) => !p.trim()), false, `第 ${lineNo} 行存在空分段：${rawLine}`)
    const key = rawParts.map((p) => p.trim()).join('|')
    assert.equal(seen.has(key), false, `第 ${lineNo} 行存在重复诗句：${rawLine}`)
    seen.add(key)
  }

  // 校验全部去重字符 100% 落在首屏或延迟扩展 Maple Mono NF CN (weight 400) unicode-range 范围内（0 缺字）。
  const collectWeight400Codepoints = (cssUrl) => {
    const css = fs.readFileSync(cssUrl, 'utf8')
    const set = new Set()
    for (const m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
      const body = m[1]
      const weight = (body.match(/font-weight:\s*(\d+)/) || [])[1] || '400'
      if (weight !== '400') continue
      const range = (body.match(/unicode-range:\s*([^;]+);/) || [])[1] || ''
      for (const token of range.split(',')) {
        const hit = token.trim().match(/^U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$/)
        if (!hit) continue
        const start = parseInt(hit[1], 16)
        const end = hit[2] ? parseInt(hit[2], 16) : start
        for (let cp = start; cp <= end; cp++) set.add(cp)
      }
    }
    return set
  }

  const primaryCps = collectWeight400Codepoints(new URL('../docs/.vitepress/theme/assets/maple-mono-nf-cn.css', import.meta.url))
  const extendedCps = collectWeight400Codepoints(new URL('../docs/public/fonts/maple-mono-nf-cn/maple-mono-nf-cn-extended.css', import.meta.url))
  const loaded = loadSidebarPoems()
  const missing = []
  for (const entry of loaded) {
    for (const line of entry) {
      for (const ch of Array.from(line)) {
        const cp = ch.codePointAt(0)
        if (!primaryCps.has(cp) && !extendedCps.has(cp)) {
          missing.push(`${ch}(U+${cp.toString(16).toUpperCase()})`)
        }
      }
    }
  }
  assert.deepEqual(missing, [], `发现未覆盖缺字：${missing.join(', ')}`)

  // 构建期生僻字收集器应精准识别出用户增补诗句中命中扩展分包的生僻字，且不包含常规字。
  assert.equal(collectExtendedPoemChars(loaded), '')
  const extendedChars = collectExtendedPoemChars([['红酥手，黄縢酒，', '满城春色宫墙柳。']])
  assert.ok(extendedChars.includes('縢'), 'collectExtendedPoemChars 应识别扩展生僻字：縢')
  assert.equal(extendedChars.includes('花'), false)
})

test('移动端首页手账眉批、预计阅读时长与抽屉诗签/纸背入口仅在移动断点生效，不影响桌面端且严守 180 KB 预算', () => {
  const distDir = new URL('../docs/.vitepress/dist/', import.meta.url)
  const indexHtml = fs.readFileSync(new URL('index.html', distDir), 'utf8')
  const assetsDir = new URL('assets/', distDir)
  const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'))
  assert.equal(cssFiles.length, 1)
  const builtCss = fs.readFileSync(new URL(cssFiles[0], assetsDir), 'utf8')

  // 1) SSR 首页包含移动端抽屉诗签容器、顶栏搜索快捷图标、首页手账眉批与构建期预计阅读时长文案（仍全部使用内联 SVG，不触发 Fontello）。
  assert.ok(indexHtml.includes('class="header-actions"'))
  assert.match(indexHtml, /href="\/search\.html"[^>]*class="header-search-btn"[^>]*aria-label="站内搜索"/)
  assert.ok(indexHtml.includes('class="mobile-drawer-note"'))
  assert.ok(indexHtml.includes('class="drawer-poem-text"'))
  // 单条默认诗句时不渲染无意义的“换一句”按钮，但前端脚本保留多句切签逻辑，站主补充诗句后即可自动出现。
  const chunksDir = new URL('assets/chunks/', distDir)
  const themeFile = fs.readdirSync(chunksDir).find((f) => f.startsWith('theme.') && f.endsWith('.js'))
  const themeJs = fs.readFileSync(new URL(themeFile, chunksDir), 'utf8')
  if (loadSidebarPoems().length > 1) {
    assert.ok(indexHtml.includes('aria-label="换一句诗签"'))
  } else {
    assert.equal(indexHtml.includes('aria-label="换一句诗签"'), false)
    assert.ok(themeJs.includes('换一句诗签'))
  }
  assert.ok(indexHtml.includes('class="mobile-list-note"'))
  assert.ok(indexHtml.includes('手账拾录 · 共'))
  assert.ok(indexHtml.includes('class="post-reading-time"'))
  assert.match(indexHtml, /约 \d+ 分钟阅读/)

  // 2) 桌面端默认隐藏新增移动端细节，仅在 < 1024px / < 768px 断点展开，且不破坏首页卡片整区点击覆盖与 180 KB 预算。
  assert.match(builtCss, /\.site-header \.header-actions\{display:none\}/)
  assert.match(builtCss, /\.site-header \.mobile-drawer-note\{display:none\}/)
  assert.match(builtCss, /#home \.mobile-list-note,#home \.post-meta \.post-reading-time\{display:none\}/)
  assert.match(builtCss, /@media\s*\(max-width:\s*1023px\)\{[\s\S]*\.site-header \.header-actions\{display:inline-flex;align-items:center;gap:6px;flex:none\}[\s\S]*\.site-header \.mobile-drawer-note\{display:flex/)
  assert.match(builtCss, /@media\s*\(max-width:\s*767px\)\{[\s\S]*#home \.mobile-list-note\{display:flex[\s\S]*#home \.post-meta \.post-reading-time\{display:flex\}/)
  assert.doesNotMatch(builtCss, /@media\s*\(max-width:\s*767px\)\{[^@]*#home \.post-title\{[^}]*position:relative/)
  assert.ok(builtCss.length < 180_000, `主样式超出 180 KB 预算：${builtCss.length} B`)
})
