<template>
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
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vitepress'
import { store, progressSet } from '../store'

const showBackTop = ref(false)
const backTop = ref(null)
const route = useRoute()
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
  updateBackTop()
}

// 换页、滚动及面板开关时更新回顶按钮显隐：全站长页（含归档/分类/标签/友链/关于/文章）滚动超过 320px 显示，
// 短页、面板打开或按钮与交互控件重叠时自动退让隐藏。
function updateBackTop() {
  const root = document.documentElement
  const scrollRange = root.scrollHeight - root.clientHeight
  showBackTop.value =
    !store.showPanel &&
    scrollRange >= 320 &&
    window.scrollY >= 320 &&
    !overlapsReadingControl(backTop.value)
}
watch(() => route.path, updateBackTop, { flush: 'post' })
watch(() => store.showPanel, updateBackTop)

// 窄屏不永久占用正文区域；当固定回顶按钮与正文、上下篇、评论、筛选/分页或页脚控件重叠时暂时让出点击热区。
function overlapsReadingControl(button) {
  if (!button || !window.matchMedia('(max-width: 1279px)').matches) return false
  const dock = button.getBoundingClientRect()
  if (!dock.width || !dock.height) return false
  const controls = document.querySelectorAll(
    '#post :is(.post-head, .post-actions, .post-navigation, .toc-mobile, .markdown :is(a, button, summary)), ' +
    '.article-comments :is(.atk-main-editor, .atk-send-btn, .comment-retry, a, button, [role="button"]), ' +
    'main :is(.btn-group, .clean, .filter-option, .category-options, #tag ul.content button), ' +
    '.site-header :is(a, button), footer :is(a, button)',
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
  else updateBackTop()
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
  background: var(--surface-reading);
  box-shadow: var(--card-shadow);
  transition: background-color 140ms ease-out, opacity 140ms ease-out;
}
.back-to-top { bottom: max(14px, env(safe-area-inset-bottom)); opacity: 0; visibility: hidden; pointer-events: none; }
.back-to-top.is-visible { opacity: 1; visibility: visible; pointer-events: auto; }
.reader-button:is(:hover, :focus-visible) { background: var(--bg-white-deep); }
.reader-button:focus-visible { outline: 2px solid var(--link-color); outline-offset: 2px; }

/* 手机端页脚面板按钮已回到文档流，回顶按钮改放右下角：与左侧返回按钮错开、便于单手操作，
   同时开放给归档/分类/标签/友链/关于等所有长页面复用。 */
@media (max-width: 767px) {
  .reader-button {
    left: auto;
    right: max(12px, env(safe-area-inset-right));
    bottom: max(16px, env(safe-area-inset-bottom));
  }
}
</style>
