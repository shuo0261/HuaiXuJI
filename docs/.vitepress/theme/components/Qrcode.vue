<template>
  <ul class="qrcode">
    <li v-for="{ name, src } in codes" :key="name">
      <button type="button" class="qr-square cursor" :aria-label="`放大${name}网址二维码`" @click="emit('zoom', src)">
        <img :src="src" :alt="`${name}网址二维码`" width="222" height="222" />
      </button>
      <h3>{{ name }}</h3>
    </li>
  </ul>
</template>

<script setup>
import { withBase } from 'vitepress'

const emit = defineEmits(['zoom'])
// 文件名沿用赛钱箱约定，界面使用目标机构名称，避免将网址二维码误作付款码。
const codes = [
  { name: '联合国难民署', src: withBase('/images/donation/zhifubao.png') },
  { name: '宝贝回家', src: withBase('/images/donation/weixin.png') },
]
</script>

<style scoped>
.qrcode {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: min(320px, calc(100% - 40px));
  gap: clamp(12px, 4vw, 24px);
  margin-inline: auto;
  padding: 6px 0 0;
  list-style: none;
}
.qrcode h3 {
  margin: 4px 0 0;
  font-size: var(--font-size-larger);
  font-weight: var(--font-weight-normal);
  text-align: center;
}
.qr-square {
  display: grid;
  place-items: center;
  width: 100%;
  aspect-ratio: 1;
  padding: 0;
  background: white;
}
.qr-square img { display: block; width: 100%; height: 100%; margin: 0; }
@media (max-width: 767px) {
  /* 窄屏为面板两侧 44px 翻页按钮预留内收空间，防止二维码贴边或与翻页键重叠。 */
  .qrcode { width: min(280px, calc(100% - 84px)); }
  .qrcode h3 { font-size: var(--font-size-small); }
}
</style>
