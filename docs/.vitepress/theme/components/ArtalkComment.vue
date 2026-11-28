<template>
  <section ref="region" class="article-comments" :aria-label="heading">
    <h2>{{ heading }}</h2>
    <p v-if="message" role="status" class="comment-status">
      <span>{{ message }}</span>
      <button v-if="canRetry" type="button" class="comment-retry cursor" @click="retry">重试</button>
    </p>
    <div ref="container"></div>
  </section>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import config from '../config.js'
// Post/Friend 共用生命周期；标题仅用于界面，关联评论的永久 ID 始终由调用方 pageKey 提供。
const props = defineProps({ pageKey: String, title: String, heading: { type: String, default: '评论' } })
const region = ref(null)
const container = ref(null)
const message = ref('滚动至此加载评论')
const canRetry = ref(false)
let observer, instance, vendorStyle, disposed = false, started = false
let loadTimeout
let expired = false

// 文章或友链开启评论后才挂载本组件；接近视口才加载本站客户端和 CSS，SSR 不接触 DOM。
async function initialize() {
  if (started || disposed) return
  started = true
  expired = false
  canRetry.value = false
  observer?.disconnect()
  message.value = '正在加载评论…'
  // 官方客户端在服务配置请求失败时未必触发 list-failed；单次超时兜底并提供手动重试，不自动轮询。
  loadTimeout = setTimeout(() => {
    if (disposed) return
    expired = true
    message.value = '评论服务暂时无法连接，请稍后再试。'
    canRetry.value = true
    instance?.destroy()
    instance = undefined
  }, 8000)
  try {
    // VitePress 会把普通 CSS 导入合进全站样式；按文本懒加载，让关闭评论的页面不下载官方样式。
    const [{ default: Artalk }, { default: css }] = await Promise.all([
      import('artalk'), import('artalk/dist/Artalk.css?inline'),
    ])
    if (disposed || expired) return
    // 重试时复用已插入的官方基础样式，避免向 head 重复叠加 style 节点。
    if (!vendorStyle) {
      vendorStyle = document.createElement('style')
      vendorStyle.dataset.artalkVendor = ''
      vendorStyle.textContent = css
      document.head.prepend(vendorStyle)
    }
    instance = Artalk.init({ el: container.value, server: config.artalkConfig.server,
      site: config.artalkConfig.site, pageKey: props.pageKey, pageTitle: props.title,
      // 评论独立于统计；禁用 PV 和远程表情资源，失败后由读者主动点击重试或刷新。
      pvAdd: false, emoticons: false,
    })
    instance.on('list-loaded', () => {
      clearTimeout(loadTimeout)
      if (!disposed) {
        message.value = ''
        canRetry.value = false
      }
    })
    instance.on('list-failed', () => {
      clearTimeout(loadTimeout)
      if (!disposed) {
        message.value = '评论服务暂时无法连接，请稍后再试。'
        canRetry.value = true
      }
    })
  } catch {
    clearTimeout(loadTimeout)
    if (!disposed) {
      message.value = '评论暂时无法加载，请稍后再试。'
      canRetry.value = true
    }
  }
}

// 评论加载超时或失败后由用户主动点击触发：清理旧实例与残余节点，重新走标准初始化流程。
function retry() {
  if (disposed) return
  clearTimeout(loadTimeout)
  instance?.destroy()
  instance = undefined
  if (container.value) container.value.innerHTML = ''
  started = false
  expired = false
  initialize()
}
onMounted(() => {
  if (!('IntersectionObserver' in window)) return initialize()
  observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) initialize()
  }, { rootMargin: '200px' })
  observer.observe(region.value)
})
// Post/Friend 随路由切换卸载旧组件；异步导入完成后也不会复活旧实例。
onBeforeUnmount(() => {
  disposed = true
  clearTimeout(loadTimeout)
  observer?.disconnect()
  instance?.destroy()
  vendorStyle?.remove()
})
</script>

<style>
/* 评论容器与 Artalk 公开 UI 直接采用全站暖米纸纹与珊瑚强调变量，避免 custom.css 二次跨文件覆写。 */
.article-comments { margin: 24px 0; padding: 24px; border: 1px solid var(--surface-border); border-radius: var(--card-radius); background: var(--bg-white-dim); overflow-wrap: anywhere; }
.article-comments h2 { font-size: 1.25rem; margin: 0 0 18px; }
.article-comments .comment-status { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin: 0; color: var(--text-muted); }
.article-comments .comment-retry { padding: 4px 12px; border: 1px solid var(--surface-border); border-radius: var(--card-radius); background: var(--surface-reading); color: var(--link-color); font-size: var(--font-size-small); }
.article-comments .comment-retry:hover { background: var(--accent-soft); }
.article-comments .artalk { --at-color-main: var(--link-color); --at-color-font: var(--text-color); --at-color-bg: var(--paper-color); --at-color-bg-transl: var(--bg-white-dim); --at-color-bg-grey: var(--bg-dark); --at-color-border: var(--surface-border); --at-border-radius: var(--card-radius); }
.article-comments .atk-main-editor { background: var(--surface-reading); border-color: var(--surface-border); border-radius: var(--card-radius); }
.article-comments .atk-main-editor textarea { background: transparent; }
.article-comments .atk-send-btn:hover { filter: brightness(.96); }
@media(max-width: 767px) { .article-comments { padding: 16px; } }
</style>
