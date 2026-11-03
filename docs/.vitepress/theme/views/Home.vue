<template>
  <div id="home">
    <Transition name="fade-transform" mode="out-in">
      <div v-if="posts.length">
        <div class="content">
          <article
            class="post-summary"
            v-for="post in posts"
            :key="post.id"
            @mouseenter="showTipsPost(post)"
          >
              <!-- 首页复用原索引和永久链接，只展示文字；不挂载 Cover，因此不请求文章封面。
                   标题链接扩展到整条摘要，分类/标签及摘要内链接保持各自独立，避免嵌套链接。 -->
              <h2 class="post-title">
                <RouterLink :to="{ name: 'post', params: { number: post.number } }">{{ post.title }}</RouterLink>
              </h2>
              <div class="post-body">
                <MarkDown :content="post.description" />
              </div>
              <div class="post-meta">
                <span>
                  <i class="icon icon-calendar"></i>
                  <time :datetime="post.created_at">{{ post.created_at }}</time>
                </span>
                <span>
                  <i class="icon icon-bookmark-empty"></i>
                  <RouterLink v-if="post.milestone" to="/category.html">{{ post.milestone.title }}</RouterLink>
                  <template v-else>未分类</template>
                </span>
                <span>
                  <i class="icon icon-tag"></i>
                  <RouterLink v-for="label in post.labels.slice(0, 2)" :key="label.id" to="/tag.html">{{ label.name }}</RouterLink>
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
 * 首页纵向摘要列表；仅改变展示，分页、排序及 Frontmatter 仍由 posts.js 提供。
 */
import { ref, computed } from 'vue'
import MarkDown from '../components/MarkDown.vue'
import Loading from '../components/Loading.vue'
import Pagination from '../components/Pagination.vue'
import RouterLink from '../components/RouterLink.vue'
import { store, showTips, setTotalCount } from '../store'
import { queryPosts, queryArchivesCount } from '../posts'
import './Home.css'

const loading = ref(false)
const page = ref(0)
const pageSize = 10
const posts = ref([])
const list = ref([])

const totalCount = computed(() => store.totalCount)
const maxPage = computed(() => Math.ceil(totalCount.value / pageSize))
const isDisabledPrev = computed(() => page.value <= 1)
const isDisabledNext = computed(() => page.value >= maxPage.value)

// 初始化（原 created）
if (!totalCount.value) {
  setTotalCount(queryArchivesCount())
}
queryPostsPage()

// 获取文章列表（原 queryPosts，翻页事件名改为 queryPostsPage 避免与导入重名）
async function queryPostsPage(type = 'next') {
  if (loading.value) return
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

  // 首页只展示文章元数据；手工 hot 不再作为热度或浏览量输出。
}

// 滚动到顶部
function scrollTop() {
  if (typeof window === 'undefined') return
  // 页面回顶阶段同时检查系统偏好，避免显式 smooth 绕过 CSS 的减少动画设置。
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

// 看板娘
function showTipsPost(post) {
  const tips = `要去看看<span style="color: #b854d4"> ${post.title} </span>吗？`
  showTips({ tips })
}
</script>

