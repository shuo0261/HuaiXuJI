/**
 * 右侧/小屏背景与立绘分档选图及视觉归一化模块（由 Layout.vue 与单元测试共同调用）。
 *
 * 职责：
 * 1. 按当前视口宽度划分小屏（<768px）、中屏（768–1199px）、大屏（>=1200px）三档；
 * 2. 结合构建期读取的像素宽高与长宽比，为不同屏幕筛选构图与分辨率最匹配的候选图池，
 *    当某档位候选为空时平滑回退到可用全池，确保任意屏幕有图必显；
 * 3. 对选中的立绘按长宽比计算等视觉体量的 CSS 变量，统一不同角色在右侧的视觉大小与呼吸感。
 */
const BASE_RATIO = 0.81
const BASE_HEIGHT_VH = 82

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/** 与全站 CSS 断点对齐的三档屏幕判定。 */
export function resolveScreenTier(viewportWidth) {
  const width = Number(viewportWidth)
  if (!Number.isFinite(width) || width <= 0) return 'large'
  if (width < 768) return 'small'
  if (width < 1200) return 'medium'
  return 'large'
}

/**
 * 判断单张立绘是否匹配目标屏幕档位：
 * - small（手机竖屏）：优先竖构图（ratio <= 0.98）且分辨率轻巧（长边 <= 2200px），省流量且契合竖屏；
 * - medium（平板/窄桌面）：优先竖/微方构图（ratio <= 1.1）且分辨率适中（长边 <= 2600px），避免超宽横图挤压正文；
 * - large（标准与宽屏桌面）：优先较高清或宽展构图（长边 >= 850px 或 ratio >= 1.05），充分展现大屏纵深感。
 */
export function matchesPortraitTier(meta, tier) {
  const width = Number(meta?.width)
  const height = Number(meta?.height)
  const ratio = Number(meta?.ratio)
  if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(ratio) || ratio <= 0) {
    return false
  }
  const maxSide = Math.max(width, height)
  if (tier === 'small') return ratio <= 0.98 && maxSide <= 2200
  if (tier === 'medium') return ratio <= 1.1 && maxSide <= 2600
  return maxSide >= 850 || ratio >= 1.05
}

/**
 * 判断普通场景背景图是否匹配目标屏幕档位：
 * - small：优先竖图/方图或轻尺寸图（ratio <= 1.25 或长边 <= 1400px）；
 * - medium：优先常规横图/方图（ratio >= 0.85 且长边 <= 2600px）；
 * - large：优先宽幅横图（ratio >= 1.15）。
 */
export function matchesSceneTier(meta, tier) {
  const width = Number(meta?.width)
  const height = Number(meta?.height)
  const ratio = Number(meta?.ratio)
  if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(ratio) || ratio <= 0) {
    return false
  }
  const maxSide = Math.max(width, height)
  if (tier === 'small') return ratio <= 1.25 || maxSide <= 1400
  if (tier === 'medium') return ratio >= 0.85 && maxSide <= 2600
  return ratio >= 1.15
}

/**
 * 按屏幕档位过滤候选池；若当前档位命中为空则按全池兜底，保证任何屏幕下有可用素材时不空选。
 */
export function filterCandidatesForTier(pool, metaMap, tier, isPortrait) {
  if (!Array.isArray(pool) || !pool.length) return []
  const matcher = isPortrait ? matchesPortraitTier : matchesSceneTier
  const matched = pool.filter((item) => matcher(metaMap?.[item], tier))
  if (matched.length) return matched
  // 中/小屏未能精确命中时，优先回退到所有竖/微方构图，其次全池兜底。
  if (isPortrait && tier !== 'large') {
    const upright = pool.filter((item) => {
      const r = Number(metaMap?.[item]?.ratio)
      return Number.isFinite(r) && r > 0 && r <= 1.1
    })
    if (upright.length) return upright
  }
  return pool
}

/**
 * Layout 首次挂载选图入口：立绘池优先于普通场景池，均按当前视口档位筛选并支持安全回退。
 */
export function selectBackgroundForViewport({
  portraitImages = [],
  backgroundImages = [],
  portraitMeta = {},
  backgroundMeta = {},
  viewportWidth = 1440,
  random = Math.random,
} = {}) {
  const tier = resolveScreenTier(viewportWidth)
  const usePortrait = Array.isArray(portraitImages) && portraitImages.length > 0
  const rawPool = usePortrait ? portraitImages : backgroundImages
  const metaMap = usePortrait ? portraitMeta : backgroundMeta
  const candidates = filterCandidatesForTier(rawPool, metaMap, tier, usePortrait)
  if (!candidates.length) {
    return { selected: '', isPortrait: false, tier, meta: null, candidates: [] }
  }
  const rawIndex = Math.floor(Number(random()) * candidates.length)
  const index = clamp(Number.isFinite(rawIndex) ? rawIndex : 0, 0, candidates.length - 1)
  const selected = candidates[index]
  return {
    selected,
    isPortrait: usePortrait,
    tier,
    meta: metaMap?.[selected] || null,
    candidates,
  }
}

/**
 * 根据构建期读取的立绘像素宽高比返回桌面/中屏与小屏自适应 CSS 变量映射。
 * 缺少元数据时返回默认基准变量，保证任何场景都有稳定兜底。
 */
export function computePortraitStyleVars(meta) {
  const ratio = Number(meta?.ratio)
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return {
      '--bg-portrait-width': 'min(44vw, 680px)',
      '--bg-portrait-height': '82vh',
      '--bg-portrait-right': 'clamp(20px, 3.4vw, 64px)',
      '--bg-portrait-bottom': 'clamp(14px, 2.8vh, 34px)',
      '--bg-portrait-mobile-width': 'min(68vw, 300px)',
      '--bg-portrait-mobile-height': 'min(54dvh, 440px)',
    }
  }

  // 收敛不同构图的高度波动区间（68vh–84vh）：保证瘦长全身立绘不顶天花板、蹲姿横图不显矮，
  // 连续刷新切换角色时人物视觉高度与占地体量更接近第一张标准立绘。
  const heightVh = Math.round(clamp(BASE_HEIGHT_VH * Math.sqrt(BASE_RATIO / ratio), 68, 84))
  const widthVh = Math.round(heightVh * ratio)

  // 中大屏展幅上限保持克制且均衡：配合超宽屏右侧内收（--bg-portrait-wide-inset）时既饱满又不易侵入正文区。
  const maxVw = ratio >= 1.15 ? 48 : ratio >= 0.85 ? 44 : 42
  const maxPx = ratio >= 1.15 ? 760 : ratio >= 0.85 ? 700 : 660

  // 基准右侧留白以约 1492px 协调比例为准：瘦长竖图适度左移重心、横图保持自然呼吸感；
  // 视口宽于 1492px 时由 custom.css 叠加 --bg-portrait-wide-inset 平滑内收，避免超宽屏死贴最右缘显得中间空旷。
  let rightOffset = 'clamp(20px, 3.4vw, 64px)'
  if (ratio < 0.56) {
    rightOffset = 'clamp(32px, 5vw, 96px)'
  } else if (ratio < 0.68) {
    rightOffset = 'clamp(26px, 4.2vw, 80px)'
  } else if (ratio >= 1.15) {
    rightOffset = 'clamp(16px, 2.6vw, 44px)'
  }

  const bottomOffset = ratio >= 1.15 ? 'clamp(24px, 5vh, 56px)' : 'clamp(14px, 2.8vh, 34px)'

  // 手机竖屏同样按长宽比微调右下角水印体量，瘦长竖图略增高度、宽/方图略收高度防遮挡文字。
  const mobileHeightVh = Math.round(clamp(54 * Math.sqrt(BASE_RATIO / ratio), 40, 60))
  const mobileWidthVw = ratio >= 1.05 ? 76 : ratio < 0.6 ? 58 : 68

  return {
    '--bg-portrait-width': `min(${widthVh}vh, ${maxVw}vw, ${maxPx}px)`,
    '--bg-portrait-height': `${heightVh}vh`,
    '--bg-portrait-right': rightOffset,
    '--bg-portrait-bottom': bottomOffset,
    '--bg-portrait-mobile-width': `min(${mobileWidthVw}vw, 320px)`,
    '--bg-portrait-mobile-height': `min(${mobileHeightVh}dvh, 460px)`,
  }
}
