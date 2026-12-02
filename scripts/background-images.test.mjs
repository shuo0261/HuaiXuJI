import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  collectBackgroundPaths,
  collectPortraitMetadata,
  collectPortraitPaths,
  isPortraitBackgroundPath,
  MAX_BACKGROUND_BYTES,
  readImageDimensions,
} from '../docs/.vitepress/background-images.js'
import {
  computePortraitStyleVars,
  formatPortraitDisplayName,
  resolveScreenTier,
  selectBackgroundForViewport,
  SMALL_PORTRAIT_MAX_BYTES,
} from '../docs/.vitepress/theme/portrait-layout.js'
import {
  buildSiteFriendCard,
  copyTextSafely,
  formatSiteFriendCopyText,
} from '../docs/.vitepress/theme/friend-card.js'

// 在独立临时目录验证构建清单，不写入用户图片池，也不要求测试文件拥有有效图片内容。
test('缺失或空图片目录生成空清单', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'huaixu-bg-'))
  try {
    assert.deepEqual(collectBackgroundPaths(path.join(directory, 'missing')), [])
    assert.deepEqual(collectBackgroundPaths(directory), [])
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('筛选格式、大小和普通文件，仅输出编码后的路径', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'huaixu-bg-'))
  const warnings = []
  try {
    for (const name of ['a.jpg', 'b.JPEG', 'c.PNG', 'd.webp', 'e.avif', '山 景.png', 'notes.txt', 'ignored.svg']) {
      fs.writeFileSync(path.join(directory, name), 'test fixture')
    }
    fs.mkdirSync(path.join(directory, 'directory.png'))
    fs.writeFileSync(path.join(directory, 'limit.jpg'), Buffer.alloc(MAX_BACKGROUND_BYTES))
    fs.writeFileSync(path.join(directory, 'too-big.png'), Buffer.alloc(MAX_BACKGROUND_BYTES + 1))
    const paths = collectBackgroundPaths(directory, message => warnings.push(message))
    assert.equal(paths.length, 7)
    assert.ok(paths.includes('/img/a.jpg') && paths.includes('/img/e.avif'))
    assert.ok(paths.includes('/img/' + encodeURIComponent('山 景.png')))
    assert.ok(paths.includes('/img/limit.jpg'))
    assert.ok(!paths.some(value => value.includes('too-big') || value.includes('directory')))
    assert.ok(paths.every(value => value.startsWith('/img/') && !value.startsWith('data:')))
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /too-big\.png/)
    assert.equal(fs.statSync(path.join(directory, 'too-big.png')).size, MAX_BACKGROUND_BYTES + 1)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('立绘池同时识别 portraits 子目录与顶层立绘命名约定，并排除普通风景图与超限文件', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'huaixu-portrait-'))
  const portraitsDir = path.join(directory, 'portraits')
  const warnings = []
  try {
    fs.mkdirSync(portraitsDir)
    fs.writeFileSync(path.join(portraitsDir, 'hutao.webp'), 'portrait fixture')
    fs.writeFileSync(path.join(portraitsDir, 'too-big-portrait.png'), Buffer.alloc(MAX_BACKGROUND_BYTES + 1))
    fs.writeFileSync(path.join(directory, '海灯节.jpg'), 'scene fixture')
    fs.writeFileSync(path.join(directory, 'portrait-furina.png'), 'top portrait')
    fs.writeFileSync(path.join(directory, '甘雨立绘.webp'), 'cn portrait')
    fs.writeFileSync(path.join(directory, 'stand_ganyu.avif'), 'stand portrait')

    const portraits = collectPortraitPaths(directory, portraitsDir, (message) => warnings.push(message))
    assert.equal(portraits[0], '/img/portraits/hutao.webp')
    assert.deepEqual(
      [...portraits].sort(),
      [
        '/img/portraits/hutao.webp',
        '/img/portrait-furina.png',
        '/img/stand_ganyu.avif',
        '/img/' + encodeURIComponent('甘雨立绘.webp'),
      ].sort()
    )
    assert.equal(warnings.length, 1)
    assert.match(warnings[0], /too-big-portrait\.png/)

    assert.equal(isPortraitBackgroundPath('/img/portraits/any.png'), true)
    assert.equal(isPortraitBackgroundPath('/img/portrait-hutao.webp'), true)
    assert.equal(isPortraitBackgroundPath('/img/' + encodeURIComponent('甘雨立绘.webp')), true)
    assert.equal(isPortraitBackgroundPath('/img/' + encodeURIComponent('海灯节.jpg')), false)
  } finally {
    fs.rmSync(directory, { recursive: true, force: true })
  }
})

test('立绘尺寸解析与视觉归一化覆盖不同长宽比（极瘦/瘦长/标准/宽构图）及缺省兜底', () => {
  // 对现有 portraits 目录内已放入的真实立绘验证宽高与字节数解析，并确认三档屏幕均有可用候选（目录为空时跳过）。
  const portraits = collectPortraitPaths()
  if (portraits.length) {
    const meta = collectPortraitMetadata(portraits)
    for (const item of portraits) {
      assert.ok(meta[item]?.width > 0 && meta[item]?.height > 0, `应正确解析立绘尺寸：${item}`)
      assert.ok(meta[item]?.ratio > 0)
      assert.ok(meta[item]?.bytes > 0 && meta[item]?.bytes <= MAX_BACKGROUND_BYTES, `应记录合法文件字节数：${item}`)
    }
    for (const [tier, width] of [['small', 390], ['medium', 1024], ['large', 1440]]) {
      const picked = selectBackgroundForViewport({
        portraitImages: portraits,
        portraitMeta: meta,
        viewportWidth: width,
        random: () => 0,
      })
      assert.equal(picked.tier, tier)
      assert.ok(picked.candidates.length > 0, `${tier} 档位应有可用立绘候选`)
      assert.ok(picked.selected, `${tier} 档位应选中立绘`)
    }
  }
  assert.equal(readImageDimensions('./__non-existent-file__.webp'), null)

  // 极瘦竖图（琳妮特 0.395）加大内收；瘦长竖图（芭芭拉 0.51）高挑内收；标准立绘（八重神子 0.81）基准；宽构图（坎蒂斯 1.14 / 雷泽 1.40）放宽展幅并抬高底距。
  const ultraSlim = computePortraitStyleVars({ width: 600, height: 1519, ratio: 0.395 })
  const slim = computePortraitStyleVars({ width: 1080, height: 2133, ratio: 0.5063 })
  const standard = computePortraitStyleVars({ width: 719, height: 891, ratio: 0.807 })
  const mediumWide = computePortraitStyleVars({ width: 1080, height: 950, ratio: 1.1368 })
  const wide = computePortraitStyleVars({ width: 1080, height: 770, ratio: 1.4026 })
  const fallback = computePortraitStyleVars(null)

  assert.equal(ultraSlim['--bg-portrait-height'], '84vh')
  assert.match(ultraSlim['--bg-portrait-right'], /128px/)
  assert.equal(standard['--bg-portrait-height'], '82vh')
  assert.match(standard['--bg-portrait-right'], /84px/)
  assert.equal(slim['--bg-portrait-height'], '84vh')
  assert.match(slim['--bg-portrait-right'], /116px/)
  assert.match(mediumWide['--bg-portrait-width'], /760px/)
  assert.match(mediumWide['--bg-portrait-right'], /64px/)
  assert.match(mediumWide['--bg-portrait-bottom'], /56px/)
  assert.equal(wide['--bg-portrait-height'], '68vh')
  assert.match(wide['--bg-portrait-width'], /760px/)
  assert.match(wide['--bg-portrait-right'], /64px/)
  assert.match(wide['--bg-portrait-bottom'], /56px/)
  assert.equal(fallback['--bg-portrait-height'], '82vh')
  assert.match(fallback['--bg-portrait-width'], /680px/)
  assert.match(fallback['--bg-portrait-right'], /84px/)
  // 手机端立绘已适度调大占比（基准 82vw × 66dvh），桌面端尺寸与位置保持零改动。
  assert.match(standard['--bg-portrait-mobile-width'], /82vw/)
  assert.match(standard['--bg-portrait-mobile-height'], /66dvh/)
  assert.match(fallback['--bg-portrait-mobile-width'], /82vw/)
  assert.match(fallback['--bg-portrait-mobile-height'], /66dvh/)
})

test('按视口宽度划分小/中/大屏三档并综合尺寸、长宽比与体积筛选候选图，空档位自动回退可用图池', () => {
  assert.equal(resolveScreenTier(390), 'small')
  assert.equal(resolveScreenTier(768), 'medium')
  assert.equal(resolveScreenTier(1440), 'large')

  const portraitImages = [
    '/img/portraits/yae.webp',
    '/img/portraits/hutao.webp',
    '/img/portraits/raiden.webp',
    '/img/portraits/thoma.webp',
    '/img/portraits/ganyu.webp',
    '/img/portraits/razor.webp',
  ]
  const portraitMeta = {
    '/img/portraits/yae.webp': { width: 719, height: 891, ratio: 0.807, bytes: 68_424 },
    '/img/portraits/hutao.webp': { width: 1310, height: 1800, ratio: 0.7278, bytes: SMALL_PORTRAIT_MAX_BYTES },
    '/img/portraits/raiden.webp': { width: 1241, height: 1600, ratio: 0.7756, bytes: SMALL_PORTRAIT_MAX_BYTES + 20_000 },
    '/img/portraits/thoma.webp': { width: 897, height: 896, ratio: 1.0011, bytes: 70_816 },
    '/img/portraits/ganyu.webp': { width: 1320, height: 2570, ratio: 0.5136, bytes: 180_072 },
    '/img/portraits/razor.webp': { width: 1080, height: 770, ratio: 1.4026, bytes: 78_066 },
  }

  // 小屏仅挑选轻快竖构图（<= 1800px、ratio <= 0.95、<= 150 KiB），避开偏重图、近方图、超高图与横图。
  const smallPick = selectBackgroundForViewport({
    portraitImages,
    portraitMeta,
    viewportWidth: 390,
    random: () => 0,
  })
  assert.equal(smallPick.tier, 'small')
  assert.equal(smallPick.isPortrait, true)
  assert.deepEqual(smallPick.candidates, ['/img/portraits/yae.webp', '/img/portraits/hutao.webp'])
  assert.equal(smallPick.selected, '/img/portraits/yae.webp')

  // 中屏接纳竖图与近方图（ratio <= 1.05、<= 2400px），避开 2570px 超高图与 1.40 横图。
  const mediumPick = selectBackgroundForViewport({
    portraitImages,
    portraitMeta,
    viewportWidth: 1024,
    random: () => 0,
  })
  assert.equal(mediumPick.tier, 'medium')
  assert.deepEqual(mediumPick.candidates, [
    '/img/portraits/yae.webp',
    '/img/portraits/hutao.webp',
    '/img/portraits/raiden.webp',
    '/img/portraits/thoma.webp',
  ])

  // 大屏优先长边 >= 1000px 的高清立绘与宽展构图，将 < 1000px 的轻量小图留给中小屏原生呈现。
  const largePick = selectBackgroundForViewport({
    portraitImages,
    portraitMeta,
    viewportWidth: 1440,
    random: () => 0.99,
  })
  assert.equal(largePick.tier, 'large')
  assert.deepEqual(largePick.candidates, [
    '/img/portraits/hutao.webp',
    '/img/portraits/raiden.webp',
    '/img/portraits/ganyu.webp',
    '/img/portraits/razor.webp',
  ])
  assert.equal(largePick.selected, '/img/portraits/razor.webp')

  // 当小屏池全为超高图/横图导致严格档位为空时，应优先回退到可用竖图，绝不空选。
  const fallbackPick = selectBackgroundForViewport({
    portraitImages: ['/img/portraits/ganyu.webp', '/img/portraits/razor.webp'],
    portraitMeta,
    viewportWidth: 390,
    random: () => 0,
  })
  assert.deepEqual(fallbackPick.candidates, ['/img/portraits/ganyu.webp'])
  assert.equal(fallbackPick.selected, '/img/portraits/ganyu.webp')

  // 当大屏池仅剩轻量小图导致严格档位为空时，应平滑回退全池，绝不空选。
  const largeFallback = selectBackgroundForViewport({
    portraitImages: ['/img/portraits/yae.webp'],
    portraitMeta,
    viewportWidth: 1440,
    random: () => 0,
  })
  assert.deepEqual(largeFallback.candidates, ['/img/portraits/yae.webp'])
  assert.equal(largeFallback.selected, '/img/portraits/yae.webp')

  // 立绘池为空时自动回退普通场景背景池，同样保证小屏可正常出图。
  const sceneFallback = selectBackgroundForViewport({
    portraitImages: [],
    backgroundImages: ['/img/scene.jpg'],
    backgroundMeta: { '/img/scene.jpg': { width: 1920, height: 1080, ratio: 1.7778 } },
    viewportWidth: 390,
    random: () => 0,
  })
  assert.equal(sceneFallback.isPortrait, false)
  assert.equal(sceneFallback.selected, '/img/scene.jpg')
  assert.equal(sceneFallback.canSwitch, false)
})

test('纸背立绘友好名称格式化隐藏路径与扩展名，手动“换一张”在多候选时避开当前图', () => {
  assert.equal(formatPortraitDisplayName('/img/portraits/' + encodeURIComponent('迪卢克.webp')), '迪卢克')
  assert.equal(formatPortraitDisplayName('/img/portraits/' + encodeURIComponent('刻晴1.webp')), '刻晴1')
  assert.equal(formatPortraitDisplayName('/img/portrait-furina.png'), 'furina')
  assert.equal(formatPortraitDisplayName('/img/' + encodeURIComponent('甘雨立绘.webp')), '甘雨')
  assert.equal(formatPortraitDisplayName('/img/' + encodeURIComponent('海灯节.jpg')), '海灯节')
  assert.equal(formatPortraitDisplayName(''), '')
  // 输出绝不包含目录斜杠或文件扩展名。
  assert.equal(formatPortraitDisplayName('/img/portraits/hutao.webp').includes('/'), false)
  assert.equal(formatPortraitDisplayName('/img/portraits/hutao.webp').includes('.webp'), false)

  const portraitImages = ['/img/portraits/yae.webp', '/img/portraits/hutao.webp']
  const portraitMeta = {
    '/img/portraits/yae.webp': { width: 719, height: 891, ratio: 0.807, bytes: 68_424 },
    '/img/portraits/hutao.webp': { width: 1310, height: 1800, ratio: 0.7278, bytes: 120_000 },
  }
  // 当同档有 2 张候选且 exclude 当前第一张时，即使 random() 为 0 也应切到另一张。
  const switched = selectBackgroundForViewport({
    portraitImages,
    portraitMeta,
    viewportWidth: 390,
    exclude: '/img/portraits/yae.webp',
    random: () => 0,
  })
  assert.equal(switched.canSwitch, true)
  assert.equal(switched.selected, '/img/portraits/hutao.webp')

  // 单图池时标记 canSwitch 为 false 且稳妥返回唯一图。
  const single = selectBackgroundForViewport({
    portraitImages: ['/img/portraits/yae.webp'],
    portraitMeta,
    viewportWidth: 390,
    exclude: '/img/portraits/yae.webp',
    random: () => 0,
  })
  assert.equal(single.canSwitch, false)
  assert.equal(single.selected, '/img/portraits/yae.webp')
})

test('友链页本站信息名片正确组装、格式化复制文案并支持 Clipboard API 与 textarea 回退复制', async () => {
  // 未配置正式域名且无浏览器 origin（SSR）时，不输出虚假网址，头像保留本地相对路径。
  const ssrCard = buildSiteFriendCard({
    title: '槐序霁',
    subtitle: '槐序初霁 花落满径',
    siteUrl: '',
    avatar: '',
    defaultAvatar: '/assets/apple-touch-icon.png',
    currentOrigin: '',
  })
  assert.equal(ssrCard.url, '')
  assert.equal(ssrCard.avatar, '/assets/apple-touch-icon.png')
  assert.equal(ssrCard.fields.some((f) => f.key === 'url'), false)
  assert.deepEqual(ssrCard.displayFields.map((f) => f.key), ['name', 'description'])
  assert.equal(formatSiteFriendCopyText(ssrCard), '名称：槐序霁\n简介：槐序初霁 花落满径\n头像：/assets/apple-touch-icon.png')

  // 配置正式域名或具备浏览器 origin 时，页面展示仍隐藏链接与头像，但一键复制文本自动带入完整链接与头像。
  const liveCard = buildSiteFriendCard({
    title: '槐序霁',
    subtitle: '槐序初霁 花落满径',
    siteUrl: '',
    avatar: '',
    defaultAvatar: '/assets/apple-touch-icon.png',
    currentOrigin: 'https://blog.example.com',
  })
  assert.equal(liveCard.url, 'https://blog.example.com')
  assert.equal(liveCard.avatar, 'https://blog.example.com/assets/apple-touch-icon.png')
  assert.deepEqual(liveCard.displayFields.map((f) => f.key), ['name', 'description'])
  assert.equal(
    formatSiteFriendCopyText(liveCard),
    '名称：槐序霁\n简介：槐序初霁 花落满径\n链接：https://blog.example.com\n头像：https://blog.example.com/assets/apple-touch-icon.png'
  )

  // 1) Clipboard API 可用时优先写入；
  let copied = ''
  const okModern = await copyTextSafely('测试名片', {
    clipboard: { writeText: async (text) => { copied = text } },
  }, null)
  assert.equal(okModern, true)
  assert.equal(copied, '测试名片')

  // 2) Clipboard API 抛错时平滑回退到 textarea + execCommand('copy')；
  let fallbackSelected = ''
  let removed = false
  const mockDoc = {
    createElement() {
      return {
        value: '',
        style: {},
        setAttribute() {},
        select() { fallbackSelected = this.value },
        remove() { removed = true },
      }
    },
    body: { appendChild() {} },
    execCommand(cmd) { return cmd === 'copy' },
  }
  const okFallback = await copyTextSafely('回退名片', {
    clipboard: { writeText: async () => { throw new Error('denied') } },
  }, mockDoc)
  assert.equal(okFallback, true)
  assert.equal(fallbackSelected, '回退名片')
  assert.equal(removed, true)

  // 3) 两者均不可用时返回 false 而不抛异常。
  assert.equal(await copyTextSafely('无能力环境', null, null), false)
})

test('构建产物已将纸背立绘切换迁入背景主题弹窗、移除角落悬浮胶囊，且友链名片与主样式严守 180 KB 预算', () => {
  const distDir = new URL('../docs/.vitepress/dist/', import.meta.url)
  const friendHtml = fs.readFileSync(new URL('friend.html', distDir), 'utf8')
  assert.match(friendHtml, /class="me site-card"/)
  assert.match(friendHtml, /class="site-card-copy cursor"/)
  assert.match(friendHtml, /一键复制本站信息/)
  // 友链名片界面不单独展示“链接”与“头像”标签，仅在复制文本中携带。
  const cardMatch = friendHtml.match(/<section class="me site-card"[\s\S]*?<\/section>/)
  assert.ok(cardMatch, '友链页应包含本站信息名片区块')
  assert.equal(cardMatch[0].includes('<dt>链接</dt>'), false, '友链名片不应单独展示链接行')
  assert.equal(cardMatch[0].includes('<dt>头像</dt>'), false, '友链名片不应单独展示头像行')
  // 友链列表卡片常显头像、名称与简介，悬停不再将信息层滑出变空白。
  assert.match(friendHtml, /class="friend-card cursor"/)
  assert.match(friendHtml, /class="friend-description"/)

  const assetsDir = new URL('assets/', distDir)
  const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'))
  assert.equal(cssFiles.length, 1, '主样式必须保持唯一一份')
  const builtCss = fs.readFileSync(new URL(cssFiles[0], assetsDir), 'utf8')
  assert.ok(builtCss.length < 180_000, `主样式超出 180 KB 预算：${builtCss.length} B`)
  assert.equal(builtCss.includes('.bg-art-dock'), false, '角落悬浮纸背胶囊样式应已移除')
  assert.match(builtCss, /\.theme-switch\[data-v-/)
  assert.match(builtCss, /#friend \.site-card\{/)
  assert.equal(
    /#friend \.content li>a:hover \.info\{[^}]*translateY\(-100%\)/.test(builtCss),
    false,
    '友链卡片悬停不应再将 .info 滑出造成空白框'
  )
  // 壳层保持全尺寸“短内容贴底、长内容随流下推”：移动/平板用纵向 flex 撑满视口，桌面双栏用 1fr auto 行轨且侧栏跨两行。
  assert.match(builtCss, /#app\{[^}]*display:flex[^}]*flex-direction:column[^}]*min-height:100dvh/)
  assert.match(builtCss, /#app \.site-shell\{[^}]*flex:1 0 auto[^}]*display:flex[^}]*flex-direction:column/)
  assert.match(builtCss, /#app \.site-shell \.main\{[^}]*flex:1 0 auto/)
  assert.match(builtCss, /#app \.site-shell\{[^}]*grid-template-rows:1fr auto/)
  assert.match(builtCss, /#app \.site-shell>\.site-header\{[^}]*grid-row:1\s*\/\s*span 2/)
  assert.match(builtCss, /#app \.site-shell>footer\{[^}]*grid-row:2/)

  // 确认“背景主题”弹窗按需分包已包含当前立绘提示与“换一张”按钮，且首页 theme chunk 不再输出独立浮标。
  const chunksDir = new URL('assets/chunks/', distDir)
  const chunkFiles = fs.readdirSync(chunksDir)
  const panelChunk = chunkFiles.find((f) => f.startsWith('Panel.') && f.endsWith('.js'))
  const themeChunk = chunkFiles.find((f) => f.startsWith('theme.') && f.endsWith('.js'))
  assert.ok(panelChunk, '应存在 Panel 按需分包')
  assert.ok(themeChunk, '应存在 theme 首屏分包')
  const panelJs = fs.readFileSync(new URL(panelChunk, chunksDir), 'utf8')
  const themeJs = fs.readFileSync(new URL(themeChunk, chunksDir), 'utf8')
  assert.ok(panelJs.includes('backgroundArtControl') && panelJs.includes('换一张') && panelJs.includes('纸背立绘'))
  assert.equal(themeJs.includes('bg-art-dock'), false, 'Layout 不应再渲染独立角落悬浮胶囊')

  // 确认手机/小屏专属“纯赏立绘”已独立按需拆包，桌面端由 CSS 隐藏，且手机端放大后立绘样式生效。
  const galleryChunk = chunkFiles.find((f) => f.startsWith('MobilePortraitGallery.') && f.endsWith('.js'))
  assert.ok(galleryChunk, '小屏纯赏立绘组件应已独立按需拆包')
  const galleryJs = fs.readFileSync(new URL(galleryChunk, chunksDir), 'utf8')
  assert.ok(galleryJs.includes('退出纯赏模式并返回原页面'), '纯赏视图应包含返回原页面操作')
  assert.ok(galleryJs.includes('换一幅'), '纯赏视图应包含自由切换立绘按钮')
  assert.equal(themeJs.includes('退出纯赏模式并返回原页面'), false, '纯赏视图脚本不应打入首屏 theme chunk')
  assert.match(builtCss, /--bg-portrait-mobile-width,\s*min\(82vw,\s*360px\)/)
  assert.match(builtCss, /--bg-portrait-mobile-height,\s*min\(66dvh,\s*560px\)/)
  assert.match(builtCss, /@media\s*\(min-width:\s*1024px\)\{\.portrait-gallery\[data-v-[^\]]+\]\{display:none\}\}/)
})
