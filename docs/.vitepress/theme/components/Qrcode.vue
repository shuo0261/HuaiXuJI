<template>
  <p class="qr-note">二维码用于访问公益网站。</p>
  <ul class="qrcode">
    <li>
      <h3>支付宝</h3>
      <!-- 待站主提供准确的联合国捐助地址后生成 zhifubao.png，避免显示失效或未经确认的二维码。 -->
      <p class="qr-square pending">等待联合国官方捐助网址</p>
    </li>
    <li>
      <h3>微信</h3>
      <button type="button" class="qr-square cursor" aria-label="放大宝贝回家网址二维码" @click="emit('zoom', weixin)">
        <img :src="weixin" alt="宝贝回家网址二维码" width="222" height="222" />
      </button>
    </li>
  </ul>
</template>

<script setup>
import { withBase } from 'vitepress'

const emit = defineEmits(['zoom'])
const weixin = withBase('/images/donation/weixin.png')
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
.pending { margin: 0; padding: 16px; color: var(--text-muted); }
</style>
