<template>
  <!-- 手机/小屏专属沉浸“纯赏立绘”视图：由 Layout.vue 按需异步挂载，全屏纯净赏图并支持自由切图与返回原页。 -->
  <Teleport to="body">
    <Transition name="gallery-fade">
      <div
        v-if="open && imageUrl"
        class="portrait-gallery"
        role="dialog"
        aria-modal="true"
        :aria-label="galleryAriaLabel"
      >
        <div
          class="portrait-gallery-stage"
          @click="toggleChrome"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <img
            :src="imageUrl"
            :alt="artName || '背景立绘'"
            class="portrait-gallery-img"
            decoding="async"
          />
        </div>

        <div class="portrait-gallery-top" :class="{ 'is-dimmed': !chromeVisible }">
          <button
            ref="closeBtn"
            type="button"
            class="portrait-gallery-pill"
            aria-label="退出纯赏模式并返回原页面"
            @click="close"
          >
            <UiIcon name="left-open-outline" class="icon" />
            <span>返回</span>
          </button>
        </div>

        <div class="portrait-gallery-bar" :class="{ 'is-dimmed': !chromeVisible }">
          <div class="portrait-gallery-meta">
            <span class="portrait-gallery-kind">{{ isPortrait ? '纸背立绘' : '背景画卷' }}</span>
            <strong v-if="artName" class="portrait-gallery-name">{{ artName }}</strong>
          </div>
          <button
            v-if="canSwitch"
            type="button"
            class="portrait-gallery-switch"
            :aria-label="isPortrait ? '换一幅纸背立绘' : '换一幅背景画卷'"
            @click="switchArt"
          >
            换一幅
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
/**
 * MobilePortraitGallery：手机/小屏（< 1024px）专属极简“纯赏立绘”沉浸模式。
 * 调用方：Layout.vue 以 defineAsyncComponent 按需挂载，仅用户首次点击“纯赏”入口后才加载脚本，零首屏负担。
 * 能力边界：复用 Layout.vue 注入的 backgroundArtControl（分档筛选、避重与空档回退逻辑），不维护独立图池；
 * 支持轻点画面隐显浮条、左右滑动切图、Esc 退出及页面滚动锁定与无损恢复。
 */
import { computed, inject, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import UiIcon from './UiIcon.vue'

const artControl = inject('backgroundArtControl', null)

const open = computed(() => Boolean(artControl?.galleryOpen?.value))
const imageUrl = computed(() => String(artControl?.imageUrl?.value || ''))
const artName = computed(() => String(artControl?.name?.value || ''))
const isPortrait = computed(() => Boolean(artControl?.isPortrait?.value))
const canSwitch = computed(() => Boolean(artControl?.canSwitch?.value))
const galleryAriaLabel = computed(() =>
  artName.value ? `纯赏${isPortrait.value ? '纸背立绘' : '背景画卷'}：${artName.value}` : '纯赏背景立绘'
)

const closeBtn = ref(null)
const chromeVisible = ref(true)
let savedBodyOverflow = ''
let lockApplied = false
let touchStartX = 0
let touchStartY = 0

function close() {
  artControl?.closeGallery?.()
}

function switchArt() {
  artControl?.switchArt?.()
}

function toggleChrome() {
  chromeVisible.value = !chromeVisible.value
}

function onTouchStart(event) {
  const touch = event.touches?.[0]
  if (!touch) return
  touchStartX = touch.clientX
  touchStartY = touch.clientY
}

// 轻量原生横向滑动手势切图（位移 >= 48px 且横向显著大于纵向），不引入手势库。
function onTouchEnd(event) {
  if (!canSwitch.value) return
  const touch = event.changedTouches?.[0]
  if (!touch) return
  const dx = touch.clientX - touchStartX
  const dy = touch.clientY - touchStartY
  if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    switchArt()
  }
}

function handleKeydown(event) {
  if (!open.value) return
  if (event.key === 'Escape') {
    close()
  } else if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && canSwitch.value) {
    switchArt()
  }
}

function syncBodyLock(active) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  if (active && !lockApplied) {
    savedBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeydown)
    lockApplied = true
    chromeVisible.value = true
    nextTick(() => closeBtn.value?.focus?.())
  } else if (!active && lockApplied) {
    document.body.style.overflow = savedBodyOverflow
    window.removeEventListener('keydown', handleKeydown)
    lockApplied = false
  }
}

watch(open, (active) => syncBodyLock(active), { immediate: true })
onBeforeUnmount(() => syncBodyLock(false))
</script>

<style scoped>
/* 沉浸式纯赏画布：延续暖米宣纸底色与轻纸纹，突出立绘本身且严格仅在 < 1024px 生效。 */
.portrait-gallery {
  position: fixed;
  inset: 0;
  z-index: calc(var(--zindex-4) + 8);
  height: 100vh;
  height: 100dvh;
  background-color: var(--paper-color);
  background-image: repeating-linear-gradient(115deg, var(--paper-fiber) 0 1px, transparent 1px 5px),
    repeating-linear-gradient(25deg, var(--paper-grain) 0 1px, transparent 1px 7px);
  overflow: hidden;
}
.portrait-gallery-stage {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  height: 100%;
  padding: calc(16px + env(safe-area-inset-top)) 8px calc(12px + env(safe-area-inset-bottom));
}
.portrait-gallery-img {
  display: block;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  object-position: center bottom;
  user-select: none;
}
.portrait-gallery-top {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  left: max(12px, env(safe-area-inset-left));
  transition: opacity 180ms ease-out;
}
.portrait-gallery-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 40px;
  padding: 6px 14px 6px 10px;
  border: 1px solid var(--surface-border);
  border-radius: 999px;
  background: var(--bg-white-deep);
  color: var(--heading-color);
  font-size: var(--font-size-small);
  box-shadow: var(--card-shadow);
}
.portrait-gallery-bar {
  position: fixed;
  left: 50%;
  bottom: max(16px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: min(calc(100vw - 28px), 380px);
  padding: 8px 10px 8px 14px;
  border: 1px solid var(--surface-border);
  border-radius: 999px;
  background: var(--bg-white-deep);
  box-shadow: var(--card-shadow);
  transition: opacity 180ms ease-out;
}
.portrait-gallery-meta {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
}
.portrait-gallery-kind {
  flex: none;
  color: var(--text-muted);
  font-size: 11px;
}
.portrait-gallery-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--heading-color);
  font-size: var(--font-size-small);
  font-weight: var(--font-weight-normal);
}
.portrait-gallery-switch {
  flex: none;
  min-height: 34px;
  padding: 5px 14px;
  border: 1px solid var(--surface-border);
  border-radius: 999px;
  background: var(--paper-color);
  color: var(--link-color);
  font-size: var(--font-size-small);
}
.portrait-gallery-switch:active,
.portrait-gallery-pill:active { background: var(--accent-soft); }
.is-dimmed { opacity: 0; pointer-events: none; }
.gallery-fade-enter-active,
.gallery-fade-leave-active { transition: opacity 180ms ease-out; }
.gallery-fade-enter-from,
.gallery-fade-leave-to { opacity: 0; }
@media (min-width: 1024px) {
  .portrait-gallery { display: none; }
}
</style>
