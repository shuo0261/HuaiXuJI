import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { loadSidebarPoems } from '../docs/.vitepress/sidebar-poems.js'
import {
  countPoemChars,
  DEFAULT_SIDEBAR_POEM,
  nextPoemStep,
  parseSidebarPoemsText,
  pickRandomPoem,
  POEM_TYPEWRITER_TIMINGS,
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
  assert.ok(indexHtml.includes('href="/feed.xml"'))
  assert.ok(indexHtml.includes('href="mailto:ahildegardzimba1@gmail.com"'))
  assert.match(indexHtml, /href="mailto:ahildegardzimba1@gmail\.com"[^>]*aria-label="发送邮件：ahildegardzimba1@gmail\.com"/)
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

  // 构建产物校验：SSR 首页含完整诗句无障碍文案，主 CSS 固定单行最小高度防跳动，且首屏分包支持 prefers-reduced-motion。
  const distDir = new URL('../docs/.vitepress/dist/', import.meta.url)
  const indexHtml = fs.readFileSync(new URL('index.html', distDir), 'utf8')
  assert.match(indexHtml, /class="brand-poem"[^>]*aria-label="站点寄语：劝君莫惜金缕衣，劝君惜取少年时。"/)
  assert.ok(indexHtml.includes('劝君莫惜金缕衣，') && indexHtml.includes('劝君惜取少年时。'))

  const assetsDir = new URL('assets/', distDir)
  const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'))
  assert.equal(cssFiles.length, 1)
  const builtCss = fs.readFileSync(new URL(cssFiles[0], assetsDir), 'utf8')
  assert.ok(builtCss.length < 180_000, `主样式超出 180 KB 预算：${builtCss.length} B`)
  assert.match(builtCss, /\.site-header \.poem-line\{[^}]*min-height:1\.85em/)
  assert.match(builtCss, /\.site-header \.poem-line\{[^}]*min-height:1\.65em/)

  const chunksDir = new URL('assets/chunks/', distDir)
  const themeFile = fs.readdirSync(chunksDir).find((f) => f.startsWith('theme.') && f.endsWith('.js'))
  const themeJs = fs.readFileSync(new URL(themeFile, chunksDir), 'utf8')
  assert.ok(themeJs.includes('prefers-reduced-motion: reduce'))
  assert.ok(themeJs.includes('人间有味是清欢。') && themeJs.includes('行到水穷处，'), '构建首屏应注入独立诗句数据文件条目')
})

test('侧栏诗句数据文件支持注释、单行与双行拆分、缺失/空内容默认回退，且随机抽句避开连续重复', () => {
  // 1) 真实维护文件 docs/sidebar-poems.txt 可正确加载且首条为默认诗句。
  const loaded = loadSidebarPoems()
  assert.ok(loaded.length >= 2, '独立诗句文件应至少包含多条可轮换诗句')
  assert.deepEqual(loaded[0], [...DEFAULT_SIDEBAR_POEM])
  assert.ok(loaded.some((entry) => entry.length === 1), '应包含单行语录示例')
  assert.ok(loaded.some((entry) => entry.length === 2), '应包含两行诗句示例')

  // 2) 文本解析：跳过注释与空行，支持半角/全角竖线拆分，单行切片同样补齐 2 行固定槽位防跳动。
  const parsed = parseSidebarPoemsText('\uFEFF# 注释\n\n  人间有味是清欢。 \n行到水穷处，｜坐看云起时。\n第一句|第二句|第三句\n')
  assert.deepEqual(parsed, [
    ['人间有味是清欢。'],
    ['行到水穷处，', '坐看云起时。'],
    ['第一句', '第二句 第三句'],
  ])
  assert.deepEqual(slicePoemLines(['人间有味是清欢。'], 4, 2), {
    visibleLines: ['人间有味', ''],
    caretLineIndex: 0,
  })

  // 3) 文件缺失、空文件或仅含注释时稳妥回退默认诗句。
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'huaixu-poems-'))
  try {
    assert.deepEqual(loadSidebarPoems(path.join(dir, 'missing.txt')), [[...DEFAULT_SIDEBAR_POEM]])
    const emptyFile = path.join(dir, 'empty.txt')
    fs.writeFileSync(emptyFile, '# 仅注释\n   \n', 'utf8')
    assert.deepEqual(loadSidebarPoems(emptyFile), [[...DEFAULT_SIDEBAR_POEM]])
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }

  // 4) 随机抽句在多条时避开上一条，单条或空列表不抛错。
  const pool = [
    ['劝君莫惜金缕衣，', '劝君惜取少年时。'],
    ['人间有味是清欢。'],
  ]
  const nextPick = pickRandomPoem(pool, { excludeIndex: 0, random: () => 0 })
  assert.equal(nextPick.index, 1)
  assert.deepEqual(nextPick.lines, ['人间有味是清欢。'])
  assert.deepEqual(pickRandomPoem([], { random: () => 0 }).lines, [...DEFAULT_SIDEBAR_POEM])
})
