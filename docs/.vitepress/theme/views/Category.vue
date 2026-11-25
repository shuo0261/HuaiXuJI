<template>
  <div id="category">
    <div class="page">
      <Quote :quote="config.categoryOpts.qoute" />
      <!-- 分类入口独立滚动，筛选后焦点保留在入口，文章结果始终贴近列表。 -->
      <div class="category-browser" v-if="category.length">
        <section class="category-picker" aria-labelledby="category-picker-title">
          <h2 id="category-picker-title">文章分类</h2>
          <ul class="category-options">
            <li v-for="item in category" :key="item.id">
              <button type="button" class="filter-option cursor"
                :aria-label="`筛选分类：${item.title}（${item.open_issues} 篇）`"
                :aria-pressed="milestone.title === item.title"
                @click="handleFilter(item)">
                <span class="category-label">{{ item.title }} <small>{{ item.open_issues }} 篇</small></span>
                <span v-if="item.summary !== item.title" class="category-summary">{{ item.summary }}</span>
              </button>
            </li>
          </ul>
        </section>
        <section class="category-results" aria-labelledby="category-results-title">
          <h2 id="category-results-title">文章结果</h2>
          <p v-if="!milestone" class="category-empty">选择分类以查看文章。</p>
          <div v-else-if="posts.length" :key="milestone.number" class="category-selection">
            <div class="clean">
              <span>{{ totalCount }} 篇</span>
              <button type="button" class="clean-btn cursor" aria-label="清除分类筛选" @click="reset">
                {{ milestone.title }}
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
          <Loading v-else-if="loading" />
          <div v-else class="category-selection">
            <div class="clean">
              <span>0 篇</span>
              <button type="button" class="clean-btn cursor" aria-label="清除分类筛选" @click="reset">
                {{ milestone.title }}
                <i class="icon icon-cancel-outline"></i>
              </button>
            </div>
            <p class="category-empty">该分类下暂无文章。</p>
          </div>
        </section>
      </div>
      <!-- 本地分类为同步读取；无分类数据时展示空状态，不永久显示 Loading。 -->
      <p v-else class="empty-state">暂无分类。</p>
    </div>
  </div>
</template>

<script setup>
/**
 * Category，移植自 aurora-master/src/views/Category/index.vue
 * 分类入口与结果分开渲染，原筛选和分页逻辑共用现有文章索引。
 * 数据源：Vuex + GitHub milestones → 本地 Markdown front-matter 的 category 字段
 */
import { ref, computed, onMounted } from 'vue'
import Loading from '../components/Loading.vue'
import Quote from '../components/Quote.vue'
import ArchiveCard from '../components/ArchiveCard.vue'
import config from '../config'
import { store } from '../store'
import { queryPosts, queryArchivesCount, queryCategory } from '../posts'
import './Category.css'

const loading = ref(false)
const initComment = ref(false)
const category = ref([])
const milestone = ref('')
const totalCount = ref(0)
const page = ref(0)
const pageSize = 10
const posts = ref([])
const list = ref([])

const maxPage = computed(() => Math.ceil(totalCount.value / pageSize))
const isDisabledPrev = computed(() => page.value <= 1)
const isDisabledNext = computed(() => page.value >= maxPage.value)

/** 将当前选中的分类同步到地址栏 ?category=，支持刷新与分享直达且不新增多余历史记录。 */
function syncCategoryQuery(title) {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (title) url.searchParams.set('category', title)
  else url.searchParams.delete('category')
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
}

// 初始化：默认选中首个可用分类，让首屏直接展示文章结果，避免空选留白等待一次点击。
queryCategoryList()
initComment.value = true
if (category.value.length) {
  applyCategoryFilter(category.value[0], false)
}

// 客户端挂载时检查 URL ?category= 参数（例如从首页分类直达或刷新页面），优先应用指定分类。
onMounted(() => {
  if (typeof window === 'undefined' || !category.value.length) return
  const requested = new URLSearchParams(window.location.search).get('category')?.trim()
  if (!requested) return
  const matched = category.value.find((item) => item.title === requested)
  if (matched) applyCategoryFilter(matched, false)
})

// 获取分类列表
function queryCategoryList() {
  category.value = queryCategory()
}

function applyCategoryFilter(item, shouldSyncUrl = true) {
  if (milestone.value && milestone.value.number === item.number) return
  clearState()
  milestone.value = item
  totalCount.value = queryArchivesCount({ milestone: item.title })
  filterPosts()
  if (shouldSyncUrl) syncCategoryQuery(item.title)
}

// 筛选条件（用户点击分类项调用）
async function handleFilter(item) {
  applyCategoryFilter(item, true)
}

function clearState() {
  milestone.value = ''
  totalCount.value = 0
  page.value = 0
  list.value = []
  posts.value = []
}

// 重置（用户主动点击清除筛选按钮调用）
function reset() {
  clearState()
  syncCategoryQuery('')
}

// 查找文章
async function filterPosts(type = 'next') {
  if (loading.value) return
  const queryPage = type === 'prev' ? page.value - 1 : page.value + 1
  page.value = queryPage

  if (list.value[queryPage]) {
    // 同步赋值，保证与 SSR 首屏一致，避免水合不匹配
    posts.value = list.value[queryPage]
    return
  }

  loading.value = true
  const result = queryPosts({ page: queryPage, pageSize, filter: { milestone: milestone.value.title } })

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

