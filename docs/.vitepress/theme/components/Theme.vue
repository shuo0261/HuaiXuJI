<template>
  <!-- Panel “背景主题”分页：展示当前纸背立绘/背景画卷名称与手动换图入口，不渲染整池缩略图以避免预下载。 -->
  <div class="theme">
    <h3>{{ headingText }}</h3>
    <p v-if="hasArt && artName" class="theme-current">
      当前{{ isPortrait ? '纸背立绘' : '背景画卷' }}：<strong>{{ artName }}</strong>
    </p>
    <p class="theme-desc">
      {{ hasArt ? '首次打开按屏幕档位随机匹配，站内浏览保持不变。' : '当前仅呈现暖米纸纹底色。' }}
    </p>
    <button
      v-if="hasArt && canSwitch"
      type="button"
      class="theme-switch cursor"
      :aria-label="isPortrait ? '换一张纸背立绘' : '换一张背景画卷'"
      @click="onSwitchArt"
    >
      换一张
    </button>
  </div>
</template>

<script setup>
/**
 * Theme：挂载于 Panel 弹窗的“背景主题”分页，通过 inject 读取 Layout.vue 提供的当前立绘状态与换图方法。
 * 切换动作仍交由 Layout 复用现有大/中/小屏三档筛选、避重与空档回退逻辑，不在弹窗内复制选图状态。
 */
import { computed, inject } from 'vue'

const artControl = inject('backgroundArtControl', null)

const hasArt = computed(() => Boolean(artControl?.hasArt?.value))
const isPortrait = computed(() => Boolean(artControl?.isPortrait?.value))
const artName = computed(() => String(artControl?.name?.value || ''))
const canSwitch = computed(() => Boolean(artControl?.canSwitch?.value))
const headingText = computed(() => {
  if (!hasArt.value) return '随机风景'
  return isPortrait.value ? '纸背立绘' : '随机画卷'
})

function onSwitchArt() {
  artControl?.switchArt?.()
}
</script>

<style scoped>
.theme {
  padding: 16px 40px 10px;
  line-height: 1.75;
}
.theme h3 {
  margin-bottom: 8px;
  font-size: var(--font-size-larger);
  font-weight: var(--font-weight-normal);
  color: var(--heading-color);
}
.theme-current {
  margin: 0 0 4px;
  color: var(--text-color);
  overflow-wrap: anywhere;
}
.theme-current strong {
  color: var(--link-color);
  font-weight: var(--font-weight-normal);
}
.theme-desc {
  margin: 0 0 12px;
  font-size: var(--font-size-small);
  color: var(--text-muted);
}
.theme-switch {
  min-height: 34px;
  padding: 5px 16px;
  border: 1px solid var(--surface-border);
  border-radius: 999px;
  background: var(--paper-color);
  color: var(--link-color);
  font-size: var(--font-size-small);
  transition: background-color 140ms ease-out;
}
.theme-switch:hover {
  background: var(--accent-soft);
}
</style>
