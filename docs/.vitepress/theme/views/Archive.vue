<template>
  <div id="archive">
    <div class="page">
      <Quote :quote="config.archiveOpts.qoute" />
      <div class="archive-year-grid" v-if="years.length">
        <!-- 年度卡片整体可点击打开年度总览；内嵌头部主按钮保证键盘与读屏无障碍，1–12 月徽章独立控制有/无文章态。 -->
        <article
          v-for="year in years"
          :key="year.year"
          class="archive-year-card cursor"
          :aria-label="`${year.year} 年归档，共 ${year.count} 篇`"
          @click="openOverview(year)"
        >
          <button
            type="button"
            class="year-card-head cursor"
            aria-haspopup="dialog"
            :aria-expanded="activeYear?.year === year.year"
            @click.stop="openOverview(year)"
          >
            <span class="year-card-title">
              <strong>{{ year.year }}</strong>
              <span class="year-card-count">{{ year.count }} 篇</span>
            </span>
            <span class="year-card-action">
              <span>年度总览</span>
              <span aria-hidden="true">→</span>
            </span>
          </button>

          <ul class="year-month-grid" :aria-label="`${year.year} 年各月归档状态`">
            <li v-for="slot in year.monthSlots" :key="slot.key">
              <button
                type="button"
                class="month-badge"
                :class="{ 'is-active cursor': slot.hasPosts, 'is-empty': !slot.hasPosts }"
                :disabled="!slot.hasPosts"
                :title="slot.hasPosts ? `${year.year} 年 ${slot.label} · ${slot.count} 篇` : `${year.year} 年 ${slot.label} 暂无文章`"
                :aria-label="slot.hasPosts ? `查看 ${year.year} 年 ${slot.label} 的 ${slot.count} 篇文章` : `${year.year} 年 ${slot.label} 暂无文章`"
                @click.stop="openOverview(year, slot.month)"
              >
                <span class="month-dot" aria-hidden="true"></span>
                <span class="month-label">{{ slot.label }}</span>
              </button>
            </li>
          </ul>
        </article>
      </div>
      <!-- 归档数据源为本地同步读取；无文章时展示明确空状态，不误显 Loading。 -->
      <p v-else class="empty-state">暂无归档文章。</p>
    </div>

    <!-- 年度总览面板：仅客户端打开时挂载，保持 SSR 输出轻量且避免水合差异；支持关闭按钮、Esc 与遮罩关闭。 -->
    <Teleport to="body">
      <div
        v-if="activeYear"
        class="archive-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-overview-title"
        @click.self="closeOverview"
      >
        <div class="archive-dialog">
          <header class="archive-dialog-head">
            <div>
              <h2 id="archive-overview-title">{{ activeYear.year }} 年度总览</h2>
              <p class="archive-dialog-sub">按月份倒序收录该年全部文章</p>
            </div>
            <button
              ref="closeButtonRef"
              type="button"
              class="archive-dialog-close cursor"
              aria-label="关闭年度总览"
              @click="closeOverview"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </header>

          <!-- 汇总指标均基于真实索引数据；无本地统计源的“年度阅读”稳妥降级为“—”，绝不编造数字。 -->
          <dl class="archive-stats-grid" aria-label="年度统计指标">
            <div class="archive-stat-item">
              <dt>年度投稿</dt>
              <dd>{{ activeYear.count }} 篇</dd>
            </div>
            <div class="archive-stat-item">
              <dt>累计字数</dt>
              <dd>{{ activeYear.wordCountText }}</dd>
            </div>
            <div class="archive-stat-item">
              <dt>活跃月份</dt>
              <dd>{{ activeYear.activeMonthCount }} / 12 月</dd>
            </div>
            <div class="archive-stat-item" title="暂未接入年度阅读持久化统计源">
              <dt>年度阅读</dt>
              <dd>—</dd>
            </div>
          </dl>

          <div class="archive-dialog-body" ref="dialogBodyRef">
            <section
              v-for="month in activeYear.months"
              :key="month.key"
              :data-archive-month="month.month"
              class="archive-month-section"
              :class="{ 'is-highlighted': highlightedMonth === month.month }"
            >
              <h3 class="archive-month-heading">
                <span>{{ Number(month.month) }} 月</span>
                <small>{{ month.posts.length }} 篇</small>
              </h3>
              <ul class="archive-post-list">
                <li v-for="post in month.posts" :key="post.id">
                  <RouterLink
                    :to="{ name: 'post', params: { number: post.number } }"
                    class="archive-post-link"
                    @click="closeOverview"
                  >
                    <time class="archive-post-date" :datetime="post.created_at">{{ post.monthDay }}</time>
                    <span class="archive-post-title">{{ post.title }}</span>
                  </RouterLink>
                </li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
/**
 * Archive 归档视图：
 * 1. 按年份展示 1–12 月份宫格卡片（有文章的月份高亮可交互，无文章月份置灰禁用）；
 * 2. 点击年份卡片或高亮月份打开“XXXX 年度总览”面板，展示年度汇总与按月倒序文章列表。
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Quote from '../components/Quote.vue'
import RouterLink from '../components/RouterLink.vue'
import config from '../config'
import { queryPosts, queryArchivesCount } from '../posts'
import { buildArchiveYearCards } from '../archive-groups.js'
import './Archive.css'

// 归档需要覆盖全部年月，复用索引与实际总数，不另扫 Markdown，也不使用 Infinity 分页参数。
const years = buildArchiveYearCards(queryPosts({ pageSize: queryArchivesCount() }))

const activeYear = ref(null)
const highlightedMonth = ref('')
const closeButtonRef = ref(null)
const dialogBodyRef = ref(null)
let lastFocusedElement = null

/** 打开指定年份的年度总览面板；若从某高亮月份点入则同时定位并轻高亮该月分组。 */
function openOverview(yearGroup, targetMonth = '') {
  if (!yearGroup) return
  if (typeof document !== 'undefined') {
    lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null
  }
  activeYear.value = yearGroup
  highlightedMonth.value = targetMonth
  nextTick(() => {
    closeButtonRef.value?.focus?.()
    if (targetMonth && dialogBodyRef.value) {
      const section = dialogBodyRef.value.querySelector(`[data-archive-month="${targetMonth}"]`)
      section?.scrollIntoView?.({ block: 'nearest', behavior: 'auto' })
    }
  })
}

/** 关闭年度总览面板并恢复打开前的键盘焦点。 */
function closeOverview() {
  if (!activeYear.value) return
  activeYear.value = null
  highlightedMonth.value = ''
  nextTick(() => {
    lastFocusedElement?.focus?.()
    lastFocusedElement = null
  })
}

function handleKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    closeOverview()
  }
}

watch(activeYear, (current) => {
  if (typeof window === 'undefined') return
  if (current) {
    window.addEventListener('keydown', handleKeydown)
  } else {
    window.removeEventListener('keydown', handleKeydown)
  }
})

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown)
  }
})
</script>
