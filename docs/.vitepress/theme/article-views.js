import { onMounted, ref, watch } from 'vue'
import config from './config.js'

const { enable, server, site } = config.artalkConfig
export const articleViewsEnabled = Boolean(enable && server && site)
export const articlePageKey = (post) => `/post/${post.number}.html`

// 使用 Artalk HTTP API；网络失败只保留原占位，不重试可能已经计入的写请求。
async function request(path, options) {
  try {
    const response = await fetch(`${server.trim().replace(/\/+$/, '')}/api/v2/${path}`, {
      ...options,
      signal: AbortSignal.timeout(5000),
    })
    if (response.ok) return await response.json()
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
    const result = await request('pages/pv', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page_key: articlePageKey(post), page_title: post.title, site_name: site }),
      keepalive: true,
    })
    if (Number.isFinite(result?.pv)) views.value = result.pv
  })
  return views
}

export function useArticleViewCounts(getPosts) {
  const counts = ref({})
  onMounted(() => {
    if (!articleViewsEnabled) return
    // 首页及筛选结果每一页仅读取一次批量数据；切换列表后丢弃旧响应。
    watch(() => getPosts().map(articlePageKey), async (keys, _, onCleanup) => {
      let current = true
      onCleanup(() => { current = false })
      counts.value = {}
      if (!keys.length) return
      const query = new URLSearchParams({ page_keys: keys.join(','), site_name: site })
      const result = await request(`stats/page_pv?${query}`, { cache: 'no-store' })
      if (current && result?.data) counts.value = result.data
    }, { immediate: true })
  })
  return counts
}
