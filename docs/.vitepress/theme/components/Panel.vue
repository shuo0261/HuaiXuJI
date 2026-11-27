<template>
  <div
    id="panel"
    v-show="showPanel"
    role="dialog"
    aria-modal="true"
    :aria-label="panelTitle"
  >
    <div class="mask" @click="hidePanel"></div>
    <div class="container">
      <div class="wrapper">
        <div class="short-line">
          <div></div>
          <div></div>
        </div>
        <div class="main">
          <div class="header">
            <div class="inner">{{ panelTitle }}</div>
            <button
              type="button"
              class="close-btn cursor"
              aria-label="关闭面板"
              @click="hidePanel"
            >
              <i class="icon icon-cancel-outline" aria-hidden="true"></i>
            </button>
          </div>
          <div class="body" v-if="showPanel">
            <div class="swiper-wrapper">
              <ul ref="swiper" id="swiper" class="swiper animate" :style="containerStyle">
                <li>
                  <Qrcode @zoom="setZoomSrc" />
                </li>
                <li>
                  <Theme />
                </li>
                <li>
                  <Qrcode @zoom="setZoomSrc" />
                </li>
                <li>
                  <Theme />
                </li>
              </ul>
            </div>
            <button type="button" class="cursor btn left-btn" aria-label="上一项" @click="swiperTo(-1)">
              <i class="icon icon-left-open-outline" aria-hidden="true"></i>
            </button>
            <button type="button" class="cursor btn right-btn" aria-label="下一项" @click="swiperTo(1)">
              <i class="icon icon-right-open-outline" aria-hidden="true"></i>
            </button>
            <div class="like">
              <p>
                已有
                <span>{{ likeTimes }}</span> 人点赞了哦！
              </p>
            </div>
          </div>
          <div class="footer">
            <button
              type="button"
              class="like-btn cursor"
              :aria-pressed="isLikeSite"
              @click="likeSite"
            >
              <span>{{ likeBtnText }}</span>
            </button>
          </div>
        </div>
        <div class="long-line">
          <div></div>
          <div></div>
        </div>
      </div>
    </div>
    <div
      v-if="!!zoomSrc"
      class="zoom"
      role="dialog"
      aria-modal="true"
      aria-label="二维码放大预览"
      @click="setZoomSrc()"
    >
      <button
        type="button"
        class="zoom-close cursor"
        aria-label="关闭放大预览"
        @click.stop="setZoomSrc()"
      >
        <i class="icon icon-cancel-outline" aria-hidden="true"></i>
      </button>
      <img class="cursor" :src="zoomSrc" alt="放大二维码" @click.stop="setZoomSrc()" />
    </div>
  </div>
</template>

<script setup>
/**
 * Panel，移植自 aurora-master/src/components/Panel/index.vue
 * Vue2 Options API → Vue3 <script setup>，模板结构与 DOM 嵌套原样保留
 * 点赞、面板翻页与二维码保留；背景由 Layout 按屏幕档位统一管理，“背景主题”分页通过注入读取当前立绘并触发安全换图。
 */
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import Theme from './Theme.vue'
import Qrcode from './Qrcode.vue'
import { store, setShowPanel } from '../store'
import { localRead, localSave } from '../utils'
import './Panel.css'

const likeTimes = ref(0)
const isLikeSite = ref(Boolean(localRead('isLikeSite', false)))
const currentInx = ref(1)
const lockSwiper = ref(false)
const zoomSrc = ref('')
const swiper = ref(null)
let savedBodyOverflow = ''

const showPanel = computed(() => store.showPanel)
const panelTitle = computed(() => {
  const inx = (currentInx.value + 1) % 2
  return ['背景主题', '赛钱箱'][inx]
})
// 轮播轨道由四个等宽页面组成，按比例移动以复用桌面和手机的翻页逻辑。
const containerStyle = computed(() => ({ transform: `translate3d(${currentInx.value * -25}%, 0, 0)` }))
const likeBtnText = computed(() => (isLikeSite.value ? "谢谢点赞 (●'◡'●)" : '点赞一下 (<ゝω・)☆'))

// 本地点赞计数
const savedLike = Number(localRead('likeTimes', 0))
likeTimes.value = savedLike || 1

// 面板打开期间接管 Escape 键：放大预览存在时先关闭预览，否则关闭整个面板。
function handleKeydown(event) {
  if (event.key !== 'Escape') return
  if (zoomSrc.value) {
    setZoomSrc('')
    return
  }
  hidePanel()
}

// 面板展开阶段锁定底层页面滚动，避免手机在遮罩或内容区滑动时穿透滚动正文；关闭/卸载后恢复原值。
function setScrollLock(locked) {
  if (typeof document === 'undefined') return
  if (locked) {
    savedBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeydown)
  } else {
    document.body.style.overflow = savedBodyOverflow
    window.removeEventListener('keydown', handleKeydown)
  }
}

watch(showPanel, (open) => {
  setScrollLock(open)
  if (!open) zoomSrc.value = ''
})

onBeforeUnmount(() => {
  if (showPanel.value) setScrollLock(false)
})

// 点赞
const likeSite = () => {
  if (isLikeSite.value) return
  likeTimes.value += 1
  isLikeSite.value = true
  localSave('isLikeSite', true)
  localSave('likeTimes', likeTimes.value)
}

// 关闭面板
const hidePanel = () => {
  zoomSrc.value = ''
  setShowPanel(false)
  setTimeout(() => {
    currentInx.value = 1
  }, 0)
}

// 滑动面板
const swiperTo = (direction) => {
  if (lockSwiper.value) return
  lockSwiper.value = true
  const el = swiper.value
  if (el) el.classList.add('animate')

  currentInx.value += direction
  setTimeout(() => {
    lockSwiper.value = false
    if (currentInx.value === 0) {
      if (el) el.classList.remove('animate')
      currentInx.value = 2
    }
    if (currentInx.value === 3) {
      if (el) el.classList.remove('animate')
      currentInx.value = 1
    }
  }, 500)
}

// 设置缩放二维码
const setZoomSrc = (src = '') => {
  zoomSrc.value = src
}
</script>

