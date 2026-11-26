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
  resolveScreenTier,
  selectBackgroundForViewport,
} from '../docs/.vitepress/theme/portrait-layout.js'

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

test('立绘尺寸解析与视觉归一化覆盖不同长宽比（瘦长/标准/蹲姿横图）及缺省兜底', () => {
  // 对现有 portraits 目录内已放入的真实立绘验证宽高解析（为空时跳过目录部分，不绑死具体素材文件）。
  const portraits = collectPortraitPaths()
  if (portraits.length) {
    const meta = collectPortraitMetadata(portraits)
    for (const item of portraits) {
      assert.ok(meta[item]?.width > 0 && meta[item]?.height > 0, `应正确解析立绘尺寸：${item}`)
      assert.ok(meta[item]?.ratio > 0)
    }
  }
  assert.equal(readImageDimensions('E:/non-existent-file.webp'), null)

  // 瘦长竖图（芭芭拉 0.51）应保持高挑并适当左移重心；标准立绘（八重神子 0.81）为基准；横图（雷泽 1.40）放宽展幅并抬高底距。
  const slim = computePortraitStyleVars({ width: 1080, height: 2133, ratio: 0.5063 })
  const standard = computePortraitStyleVars({ width: 719, height: 891, ratio: 0.807 })
  const wide = computePortraitStyleVars({ width: 1080, height: 770, ratio: 1.4026 })
  const fallback = computePortraitStyleVars(null)

  assert.equal(standard['--bg-portrait-height'], '82vh')
  assert.match(standard['--bg-portrait-right'], /84px/)
  assert.equal(slim['--bg-portrait-height'], '84vh')
  assert.match(slim['--bg-portrait-right'], /116px/)
  assert.equal(wide['--bg-portrait-height'], '68vh')
  assert.match(wide['--bg-portrait-width'], /760px/)
  assert.match(wide['--bg-portrait-right'], /64px/)
  assert.match(wide['--bg-portrait-bottom'], /56px/)
  assert.equal(fallback['--bg-portrait-height'], '82vh')
  assert.match(fallback['--bg-portrait-width'], /680px/)
  assert.match(fallback['--bg-portrait-right'], /84px/)
  assert.match(standard['--bg-portrait-mobile-width'], /68vw/)
})

test('按视口宽度划分小/中/大屏三档并按尺寸长宽比筛选候选图，空档位自动回退可用图池', () => {
  assert.equal(resolveScreenTier(390), 'small')
  assert.equal(resolveScreenTier(768), 'medium')
  assert.equal(resolveScreenTier(1440), 'large')

  const portraitImages = [
    '/img/portraits/yae.webp',
    '/img/portraits/rosaria.webp',
    '/img/portraits/razor.webp',
  ]
  const portraitMeta = {
    '/img/portraits/yae.webp': { width: 719, height: 891, ratio: 0.807 },
    '/img/portraits/rosaria.webp': { width: 3240, height: 5220, ratio: 0.6207 },
    '/img/portraits/razor.webp': { width: 1080, height: 770, ratio: 1.4026 },
  }

  // 小屏应仅挑选轻快竖构图（避开 5K 超大图与 1.40 横图）。
  const smallPick = selectBackgroundForViewport({
    portraitImages,
    portraitMeta,
    viewportWidth: 390,
    random: () => 0,
  })
  assert.equal(smallPick.tier, 'small')
  assert.equal(smallPick.isPortrait, true)
  assert.deepEqual(smallPick.candidates, ['/img/portraits/yae.webp'])
  assert.equal(smallPick.selected, '/img/portraits/yae.webp')

  // 大屏允许高分辨率与宽构图一并入选。
  const largePick = selectBackgroundForViewport({
    portraitImages,
    portraitMeta,
    viewportWidth: 1440,
    random: () => 0.99,
  })
  assert.equal(largePick.tier, 'large')
  assert.equal(largePick.candidates.length, 3)
  assert.equal(largePick.selected, '/img/portraits/razor.webp')

  // 当小屏池全为 5K 超大图导致严格档位为空时，应自动回退到可用竖图，绝不空选。
  const fallbackPick = selectBackgroundForViewport({
    portraitImages: ['/img/portraits/rosaria.webp', '/img/portraits/razor.webp'],
    portraitMeta,
    viewportWidth: 390,
    random: () => 0,
  })
  assert.deepEqual(fallbackPick.candidates, ['/img/portraits/rosaria.webp'])
  assert.equal(fallbackPick.selected, '/img/portraits/rosaria.webp')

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
})
