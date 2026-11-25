<template>
  <header ref="headerEl" class="site-header" @keydown.esc="closeMenu(true)">
    <div class="brand">
      <RouterLink class="title" to="/">
        <span class="brand-mark" :style="{ '--brand-mark': `url('${brandIcon}')` }" aria-hidden="true"></span>
        {{ config.title }}
      </RouterLink>
      <span class="subtitle"><span v-for="(character, index) in slogan" :key="index"
        :style="{ '--slogan-index': index }">{{ character }}</span></span>
      <!-- Layout 的共用品牌跨路由保留，只有播完的单枚花瓣会换成下一轮。 -->
      <span class="brand-petals" aria-hidden="true">
        <i v-for="(petal, index) in petals" :key="`${index}-${petal.round}`"
          :style="petal.style" @animationend="renewPetal(index)" />
      </span>
    </div>
    <button ref="toggle" class="nav-toggle" type="button" :aria-expanded="menuOpen"
      aria-controls="site-navigation" :aria-label="menuOpen ? '关闭导航菜单' : '打开导航菜单'"
      @click="menuOpen = !menuOpen">
      <span aria-hidden="true">{{ menuOpen ? '×' : '☰' }}</span>
    </button>
    <nav id="site-navigation" aria-label="主导航" :class="{ 'is-open': menuOpen }">
      <RouterLink
        v-for="menu in displayMenu"
        :key="menu.path"
        :to="menu.path"
        :class="{ active: isActiveMenu(menu.path) }"
        :aria-current="isActiveMenu(menu.path) ? 'page' : undefined"
        @click="closeMenu(true)"
      >
        <svg
          v-if="menu.icon === 'search'"
          class="nav-svg-icon"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <i v-else :class="['icon', `icon-${menu.icon}`]" aria-hidden="true" />
        {{ menu.title }}
      </RouterLink>
    </nav>
  </header>
</template>

<script setup>
/**
 * Layout 共用的品牌导航：同一份菜单在桌面纵向展示，在手机端流内展开。
 * 折叠状态由 CSS 与 SSR 一起确定，不测量视口后再隐藏，避免首屏布局跳动。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, withBase } from 'vitepress'
import config from '../config'
import RouterLink from './RouterLink.vue'
import './Header.css'

const route = useRoute()
const brandIcon = withBase('/assets/huai-mark.svg')
// 共用 Header 跨站内路由保留，字符一开始就在文档流中，CSS 只淡入一次。
const slogan = '槐序初霁，花落满径。'
const petals = ref([])

// 品牌挂载后生成轨迹，SSR 与首次水合保持一致。CSS 完成一轮才更新这一枚，Vue 随节点清理监听。
function renewPetal(index) {
  const random = (min, max) => min + Math.random() * (max - min)
  const previous = petals.value[index]
  petals.value[index] = {
    round: previous ? previous.round + 1 : 0,
    style: {
      '--petal-start': `${random(8, 20)}px`,
      '--petal-drift': `${random(-7, 10)}px`,
      '--petal-turn': `${random(-110, 120)}deg`,
      '--petal-delay': `${random(0.15, previous ? 1.4 : 3)}s`,
      '--petal-duration': `${random(5.2, 6.2)}s`,
    },
  }
}
onMounted(() => {
  for (let index = 0; index < 3; index++) renewPetal(index)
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
