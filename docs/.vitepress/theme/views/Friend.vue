<template>
  <div id="friend">
    <Transition name="fade-transform" mode="out-in">
      <div class="page">
        <Quote :quote="config.friendOpts.qoute" />
        <section class="me site-card" aria-label="本站友链信息">
          <div class="site-card-head">
            <div class="site-card-intro">
              <h2>本站信息</h2>
              <p>{{ friendInviteHint }}</p>
            </div>
            <button
              type="button"
              class="site-card-copy cursor"
              :aria-label="`一键复制${config.title}本站信息`"
              @click="copySiteInfo"
            >
              {{ copyButtonLabel }}
            </button>
          </div>
          <!-- 界面仅展示简洁名称与简介，点击上方按钮复制时再将链接与头像一并写入剪贴板。 -->
          <dl class="site-card-list">
            <div v-for="field in siteCard.displayFields" :key="field.key" class="site-card-row">
              <dt>{{ field.label }}</dt>
              <dd>{{ field.value }}</dd>
            </div>
          </dl>
          <p v-if="copyStatus" class="site-card-status" role="status" aria-live="polite">{{ copyStatus }}</p>
        </section>
        <ul v-if="friend.length" class="content">
          <li v-for="item in friend" :key="item.name">
            <!-- 友链卡片采用常显头像+名称+简介的横向纸面样式，悬停仅做轻浮与配色反馈，避免信息滑出变成空白框。 -->
            <a class="friend-card cursor" :href="item.link" :title="item.description || item.name" rel="noopener noreferrer" target="_blank">
              <img
                class="friend-avatar"
                :src="avatarSrc(item.avatar)"
                width="52"
                height="52"
                loading="lazy"
                decoding="async"
                alt=""
                @error="onAvatarError"
              />
              <div class="info">
                <div class="friend-head">
                  <span class="friend-name">{{ item.name }}</span>
                  <span class="friend-arrow" aria-hidden="true">↗</span>
                </div>
                <small v-if="item.description" class="friend-description">{{ item.description }}</small>
              </div>
            </a>
          </li>
        </ul>
        <!-- 本地友链配置为同步读取；列表为空时保留互换说明与空状态，不永久显示 Loading。 -->
        <p v-else class="empty-state">暂无友链，欢迎在下方留言交换。</p>
      </div>
    </Transition>
    <!-- 友链申请入口：开启 Artalk 时提供留言区；未开评论但配置了公开邮箱时降级为邮件申请；两者均未配置时不留死胡同。 -->
    <section v-if="config.artalkConfig.enable" class="friend-application">
      <h2>申请友链</h2>
      <p>请留言提供：网站名称、网址、简介和头像地址。申请由站长人工审核并添加，留言不会自动生成友链。</p>
      <ArtalkComment page-key="/friend.html" :title="'友链 · ' + config.title" heading="友链留言" />
    </section>
    <section v-else-if="contactEmailHref" class="friend-application friend-application-mail">
      <h2>申请友链</h2>
      <p>
        申请友链请发送邮件至
        <a :href="contactEmailHref">{{ contactEmailAddress }}</a>
        ，并附上：网站名称、网址、简介和头像地址（人工审核后添加）。
      </p>
    </section>
  </div>
</template>

<script setup>
/**
 * Friend（友链），移植自 aurora-master/src/views/Friend/index.vue
 * Vue2 Options API → Vue3 <script setup>，模板原样保留
 * 数据源：Vuex + GitHub Friend Issue → 本地配置（config.friends）
 */
import { computed, ref, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { withBase } from 'vitepress'
import Quote from '../components/Quote.vue'
import config from '../config'
import { buildSiteFriendCard, copyTextSafely, formatSiteFriendCopyText } from '../friend-card.js'
import { queryFriends } from '../posts'
import './Friend.css'

// Friend 挂载后仍由评论组件的 IntersectionObserver 决定何时加载 Artalk 客户端；pageKey 与标题无关。
const ArtalkComment = defineAsyncComponent(() => import('../components/ArtalkComment.vue'))

const friend = ref([])
const currentOrigin = ref('')
const copyStatus = ref('')
const copyButtonLabel = ref('一键复制本站信息')
let copyResetTimer = 0
// 与 Header 共用同一邮箱配置：未开评论时作为友链邮件申请入口，空值则隐藏避免暴露占位地址。
const contactEmailRaw = computed(() => String(config.sidebarOpts?.email || '').trim())
const contactEmailAddress = computed(() => contactEmailRaw.value.replace(/^mailto:/i, ''))
const contactEmailHref = computed(() => {
  if (!contactEmailRaw.value) return ''
  return /^mailto:/i.test(contactEmailRaw.value) ? contactEmailRaw.value : `mailto:${contactEmailRaw.value}`
})
const friendInviteHint = computed(() => {
  if (config.artalkConfig.enable) return '欢迎各位大佬交换友链 (づ￣ 3￣)づ'
  if (contactEmailHref.value) return '欢迎交换友链，可复制本站信息并通过下方邮箱联系申请。'
  return '暂未开放自助留言申请；配置评论或公开联系邮箱后将在此显示友链申请入口。'
})
// 外链头像缺失或加载失败时复用仓库内已有本地图标，避免破图，也不额外引入占位资源。
const fallbackAvatar = withBase(config.defaultShareImage || '/assets/apple-touch-icon.png')

// 组装本站友链名片：SSR 阶段仅使用已确认配置，挂载后补充真实访问 origin 方便线上直接复制完整链接。
const siteCard = computed(() =>
  buildSiteFriendCard({
    title: config.title,
    subtitle: config.subtitle,
    siteUrl: config.siteUrl,
    avatar: config.aboutOpts.avatar,
    defaultAvatar: config.defaultShareImage || '/assets/apple-touch-icon.png',
    currentOrigin: currentOrigin.value,
  })
)

async function copySiteInfo() {
  const text = formatSiteFriendCopyText(siteCard.value)
  const ok = await copyTextSafely(text)
  clearTimeout(copyResetTimer)
  if (ok) {
    copyButtonLabel.value = '已复制'
    copyStatus.value = '已复制本站信息，欢迎在下方留言交换友链。'
  } else {
    copyButtonLabel.value = '复制失败'
    copyStatus.value = '当前环境无法自动复制，请手动选中上方信息复制。'
  }
  copyResetTimer = setTimeout(() => {
    copyButtonLabel.value = '一键复制本站信息'
    copyStatus.value = ''
  }, 2400)
}

onMounted(() => {
  if (typeof window !== 'undefined') currentOrigin.value = window.location.origin
})

onBeforeUnmount(() => {
  clearTimeout(copyResetTimer)
})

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

