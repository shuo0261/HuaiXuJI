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
// 小屏立绘体积上限（150 KiB）：结合当前立绘池压缩后分布（45–196 KB），优先将轻快素材分配给移动端以省流量。
export const SMALL_PORTRAIT_MAX_BYTES = 150 * 1024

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
 * 判断单张立绘是否匹配目标屏幕档位（由 filterCandidatesForTier 在首屏选图阶段调用）：
 * - small（<768px 手机竖屏）：限定竖构图（ratio <= 0.95）、中等及以下分辨率（长边 <= 1800px），
 *   并在构建元数据包含 bytes 时限制体积 <= 150 KiB，避免小屏加载偏重或偏宽素材；
 * - medium（768–1199px 平板/窄桌面）：允许竖构图与近方图（ratio <= 1.05）且长边 <= 2400px，
 *   避免横宽立绘挤压窄屏正文区或加载过高分辨率素材；
 * - large（>=1200px 标准与宽屏桌面）：优先清晰度更高的竖/方立绘（长边 >= 1000px）或宽展横构图（ratio >= 1.05 且长边 >= 900px），
 *   将 800–900px 级轻量图留给中小屏原生呈现，避免大屏放大发虚。
 */
export function matchesPortraitTier(meta, tier) {
  const width = Number(meta?.width)
  const height = Number(meta?.height)
  const ratio = Number(meta?.ratio)
  if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(ratio) || ratio <= 0) {
    return false
  }
  const maxSide = Math.max(width, height)
  const bytes = Number(meta?.bytes)
  if (tier === 'small') {
    const withinBytes = !Number.isFinite(bytes) || bytes <= 0 || bytes <= SMALL_PORTRAIT_MAX_BYTES
    return ratio <= 0.95 && maxSide <= 1800 && withinBytes
  }
  if (tier === 'medium') return ratio <= 1.05 && maxSide <= 2400
  return maxSide >= 1000 || (ratio >= 1.05 && maxSide >= 900)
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
 * 将立绘/背景访问路径格式化为面向访客的友好展示名（由 Layout 纸背轻提示与单元测试调用）。
 * 仅提取文件名主体并去除扩展名与常见立绘前缀/后缀，绝不暴露目录路径。
 */
export function formatPortraitDisplayName(imagePath) {
  if (typeof imagePath !== 'string' || !imagePath.trim()) return ''
  let decoded = imagePath.trim()
  try {
    decoded = decodeURIComponent(decoded)
  } catch {
    decoded = imagePath.trim()
  }
  const fileName = decoded.split(/[\\/]/).pop() || ''
  const stem = fileName.replace(/\.(jpe?g|png|webp|avif)$/i, '').trim()
  if (!stem) return ''
  const cleaned = stem
    .replace(/^(?:portrait|stand)[-_.\s]+/i, '')
    .replace(/[-_.\s]+(?:portrait|stand)$/i, '')
    .replace(/立绘$/u, '')
    .replace(/[-_]+/g, ' ')
    .trim()
  return cleaned || stem
}

/**
 * Layout 首次挂载与手动“换一张”共用的选图入口：
 * - 立绘池优先于普通场景池，按当前视口档位筛选并保留空档位安全回退；
 * - 传入 exclude（当前已展示路径）且同档候选超过 1 张时主动避开重复，确保手动切换必出新图。
 */
export function selectBackgroundForViewport({
  portraitImages = [],
  backgroundImages = [],
  portraitMeta = {},
  backgroundMeta = {},
  viewportWidth = 1440,
  exclude = '',
  random = Math.random,
} = {}) {
  const tier = resolveScreenTier(viewportWidth)
  const usePortrait = Array.isArray(portraitImages) && portraitImages.length > 0
  const rawPool = usePortrait ? portraitImages : backgroundImages
  const metaMap = usePortrait ? portraitMeta : backgroundMeta
  const candidates = filterCandidatesForTier(rawPool, metaMap, tier, usePortrait)
  if (!candidates.length) {
    return { selected: '', isPortrait: false, tier, meta: null, candidates: [], canSwitch: false }
  }
  const poolForPick =
    exclude && candidates.length > 1
      ? candidates.filter((item) => item !== exclude)
      : candidates
  const effectivePool = poolForPick.length ? poolForPick : candidates
  const rawIndex = Math.floor(Number(random()) * effectivePool.length)
  const index = clamp(Number.isFinite(rawIndex) ? rawIndex : 0, 0, effectivePool.length - 1)
  const selected = effectivePool[index]
  return {
    selected,
    isPortrait: usePortrait,
    tier,
    meta: metaMap?.[selected] || null,
    candidates,
    canSwitch: candidates.length > 1,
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
      '--bg-portrait-right': 'clamp(28px, 4.4vw, 84px)',
      '--bg-portrait-bottom': 'clamp(14px, 2.8vh, 34px)',
      '--bg-portrait-mobile-width': 'min(82vw, 360px)',
      '--bg-portrait-mobile-height': 'min(66dvh, 560px)',
    }
  }

  // 收敛不同构图的高度波动区间（68vh–84vh）：保证瘦长全身立绘不顶天花板、蹲姿横图不显矮，
  // 连续刷新切换角色时人物视觉高度与占地体量更接近第一张标准立绘。
  const heightVh = Math.round(clamp(BASE_HEIGHT_VH * Math.sqrt(BASE_RATIO / ratio), 68, 84))
  const widthVh = Math.round(heightVh * ratio)

  // 中大屏展幅上限保持克制且均衡：配合超宽屏右侧内收（--bg-portrait-wide-inset）时既饱满又不易侵入正文区。
  // 宽构图阈值设为 1.10，覆盖蹲姿/广展构图（如 1.14 与 1.40），避免宽图误按窄竖图偏移。
  const maxVw = ratio >= 1.1 ? 48 : ratio >= 0.85 ? 44 : 42
  const maxPx = ratio >= 1.1 ? 760 : ratio >= 0.85 ? 700 : 660

  // 基准右侧留白按构图瘦窄程度分级内收：极瘦全身立绘（<0.48）略多内收防漂浮在右缘，
  // 视口宽于 1440px 时由 custom.css 叠加 --bg-portrait-wide-inset 继续平滑左移，保持各宽屏构图紧凑协调。
  let rightOffset = 'clamp(28px, 4.4vw, 84px)'
  if (ratio < 0.48) {
    rightOffset = 'clamp(46px, 6.6vw, 128px)'
  } else if (ratio < 0.56) {
    rightOffset = 'clamp(40px, 6vw, 116px)'
  } else if (ratio < 0.68) {
    rightOffset = 'clamp(34px, 5.2vw, 100px)'
  } else if (ratio >= 1.1) {
    rightOffset = 'clamp(24px, 3.6vw, 64px)'
  }

  const bottomOffset = ratio >= 1.1 ? 'clamp(24px, 5vh, 56px)' : 'clamp(14px, 2.8vh, 34px)'

  // 手机竖屏按长宽比适度放大右下角立绘占比（基准 66dvh / 82vw），让小屏人物构图更舒展完整，
  // 同时瘦长竖图略增高度、宽/方图收紧高度并配合 0.18 透明度与柔边遮罩保障文字可读性；桌面/中屏变量不变。
  const mobileHeightVh = Math.round(clamp(66 * Math.sqrt(BASE_RATIO / ratio), 50, 74))
  const mobileWidthVw = ratio >= 1.05 ? 88 : ratio < 0.6 ? 72 : 82

  return {
    '--bg-portrait-width': `min(${widthVh}vh, ${maxVw}vw, ${maxPx}px)`,
    '--bg-portrait-height': `${heightVh}vh`,
    '--bg-portrait-right': rightOffset,
    '--bg-portrait-bottom': bottomOffset,
    '--bg-portrait-mobile-width': `min(${mobileWidthVw}vw, 380px)`,
    '--bg-portrait-mobile-height': `min(${mobileHeightVh}dvh, 600px)`,
  }
}
