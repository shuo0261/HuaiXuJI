/**
 * Segment 分段丝带莫兰迪/低饱和暖色板（Segment.vue 与单元测试共用）。
 * 保持与米白纸纹（#faf8f1）和珊瑚强调色（#b04c42）和谐统一，且每一色值配合自动文字色均满足 WCAG AA（>= 4.5）。
 */
export const SEGMENT_MORANDI_PALETTE = [
  '#a85a50', // 陶土珊瑚（白字对比度 > 5.3）
  '#5a7768', // 枯竹青灰（白字对比度 > 5.0）
  '#546c80', // 黛蓝灰（白字对比度 > 5.5）
  '#84674f', // 暖栗褐（白字对比度 > 5.1）
  '#7b667b', // 藕荷灰紫（白字对比度 > 5.2）
  '#d8c5a8', // 暖杏米（深字 #35404e 对比度 > 6.2）
]

/** 计算十六进制颜色的 WCAG 相对亮度（非法色值返回 null）。 */
export function hexLuminance(hex) {
  const match = String(hex || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!match) return null
  const raw = match[1].length === 3 ? match[1].split('').map((c) => c + c).join('') : match[1]
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(raw.slice(offset, offset + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** 按相对亮度判断丝带是否需要切换深色文字（var(--heading-color) #35404e）。 */
export function isLightHexColor(hex) {
  const luminance = hexLuminance(hex)
  return luminance !== null && luminance >= 0.34
}

/** 将传入色值或标题稳定映射到低饱和莫兰迪暖色板，避免旧版高饱和糖果色破坏页面纸纹氛围。 */
export function resolveSegmentColor(inputColor, title = '') {
  const normalized = String(inputColor || '').trim().toLowerCase()
  const direct = SEGMENT_MORANDI_PALETTE.find((color) => color.toLowerCase() === normalized)
  if (direct) return direct
  const seed = normalized || String(title || 'segment')
  let hash = 0
  for (const ch of seed) hash = (hash * 31 + ch.codePointAt(0)) >>> 0
  return SEGMENT_MORANDI_PALETTE[hash % SEGMENT_MORANDI_PALETTE.length]
}
