<template>
  <div class="segment" :style="{ borderColor: color }">
    <div class="label" :class="{ 'is-light': useDarkLabel }" :style="{ color }">
      <span>{{ title }}</span>
    </div>
    <slot></slot>
  </div>
</template>

<script setup>
/**
 * Segment，移植自 aurora-master/src/components/Segment/index.vue
 * Vue2 Options API → Vue3 <script setup>，模板原样保留
 */
import { computed } from 'vue'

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

// 按 WCAG 相对亮度判断丝带底色深浅：亮色（如浅黄/玉子/苗绿等）改用深色文字，保证 SSR 与客户端对比度一致达标。
function isLightHexColor(hex) {
  const match = String(hex || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)
  if (!match) return false
  const raw = match[1].length === 3 ? match[1].split('').map((c) => c + c).join('') : match[1]
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(raw.slice(offset, offset + 2), 16) / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance >= 0.34
}

const useDarkLabel = computed(() => isLightHexColor(props.color))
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
