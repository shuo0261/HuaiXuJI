/**
 * 右侧立绘水印视觉归一化计算模块（由 Layout.vue 与单元测试共同调用）。
 *
 * 为什么需要归一化：
 * 不同角色立绘的宽高比差异极大（如 0.51 瘦长全身立绘、0.81 标准立绘、1.40 蹲姿横图）。
 * 若全部共用同一套固定宽高，横图会被宽度上限压扁缩在右下角，瘦长竖图则会紧贴最右缘显得细窄单薄。
 * 本模块以标准立绘（ratio ≈ 0.81、高度 ~84vh）为视觉基准，按等面积感（sqrt(0.81 / ratio)）
 * 平滑推算每张立绘的目标宽高、右侧重心偏移与底部留白，无需为单张角色硬编码规则。
 */
const BASE_RATIO = 0.81
const BASE_HEIGHT_VH = 82

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

/**
 * 根据构建期读取的立绘像素宽高比返回 CSS 变量映射。
 * 缺少元数据时返回默认基准变量，保证任何场景都有稳定兜底。
 */
export function computePortraitStyleVars(meta) {
  const ratio = Number(meta?.ratio)
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return {
      '--bg-portrait-width': 'min(48vw, 720px)',
      '--bg-portrait-height': '82vh',
      '--bg-portrait-right': 'clamp(16px, 3vw, 56px)',
      '--bg-portrait-bottom': 'clamp(14px, 2.8vh, 34px)',
    }
  }

  // 收敛不同构图的高度波动区间（68vh–84vh）：保证瘦长全身立绘不顶天花板、蹲姿横图不显矮，
  // 连续刷新切换角色时人物视觉高度与占地体量更接近第一张标准立绘。
  const heightVh = Math.round(clamp(BASE_HEIGHT_VH * Math.sqrt(BASE_RATIO / ratio), 68, 84))
  const widthVh = Math.round(heightVh * ratio)

  // 横构图/微方图放宽横向展幅上限，避免被容器宽度压扁；瘦长图保持克制上限防入侵正文区。
  const maxVw = ratio >= 1.15 ? 52 : ratio >= 0.85 ? 48 : 44
  const maxPx = ratio >= 1.15 ? 820 : ratio >= 0.85 ? 740 : 680

  // 瘦长竖图（ratio < 0.7）温和左移重心至右侧留白中段，既不贴死屏边也不撞正文；
  // 蹲姿横图略贴右并温和抬高底边距，视觉重心与站姿角色保持统一。
  let rightOffset = 'clamp(16px, 3vw, 56px)'
  if (ratio < 0.56) {
    rightOffset = 'clamp(28px, 4.8vw, 88px)'
  } else if (ratio < 0.68) {
    rightOffset = 'clamp(22px, 3.8vw, 72px)'
  } else if (ratio >= 1.15) {
    rightOffset = 'clamp(10px, 2vw, 34px)'
  }

  const bottomOffset = ratio >= 1.15 ? 'clamp(24px, 5vh, 56px)' : 'clamp(14px, 2.8vh, 34px)'

  return {
    '--bg-portrait-width': `min(${widthVh}vh, ${maxVw}vw, ${maxPx}px)`,
    '--bg-portrait-height': `${heightVh}vh`,
    '--bg-portrait-right': rightOffset,
    '--bg-portrait-bottom': bottomOffset,
  }
}
