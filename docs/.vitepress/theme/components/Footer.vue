<template>
  <footer>
    <!-- v2 仅挂载站点信息，不启动看板娘或其悬浮工具；原模型与许可保留在资源目录。 -->
    <div class="site-info">
      <p class="motto">槐序初霁，花落满径。</p>
      <p class="credits">
        © 2026
        <a
          v-if="config.rebuiltRepository"
          :href="config.rebuiltRepository"
          rel="noopener noreferrer"
          target="_blank"
          >{{ config.title }}</a
        >
        <template v-else>{{ config.title }}</template>
        · Theme by
        <a
          rel="noopener noreferrer"
          target="_blank"
          href="https://github.com/chanshiyucx/aurora"
          >Aurora</a
        >
      </p>
      <!-- Layout 的全站页脚仅在存在有效备案时创建这一行；关闭项没有节点，不留空白和分隔符。 -->
      <p v-if="showIcp || showPolice" class="filings">
        <a
          v-if="showIcp"
          :href="config.footer.icp.link"
          target="_blank"
          rel="noopener noreferrer"
          >{{ config.footer.icp.number }}</a
        >
        <a
          v-if="showPolice"
          :href="config.footer.police.link"
          target="_blank"
          rel="noopener noreferrer"
          >{{ config.footer.police.number }}</a
        >
      </p>
    </div>
    <img
      v-if="!isMobileValue"
      class="sakura cursor"
      :src="sakura"
      @click="dropPanel"
      alt="sakura"
    />
  </footer>
</template>

<script setup>
import { computed } from 'vue'
import config from '../config'
import { store, setShowPanel } from '../store'
import './Footer.css'

// Layout 仍通过 Footer 展示备案与站点信息；v2 不引入渲染器、提示配置和模型数据。
function validFiling(item) {
  if (item?.enable !== true || typeof item.number !== 'string' || !item.number.trim() || typeof item.link !== 'string') return false
  try { return ['https:', 'http:'].includes(new URL(item.link).protocol) } catch { return false }
}
const showIcp = computed(() => validFiling(config.footer?.icp))
const showPolice = computed(() => validFiling(config.footer?.police))
const isMobileValue = computed(() => store.isMobile)
const sakura = 'https://cdn.jsdelivr.net/gh/chanshiyucx/yoi/blog/sakura.png'
// 樱花按钮属于现有主题面板入口，与已停用的看板娘工具分开保留。
const dropPanel = () => setShowPanel(true)
</script>
