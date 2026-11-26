<template>
  <div id="search">
    <div class="page">
      <Quote quote="微风拂纸，寻章摘句" />
      <div class="search-panel">
        <form class="search-form" role="search" aria-label="站内文章搜索" @submit.prevent>
          <label class="sr-only" for="site-search-input">搜索文章</label>
          <input
            id="site-search-input"
            ref="inputEl"
            v-model="query"
            type="search"
            class="search-input"
            placeholder="输入标题、摘要、分类或标签关键词…"
            autocomplete="off"
            @keydown.esc="clearQuery"
          />
          <button
            v-if="query"
            type="button"
            class="search-clear cursor"
            aria-label="清空搜索关键词"
            @click="clearQuery"
          >
            清空
          </button>
        </form>

        <p v-if="!allPosts.length" class="empty-state">暂无可供检索的文章。</p>

        <template v-else-if="!trimmedQuery">
          <p class="search-hint" role="status">
            共收录 {{ allPosts.length }} 篇文章，支持按标题、摘要、分类或标签即时过滤（空格分隔多个关键词）。
          </p>
          <div v-if="quickKeywords.length" class="search-suggestions" aria-label="快捷关键词">
            <span class="suggestions-label">试试搜索：</span>
            <button
              v-for="word in quickKeywords"
              :key="word"
              type="button"
              class="suggestion-chip cursor"
              @click="applyKeyword(word)"
            >
              {{ word }}
            </button>
          </div>
        </template>

        <template v-else-if="results.length">
          <p class="search-summary" role="status">找到 {{ results.length }} 篇匹配文章</p>
          <ul class="search-results">
            <li v-for="post in results" :key="post.id">
              <RouterLink class="result-link" :to="{ name: 'post', params: { number: post.number } }">
                <h2 class="result-title">{{ post.title }}</h2>
                <p v-if="post.description" class="result-desc">{{ post.description }}</p>
                <div class="result-meta">
                  <span>
                    <UiIcon name="calendar" class="icon" />
                    <time :datetime="post.created_at">{{ post.created_at }}</time>
                  </span>
                  <span v-if="post.milestone">
                    <UiIcon name="bookmark-empty" class="icon" />
                    {{ post.milestone.title }}
                  </span>
                  <span v-if="post.labels.length" class="result-tags">
                    <UiIcon name="tag" class="icon" />
                    <span>{{ post.labels.map((item) => item.name).join(' / ') }}</span>
                  </span>
                </div>
              </RouterLink>
            </li>
          </ul>
        </template>

        <div v-else class="search-empty" role="status">
          <p class="empty-state">未找到与「{{ trimmedQuery }}」相关的文章，请尝试更换关键词。</p>
          <button type="button" class="search-reset cursor" @click="clearQuery">清空搜索条件</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/**
 * Search 视图：纯前端轻量文章搜索页，复用 posts.js 同步索引与 post-search.js 过滤逻辑。
 * 不请求外部搜索服务；支持 URL 参数 ?q= 同步，确保桌面与移动端保持一致的纸纹阅读风格。
 */
import { computed, onMounted, ref, watch } from 'vue'
import Quote from '../components/Quote.vue'
import RouterLink from '../components/RouterLink.vue'
import UiIcon from '../components/UiIcon.vue'
import { queryArchivesCount, queryCategory, queryPosts, queryTag } from '../posts'
import { searchPosts } from '../post-search.js'
import './Search.css'

const inputEl = ref(null)
const query = ref('')

// 同步读取全站文章索引（与 Archive 复用同一模式，不额外扫描文件）。
const allPosts = queryPosts({ pageSize: queryArchivesCount() })
const trimmedQuery = computed(() => query.value.trim())
const results = computed(() => searchPosts(allPosts, query.value))

// 从已有分类与标签中挑选少量快捷检索词，空查询时帮助读者快速上手。
const quickKeywords = computed(() => {
  const words = [
    ...queryCategory().map((item) => item.title),
    ...queryTag().map((item) => item.name),
  ]
  return [...new Set(words.filter(Boolean))].slice(0, 8)
})

function clearQuery() {
  query.value = ''
  inputEl.value?.focus()
}

function applyKeyword(word) {
  query.value = word
  inputEl.value?.focus()
}

// 挂载时从地址栏读取初始 ?q=，输入变更时用 replaceState 同步地址栏且不污染浏览历史栈。
onMounted(() => {
  if (typeof window === 'undefined') return
  const initial = new URLSearchParams(window.location.search).get('q')
  if (initial) query.value = initial
})

watch(trimmedQuery, (val) => {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  if (val) url.searchParams.set('q', val)
  else url.searchParams.delete('q')
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
})
</script>
