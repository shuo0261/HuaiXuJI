/**
 * 侧栏诗句循环逐字输入与退格删除纯函数模块（由 Header.vue 与单元测试共用）。
 *
 * 职责：
 * 1. 按 Unicode 字符安全统计多行诗句总字数，并按当前可见字数切片出逐行展示文案及光标所在行；
 * 2. 驱动“逐字输入（第 1 行 → 第 2 行）→ 完整停顿 → 逆序逐字删除（先删第 2 行 → 再删第 1 行）→ 空白停顿 → 循环”状态转移。
 */

export const POEM_TYPEWRITER_TIMINGS = Object.freeze({
  typeMs: 165,
  deleteMs: 95,
  holdFullMs: 2400,
  holdEmptyMs: 650,
})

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
 * - 开始输入第二行后，光标随第二行逐字移动与回退。
 */
export function slicePoemLines(lines, visibleCount) {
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
