<template>
  <button ref="backTop" type="button" class="back-to-top cursor" :class="{ 'is-visible': showBackTop }"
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
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { progressSet } from '../store'

const showBackTop = ref(false)
const backTop = ref(null)
let lastScrollAt = 0
let scrollTimer

function scrollTop() {
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

// 全部尺寸共用滚动位置；限频更新阅读进度，停下后再同步最后一次位置。
function updateScroll() {
  const root = document.documentElement
  const scrollRange = root.scrollHeight - root.clientHeight
  if (scrollRange > 0) progressSet(window.scrollY / scrollRange * 100)
  showBackTop.value = window.scrollY >= 320 && !overlapsReadingControl()
}

// 窄屏正文不为回顶让出一整列；仅在按钮命中阅读控件时暂时让出点击区域。
function overlapsReadingControl() {
  if (!window.matchMedia('(max-width: 1023px)').matches) return false
  const dock = backTop.value.getBoundingClientRect()
  const controls = document.querySelectorAll(
    '#post :is(.post-navigation, .toc-mobile, .markdown :is(a, button, summary), ' +
    '.article-comments :is(.atk-main-editor, a, button, [role="button"]))',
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
.back-to-top {
  position: fixed;
  left: max(12px, env(safe-area-inset-left));
  bottom: max(12px, env(safe-area-inset-bottom));
  z-index: var(--zindex-3);
  display: grid;
  visibility: hidden;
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
.back-to-top.is-visible { visibility: visible; }
.back-to-top:is(:hover, :focus-visible) { background: var(--bg-white-deep); }
.back-to-top:focus-visible { outline: 2px solid var(--link-color); outline-offset: 2px; }

/* 中屏和手机只在长文显示浮动按钮，左侧避开右侧的复制键和装饰入口。 */
@media (max-width: 1279px) {
  body:not(:has(#post article)) .back-to-top { display: none; }
}
</style>
