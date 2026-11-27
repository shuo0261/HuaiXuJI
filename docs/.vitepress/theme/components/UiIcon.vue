<template>
  <!-- 轻量内联线框图标：替代首屏与列表页高频 Fontello 字形，避免弱网下为少量图标额外请求 woff2 字体。 -->
  <svg
    class="ui-icon"
    width="1em"
    height="1em"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.85"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="name === 'shop'">
      <path d="M3 10.5 12 4l9 6.5" />
      <path d="M5.5 9.5V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
      <path d="M10 20v-5.5h4V20" />
    </template>
    <template v-else-if="name === 'inbox'">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M3.5 13.5h4.5l1.8 2.5h4.4l1.8-2.5h4.5" />
    </template>
    <template v-else-if="name === 'bookmark-empty'">
      <path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-4-6.5 4V5.5a1 1 0 0 1 1-1Z" />
    </template>
    <template v-else-if="name === 'tag'">
      <path d="M4 11.5V5.5A1.5 1.5 0 0 1 5.5 4h6l8 8-6.5 6.5-9-7Z" />
      <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'heart'">
      <path d="M12 20s-7-4.4-8.5-9.2C2.5 7.4 4.8 4.5 8 4.5c1.8 0 3.2 1 4 2.3.8-1.3 2.2-2.3 4-2.3 3.2 0 5.5 2.9 4.5 6.3C19 15.6 12 20 12 20Z" />
    </template>
    <template v-else-if="name === 'universal-access'">
      <circle cx="12" cy="7.5" r="3" />
      <path d="M5.5 19.5c1.2-3.4 3.6-5 6.5-5s5.3 1.6 6.5 5" />
    </template>
    <template v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </template>
    <template v-else-if="name === 'calendar'">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M8 3.5v3M16 3.5v3M3.5 9.5h17" />
    </template>
    <template v-else-if="name === 'clock'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5l3.2 2" />
    </template>
    <template v-else-if="name === 'fire'">
      <path d="M12.5 3.5c.8 3.2 4.5 4.9 4.5 9a5 5 0 1 1-10 0c0-2.1 1-3.8 2.2-5 .2 1.5 1 2.2 2 2.4-.5-2.1-.2-4.4 1.3-6.4Z" />
    </template>
    <template v-else-if="name === 'cancel-outline'">
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
    </template>
    <template v-else-if="name === 'left-open-outline'">
      <path d="m14.5 6-6 6 6 6" />
    </template>
    <template v-else-if="name === 'right-open-outline'">
      <path d="m9.5 6 6 6-6 6" />
    </template>
  </svg>
</template>

<script setup>
defineProps({
  name: {
    type: String,
    required: true,
  },
})
</script>

<style scoped>
.ui-icon {
  display: inline-block;
  flex: none;
  vertical-align: -0.14em;
}
</style>
