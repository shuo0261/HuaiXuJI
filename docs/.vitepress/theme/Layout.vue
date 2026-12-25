<template>
  <!-- 原 Aurora App.vue 的根 <div id="app"> 由 VitePress 挂载根节点承担，此处不再嵌套重复 id -->
  <!-- #bg 在大屏、中屏与小屏下按屏幕档位呈现淡雅氛围水印；立绘池非空时启用 is-portrait，文章页打上 is-post-view 主动收敛避让。 -->
  <div
    id="bg"
    :class="{ 'has-art': hasBackgroundArt, 'is-art-ready': backgroundReady, 'is-portrait': isPortraitArt, 'is-post-view': isPostView }"
    :data-screen-tier="screenTier"
    :style="backgroundStyle"
    aria-hidden="true"
  ></div>
  <VueProgress />
  <div class="site-shell">
    <!-- 品牌导航在所有路由保持同一实例；文章页和 404 也保留返回入口。 -->
    <Header />
  <main class="main" :class="{ 'has-navigated': hasNavigated }" :aria-busy="isSwitchingView ? 'true' : undefined">
    <!-- 站内换页在目标异步视图分包就绪前保留上一页画面，避免首次点击或进入文章时主内容区出现短暂空白；首屏 SSR 直接渲染目标视图。 -->
    <component :is="displayedView" :key="displayedKey" />
  </main>
  <Footer />
  </div>
  <!-- Panel 默认隐藏，仅在用户首次点击底部彩蛋按钮触发 showPanel 时才按需加载其组件与二维码/主题子块。 -->
  <Panel v-if="panelActivated" />
  <!-- 手机/小屏专属纯赏立绘沉浸模式：同样按需激活，未点击“纯赏”前不加载其异步脚本。 -->
  <MobilePortraitGallery v-if="portraitGalleryActivated" />
  <ScrollTop />
</template>

<script setup>
/**
 * Layout，移植自 aurora-master/src/App.vue + router.js
 * Vue2 Options API → Vue3 <script setup>，DOM 结构原样保留
 * vue-router 路由表（/ /post/:number /archive /category /tag /friend /about）
 * 改为基于 VitePress route.path 的视图分发；Home 同步加载，其余视图与 Panel 按需拆包减轻首屏 JS。
 */
import { ref, shallowRef, computed, watch, provide, nextTick, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import backgroundImages, { portraitImages, portraitMeta, backgroundMeta } from 'virtual:background-images'
// 扩展汉字与 Nerd Font 样式放在 docs/public/fonts/ 下静态分发，而非 Vite `?url` 导入：
// VitePress 1.6.x 渲染 HTML 时仅取 Rollup output 中第一个 `.css` 资产作为主样式；
// 若用 `?url` 把扩展 CSS 打进 dist/assets/，会抢占主样式位导致整站 HTML 漏引 style.*.css（裸页）。
import { EXTENDED_FONTS_HREF, scheduleExtendedFontsLoad } from './extended-fonts.js'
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
import { resolveViewName, getAsyncView, getCachedView, loadView } from './view-loader.js'
import { store, updateMobileState, progressStart, progressSet, progressFinish } from './store'

// 仅弹层组件留在 Layout 本地按需拆包；页面视图统一由 view-loader.js 管理，兼顾 SSR 拆包与站内换页预加载/防白屏。
const Panel = defineAsyncComponent(() => import('./components/Panel.vue'))
const MobilePortraitGallery = defineAsyncComponent(() => import('./components/MobilePortraitGallery.vue'))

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
const backgroundReady = ref(false)
const isPortraitArt = ref(false)
const screenTier = ref('')
const currentBackgroundPath = ref('')
const canSwitchBackground = ref(false)
const backgroundArtName = computed(() => formatPortraitDisplayName(currentBackgroundPath.value))
const backgroundArtUrl = computed(() => (currentBackgroundPath.value ? withBase(currentBackgroundPath.value) : ''))
const portraitGalleryActivated = ref(false)
const portraitGalleryOpen = ref(false)
let lastResizeTimer = ''
let lastResizeAt = new Date()
let cancelExtendedFonts = null
let backgroundLoadToken = 0
let preselectedBackground = null
let preloadedBgImage = null

/** 使用 Image 对象提前发起背景立绘下载（优先级高于 CSS background-image），不改动初始 DOM 以保证 SSR 水合一致。 */
function startBackgroundImagePreload(url) {
  if (typeof Image === 'undefined' || !url) return null
  const img = new Image()
  img.decoding = 'async'
  img.src = url
  return img
}

// 浏览器端在 setup 阶段即先完成选图并启动图片下载，不等 onMounted 水合结束才发起 HTTP 请求。
if (typeof window !== 'undefined') {
  preselectedBackground = selectBackgroundForViewport({
    portraitImages,
    backgroundImages,
    portraitMeta,
    backgroundMeta,
    viewportWidth: window.innerWidth,
  })
  if (preselectedBackground?.selected) {
    preloadedBgImage = startBackgroundImagePreload(withBase(preselectedBackground.selected))
  }
}

// 视图分发（对应原 router.js 路由表）：
// 首屏与 SSR 直接取对应同步/异步包装组件；站内切页由下方 watch 协调，避免未下载完成时主内容区塌陷为空白。
const initialViewName = resolveViewName(route.path, page.value.isNotFound)
const displayedViewName = ref(initialViewName)
const displayedView = shallowRef(getCachedView(initialViewName) || getAsyncView(initialViewName))
const displayedKey = ref(route.path)
const isSwitchingView = ref(false)
let navigationToken = 0

// 供全局背景氛围层识别文章详情页：与当前实际展示的视图保持同步，宽屏阅读时主动降低存在感并避让右侧 ArticleToc 目录。
const isPostView = computed(() => displayedViewName.value === 'post')

// 路由监听：
// 1) 目标视图已缓存（如首页或已预加载/访问过的页面）时同步切换；
// 2) 首次进入未下载的异步视图（如文章详情、搜索页）时，保留上一页内容并点亮顶部细进度条，待分包就绪后原子切换；
// 3) 切入文章页随新视图即时复位到顶部（无 hash 才复位），避免用户开始阅读后被延迟定时器拉回顶部。
watch(
  () => [route.path, Boolean(page.value.isNotFound)],
  async ([val, isNotFound], previous) => {
    if (!previous) return
    const [previousPath] = previous
    hasNavigated.value = true
    portraitGalleryOpen.value = false

    const token = ++navigationToken
    const nextViewName = resolveViewName(val, isNotFound)
    const shouldScrollTop = val !== previousPath && nextViewName === 'post'
    const cached = getCachedView(nextViewName)

    if (cached) {
      displayedViewName.value = nextViewName
      displayedView.value = cached
      displayedKey.value = val
      isSwitchingView.value = false
      if (shouldScrollTop) nextTick(scrollTopInstant)
      return
    }

    isSwitchingView.value = true
    progressStart()
    progressSet(35)
    try {
      const resolved = await loadView(nextViewName)
      if (token !== navigationToken) return
      displayedViewName.value = nextViewName
      displayedView.value = resolved || getAsyncView(nextViewName)
      displayedKey.value = val
    } catch {
      if (token !== navigationToken) return
      displayedViewName.value = nextViewName
      displayedView.value = getAsyncView(nextViewName)
      displayedKey.value = val
    } finally {
      if (token === navigationToken) {
        isSwitchingView.value = false
        progressFinish()
        if (shouldScrollTop) nextTick(scrollTopInstant)
      }
    }
  }
)

// 对应原 created：注册顶部进度条 + 初始化
progressStart()

/** 等待当前背景图加载并解码完成后再触发淡入；使用递增 token 防止快速点击“换一张”时旧图回调覆盖新图。 */
function revealBackgroundWhenReady(url, existingImg = null) {
  const token = ++backgroundLoadToken
  const img = existingImg || startBackgroundImagePreload(url)
  if (!img) {
    backgroundReady.value = true
    return
  }
  const finish = () => {
    if (token === backgroundLoadToken) backgroundReady.value = true
  }
  const decodeAndFinish = () => {
    if (typeof img.decode === 'function') {
      img.decode().then(finish, finish)
    } else {
      finish()
    }
  }
  if (img.complete && img.naturalWidth > 0) {
    decodeAndFinish()
    return
  }
  backgroundReady.value = false
  img.addEventListener('load', decodeAndFinish, { once: true })
  img.addEventListener('error', finish, { once: true })
}

/** 应用分档选图结果（供首次挂载与手动“换一张”共用，始终遵循当前视口三档筛选与回退规则）。 */
function applyBackgroundSelection(exclude = '', preselected = null, preloadedImg = null) {
  const picked = preselected || selectBackgroundForViewport({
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
    const resolvedUrl = withBase(picked.selected)
    // 选中立绘时注入按宽高比归一化后的桌面与手机端尺寸变量；普通场景图由 CSS 响应式规则控制。
    const portraitVars = picked.isPortrait ? computePortraitStyleVars(picked.meta) : {}
    backgroundStyle.value = {
      '--bg-art-image': `url("${resolvedUrl}")`,
      ...portraitVars,
    }
    currentBackgroundPath.value = picked.selected
    isPortraitArt.value = picked.isPortrait
    hasBackgroundArt.value = true
    revealBackgroundWhenReady(resolvedUrl, preloadedImg)
  }
}

/** 访客在“背景主题”弹窗或移动端纯赏视图内手动切换纸背立绘/背景画卷：按当前视口档位避开当前图重抽，不刷新页面也不打断阅读位置。 */
function switchBackgroundArt() {
  if (typeof window === 'undefined' || !canSwitchBackground.value) return
  applyBackgroundSelection(currentBackgroundPath.value)
}

/** 仅在手机/小屏（< 1024px）打开纯赏立绘沉浸模式，首次打开时才触发异步组件加载。 */
function openPortraitGallery() {
  if (typeof window === 'undefined' || window.innerWidth >= 1024 || !hasBackgroundArt.value) return
  portraitGalleryActivated.value = true
  portraitGalleryOpen.value = true
}

function closePortraitGallery() {
  portraitGalleryOpen.value = false
}

// 向下提供当前背景立绘状态、安全换图与小屏纯赏模式控制，供 Theme.vue、Header.vue、Home.vue 与 MobilePortraitGallery.vue 共用。
provide('backgroundArtControl', {
  hasArt: hasBackgroundArt,
  isPortrait: isPortraitArt,
  name: backgroundArtName,
  imageUrl: backgroundArtUrl,
  canSwitch: canSwitchBackground,
  switchArt: switchBackgroundArt,
  galleryOpen: portraitGalleryOpen,
  openGallery: openPortraitGallery,
  closeGallery: closePortraitGallery,
})

onMounted(() => {
  // 全局 Layout 只在本次完整打开时按当前视口档位（small/medium/large）自动选图一次；复用 setup 阶段已提前开跑的预热图片。
  applyBackgroundSelection('', preselectedBackground, preloadedBgImage)
  preselectedBackground = null
  preloadedBgImage = null
  updateMobileState()
  progressFinish()
  // 若访客直接打开非首页（如直达文章页或搜索页），补登记当前视图缓存，确保后续站内跳转命中同步快路径。
  if (initialViewName !== 'home') {
    loadView(initialViewName).catch(() => null)
  }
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
    // 窗口放大至桌面宽度时自动收起小屏专属纯赏视图，避免跨断点残留全屏遮罩。
    if (window.innerWidth >= 1024 && portraitGalleryOpen.value) {
      portraitGalleryOpen.value = false
    }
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
/* Layout 用 CSS 在 SSR 阶段确定侧栏和主栏，避免按客户端宽度重排首屏；
   外层 #app 与 .site-shell 至少撑满整屏，使短内容页页脚贴合视口底部、长内容页自然随文档流下推。 */
#app { position: relative; display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; padding-bottom: 48px; }
#app .site-shell { flex: 1 0 auto; display: flex; flex-direction: column; width: 100%; }
#app .site-shell .main { flex: 1 0 auto; width: calc(100% - 48px); max-width: var(--page-desktop); margin: 24px auto 0; min-width: 0; user-select: text; }
@media (prefers-reduced-motion: no-preference) {
  #app .site-shell > main.has-navigated > * { animation: view-arrive 160ms ease-out; }
  @keyframes view-arrive {
    from { opacity: 0.85; transform: translateY(4px); }
    to { opacity: 1; transform: translateY(0); }
  }
}
@media (min-width: 1024px) {
  /* 桌面双栏使用 1fr auto 行轨且侧栏跨两行：主栏吸收短页剩余视口高度让页脚贴底，
     长页时 1fr 随正文自然增高将页脚推至文末；顶部 40px + 侧栏 calc(100dvh - 64px) + 底部 24px 恰好贴合整屏。 */
  #app { padding-bottom: 24px; }
  #app .site-shell { display: grid; grid-template-columns: 220px minmax(0, 876px); grid-template-rows: 1fr auto; column-gap: 32px; align-items: start; max-width: 1176px; padding: 40px 24px 0; margin: 0 auto; }
  #app .site-shell > .site-header { grid-column: 1; grid-row: 1 / span 2; }
  #app .site-shell .main { grid-column: 2; grid-row: 1; width: 100%; max-width: none; margin: 0; }
  #app .site-shell > footer { grid-column: 2; grid-row: 2; }
}
@media (min-width: 1024px) and (max-height: 760px) {
  /* 矮桌面视口配合侧栏 min-height: calc(100dvh - 40px) 收紧顶距，使页脚在短页同样自然落入首屏。 */
  #app .site-shell { padding-top: 16px; }
}
@media (min-width: 1600px) {
  /* 宽屏右侧额外留出 244px 给 ArticleToc 桌面目录，显隐断点统一由 ArticleToc.vue 在 1600px 处维护。 */
  #app .site-shell { margin-left: max(24px, calc((100vw - 1450px) / 2)); margin-right: 244px; }
}
@media (max-width: 767px) { #app .site-shell .main { width: calc(100% - 28px); margin-top: 20px; } }
</style>
