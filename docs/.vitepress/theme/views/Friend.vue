<template>
  <div id="friend">
    <Transition name="fade-transform" mode="out-in">
      <div class="page">
        <Quote :quote="config.friendOpts.qoute" />
        <div class="me">
          <span>欢迎各位大佬交换友链 (づ￣ 3￣)づ</span>
          <span>★ Bio：{{ config.title }}</span>
          <span>★ Motto：{{ config.subtitle }}</span>
          <!-- 友链自述只展示本站已确认的地址和头像，域名/资料留空时不冒用原作者信息。 -->
          <span v-if="config.siteUrl">★ URL：{{ config.siteUrl }}</span>
          <span
            v-if="config.aboutOpts.avatar"
            >★ Avatar：<a :href="config.aboutOpts.avatar" target="_blank" rel="noopener noreferrer"
              >点击获取</a
            ></span
          >
        </div>
        <ul v-if="friend.length" class="content">
          <li v-for="item in friend" :key="item.name">
            <a :href="item.link" :title="item.description" rel="noopener noreferrer" target="_blank">
              <Cover
                class="cover"
                :src="item.cover"
                :alt="item.name"
              />
              <div class="info">
                <img
                  :src="avatarSrc(item.avatar)"
                  width="50"
                  height="50"
                  loading="lazy"
                  decoding="async"
                  alt=""
                  @error="onAvatarError"
                />
                <span>{{ item.name }}</span>
                <!-- 触屏上没有稳定的悬停提示，简介随单列卡片换行。 -->
                <small v-if="item.description" class="friend-description">{{ item.description }}</small>
              </div>
            </a>
          </li>
        </ul>
        <!-- 本地友链配置为同步读取；列表为空时保留互换说明与空状态，不永久显示 Loading。 -->
        <p v-else class="empty-state">暂无友链，欢迎在下方留言交换。</p>
      </div>
    </Transition>
    <!-- 友链与文章复用同一个公开开关；关闭时连申请说明和评论占位也不创建。 -->
    <section v-if="config.artalkConfig.enable" class="friend-application">
      <h2>申请友链</h2>
      <p>请留言提供：网站名称、网址、简介和头像地址。申请由站长人工审核并添加，留言不会自动生成友链。</p>
      <ArtalkComment page-key="/friend.html" :title="'友链 · ' + config.title" heading="友链留言" />
    </section>
  </div>
</template>

<script setup>
/**
 * Friend（友链），移植自 aurora-master/src/views/Friend/index.vue
 * Vue2 Options API → Vue3 <script setup>，模板原样保留
 * 数据源：Vuex + GitHub Friend Issue → 本地配置（config.friends）
 */
import { ref, defineAsyncComponent } from 'vue'
import { withBase } from 'vitepress'
import Cover from '../components/Cover.vue'
import Quote from '../components/Quote.vue'
import config from '../config'
import { queryFriends } from '../posts'
import './Friend.css'

// Friend 挂载后仍由评论组件的 IntersectionObserver 决定何时加载 Artalk 客户端；pageKey 与标题无关。
const ArtalkComment = defineAsyncComponent(() => import('../components/ArtalkComment.vue'))

const friend = ref([])
// 外链头像缺失或加载失败时复用仓库内已有本地图标，避免破图，也不额外引入占位资源。
const fallbackAvatar = withBase(config.defaultShareImage || '/assets/apple-touch-icon.png')

function avatarSrc(src) {
  if (!src) return fallbackAvatar
  return src.startsWith('/') && !src.startsWith('//') ? withBase(src) : src
}

// 友链头像渲染阶段容错：仅回退一次到本地兜底图，防止兜底资源异常时触发死循环 error。
function onAvatarError(event) {
  const img = event.currentTarget
  if (!img || img.dataset.fallbackApplied) return
  img.dataset.fallbackApplied = 'true'
  img.src = fallbackAvatar
}

// 初始化（原 created）
friend.value = queryFriends()
</script>

