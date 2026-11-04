<template>
  <div id="archive">
    <div class="page" v-if="years.length">
      <Quote :quote="config.archiveOpts.qoute" />
      <div class="archive-tree">
        <section v-for="year in years" :key="year.year" :aria-label="year.year + '年归档'">
          <h2>{{ year.year }} 年 <span>共 {{ year.count }} 篇</span></h2>
          <!-- 原生折叠支持 Enter/Space；SSR 即展开最新月份，无挂载后重新收起造成的位移。 -->
          <details v-for="month in year.months" :key="month.key" :open="month.key === latestMonth">
            <summary>{{ Number(month.month) }} 月 <span>{{ month.posts.length }} 篇</span></summary>
            <ul>
              <li v-for="post in month.posts" :key="post.id">
                <time :datetime="post.created_at">{{ post.created_at }}</time>
                <RouterLink :to="{ name: 'post', params: { number: post.number } }">{{ post.title }}</RouterLink>
              </li>
            </ul>
          </details>
        </section>
      </div>
    </div>
    <Loading v-else />
  </div>
</template>

<script setup>
import Loading from '../components/Loading.vue'
import Quote from '../components/Quote.vue'
import RouterLink from '../components/RouterLink.vue'
import config from '../config'
import { queryPosts, queryArchivesCount } from '../posts'
import { groupPostsByMonth } from '../archive-groups.js'
import './Archive.css'

// 归档需要覆盖全部年月，复用索引与实际总数，不另扫 Markdown，也不使用 Infinity 分页参数。
const years = groupPostsByMonth(queryPosts({ pageSize: queryArchivesCount() }))
const latestMonth = years[0]?.months[0]?.key
</script>
