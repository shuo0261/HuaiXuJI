<template>
  <p class="qr-note">网址二维码分别通往联合国难民署官方捐助页面和宝贝回家官方网站。</p>
  <ul class="qrcode">
    <li v-for="{ name, src } in codes" :key="name">
      <h3>{{ name }}</h3>
      <button type="button" class="qr-square cursor" :aria-label="`放大${name}网址二维码`" @click="emit('zoom', src)">
        <img :src="src" :alt="`${name}网址二维码`" width="222" height="222" />
      </button>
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
  grid-template-columns: repeat(2, 148px);
  justify-content: center;
  gap: 24px;
  padding: 6px 0 0;
  list-style: none;
}
.qr-note { margin: 0; font-size: var(--font-size-small); }
.qrcode h3 {
  margin: 0 0 4px;
  font-size: var(--font-size-larger);
  font-weight: var(--font-weight-normal);
}
.qr-square {
  display: grid;
  place-items: center;
  width: 148px;
  height: 148px;
  padding: 0;
  background: white;
}
.qr-square img { display: block; width: 100%; height: 100%; margin: 0; }
</style>
