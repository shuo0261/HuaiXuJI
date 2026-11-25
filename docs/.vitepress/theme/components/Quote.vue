<template>
  <div class="quote">
    <i class="icon icon-quote-left"></i>
    <span>{{ quote }}</span>
    <i class="icon icon-quote-right"></i>
  </div>
</template>

<script setup>
/**
 * Quote，移植自 aurora-master/src/components/Quote/index.vue
 * Vue2 Options API → Vue3 <script setup>，模板原样保留
 */
defineProps({
  quote: {
    type: String,
    default: '',
  },
})
</script>

<style scoped>
.quote {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  position: relative;
  margin-bottom: 16px;
  /* 预留左右安全留白并居中，避免窄屏一言折行偏左或贴近左右装饰引号。 */
  padding: 28px 36px;
  text-align: center;
}
.quote span {
  font-family: var(--font-family-display);
  letter-spacing: 2px;
  font-size: calc(var(--font-size-large) + 2px);
  overflow-wrap: anywhere;
}
@media (max-width: 767px) {
  .quote {
    padding: 24px 32px;
  }
}
.quote i {
  position: absolute;
  font-size: var(--font-size-icon);
}
.quote i:first-child {
  top: 0;
  left: 16px;
}
.quote i:last-child {
  bottom: 0;
  right: 16px;
}
</style>
