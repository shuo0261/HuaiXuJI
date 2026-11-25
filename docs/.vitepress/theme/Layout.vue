<template>
  <!-- 原 Aurora App.vue 的根 <div id="app"> 由 VitePress 挂载根节点承担，此处不再嵌套重复 id -->
  <div id="bg" :style="backgroundStyle" aria-hidden="true"></div>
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
  <Panel />
  <ScrollTop />
</template>

<script setup>
/**
 * Layout，移植自 aurora-master/src/App.vue + router.js
 * Vue2 Options API → Vue3 <script setup>，DOM 结构原样保留
 * vue-router 路由表（/ /post/:number /archive /category /tag /friend /about）
 * 改为基于 VitePress route.path 的视图分发；Inspiration/Book 页面未列入需求范围
 */
import { ref, computed, watch, provide, onMounted, onBeforeUnmount } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import backgroundImages from 'virtual:background-images'
import Header from './components/Header.vue'
import Footer from './components/Footer.vue'
import Panel from './components/Panel.vue'
import ScrollTop from './components/ScrollTop.vue'
import VueProgress from './components/VueProgress.vue'
import Home from './views/Home.vue'
import Post from './views/Post.vue'
import Archive from './views/Archive.vue'
import Category from './views/Category.vue'
import Tag from './views/Tag.vue'
import Friend from './views/Friend.vue'
import About from './views/About.vue'
import Search from './views/Search.vue'
import NotFound from './views/NotFound.vue'
import { updateMobileState, progressStart, progressFinish } from './store'

const route = useRoute()
const { page } = useData()
const hasNavigated = ref(false)
// 向下提供站内路由跳转标记，供 Post 返回按钮在不支持 Navigation API 的浏览器中判断是否存在站内历史。
provide('hasInternalHistory', hasNavigated)

const backgroundStyle = ref({})
let lastResizeTimer = ''
let lastResizeAt = new Date()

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

// 路由监听（对应原 App.vue watch $route）
watch(
  () => route.path,
  (val, previousPath) => {
    // 已有上一条路由才启用入场过渡，让首次打开时的文字与字体直接绘制。
    if (previousPath !== undefined) hasNavigated.value = true
    const path = String(val || '').replace(/\.html$/, '')
    if (/^\/post\//.test(path)) {
      setTimeout(scrollTop, 500)
    }
  },
  { immediate: true }
)

// 对应原 created：注册顶部进度条 + 初始化
progressStart()

onMounted(() => {
  // 全局 Layout 只在本次完整打开时选一次；路由只替换 main 内视图，不重复抽图或启动轮播。
  // 直接交给 CSS 请求选中的 URL；空池、下载中或失败时，#bg 的现有底色与柔光层自然兜底。
  if (backgroundImages.length) {
    const selected = backgroundImages[Math.floor(Math.random() * backgroundImages.length)]
    backgroundStyle.value = { backgroundImage: `url("${withBase(selected)}")` }
  }
  updateMobileState()
  progressFinish()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
})

// 窗口监听（对应原 App.vue handleResize）
function handleResize() {
  const now = new Date()
  if (now - lastResizeAt <= 150) return
  lastResizeAt = now
  updateMobileState()

  clearTimeout(lastResizeTimer)
  lastResizeTimer = setTimeout(updateMobileState, 300)
}

// 滚动到顶部
function scrollTop() {
  // 延迟任务真正执行时再判断 hash，用户在这 500ms 内点击目录也不会被旧任务拉回页顶。
  if (typeof window === 'undefined' || window.location.hash) return
  // 页面回顶阶段同时检查系统偏好，避免显式 smooth 绕过 CSS 的减少动画设置。
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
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
@media (max-width: 1023px) {
  /* 768px 仍会加载看板娘；平板侧栏改为顶部后只隐藏装饰容器，防止遮挡正文和菜单。 */
  #app .site-shell footer .prpr { display: none; }
}
@media (max-width: 767px) { #app .site-shell .main { width: calc(100% - 28px); margin-top: 20px; } }
</style>
