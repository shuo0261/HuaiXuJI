<template>
  <div id="home">
    <Transition name="fade-transform" mode="out-in">
      <div v-if="posts.length">
        <div
          class="content"
          ref="postList"
          @pointerleave="clearHover"
          @focusin="followFocus"
          @focusout="leaveFocus"
        >
          <div
            class="post-indicator"
            aria-hidden="true"
            :class="{ 'is-visible': indicatorVisible, 'is-moving': indicatorMoving }"
            :style="indicatorStyle"
          ></div>
          <article
            class="post-summary"
            v-for="post in posts"
            :key="post.id"
            @pointerenter="followPointer"
          >
            <!-- 首页保持无框极简文字流，不挂载缩略封面；标题链接覆盖整条摘要，分类/标签直达筛选页并保持独立。 -->
            <h2 class="post-title">
              <RouterLink :to="{ name: 'post', params: { number: post.number } }">{{ post.title }}</RouterLink>
            </h2>
            <div class="post-body">
              <MarkDown :content="post.description" />
            </div>
            <div class="post-meta">
              <span>
                <i class="icon icon-calendar" aria-hidden="true"></i>
                <time :datetime="post.created_at">{{ post.created_at }}</time>
              </span>
              <span>
                <i class="icon icon-bookmark-empty" aria-hidden="true"></i>
                <RouterLink
                  v-if="post.milestone"
                  :to="`/category.html?category=${encodeURIComponent(post.milestone.title)}`"
                >{{ post.milestone.title }}</RouterLink>
                <template v-else>未分类</template>
              </span>
              <span>
                <i class="icon icon-tag" aria-hidden="true"></i>
                <RouterLink
                  v-for="label in post.labels.slice(0, 2)"
                  :key="label.id"
                  :to="`/tag.html?tag=${encodeURIComponent(label.name)}`"
                >{{ label.name }}</RouterLink>
              </span>
              <span v-if="articleViewsEnabled" class="post-views">
                <i class="icon icon-fire" aria-hidden="true"></i>热度 {{ viewCounts[articlePageKey(post)] ?? '—' }}
              </span>
            </div>
          </article>
        </div>
        <div class="btn-group" v-if="!isDisabledPrev || !isDisabledNext">
          <Pagination
            :loading="loading"
            :isDisabledPrev="isDisabledPrev"
            :isDisabledNext="isDisabledNext"
            @handlePage="queryPostsPage"
          />
        </div>
      </div>
      <Loading v-else />
    </Transition>
  </div>
</template>

<script setup>
/**
 * 首页纵向极简文字摘要流：仅展示标题、摘要与元信息，不堆砌卡片边框与缩略图；
 * 分页、日期倒序及分类/标签直达筛选均复用现有 posts.js 索引与 RouterLink 能力。
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import MarkDown from '../components/MarkDown.vue'
import Loading from '../components/Loading.vue'
import Pagination from '../components/Pagination.vue'
import RouterLink from '../components/RouterLink.vue'
import { store, setTotalCount } from '../store'
import { queryPosts, queryArchivesCount } from '../posts'
import { articlePageKey, articleViewsEnabled, useArticleViewCounts } from '../article-views.js'
import './Home.css'

const loading = ref(false)
const page = ref(0)
const pageSize = 10
const posts = ref([])
const viewCounts = useArticleViewCounts(() => posts.value)
const list = ref([])

const postList = ref(null)
const indicatorStyle = ref({})
const indicatorVisible = ref(false)
const indicatorMoving = ref(false)
let hoveredRow = null
let focusedRow = null
let selectedRow = null
let listObserver

// 鼠标与键盘共用一层轻柔左线高亮；仅在目标或尺寸变化时测量，避免滚动帧抖动。
function measureIndicator() {
  if (!selectedRow) return
  indicatorStyle.value = {
    transform: `translateY(${selectedRow.offsetTop}px) scaleY(${selectedRow.offsetHeight})`,
  }
}

function selectRow() {
  const row = hoveredRow || focusedRow
  if (row === selectedRow) return
  indicatorMoving.value = Boolean(selectedRow && row)
  if (selectedRow) listObserver?.unobserve(selectedRow)
  selectedRow = row
  if (row) listObserver?.observe(row)
  measureIndicator()
  indicatorVisible.value = Boolean(row)
}

function followPointer(event) {
  if (event.pointerType !== 'mouse') return
  hoveredRow = event.currentTarget
  selectRow()
}

function clearHover() {
  hoveredRow = null
  selectRow()
}

function followFocus(event) {
  focusedRow = event.target.matches(':focus-visible') ? event.target.closest('.post-summary') : null
  if (focusedRow) hoveredRow = null
  selectRow()
}

function leaveFocus(event) {
  if (postList.value?.contains(event.relatedTarget)) return
  focusedRow = null
  selectRow()
}

onMounted(() => {
  if (!postList.value || typeof ResizeObserver === 'undefined') return
  listObserver = new ResizeObserver(measureIndicator)
  listObserver.observe(postList.value)
})
onBeforeUnmount(() => listObserver?.disconnect())

const totalCount = computed(() => store.totalCount)
const maxPage = computed(() => Math.ceil(totalCount.value / pageSize))
const isDisabledPrev = computed(() => page.value <= 1)
const isDisabledNext = computed(() => page.value >= maxPage.value)

// 初始化（原 created）
if (!totalCount.value) {
  setTotalCount(queryArchivesCount())
}
queryPostsPage()

// 获取文章列表（翻页事件名避免与导入 queryPosts 重名）
async function queryPostsPage(type = 'next') {
  if (loading.value) return
  focusedRow = null
  clearHover()
  const queryPage = type === 'prev' ? page.value - 1 : page.value + 1
  page.value = queryPage

  if (list.value[queryPage]) {
    posts.value = list.value[queryPage]
    scrollTop()
    return
  }

  loading.value = true
  const result = queryPosts({ page: queryPage, pageSize })
  loading.value = false

  // 同步赋值，保证与 SSR 首屏一致，避免水合不匹配
  posts.value = result
  list.value[queryPage] = result
  scrollTop()
}

// 滚动到顶部
function scrollTop() {
  if (typeof window === 'undefined') return
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
</script>
