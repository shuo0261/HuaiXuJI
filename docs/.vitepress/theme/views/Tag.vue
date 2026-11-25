<template>
  <div id="tag">
    <Transition name="fade-transform" mode="out-in">
      <div class="page">
        <Quote :quote="config.tagOpts.qoute" />
        <Transition v-if="tag.length" name="fade-transform" mode="out-in">
          <div v-if="posts.length">
            <div class="clean">
              <span>Tag:</span>
              <button type="button" class="clean-btn cursor" aria-label="清除标签筛选" @click="reset">
                {{ label.name }}
                <i class="icon icon-cancel-outline"></i>
              </button>
            </div>
            <ArchiveCard
              :posts="posts"
              :loading="loading"
              :isDisabledPrev="isDisabledPrev"
              :isDisabledNext="isDisabledNext"
              @handlePage="filterPosts"
            />
          </div>
          <Loading v-else-if="label && loading" />
          <div v-else-if="label">
            <div class="clean">
              <span>Tag:</span>
              <button type="button" class="clean-btn cursor" aria-label="清除标签筛选" @click="reset">
                {{ label.name }}
                <i class="icon icon-cancel-outline"></i>
              </button>
            </div>
            <p class="empty-state">该标签下暂无文章。</p>
          </div>
          <ul v-else class="content">
            <li v-for="item in visibleTags" :key="item.id">
              <!-- 标签列表直接用原生按钮调用既有筛选逻辑，键盘与鼠标共用 click，不另写按键事件。 -->
              <button type="button" class="cursor" @click="handleFilter(item)">{{ item.name }}</button>
            </li>
          </ul>
        </Transition>
        <!-- 本地标签为同步读取；无标签数据时展示空状态，不永久显示 Loading。 -->
        <p v-else class="empty-state">暂无标签。</p>
      </div>
    </Transition>
  </div>
</template>

<script setup>
/**
 * Tag，移植自 aurora-master/src/views/Tag/index.vue
 * Vue2 Options API → Vue3 <script setup>，模板原样保留
 * 数据源：Vuex + GitHub labels → 本地 Markdown front-matter 的 tags 字段
 */
import { ref, computed, onMounted } from 'vue'
import Loading from '../components/Loading.vue'
import Quote from '../components/Quote.vue'
import ArchiveCard from '../components/ArchiveCard.vue'
import config from '../config'
import { store } from '../store'
import { queryPosts, queryArchivesCount, queryTag } from '../posts'
import './Tag.css'

const loading = ref(false)
const initComment = ref(false)
const tag = ref([])
const visibleTags = computed(() => {
  if (tag.value.length <= 50) return tag.value
  // 标签名哈希决定抽样顺序，服务端和客户端使用同一顺序，筛选或清除筛选不会重新抽样。
  return tag.value.map(item => ({ item, rank: tagRank(item.name) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 50)
    .map(({ item }) => item)
})

function tagRank(name) {
  let rank = 2166136261
  for (const character of name) rank = Math.imul(rank ^ character.codePointAt(0), 16777619)
  return rank >>> 0
}
const label = ref('')
const totalCount = ref(0)
const page = ref(0)
const pageSize = 10
const posts = ref([])
const list = ref([])

const maxPage = computed(() => Math.ceil(totalCount.value / pageSize))
const isDisabledPrev = computed(() => page.value <= 1)
const isDisabledNext = computed(() => page.value >= maxPage.value)

/** 将当前选中的标签同步到地址栏 ?tag=，支持首页标签直达与页面刷新保持筛选结果。 */
function syncTagQuery(name) {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (name) url.searchParams.set('tag', name)
  else url.searchParams.delete('tag')
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
}

// 初始化（原 created）
queryTagList()
initComment.value = true

// 客户端挂载时读取地址栏 ?tag= 参数，匹配则直接展示该标签的筛选结果。
onMounted(() => {
  if (typeof window === 'undefined' || !tag.value.length) return
  const requested = new URLSearchParams(window.location.search).get('tag')?.trim()
  if (!requested) return
  const matched = tag.value.find((item) => item.name === requested)
  if (matched) applyTagFilter(matched, false)
})

// 获取标签列表
function queryTagList() {
  tag.value = queryTag()
}

function applyTagFilter(item, shouldSyncUrl = true) {
  if (label.value && label.value.name === item.name) return
  clearState()
  label.value = item
  totalCount.value = queryArchivesCount({ label: item.name })
  filterPosts()
  if (shouldSyncUrl) syncTagQuery(item.name)
}

// 筛选条件
function handleFilter(item) {
  applyTagFilter(item, true)
}

function clearState() {
  label.value = ''
  totalCount.value = 0
  page.value = 0
  list.value = []
  posts.value = []
}

// 重置
function reset() {
  clearState()
  syncTagQuery('')
}

// 查找文章
function filterPosts(type = 'next') {
  if (loading.value) return
  const queryPage = type === 'prev' ? page.value - 1 : page.value + 1
  page.value = queryPage

  if (list.value[queryPage]) {
    // 同步赋值，保证与 SSR 首屏一致，避免水合不匹配
    posts.value = list.value[queryPage]
    return
  }

  loading.value = true
  const result = queryPosts({ page: queryPage, pageSize, filter: { label: label.value.name } })

  // 同步赋值，保证与 SSR 首屏一致，避免水合不匹配
  loading.value = false
  posts.value = result
  list.value[queryPage] = result

}

// 滚动到顶部
function scrollTop() {
  if (typeof window === 'undefined') return
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

