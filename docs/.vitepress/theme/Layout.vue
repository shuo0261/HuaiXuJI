<template>
  <!-- 原 Aurora App.vue 的根 <div id="app"> 由 VitePress 挂载根节点承担，此处不再嵌套重复 id -->
  <!-- #bg 在大屏、中屏与小屏下按屏幕档位呈现淡雅氛围水印；立绘池非空时启用 is-portrait，文章页打上 is-post-view 主动收敛避让。 -->
  <div
    id="bg"
    :class="{ 'has-art': hasBackgroundArt, 'is-portrait': isPortraitArt, 'is-post-view': isPostView }"
    :data-screen-tier="screenTier"
    :style="backgroundStyle"
    aria-hidden="true"
  ></div>
  <VueProgress />
  <div class="site-shell">
    <!-- 品牌导航在所有路由保持同一实例；文章页和 404 也保留返回入口。 -->
    <Header />
  <main class="main" :class="{ 'has-navigated': hasNavigated }">
    <!-- 站内换页立即替换内容，只对新视图做入场过渡；首屏渲染直接展示。 -->
    <component :is="currentView" :key="route.path" />
  </main>
  <Footer />
  </div>
  <!-- 纸背立绘/画卷轻提示与手动换图入口：仅客户端挂载有图时显示，桌面收于右下花朵旁，手机回流到页脚下方避免遮挡正文与回顶键。 -->
  <div v-if="hasBackgroundArt && backgroundArtName" class="bg-art-dock" role="region" aria-label="纸背画卷切换">
    <span class="bg-art-name">{{ isPortraitArt ? '纸背' : '画卷' }} · {{ backgroundArtName }}</span>
    <button
      v-if="canSwitchBackground"
      type="button"
      class="bg-art-switch cursor"
      :aria-label="isPortraitArt ? '换一张纸背立绘' : '换一张背景画卷'"
      @click="switchBackgroundArt"
    >
      换一张
    </button>
  </div>
  <!-- Panel 默认隐藏，仅在用户首次点击底部彩蛋按钮触发 showPanel 时才按需加载其组件与二维码/主题子块。 -->
  <Panel v-if="panelActivated" />
  <ScrollTop />
</template>

<script setup>
/**
 * Layout，移植自 aurora-master/src/App.vue + router.js
 * Vue2 Options API → Vue3 <script setup>，DOM 结构原样保留
 * vue-router 路由表（/ /post/:number /archive /category /tag /friend /about）
 * 改为基于 VitePress route.path 的视图分发；Home 同步加载，其余视图与 Panel 按需拆包减轻首屏 JS。
 */
import { ref, computed, watch, provide, nextTick, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import backgroundImages, { portraitImages, portraitMeta, backgroundMeta } from 'virtual:background-images'
// 扩展汉字与 Nerd Font 样式放在 docs/public/fonts/ 下静态分发，而非 Vite `?url` 导入：
// VitePress 1.6.x 渲染 HTML 时仅取 Rollup output 中第一个 `.css` 资产作为主样式；
// 若用 `?url` 把扩展 CSS 打进 dist/assets/，会抢占主样式位导致整站 HTML 漏引 style.*.css（裸页）。
const EXTENDED_FONTS_HREF = '/fonts/maple-mono-nf-cn/maple-mono-nf-cn-extended.css'
import { scheduleExtendedFontsLoad } from './extended-fonts.js'
import {
  computePortraitStyleVars,
  formatPortraitDisplayName,
  resolveScreenTier,
  selectBackgroundForViewport,
} from './portrait-layout.js'
import Header from './components/Header.vue'
import Footer from './components/Footer.vue'
import ScrollTop from './components/ScrollTop.vue'
import VueProgress from './components/VueProgress.vue'
import Home from './views/Home.vue'
import { store, updateMobileState, progressStart, progressFinish } from './store'

// 非首屏视图与弹层统一按需拆包：SSR 阶段由 VitePress 自动解析完整 HTML，浏览器首屏仅下载当前视图所需脚本。
const Panel = defineAsyncComponent(() => import('./components/Panel.vue'))
const Post = defineAsyncComponent(() => import('./views/Post.vue'))
const Archive = defineAsyncComponent(() => import('./views/Archive.vue'))
const Category = defineAsyncComponent(() => import('./views/Category.vue'))
const Tag = defineAsyncComponent(() => import('./views/Tag.vue'))
const Friend = defineAsyncComponent(() => import('./views/Friend.vue'))
const About = defineAsyncComponent(() => import('./views/About.vue'))
const Search = defineAsyncComponent(() => import('./views/Search.vue'))
const NotFound = defineAsyncComponent(() => import('./views/NotFound.vue'))

const route = useRoute()
const { page } = useData()
const hasNavigated = ref(false)
const panelActivated = ref(false)
watch(
  () => store.showPanel,
  (open) => {
    if (open) panelActivated.value = true
  },
  { immediate: true }
)
// 向下提供站内路由跳转标记，供 Post 返回按钮在不支持 Navigation API 的浏览器中判断是否存在站内历史。
provide('hasInternalHistory', hasNavigated)

const backgroundStyle = ref({})
const hasBackgroundArt = ref(false)
const isPortraitArt = ref(false)
const screenTier = ref('')
const currentBackgroundPath = ref('')
const canSwitchBackground = ref(false)
const backgroundArtName = computed(() => formatPortraitDisplayName(currentBackgroundPath.value))
let lastResizeTimer = ''
let lastResizeAt = new Date()
let cancelExtendedFonts = null

// 视图分发（对应原 router.js 路由表）
const currentView = computed(() => {
  // VitePress 在 SSR 404 和站内找不到页面时都提供此标记；先分流，避免未知路径误显示首页或文章加载框。
  if (page.value.isNotFound) return NotFound
  try {
    const path = String(route.path || '').replace(/\.html$/, '')
    if (/^\/post\//.test(path)) return Post
    if (path === '/archive') return Archive
    if (path === '/category') return Category
    if (path === '/tag') return Tag
    if (path === '/friend') return Friend
    if (path === '/about') return About
    if (path === '/search') return Search
    return Home
  } catch (e) {
    return Home
  }
})
// 供全局背景氛围层识别文章详情页：宽屏阅读时主动降低存在感并避让右侧 ArticleToc 目录。
const isPostView = computed(() => currentView.value === Post)

// 路由监听：站内切入文章页时随新视图即时复位到顶部（无 hash 才复位），
// 不再使用 500ms 延迟定时器，避免用户进页后刚开始向下阅读又被强行拉回顶部。
watch(
  () => route.path,
  (val, previousPath) => {
    // 已有上一条路由才启用入场过渡，让首次打开时的文字与字体直接绘制。
    if (previousPath !== undefined) hasNavigated.value = true
    const path = String(val || '').replace(/\.html$/, '')
    if (previousPath !== undefined && val !== previousPath && /^\/post\//.test(path)) {
      nextTick(scrollTopInstant)
    }
  },
  { immediate: true }
)

// 对应原 created：注册顶部进度条 + 初始化
progressStart()

/** 应用分档选图结果（供首次挂载与手动“换一张”共用，始终遵循当前视口三档筛选与回退规则）。 */
function applyBackgroundSelection(exclude = '') {
  const picked = selectBackgroundForViewport({
    portraitImages,
    backgroundImages,
    portraitMeta,
    backgroundMeta,
    viewportWidth: window.innerWidth,
    exclude,
  })
  screenTier.value = picked.tier
  canSwitchBackground.value = Boolean(picked.canSwitch)
  if (picked.selected) {
    // 选中立绘时注入按宽高比归一化后的桌面与手机端尺寸变量；普通场景图由 CSS 响应式规则控制。
    const portraitVars = picked.isPortrait ? computePortraitStyleVars(picked.meta) : {}
    backgroundStyle.value = {
      '--bg-art-image': `url("${withBase(picked.selected)}")`,
      ...portraitVars,
    }
    currentBackgroundPath.value = picked.selected
    isPortraitArt.value = picked.isPortrait
    hasBackgroundArt.value = true
  }
}

/** 访客手动切换纸背立绘/背景画卷：按当前视口档位避开当前图重抽，不刷新页面也不打断阅读位置。 */
function switchBackgroundArt() {
  if (typeof window === 'undefined' || !canSwitchBackground.value) return
  applyBackgroundSelection(currentBackgroundPath.value)
}

onMounted(() => {
  // 全局 Layout 只在本次完整打开时按当前视口档位（small/medium/large）自动选图一次；站内切页保持同一背景不闪烁。
  applyBackgroundSelection()
  updateMobileState()
  progressFinish()
  // 首屏完成挂载后再在浏览器空闲期非阻塞注入扩展汉字与 Nerd Font 字体声明，确保 SSR/水合一致且不重复加载。
  cancelExtendedFonts = scheduleExtendedFontsLoad(withBase(EXTENDED_FONTS_HREF))
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  cancelExtendedFonts?.()
  window.removeEventListener('resize', handleResize)
})

// 窗口监听（对应原 App.vue handleResize）；仅同步移动端标记与屏幕档位属性，不重抽背景图以免缩放闪烁或重复下载。
function syncViewportState() {
  updateMobileState()
  if (typeof window !== 'undefined') {
    screenTier.value = resolveScreenTier(window.innerWidth)
  }
}

function handleResize() {
  const now = new Date()
  if (now - lastResizeAt <= 150) return
  lastResizeAt = now
  syncViewportState()

  clearTimeout(lastResizeTimer)
  lastResizeTimer = setTimeout(syncViewportState, 300)
}

// 站内切入文章页即时回到顶部；若目标带锚点 hash 则尊重浏览器锚点定位。
function scrollTopInstant() {
  if (typeof window === 'undefined' || window.location.hash) return
  window.scrollTo({ top: 0, behavior: 'auto' })
}

</script>

<style>
/* Layout 用 CSS 在 SSR 阶段确定侧栏和主栏，避免按客户端宽度重排首屏；Footer 仍在主栏文档流。 */
#app { position: relative; padding-bottom: 48px; }
#app .site-shell { width: 100%; }
#app .site-shell .main { width: calc(100% - 48px); max-width: var(--page-desktop); margin: 24px auto 0; min-width: 0; user-select: text; }
@media (prefers-reduced-motion: no-preference) {
  #app .site-shell > main.has-navigated > * { animation: view-arrive 160ms ease-out; }
  @keyframes view-arrive {
    from { opacity: 0.85; transform: translateY(4px); }
    to { opacity: 1; transform: translateY(0); }
  }
}
@media (min-width: 1024px) {
  #app .site-shell { display: grid; grid-template-columns: 220px minmax(0, 876px); column-gap: 32px; align-items: start; max-width: 1176px; padding: 40px 24px 0; margin: 0 auto; }
  #app .site-shell .main { grid-column: 2; grid-row: 1; width: 100%; max-width: none; margin: 0; }
  #app .site-shell > footer { grid-column: 2; }
}
@media (min-width: 1600px) {
  /* 宽屏右侧额外留出 244px 给 ArticleToc 桌面目录，显隐断点统一由 ArticleToc.vue 在 1600px 处维护。 */
  #app .site-shell { margin-left: max(24px, calc((100vw - 1450px) / 2)); margin-right: 244px; }
}
@media (max-width: 767px) { #app .site-shell .main { width: calc(100% - 28px); margin-top: 20px; } }
/* 纸背立绘轻提示：桌面停靠右下花朵按钮左侧保持低存在感，移动端回流到页脚下居中不遮挡正文与回顶键。 */
.bg-art-dock { position: fixed; right: 54px; bottom: 10px; z-index: var(--zindex-2); display: inline-flex; align-items: center; gap: 8px; padding: 4px 10px; border: 1px solid var(--surface-border); border-radius: 999px; background: var(--surface-reading); color: var(--text-muted); font-size: var(--font-size-small); line-height: 1.4; opacity: 0.72; transition: opacity 160ms ease-out; }
.bg-art-dock:is(:hover, :focus-within) { opacity: 1; }
.bg-art-name { max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bg-art-switch { padding: 2px 6px; border-left: 1px solid var(--surface-border); background: transparent; color: var(--link-color); font-size: var(--font-size-small); }
.bg-art-switch:hover { text-decoration: underline; }
@media (max-width: 767px) { .bg-art-dock { position: static; display: flex; width: fit-content; margin: 10px auto 0; opacity: 0.88; } }
</style>
