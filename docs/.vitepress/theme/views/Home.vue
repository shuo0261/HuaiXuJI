<template>
  <div id="home">
    <Transition name="fade-transform" mode="out-in">
      <div v-if="posts.length">
        <div class="content">
          <article
            class="post-summary"
            v-for="(post, index) in posts"
            :key="post.id"
          >
            <!-- 首页采用轻画报卡片：复用 Cover 组件展示文章封面（自带 16:9 占位与本地失败回退）；
                 标题链接扩展覆盖卡片主体，分类/标签及摘要内链接保持独立避免嵌套链接。 -->
            <div class="post-main">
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
            </div>
            <div class="post-thumb" aria-hidden="true">
              <Cover
                :src="post.cover.src"
                :cover-key="post.cover.key"
                :fallback="post.cover.fallback"
                :alt="post.title"
                :loading="index === 0 ? 'eager' : 'lazy'"
                :fetchpriority="index === 0 ? 'high' : 'auto'"
              />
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
 * 首页轻画报卡片列表：保留 posts.js 分页与日期倒序索引，融入文章 16:9 缩略封面与宣纸柔和层次。
 * 首篇封面以高优先级加载优化首屏体验，其余封面懒加载；无封面或加载失败由 Cover 自动回退本地默认图。
 */
import { ref, computed } from 'vue'
import Cover from '../components/Cover.vue'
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
  // 页面回顶阶段同时检查系统偏好，避免显式 smooth 绕过 CSS 的减少动画设置。
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}
</script>
