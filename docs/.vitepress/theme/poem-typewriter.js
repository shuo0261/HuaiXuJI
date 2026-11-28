/**
 * 侧栏诗句解析、随机抽选与循环逐字输入/退格删除纯函数模块（由 sidebar-poems.js、Header.vue 与单元测试共用）。
 *
 * 职责：
 * 1. 解析站主维护的 docs/sidebar-poems.txt（支持 # 注释、空行忽略、单行与 | 两行拆分）并提供默认诗句兜底；
 * 2. 从可用诗句池中随机选取条目（多条时尽量避开上一条，避免连续重复）；
 * 3. 按 Unicode 字符安全切片出逐行展示文案及光标所在行（固定 2 行槽位防布局跳动）；
 * 4. 驱动“逐字输入 → 完整停顿 → 逆序逐字删除 → 空白停顿 → 换下一句循环”状态转移。
 */

export const DEFAULT_SIDEBAR_POEM = Object.freeze(['劝君莫惜金缕衣，', '劝君惜取少年时。'])

export const POEM_TYPEWRITER_TIMINGS = Object.freeze({
  typeMs: 165,
  deleteMs: 95,
  holdFullMs: 2400,
  holdEmptyMs: 650,
})

export const COMPACT_POEM_LINE_THRESHOLD = 14

// 过滤误混入的不可见控制字符与零宽字符，防止打字机出现无效停顿或异常占位。
const INVISIBLE_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g

/**
 * 解析纯文本格式的侧栏诗句/语录清单：
 * - 每行一条；跳过空行与以 # 开头的注释行；
 * - 自动清理误粘贴的不可见控制字符/零宽字符；
 * - 使用 |（兼容全角 ｜）拆分为最多两行，单行则输出 1 元素数组；
 * - 任一拆分片段全为空白时自动丢弃，整行无有效文字则忽略。
 */
export function parseSidebarPoemsText(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) return []
  const entries = []
  for (const rawLine of rawText.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const trimmed = rawLine.replace(INVISIBLE_CONTROL_RE, '').trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const parts = trimmed
      .split(/[|｜]/)
      .map((part) => part.trim())
      .filter(Boolean)
    if (!parts.length) continue
    // 最多保留两行槽位（超出部分并入第二行），保证侧栏纵向占位稳定不挤压导航。
    if (parts.length <= 2) {
      entries.push(parts)
    } else {
      entries.push([parts[0], parts.slice(1).join(' ')])
    }
  }
  return entries
}

/**
 * 判断某条诗句是否需要启用侧栏紧凑排版（默认单小行达到 14 字及以上时生效）。
 * 调用方：Header.vue；桌面侧栏宽度 220px（净宽约 209px），默认 12px/字距 0.8px 可稳妥容纳 13 字，
 * 启用紧凑字阶（11px/0.2px）后可让 14~18 字长句保持单行舒展、避免光标被挤成孤行。
 */
export function isCompactPoem(lines, threshold = COMPACT_POEM_LINE_THRESHOLD) {
  return normalizePoemChars(lines).some((chars) => chars.length >= threshold)
}

/**
 * 判断当前诗句是否包含落在延迟扩展字库中的生僻字符。
 * 调用方：Header.vue 选句预热阶段，用于在打字到达生僻字前决定是否提前注入扩展样式表。
 */
export function poemNeedsExtendedFont(lines, extendedChars) {
  const rareSet = new Set(Array.from(String(extendedChars || '')))
  if (!rareSet.size) return false
  return normalizePoemChars(lines).some((chars) => chars.some((ch) => rareSet.has(ch)))
}

/**
 * 从诗句列表中随机抽取一条；当可用条数超过 1 且传入 excludeIndex 时，排除上次索引避免连续重复。
 * 列表为空或非法时回退至默认诗句，保证调用方始终获得有效结果。
 */
export function pickRandomPoem(poems, { excludeIndex = -1, random = Math.random } = {}) {
  const valid = Array.isArray(poems)
    ? poems
        .map((entry) => (Array.isArray(entry) ? entry.map((l) => String(l || '').trim()).filter(Boolean) : []))
        .filter((entry) => entry.length > 0)
    : []
  if (!valid.length) {
    return { index: 0, lines: [...DEFAULT_SIDEBAR_POEM] }
  }
  if (valid.length === 1) {
    return { index: 0, lines: valid[0] }
  }
  const indices = []
  for (let i = 0; i < valid.length; i++) {
    if (i !== excludeIndex) indices.push(i)
  }
  const pool = indices.length ? indices : valid.map((_, i) => i)
  const raw = Math.floor(Number(random()) * pool.length)
  const pickedOffset = Math.min(pool.length - 1, Math.max(0, Number.isFinite(raw) ? raw : 0))
  const index = pool[pickedOffset]
  return { index, lines: valid[index] }
}

/** 将多行诗句规范化为字符数组列表，确保 CJK/全角标点按单字推进不截断代理对。 */
export function normalizePoemChars(lines) {
  if (!Array.isArray(lines)) return []
  return lines
    .map((line) => Array.from(String(line || '').trim()))
    .filter((chars) => chars.length > 0)
}

/** 统计多行诗句总字符数。 */
export function countPoemChars(lines) {
  return normalizePoemChars(lines).reduce((sum, chars) => sum + chars.length, 0)
}

/**
 * 按当前可见字符数切分各行展示文本，并计算呼吸光标所在行索引：
 * - 第一行未输完或刚删至第一行末尾时，光标停留在第一行；
 * - 开始输入第二行后，光标随第二行逐字移动与回退；
 * - 通过 minSlots（默认 2）保留固定双行占位，使单行与两行语录轮换时侧栏高度零跳动。
 */
export function slicePoemLines(lines, visibleCount, minSlots = 2) {
  const lineChars = normalizePoemChars(lines)
  if (!lineChars.length) return { visibleLines: [], caretLineIndex: -1 }

  const total = lineChars.reduce((sum, chars) => sum + chars.length, 0)
  const raw = Number(visibleCount)
  let remaining = Number.isFinite(raw) ? Math.min(total, Math.max(0, Math.floor(raw))) : total

  const visibleLines = []
  let caretLineIndex = 0
  for (let i = 0; i < lineChars.length; i++) {
    const chars = lineChars[i]
    const taken = Math.min(chars.length, remaining)
    visibleLines.push(chars.slice(0, taken).join(''))
    if (taken > 0) caretLineIndex = i
    remaining -= taken
  }
  const slots = Math.max(visibleLines.length, Math.max(0, Math.floor(Number(minSlots) || 0)))
  while (visibleLines.length < slots) {
    visibleLines.push('')
  }
  return { visibleLines, caretLineIndex }
}

/**
 * 计算下一次打字/删除步进后的状态与等待毫秒数：
 * - typing 阶段每次 +1，写满整首诗句后切入 deleting 并进入完整停顿（holdFullMs）；
 * - deleting 阶段每次 -1，删空后切回 typing 并进入短暂空白停顿（holdEmptyMs）。
 */
export function nextPoemStep(state, totalChars, timings = POEM_TYPEWRITER_TIMINGS) {
  const total = Math.max(0, Math.floor(Number(totalChars) || 0))
  if (total <= 0) return { count: 0, phase: 'typing', delayMs: 0 }

  const phase = state?.phase === 'deleting' ? 'deleting' : 'typing'
  const current = Math.min(total, Math.max(0, Math.floor(Number(state?.count) || 0)))
  const cfg = { ...POEM_TYPEWRITER_TIMINGS, ...timings }

  if (phase === 'typing') {
    if (current >= total) {
      return { count: total, phase: 'deleting', delayMs: cfg.holdFullMs }
    }
    const nextCount = current + 1
    if (nextCount >= total) {
      return { count: total, phase: 'deleting', delayMs: cfg.holdFullMs }
    }
    return { count: nextCount, phase: 'typing', delayMs: cfg.typeMs }
  }

  if (current <= 0) {
    return { count: 0, phase: 'typing', delayMs: cfg.holdEmptyMs }
  }
  const nextCount = current - 1
  if (nextCount <= 0) {
    return { count: 0, phase: 'typing', delayMs: cfg.holdEmptyMs }
  }
  return { count: nextCount, phase: 'deleting', delayMs: cfg.deleteMs }
}
