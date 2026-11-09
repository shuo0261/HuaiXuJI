<template>
  <button v-if="isArticle" ref="returnButton" type="button" class="reader-button post-back cursor"
    :class="{ 'is-avoiding': hideReturn }" aria-label="返回上一页" @click="goBack">
    <i class="icon icon-left-open-outline" aria-hidden="true"></i>
  </button>
  <button ref="backTop" type="button" class="reader-button back-to-top cursor" :class="{ 'is-visible': showBackTop }"
    aria-label="回到顶部" @click="scrollTop">
    <!-- 直立的槐枝与小花朝向页顶，颜色随按钮状态变化。 -->
    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 21V8m0 9c-4 0-7-2-7-5 4 0 7 2 7 5Zm0-3c4 0 7-2 7-5-4 0-7 2-7 5Z" />
      <path d="M12 8c-4 0-4-4-1-4 0-3 4-3 4 0 3 1 1 4-3 4Z" fill="var(--accent-soft)" />
    </svg>
  </button>
</template>

<script setup>
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useData, useRoute, useRouter, withBase } from 'vitepress'
import { progressSet } from '../store'

const showBackTop = ref(false)
const backTop = ref(null)
const returnButton = ref(null)
const hideReturn = ref(false)
const route = useRoute()
const router = useRouter()
const { page } = useData()
const isArticle = computed(() => !page.value.isNotFound && route.path.startsWith(withBase('/post/')))
let lastScrollAt = 0
let scrollTimer

function scrollTop() {
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

// 回退时排除浏览器新标签的空白历史；站内跳转或正常来源仍使用浏览器后退。
function goBack() {
  const hasPreviousPage = window.history.length > 1 &&
    ((window.navigation?.canGoBack ?? true) || Boolean(document.referrer))
  if (hasPreviousPage) window.history.back()
  else router.go(withBase('/'))
}

// 全部尺寸共用滚动位置；限频更新阅读进度，停下后再同步最后一次位置。
function updateScroll() {
  const root = document.documentElement
  const scrollRange = root.scrollHeight - root.clientHeight
  if (scrollRange > 0) progressSet(window.scrollY / scrollRange * 100)
  updateButtons()
}

// 换页后检查按钮的固定热区；碰到正文控件时只暂隐，不随滚动重算位置。
function updateButtons() {
  showBackTop.value = window.scrollY >= 320 && !overlapsReadingControl(backTop.value)
  hideReturn.value = overlapsReadingControl(returnButton.value)
}
watch(() => route.path, updateButtons, { flush: 'post' })

// 窄屏正文不为回顶让出一整列；仅在按钮命中阅读控件时暂时让出点击区域。
function overlapsReadingControl(button) {
  if (!button || !window.matchMedia('(max-width: 1279px)').matches) return false
  const dock = button.getBoundingClientRect()
  if (!dock.width || !dock.height) return false
  const controls = document.querySelectorAll(
    '#post :is(.post-head, .post-navigation, .toc-mobile, .markdown :is(a, button, summary), ' +
    '.article-comments :is(.atk-main-editor, a, button, [role="button"])), .site-header :is(a, button)',
  )
  return Array.from(controls).some(control => {
    const rect = control.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 &&
      dock.left < rect.right && dock.right > rect.left && dock.top < rect.bottom && dock.bottom > rect.top
  })
}

function handleScroll() {
  const now = Date.now()
  if (now - lastScrollAt >= 150) {
    lastScrollAt = now
    updateScroll()
  }
  clearTimeout(scrollTimer)
  scrollTimer = setTimeout(updateScroll, 150)
}

onMounted(() => {
  if (window.scrollY > 0) updateScroll()
  else updateButtons()
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('resize', updateScroll)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('resize', updateScroll)
  clearTimeout(scrollTimer)
})
</script>

<style scoped>
.reader-button {
  position: fixed;
  left: max(12px, env(safe-area-inset-left));
  z-index: var(--zindex-3);
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--surface-border);
  border-radius: 50%;
  color: var(--link-color);
  background: var(--paper-color);
  transition: background-color 140ms ease-out;
}
.back-to-top { bottom: max(12px, env(safe-area-inset-bottom)); visibility: hidden; }
.back-to-top.is-visible { visibility: visible; }
.reader-button:is(:hover, :focus-visible) { background: var(--bg-white-deep); }
.reader-button:focus-visible { outline: 2px solid var(--link-color); outline-offset: 2px; }
.post-back { display: none; }
.post-back.is-avoiding { visibility: hidden; }

/* 中屏和手机只在长文显示浮动按钮，左侧避开右侧的复制键和装饰入口。 */
@media (max-width: 1279px) {
  .post-back { display: grid; bottom: calc(64px + env(safe-area-inset-bottom)); }
  body:not(:has(#post article)) .back-to-top { display: none; }
}
@media (max-width: 1023px) {
  /* 平板和手机从视口顶边锚定到菜单左侧，避开首屏的标题区和底部回顶按钮。 */
  .post-back {
    top: max(23px, env(safe-area-inset-top));
    right: calc(80px + env(safe-area-inset-right));
    bottom: auto;
    left: auto;
  }
}
@media (max-width: 767px) {
  .post-back { right: calc(70px + env(safe-area-inset-right)); }
}
</style>
