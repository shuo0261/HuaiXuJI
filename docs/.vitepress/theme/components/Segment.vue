<template>
  <div class="segment" :style="{ borderColor: resolvedColor }">
    <div class="label" :class="{ 'is-light': useDarkLabel }" :style="{ color: resolvedColor }">
      <span>{{ title }}</span>
    </div>
    <slot></slot>
  </div>
</template>

<script setup>
/**
 * Segment，移植自 aurora-master/src/components/Segment/index.vue
 * Vue2 Options API → Vue3 <script setup>，模板原样保留
 * 将高饱和旧主题色收敛为低饱和莫兰迪/传统暖色板，并按亮度自动切换文字色保证对比度达标。
 */
import { computed } from 'vue'
import { isLightHexColor, resolveSegmentColor } from '../segment-palette.js'

const props = defineProps({
  color: {
    type: String,
    default: '',
  },
  title: {
    type: String,
    default: '',
  },
})

const resolvedColor = computed(() => resolveSegmentColor(props.color, props.title))
const useDarkLabel = computed(() => isLightHexColor(resolvedColor.value))
</script>

<style scoped>
.segment {
  margin-bottom: 16px;
  padding: 14px 0;
  text-align: justify;
  overflow: unset;
  border-top-width: 2px;
  border-top-style: solid;
  border-radius: 3px;
  background-color: var(--bg-white-dim);
  box-shadow: var(--card-shadow-light);
  transition: var(--transition-base);
}
@media screen and (min-width: 768px) {
  .segment:hover {
    transform: translateY(-4px);
    box-shadow: var(--card-shadow-light-hover);
  }
}
.segment:last-child {
  margin-bottom: 0;
}
.segment .label {
  display: inline-block;
  position: relative;
  margin-bottom: 10px;
  padding: 5px 14px 5px 32px;
  /* 标题条改为最小高度自适应并限制最大宽度，防止窄屏长标题折行溢出或顶出卡片右缘。 */
  min-height: 32px;
  height: auto;
  max-width: calc(100% + 16px);
  line-height: 1.5;
  overflow-wrap: anywhere;
  border-radius: 0 3px 3px 0;
  background-color: currentColor;
}
@media screen and (min-width: 768px) {
  .segment .label {
    left: -32px;
    max-width: calc(100% + 32px);
  }
}
@media screen and (max-width: 767px) {
  .segment .label {
    left: -16px;
    max-width: calc(100% + 16px);
  }
}
.segment .label span {
  color: white;
}
.segment .label.is-light span {
  color: var(--heading-color);
}
.segment .label::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 0;
  width: 0;
  height: 0;
  background-color: transparent;
  border-style: solid;
  border-width: 0 16px 16px 0;
  border-color: transparent;
  border-right-color: currentColor;
  filter: brightness(120%);
}
</style>
