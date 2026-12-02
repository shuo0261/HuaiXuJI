<template>
  <header ref="headerEl" class="site-header" @keydown.esc="closeMenu(true)">
    <div class="brand">
      <RouterLink class="title" to="/">
        <span class="brand-mark" :style="{ '--brand-mark': `url('${brandIcon}')` }" aria-hidden="true"></span>
        {{ config.title }}
      </RouterLink>
      <span class="subtitle"><span v-for="(character, index) in slogan" :key="index"
        :style="{ '--slogan-index': index }">{{ character }}</span></span>
      <!-- 桌面侧栏手账诗笺：SSR 直出完整诗句防跳动，挂载后按系统动画偏好循环逐字输入与退格删除，窄屏由 CSS 隐藏。 -->
      <p v-if="poemLines.length" class="brand-poem" :class="{ 'is-compact': isCompactCurrentPoem }" :aria-label="poemAriaLabel">
        <span v-for="(line, index) in displayedPoem.visibleLines" :key="index" class="poem-line">
          {{ line }}<span v-if="index === displayedPoem.caretLineIndex" class="poem-caret" aria-hidden="true"></span>
        </span>
      </p>
      <!-- Layout 的共用品牌跨路由保留，只有播完的单枚花瓣会换成下一轮。 -->
      <span class="brand-petals" aria-hidden="true">
        <i v-for="(petal, index) in petals" :key="`${index}-${petal.round}`"
          :style="petal.style" @animationend="renewPetal(index)" />
      </span>
    </div>
    <!-- 移动端顶栏右侧紧凑操作区（仅 < 1024px 展示）：放置直达站内搜索的轻图标与汉堡菜单，保持单行对齐不挤压品牌区。 -->
    <div class="header-actions">
      <RouterLink
        to="/search.html"
        class="header-search-btn"
        :class="{ active: isActiveMenu('/search.html') }"
        :aria-current="isActiveMenu('/search.html') ? 'page' : undefined"
        title="站内搜索"
        aria-label="站内搜索"
        @click="closeMenu(false)"
      >
        <UiIcon name="search" class="icon" />
      </RouterLink>
      <button ref="toggle" class="nav-toggle" type="button" :aria-expanded="menuOpen"
        aria-controls="site-navigation" :aria-label="menuOpen ? '关闭导航菜单' : '打开导航菜单'"
        @click="menuOpen = !menuOpen">
        <span aria-hidden="true">{{ menuOpen ? '×' : '☰' }}</span>
      </button>
    </div>
    <nav id="site-navigation" aria-label="主导航" :class="{ 'is-open': menuOpen }">
      <RouterLink
        v-for="menu in displayMenu"
        :key="menu.path"
        :to="menu.path"
        :class="{ active: isActiveMenu(menu.path) }"
        :aria-current="isActiveMenu(menu.path) ? 'page' : undefined"
        @click="closeMenu(true)"
      >
        <UiIcon :name="menu.icon" class="icon nav-svg-icon" />
        {{ menu.title }}
      </RouterLink>
      <!-- 移动端抽屉手账诗签与纸背立绘轻入口：仅 < 1024px 展开菜单时展示，复用现有诗句池与背景换图逻辑，不占用首屏。 -->
      <div v-if="poemLines.length || canShowMobileArt" class="mobile-drawer-note" aria-label="手账诗签与纸背">
        <div v-if="poemLines.length" class="drawer-note-row">
          <p class="drawer-poem-text">{{ poemInlineText }}</p>
          <button
            v-if="poemPool.length > 1"
            type="button"
            class="drawer-note-btn"
            aria-label="换一句诗签"
            @click="cyclePoemFromDrawer"
          >
            换一句
          </button>
        </div>
        <div v-if="canShowMobileArt" class="drawer-note-row drawer-art-row">
          <span class="drawer-art-label">{{ mobileArtLabel }}</span>
          <div class="drawer-note-actions">
            <button
              type="button"
              class="drawer-note-btn"
              aria-label="进入纯赏立绘模式"
              @click="openMobilePortraitGallery"
            >
              纯赏
            </button>
            <button
              v-if="canSwitchMobileArt"
              type="button"
              class="drawer-note-btn"
              :aria-label="isMobilePortrait ? '换一幅纸背立绘' : '换一幅背景画卷'"
              @click="switchMobileArt"
            >
              换一幅
            </button>
          </div>
        </div>
      </div>
    </nav>
    <!-- 桌面侧栏底部轻量图标入口：收纳 GitHub、联系邮箱、RSS、站内搜索与风景面板，呼应手账个人站左下角视觉锚点。 -->
    <div class="sidebar-dock" aria-label="站点快捷入口">
      <a
        v-if="config.rebuiltRepository"
        :href="config.rebuiltRepository"
        target="_blank"
        rel="noopener noreferrer"
        title="GitHub 仓库"
        aria-label="GitHub 仓库"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 19c-4.5 1.5-4.5-2.5-6-3m12 6v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V22" />
        </svg>
      </a>
      <a
        v-if="contactEmailHref"
        :href="contactEmailHref"
        :title="contactEmailTitle"
        :aria-label="contactEmailTitle"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3.5 7 8.5 6 8.5-6" />
        </svg>
      </a>
      <a
        :href="rssUrl"
        target="_blank"
        rel="noopener noreferrer"
        title="RSS 订阅"
        aria-label="RSS 订阅"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 11a9 9 0 0 1 9 9" />
          <path d="M4 4a16 16 0 0 1 16 16" />
          <circle cx="5" cy="19" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      </a>
      <RouterLink to="/search.html" title="站内搜索" aria-label="站内搜索">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </RouterLink>
      <button
        type="button"
        title="风景与点赞面板"
        aria-label="打开风景与点赞面板"
        :aria-expanded="store.showPanel"
        aria-controls="panel"
        @click="openPanel"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="2.2" />
          <path d="M12 3.5c2 2.2 2 5 0 6.3-2-1.3-2-4.1 0-6.3Zm0 17c-2-2.2-2-5 0-6.3 2 1.3 2 4.1 0 6.3ZM3.5 12c2.2-2 5-2 6.3 0-1.3 2-4.1 2-6.3 0Zm17 0c-2.2 2-5 2-6.3 0 1.3-2 4.1-2 6.3 0Z" />
        </svg>
      </button>
    </div>
  </header>
</template>

<script setup>
/**
 * Layout 共用的品牌导航：同一份菜单在桌面纵向展示，在手机端流内展开。
 * 折叠状态由 CSS 与 SSR 一起确定，不测量视口后再隐藏，避免首屏布局跳动。
 */
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, withBase } from 'vitepress'
import sidebarPoems, { extendedPoemChars } from 'virtual:sidebar-poems'
import config from '../config'
import { store, setShowPanel } from '../store'
import RouterLink from './RouterLink.vue'
import UiIcon from './UiIcon.vue'
import { EXTENDED_FONTS_HREF, preloadPoemFontGlyphs } from '../extended-fonts.js'
import {
  countPoemChars,
  DEFAULT_SIDEBAR_POEM,
  isCompactPoem,
  nextPoemStep,
  parseSidebarPoemsText,
  pickRandomPoem,
  POEM_TYPEWRITER_TIMINGS,
  poemNeedsExtendedFont,
  slicePoemLines,
} from '../poem-typewriter.js'
import './Header.css'

const route = useRoute()
const brandIcon = withBase('/assets/huai-mark.svg')
// 与 rss.js buildEnd 产出的 /feed.xml 保持一致，避免侧栏快捷入口出现死链。
const rssUrl = withBase('/feed.xml')
// 共用 Header 跨站内路由保留，字符一开始就在文档流中，CSS 只淡入一次。
const slogan = '槐序初霁，花落满径。'
// 构建期默认读取 docs/public/sidebar-poems.txt（virtual:sidebar-poems）保证 SSR 与首屏零闪动；
// 浏览器挂载后再静默拉取线上 /sidebar-poems.txt，支持发布后直接修改服务器文本文件生效（无需重新打包）。
const runtimePoems = ref(null)
const poemsUrl = withBase('/sidebar-poems.txt')
const poemPool = computed(() => {
  if (Array.isArray(runtimePoems.value) && runtimePoems.value.length) {
    return runtimePoems.value
  }
  const fromFile = Array.isArray(sidebarPoems)
    ? sidebarPoems
        .map((entry) => (Array.isArray(entry) ? entry.map((line) => String(line || '').trim()).filter(Boolean) : []))
        .filter((entry) => entry.length > 0)
    : []
  if (fromFile.length) return fromFile
  const fromConfig = Array.isArray(config.sidebarOpts?.poem)
    ? config.sidebarOpts.poem.map((line) => String(line || '').trim()).filter(Boolean)
    : []
  return [fromConfig.length ? fromConfig : [...DEFAULT_SIDEBAR_POEM]]
})
// SSR 固定输出首条诗句保持水合一致，客户端挂载与每轮删空后再从诗句池中随机切换下一条。
const activePoemIndex = ref(0)
const poemLines = computed(() => poemPool.value[activePoemIndex.value] || poemPool.value[0] || [...DEFAULT_SIDEBAR_POEM])
const isCompactCurrentPoem = computed(() => isCompactPoem(poemLines.value))
const totalPoemChars = computed(() => countPoemChars(poemLines.value))
const poemInlineText = computed(() => poemLines.value.join(''))
const poemAriaLabel = computed(() => (poemLines.value.length ? `站点寄语：${poemInlineText.value}` : '站点寄语'))
// 复用 Layout.vue 提供的纸背立绘/背景画卷控制，让移动端抽屉菜单可直接查看并切换背景，不新增独立状态。
const backgroundArtControl = inject('backgroundArtControl', null)
const isMobilePortrait = computed(() => Boolean(backgroundArtControl?.isPortrait?.value))
const mobileArtName = computed(() => String(backgroundArtControl?.name?.value || ''))
const canShowMobileArt = computed(() => Boolean(backgroundArtControl?.hasArt?.value && mobileArtName.value))
const canSwitchMobileArt = computed(() => Boolean(backgroundArtControl?.canSwitch?.value))
const mobileArtLabel = computed(() => `${isMobilePortrait.value ? '纸背' : '画卷'} · ${mobileArtName.value}`)
// SSR 与减弱动画偏好下默认展示完整诗句；正常桌面访问在挂载后启动循环打字/删除。
const poemVisibleCount = ref(totalPoemChars.value)
const poemPhase = ref('typing')
const displayedPoem = computed(() => slicePoemLines(poemLines.value, poemVisibleCount.value, 2))
const extendedFontsHref = withBase(EXTENDED_FONTS_HREF)
let poemTimer = 0
let reducedMotionQuery = null
let poemsFetchController = null

/** 运行期静默同步服务器上的 /sidebar-poems.txt，拉取失败或文件清空时保留构建期默认池不中断动画。 */
async function refreshRuntimePoems() {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return
  poemsFetchController?.abort()
  poemsFetchController = typeof AbortController === 'function' ? new AbortController() : null
  try {
    const res = await window.fetch(poemsUrl, {
      cache: 'no-cache',
      signal: poemsFetchController?.signal,
    })
    if (!res.ok) return
    const parsed = parseSidebarPoemsText(await res.text())
    if (!parsed.length) return
    runtimePoems.value = parsed
    if (activePoemIndex.value >= parsed.length) {
      activePoemIndex.value = 0
    }
  } catch {
    // 弱网、离线或组件卸载中止请求时静默忽略，继续使用构建期诗句池。
  }
}

/** 仅在客户端为即将展示的单条诗句静默预热命中的字体分包，减少逐字输出遇到生僻字/非常用字时的跳变。 */
function warmUpPoemFonts(lines) {
  const joined = Array.isArray(lines) ? lines.join('') : ''
  if (!joined) return
  preloadPoemFontGlyphs(joined, {
    extendedFontsHref,
    needsExtended: poemNeedsExtendedFont(lines, extendedPoemChars),
  })
}

function stopPoemLoop() {
  if (poemTimer) {
    clearTimeout(poemTimer)
    poemTimer = 0
  }
}

function switchToRandomPoem(excludeIndex = activePoemIndex.value) {
  const picked = pickRandomPoem(poemPool.value, { excludeIndex })
  activePoemIndex.value = picked.index
  warmUpPoemFonts(picked.lines)
}

/** 移动端抽屉点击“换一句”：避开当前句随机切换，并同步更新打字机状态（减弱动画下完整展示，正常态重新输入）。 */
function cyclePoemFromDrawer() {
  if (poemPool.value.length <= 1) return
  switchToRandomPoem(activePoemIndex.value)
  if (reducedMotionQuery?.matches) {
    stopPoemLoop()
    poemVisibleCount.value = totalPoemChars.value
    poemPhase.value = 'typing'
    return
  }
  poemVisibleCount.value = 0
  poemPhase.value = 'typing'
  scheduleNextPoemTick(260)
}

/** 移动端抽屉点击“换一幅”：直接委托 Layout 的分档选图回调，不收起菜单也不打断阅读位置。 */
function switchMobileArt() {
  backgroundArtControl?.switchArt?.()
}

/** 移动端抽屉点击“纯赏”：收起折叠导航并切入 Layout 按需加载的小屏沉浸赏图视图。 */
function openMobilePortraitGallery() {
  closeMenu(false)
  backgroundArtControl?.openGallery?.()
}

function scheduleNextPoemTick(delayMs) {
  stopPoemLoop()
  poemTimer = setTimeout(() => {
    poemTimer = 0
    const wasDeleting = poemPhase.value === 'deleting'
    const step = nextPoemStep(
      { count: poemVisibleCount.value, phase: poemPhase.value },
      totalPoemChars.value,
      POEM_TYPEWRITER_TIMINGS
    )
    poemVisibleCount.value = step.count
    poemPhase.value = step.phase
    // 刚完成一轮逆序退格清空（count 归零并切回 typing）时，随机抽取下一条诗句开始新一轮输入。
    if (wasDeleting && step.count === 0 && step.phase === 'typing' && poemPool.value.length > 1) {
      switchToRandomPoem(activePoemIndex.value)
    }
    if (step.delayMs > 0) scheduleNextPoemTick(step.delayMs)
  }, delayMs)
}

/** 同步减弱动画偏好：开启减弱动画时静态完整展示当前诗句并停掉定时器，否则随机抽句后开启循环逐字动画。 */
function syncPoemMotion() {
  stopPoemLoop()
  if (!poemPool.value.length) return
  if (reducedMotionQuery?.matches) {
    poemVisibleCount.value = totalPoemChars.value
    poemPhase.value = 'typing'
    warmUpPoemFonts(poemLines.value)
    return
  }
  switchToRandomPoem(-1)
  poemVisibleCount.value = 0
  poemPhase.value = 'typing'
  scheduleNextPoemTick(260)
}
// 侧栏底部联系邮箱：兼容直接填写邮箱或 mailto: 链接，留空时隐藏入口，不加 target="_blank" 避免唤起空白标签页。
const contactEmail = computed(() => String(config.sidebarOpts?.email || '').trim())
const contactEmailHref = computed(() => {
  if (!contactEmail.value) return ''
  return /^mailto:/i.test(contactEmail.value) ? contactEmail.value : `mailto:${contactEmail.value}`
})
const contactEmailTitle = computed(() => {
  const addr = contactEmail.value.replace(/^mailto:/i, '')
  return addr ? `发送邮件：${addr}` : '联系邮箱'
})
const petals = ref([])
const openPanel = () => setShowPanel(true)

// 品牌挂载后生成轨迹，SSR 与首次水合保持一致。CSS 完成一轮才更新这一枚，Vue 随节点清理监听。
function renewPetal(index) {
  const random = (min, max) => min + Math.random() * (max - min)
  const previous = petals.value[index]
  petals.value[index] = {
    round: previous ? previous.round + 1 : 0,
    style: {
      '--petal-start': `${random(6, 72)}px`,
      '--petal-drift': `${random(-14, 16)}px`,
      '--petal-turn': `${random(-125, 135)}deg`,
      '--petal-delay': `${random(0.15, previous ? 1.5 : 3.2)}s`,
      '--petal-duration': `${random(5.4, 6.8)}s`,
    },
  }
}
onMounted(() => {
  for (let index = 0; index < 4; index++) renewPetal(index)
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMotionQuery.addEventListener?.('change', syncPoemMotion)
  }
  syncPoemMotion()
  refreshRuntimePoems()
})

const headerEl = ref(null)
const menuOpen = ref(false)
const toggle = ref(null)
// 菜单关闭后将键盘焦点交回按钮，避免停在已隐藏的链接；桌面按钮不可见或点击外部正文时不抢焦点。
function closeMenu(restoreFocus = false) {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (restoreFocus && toggle.value?.getClientRects().length) toggle.value.focus()
}
// 仅在移动端折叠菜单展开期间监听文档点击：落在 header 之外时自动收起，不干扰外部控件焦点。
function handleOutsidePointerDown(event) {
  if (!menuOpen.value || !headerEl.value) return
  if (!headerEl.value.contains(event.target)) closeMenu(false)
}
watch(menuOpen, (open) => {
  if (typeof document === 'undefined') return
  if (open) document.addEventListener('pointerdown', handleOutsidePointerDown)
  else document.removeEventListener('pointerdown', handleOutsidePointerDown)
})
watch(() => route.path, () => closeMenu(true))
onBeforeUnmount(() => {
  stopPoemLoop()
  poemsFetchController?.abort()
  poemsFetchController = null
  reducedMotionQuery?.removeEventListener?.('change', syncPoemMotion)
  reducedMotionQuery = null
  if (typeof document !== 'undefined') {
    document.removeEventListener('pointerdown', handleOutsidePointerDown)
  }
})

const menu = [
  { path: '/', display: true, icon: 'shop', title: '首页' },
  { path: '/archive.html', display: config.archiveOpts.display, icon: 'inbox', title: '归档' },
  { path: '/category.html', display: config.categoryOpts.display, icon: 'bookmark-empty', title: '分类' },
  { path: '/tag.html', display: config.tagOpts.display, icon: 'tag', title: '标签' },
  { path: '/friend.html', display: config.friendOpts.display, icon: 'heart', title: '友链' },
  { path: '/about.html', display: config.aboutOpts.display, icon: 'universal-access', title: '关于' },
  { path: '/search.html', display: true, icon: 'search', title: '搜索' },
]

const displayMenu = computed(() => menu.filter((o) => o.display))

// 当前路由是否命中某菜单项（归一化 .html 后缀与尾斜杠，根路径回退 '/'；
// 文章详情 /post/... 不归属「首页」）
const isActiveMenu = (path) => {
  const current = String(route.path || '').replace(/\.html$/, '').replace(/\/$/, '') || '/'
  const target = String(path).replace(/\.html$/, '').replace(/\/$/, '') || '/'
  return current === target || (target !== '/' && current.startsWith(target + '/'))
}
</script>
