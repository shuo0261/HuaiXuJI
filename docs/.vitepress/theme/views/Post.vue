<template>
  <div id="post">
    <!-- 仅文章详情页挂载的顶部 2px 珊瑚色阅读进度细线，以正文区域计算 0%–100% 进度。 -->
    <div
      v-if="post"
      class="reading-progress"
      role="progressbar"
      aria-label="文章阅读进度"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(readingProgress)"
    >
      <div class="reading-progress-bar" :style="{ transform: `scaleX(${readingProgress / 100})` }"></div>
    </div>
    <!-- 返回按钮的轨道与正文、评论共用文章页容器，吸附范围延续到评论结束。 -->
    <div v-if="post" class="post-back-track">
      <button type="button" class="post-back cursor" aria-label="返回上一页" @click="goBack">
        <UiIcon name="left-open-outline" class="icon" />
      </button>
    </div>
    <Transition name="fade-transform" mode="out-in">
      <article v-if="post">
        <div class="post-header">
          <!-- 文章首屏封面是实测 LCP；SSR 即发起高优先级请求，保留 Cover 原有 16:9 占位。 -->
          <Cover :src="post.cover.src" :cover-key="post.cover.key" :fallback="post.cover.fallback" :alt="post.cover.title" loading="eager" fetchpriority="high" />
          <div class="post-head">
            <div class="post-title">
              <h1>{{ post.title }}</h1>
              <span>{{ post.cover.title }}</span>
            </div>
            <div class="post-meta">
              <span>
                <UiIcon name="calendar" class="icon" />
                {{ post.created_at }}
              </span>
              <!-- 复用构建期 wordCount 估算阅读时长，SSR 直出零抖动。 -->
              <span class="reading-time">
                <UiIcon name="clock" class="icon" />
                {{ readingTimeLabel }}
              </span>
              <!-- 详情页只展示显式、有效的更新时间；不从文件修改时间推测，也不替换发布日期。 -->
              <span v-if="post.updated_at" class="updated-date">
                最后更新：<time :datetime="post.updated_at">{{ post.updated_at }}</time>
              </span>
              <span>
                <UiIcon name="bookmark-empty" class="icon" />
                {{ post.milestone ? post.milestone.title : '未分类' }}
              </span>
              <span>
                <UiIcon name="tag" class="icon" />
                <span v-for="label in post.labels" :key="label.id">{{ label.name }}</span>
              </span>
              <span v-if="articleViewsEnabled" class="post-views"><UiIcon name="fire" class="icon icon-fire" />热度 {{ views ?? '—' }}</span>
            </div>
          </div>
        </div>
        <div ref="postBodyRef" class="post-body" @click="handleBodyImageClick" @keydown="handleBodyImageKeydown">
          <ArticleToc :items="toc" />
          <MarkDown :content="post.body" target="#post" />
        </div>
        <PostShare :post="post" />
        <nav v-if="adjacentPosts.previous || adjacentPosts.next" class="post-navigation" aria-label="文章导航">
          <RouterLink v-if="adjacentPosts.previous" class="previous" rel="prev" :to="{ name: 'post', params: { number: adjacentPosts.previous.number } }">
            <span>上一篇</span>
            <strong>{{ adjacentPosts.previous.title }}</strong>
          </RouterLink>
          <RouterLink v-if="adjacentPosts.next" class="next" rel="next" :to="{ name: 'post', params: { number: adjacentPosts.next.number } }">
            <span>下一篇</span>
            <strong>{{ adjacentPosts.next.title }}</strong>
          </RouterLink>
        </nav>
        <section v-if="relatedPosts.length" class="post-related" aria-label="相关文章推荐">
          <h2 class="post-related-heading">延伸阅读</h2>
          <ul class="post-related-list">
            <li v-for="item in relatedPosts" :key="item.number">
              <RouterLink class="post-related-link" :to="{ name: 'post', params: { number: item.number } }">
                <span class="post-related-title">{{ item.title }}</span>
                <span class="post-related-meta">
                  {{ item.created_at }} · {{ item.milestone ? item.milestone.title : '未分类' }} · {{ formatReadingTime(item.wordCount) }}
                </span>
              </RouterLink>
            </li>
          </ul>
        </section>
      </article>
      <Loading v-else />
    </Transition>

    <ArticleLightbox :image="lightboxImage" @close="closeLightbox" />

    <!-- 默认关闭时不创建组件或占位；permalink 与标题无关，切换文章时销毁旧实例。 -->
    <ArtalkComment v-if="config.artalkConfig.enable && post" :key="post.number"
      :page-key="articlePageKey(post)" :title="post.title" />
  </div>
</template>

<script setup>
/**
 * Post，移植自 aurora-master/src/views/Post/index.vue
 * Vue2 Options API → Vue3 <script setup>，模板原样保留
 * 数据源：Vuex + GitHub Issues → 本地 Markdown（posts.js）
 * 评论与真实浏览量由主题开关控制，使用独立的加载时机；
 * 长文阅读增强（阅读时长、顶部进度线、上下篇/相关推荐、正文插图灯箱）均随文章页异步分包加载。
 */
import { ref, computed, inject, watch, nextTick, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import config from '../config.js'
// 评论与 Canvas 分享卡片均非首屏关键路径，随文章页按需异步加载。
const ArtalkComment = defineAsyncComponent(() => import('../components/ArtalkComment.vue'))
const PostShare = defineAsyncComponent(() => import('../components/PostShare.vue'))
import { useRoute, useRouter, withBase } from 'vitepress'
import postBodies from 'virtual:post-bodies'
import MarkDown from '../components/MarkDown.vue'
import Loading from '../components/Loading.vue'
import Cover from '../components/Cover.vue'
import ArticleToc from '../components/ArticleToc.vue'
import ArticleLightbox from '../components/ArticleLightbox.vue'
import RouterLink from '../components/RouterLink.vue'
import UiIcon from '../components/UiIcon.vue'
import { articleHeadings } from '../article-headings.js'
import { articlePageKey, articleViewsEnabled, useArticleView } from '../article-views.js'
import {
  calculateReadingProgress,
  extractLightboxPayload,
  formatReadingTime,
  getAdjacentPosts,
  getRelatedPosts,
  isLightboxEligibleImage,
} from '../post-reading.js'
import { queryPost, queryPosts, queryArchivesCount } from '../posts'
import { progressStart, progressFinish } from '../store'
import './Post.css'

const route = useRoute()
const router = useRouter()
const hasInternalHistory = inject('hasInternalHistory', null)

/**
 * 文章页返回按钮调用：仅确认上一页属于站内历史时执行 history.back()，外站直达或新标签打开稳妥回首页。
 * 优先读取浏览器 Navigation API 的同源历史条目；不支持时回退检查站内路由跳转标记与同源 referrer。
 */
function canGoBackInSite() {
  if (typeof window === 'undefined' || window.history.length <= 1) return false
  const nav = window.navigation
  if (nav?.entries && nav.currentEntry) {
    const prev = nav.entries()[nav.currentEntry.index - 1]
    if (!prev?.url) return false
    try { return new URL(prev.url).origin === window.location.origin } catch { return false }
  }
  if (hasInternalHistory?.value) return true
  if (!document.referrer) return false
  try { return new URL(document.referrer).origin === window.location.origin } catch { return false }
}

function goBack() {
  if (canGoBackInSite()) window.history.back()
  else router.go(withBase('/'))
}

const post = ref('')
const postBodyRef = ref(null)
const readingProgress = ref(0)
const lightboxImage = ref(null)
let progressRafId = 0

const views = useArticleView(() => post.value)
// Post 和 MarkDown 使用同一解析规则，目录首屏即可 SSR 输出，不等待浏览器扫描正文。
const toc = computed(() => articleHeadings(post.value?.body || ''))
const readingTimeLabel = computed(() => formatReadingTime(post.value?.wordCount))
// 从路由路径提取文章标识（VitePress 中 /post/:number → /post/<number>.html）
const postNumber = computed(() => {
  const match = String(route.path || '').match(/\/post\/([^/.]+)/)
  return match ? match[1] : ''
})

// 复用首页日期倒序索引，统一支撑文末“上一篇 / 下一篇”与相关文章推荐。
const allPosts = computed(() => queryPosts({ pageSize: queryArchivesCount() }))
const adjacentPosts = computed(() => getAdjacentPosts(allPosts.value, post.value?.number))
const relatedPosts = computed(() => getRelatedPosts(allPosts.value, post.value, 3))

/** 测量正文容器坐标并更新阅读进度；通过 requestAnimationFrame 节流避免高频滚动抖动。 */
function updateReadingProgress() {
  progressRafId = 0
  if (typeof window === 'undefined' || !postBodyRef.value) {
    readingProgress.value = 0
    return
  }
  const rect = postBodyRef.value.getBoundingClientRect()
  const scrollY = window.scrollY || window.pageYOffset || 0
  readingProgress.value = calculateReadingProgress({
    scrollY,
    articleTop: rect.top + scrollY,
    articleHeight: rect.height,
    viewportHeight: window.innerHeight || 0,
  })
}

function scheduleReadingProgress() {
  if (typeof window === 'undefined' || progressRafId) return
  progressRafId = window.requestAnimationFrame(updateReadingProgress)
}

/** 正文区域事件代理：仅对 .markdown 内符合条件的内容插图触发灯箱预览。 */
function openBodyImageLightbox(target) {
  const markdownContainer = postBodyRef.value?.querySelector?.('.markdown')
  if (!isLightboxEligibleImage(target, markdownContainer)) return
  const payload = extractLightboxPayload(target)
  if (payload) lightboxImage.value = payload
}

function handleBodyImageClick(event) {
  openBodyImageLightbox(event.target)
}

function handleBodyImageKeydown(event) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  const markdownContainer = postBodyRef.value?.querySelector?.('.markdown')
  if (!isLightboxEligibleImage(event.target, markdownContainer)) return
  event.preventDefault()
  openBodyImageLightbox(event.target)
}

function closeLightbox() {
  lightboxImage.value = null
}

// 切换文章或正文就绪后刷新进度并关闭残留灯箱。
watch(
  () => post.value?.number,
  () => {
    lightboxImage.value = null
    nextTick(scheduleReadingProgress)
  }
)

onMounted(() => {
  scheduleReadingProgress()
  window.addEventListener('scroll', scheduleReadingProgress, { passive: true })
  window.addEventListener('resize', scheduleReadingProgress, { passive: true })
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('scroll', scheduleReadingProgress)
    window.removeEventListener('resize', scheduleReadingProgress)
    if (progressRafId) window.cancelAnimationFrame(progressRafId)
  }
  progressRafId = 0
  lightboxImage.value = null
})

// 获取文章详情：索引来自轻量 virtual:posts-index，正文仅在文章视图按需取自 virtual:post-bodies。
progressStart()
const found = queryPost(postNumber.value)
post.value = found ? { ...found, body: postBodies[found.number] || '' } : ''
progressFinish()
</script>

