<template>
  <!-- 正文图片灯箱：通过 Teleport 挂载到 body，避免受正文容器层叠上下文或圆角裁切影响。 -->
  <Teleport to="body">
    <Transition name="lightbox-fade">
      <div
        v-if="image"
        class="article-lightbox"
        role="dialog"
        aria-modal="true"
        :aria-label="image.caption || image.alt || '图片预览'"
        @click.self="close"
      >
        <div class="article-lightbox-stage" @click.self="close">
          <button
            ref="closeButtonRef"
            type="button"
            class="article-lightbox-close cursor"
            aria-label="关闭图片预览"
            @click="close"
          >
            <UiIcon name="cancel-outline" class="icon" />
          </button>
          <figure class="article-lightbox-figure">
            <img
              :src="image.src"
              :alt="image.alt || image.caption || ''"
              class="article-lightbox-img"
            />
            <figcaption v-if="image.caption" class="article-lightbox-caption">
              {{ image.caption }}
            </figcaption>
          </figure>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
/**
 * ArticleLightbox：文章正文内容插图轻量灯箱弹窗（仅由 Post.vue 按需引入，零首页首屏负担）。
 * 支持点击遮罩、关闭按钮或按 Esc 键退出，打开时锁定页面滚动并将焦点移入关闭按钮，关闭后自动还原原焦点。
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import UiIcon from './UiIcon.vue'

const props = defineProps({
  image: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['close'])

const closeButtonRef = ref(null)
let previouslyFocused = null
let savedBodyOverflow = ''
let isLocked = false

function close() {
  emit('close')
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
  }
}

function lockPage() {
  if (typeof document === 'undefined' || isLocked) return
  previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
  savedBodyOverflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', handleKeydown)
  isLocked = true
  nextTick(() => {
    closeButtonRef.value?.focus?.()
  })
}

function unlockPage(restoreFocus = true) {
  if (typeof document === 'undefined' || !isLocked) return
  document.body.style.overflow = savedBodyOverflow
  window.removeEventListener('keydown', handleKeydown)
  isLocked = false
  if (restoreFocus && previouslyFocused?.isConnected) {
    previouslyFocused.focus()
  }
  previouslyFocused = null
}

watch(
  () => props.image,
  (val) => {
    if (val) lockPage()
    else unlockPage(true)
  }
)

onBeforeUnmount(() => {
  unlockPage(false)
})
</script>
