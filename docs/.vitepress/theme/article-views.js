import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import config from './config.js'

const { enable, server, site } = config.artalkConfig
export const articleViewsEnabled = Boolean(enable && server && site)
export const articlePageKey = (post) => `/post/${post.number}.html`

// 列表 PV 读接口短时缓存（3 分钟）：站内切换归档/分类/标签时直接复用，减少穿透回源与弱网等待。
export const PV_CACHE_TTL_MS = 3 * 60 * 1000
const STORAGE_KEY = 'huaixu:article-pv-cache:v1'
const memoryCache = new Map()
let storageLoaded = false

function loadSessionCache(now = Date.now()) {
  if (storageLoaded || typeof sessionStorage === 'undefined') return
  storageLoaded = true
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return
    for (const [key, entry] of Object.entries(parsed)) {
      if (Number.isFinite(entry?.pv) && Number.isFinite(entry?.expiresAt) && entry.expiresAt > now) {
        memoryCache.set(key, { pv: entry.pv, expiresAt: entry.expiresAt })
      }
    }
  } catch {
    // 隐私模式或存储异常时退回纯内存缓存，不影响阅读。
  }
}

function persistSessionCache() {
  if (typeof sessionStorage === 'undefined') return
  try {
    const payload = {}
    for (const [key, entry] of memoryCache.entries()) payload[key] = entry
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // 忽略配额或禁用存储异常。
  }
}

/** 读取未过期的 PV 缓存，返回命中映射与仍需回源查询的 key 列表（供列表钩子与单测共用）。 */
export function readCachedViewCounts(keys, now = Date.now()) {
  loadSessionCache(now)
  const hits = {}
  const missing = []
  for (const key of keys) {
    const entry = memoryCache.get(key)
    if (entry && entry.expiresAt > now) {
      hits[key] = entry.pv
    } else {
      if (entry) memoryCache.delete(key)
      missing.push(key)
    }
  }
  return { hits, missing }
}

/** 写入一批有效 PV 缓存（POST 计数与批量 GET 响应共用），避免从文章页回到列表页重复请求。 */
export function writeCachedViewCounts(data, now = Date.now(), ttlMs = PV_CACHE_TTL_MS) {
  if (!data || typeof data !== 'object') return
  let changed = false
  for (const [key, value] of Object.entries(data)) {
    const pv = Number(value)
    if (!key || !Number.isFinite(pv)) continue
    memoryCache.set(key, { pv, expiresAt: now + ttlMs })
    changed = true
  }
  if (changed) persistSessionCache()
}

export function clearViewCountCache() {
  memoryCache.clear()
  storageLoaded = false
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }
}

// 延后非关键 PV 批量读请求至浏览器空闲帧，避免与首屏字体、脚本竞争弱网并发连接。
function scheduleIdle(task) {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(() => task(), { timeout: 1200 })
    return () => window.cancelIdleCallback(id)
  }
  const timer = setTimeout(task, 120)
  return () => clearTimeout(timer)
}

// 使用 Artalk HTTP API；读接口收紧超时为 3s、写接口保留 5s，网络失败静默保留占位且不重试写请求。
async function request(path, options = {}, timeoutMs = 5000) {
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null
    try {
      const response = await fetch(`${server.trim().replace(/\/+$/, '')}/api/v2/${path}`, {
        ...options,
        signal: options.signal || controller?.signal,
      })
      if (response.ok) return await response.json()
    } finally {
      if (timer) clearTimeout(timer)
    }
  } catch {
    // PV 不影响正文、筛选或评论加载。
  }
}

export function useArticleView(getPost) {
  const views = ref(null)
  // 每次文章视图挂载只记一次。评论组件独立延迟挂载，始终使用 pvAdd: false。
  onMounted(async () => {
    const post = getPost()
    if (!articleViewsEnabled || !post) return
    const key = articlePageKey(post)
    const result = await request(
      'pages/pv',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ page_key: key, page_title: post.title, site_name: site }),
        keepalive: true,
      },
      5000
    )
    if (Number.isFinite(result?.pv)) {
      views.value = result.pv
      writeCachedViewCounts({ [key]: result.pv })
    }
  })
  return views
}

export function useArticleViewCounts(getPosts) {
  const counts = ref({})
  let cancelIdle = null

  onMounted(() => {
    if (!articleViewsEnabled) return
    // 归档/分类/标签列表先用 3 分钟本地缓存秒回，仅对未命中文章在空闲时段发单次批量查询。
    watch(
      () => [...new Set(getPosts().map(articlePageKey))],
      (keys, _, onCleanup) => {
        let current = true
        let abortController = null
        cancelIdle?.()
        onCleanup(() => {
          current = false
          cancelIdle?.()
          abortController?.abort()
        })

        if (!keys.length) {
          counts.value = {}
          return
        }

        const { hits, missing } = readCachedViewCounts(keys)
        counts.value = { ...hits }
        if (!missing.length) return

        cancelIdle = scheduleIdle(async () => {
          if (!current) return
          abortController = typeof AbortController !== 'undefined' ? new AbortController() : null
          const query = new URLSearchParams({ page_keys: missing.join(','), site_name: site })
          const result = await request(
            `stats/page_pv?${query}`,
            { signal: abortController?.signal },
            3000
          )
          if (current && result?.data) {
            writeCachedViewCounts(result.data)
            counts.value = { ...counts.value, ...result.data }
          }
        })
      },
      { immediate: true }
    )
  })

  onBeforeUnmount(() => {
    cancelIdle?.()
  })

  return counts
}
