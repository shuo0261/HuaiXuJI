<template>
  <header class="site-header" @keydown.esc="closeMenu(true)">
    <div class="brand">
      <RouterLink class="title" to="/">
        <img :src="brandIcon" alt="" width="28" height="28" />
        {{ config.title }}
      </RouterLink>
      <span class="subtitle">{{ config.subtitle }}</span>
      <!-- 只有首页品牌旁挂载少量花瓣，纯装饰且不参与文档流或交互。 -->
      <span v-if="isActiveMenu('/')" class="brand-petals" aria-hidden="true">
        <i></i><i></i><i></i>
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
        <i :class="['icon', `icon-${menu.icon}`]" />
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
import { computed, ref, watch } from 'vue'
import { useRoute, withBase } from 'vitepress'
import config from '../config'
import RouterLink from './RouterLink.vue'
import './Header.css'

const route = useRoute()
const brandIcon = withBase('/assets/huai-mark.svg')
const menuOpen = ref(false)
const toggle = ref(null)
// 菜单关闭后将键盘焦点交回按钮，避免停在已隐藏的链接；桌面按钮不可见时不抢焦点。
function closeMenu(restoreFocus = false) {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (restoreFocus && toggle.value?.getClientRects().length) toggle.value.focus()
}
watch(() => route.path, () => closeMenu(true))

const menu = [
  { path: '/', display: true, icon: 'shop', title: '首页' },
  { path: '/archive.html', display: config.archiveOpts.display, icon: 'inbox', title: '归档' },
  { path: '/category.html', display: config.categoryOpts.display, icon: 'bookmark-empty', title: '分类' },
  { path: '/tag.html', display: config.tagOpts.display, icon: 'tag', title: '标签' },
  { path: '/friend.html', display: config.friendOpts.display, icon: 'heart', title: '友链' },
  { path: '/about.html', display: config.aboutOpts.display, icon: 'universal-access', title: '关于' },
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
