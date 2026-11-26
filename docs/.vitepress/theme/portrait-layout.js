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
const BASE_HEIGHT_VH = 84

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
      '--bg-portrait-height': '84vh',
      '--bg-portrait-right': 'clamp(16px, 3.2vw, 58px)',
      '--bg-portrait-bottom': 'clamp(12px, 2.5vh, 32px)',
    }
  }

  // 等视觉面积缩放：宽图略降高度换取更大宽度上限，瘦长图给足高度并将右侧重心略微内收以防贴边偏挤。
  const heightVh = Math.round(clamp(BASE_HEIGHT_VH * Math.sqrt(BASE_RATIO / ratio), 62, 88))
  const widthVh = Math.round(heightVh * ratio)

  // 横构图/蹲姿允许更宽的横向展幅（最高 54vw / 820px），避免被过窄的容器压矮缩角。
  const maxVw = ratio >= 1.15 ? 54 : ratio >= 0.88 ? 50 : 46
  const maxPx = ratio >= 1.15 ? 820 : ratio >= 0.88 ? 760 : 700

  // 瘦长竖图（ratio < 0.7）适当左移重心进入右侧空白区，避免细细一条贴死视口最右缘；
  // 横构图（ratio >= 1.15）略微贴右并抬高一点底边距，避免蹲姿手脚沉底且不侵占左侧正文。
  let rightOffset = 'clamp(18px, 3.2vw, 60px)'
  if (ratio < 0.56) {
    rightOffset = 'clamp(36px, 6.2vw, 120px)'
  } else if (ratio < 0.68) {
    rightOffset = 'clamp(28px, 4.8vw, 92px)'
  } else if (ratio >= 1.15) {
    rightOffset = 'clamp(10px, 2vw, 36px)'
  }

  const bottomOffset = ratio >= 1.15 ? 'clamp(28px, 5.5vh, 64px)' : 'clamp(12px, 2.5vh, 32px)'

  return {
    '--bg-portrait-width': `min(${widthVh}vh, ${maxVw}vw, ${maxPx}px)`,
    '--bg-portrait-height': `${heightVh}vh`,
    '--bg-portrait-right': rightOffset,
    '--bg-portrait-bottom': bottomOffset,
  }
}
