/**
 * 本地 Markdown 数据层（客户端轻量索引版）
 * 文章 front-matter 解析与摘要预渲染已前移至构建期插件（docs/.vitepress/posts-plugin.js），
 * 客户端首屏仅读取轻量的 virtual:posts-index，不再引入 gray-matter、js-yaml、Buffer 垫片或全量正文。
 */
import postsIndex from 'virtual:posts-index'
import { store, setTotalCount } from './store'
import config from './config'

let initialized = false

const getAllPosts = () => {
  if (!initialized) {
    setTotalCount(postsIndex.length)
    initialized = true
  }
  return postsIndex
}

/**
 * 分页获取文章列表（对应原 queryPosts）
 */
export const queryPosts = ({ page = 1, pageSize = 10, filter } = {}) => {
  let posts = getAllPosts()
  if (filter) {
    if (filter.milestone) posts = posts.filter((o) => o.milestone && o.milestone.title === filter.milestone)
    if (filter.label) posts = posts.filter((o) => o.labels.some((l) => l.name === filter.label))
  }
  const start = (page - 1) * pageSize
  return posts.slice(start, start + pageSize)
}

/**
 * 获取文章总数（对应原 queryArchivesCount）
 */
export const queryArchivesCount = (filter) => {
  if (!filter) {
    getAllPosts()
    return store.totalCount
  }
  let posts = getAllPosts()
  if (filter.milestone) posts = posts.filter((o) => o.milestone && o.milestone.title === filter.milestone)
  if (filter.label) posts = posts.filter((o) => o.labels.some((l) => l.name === filter.label))
  return posts.length
}

/**
 * 获取单篇文章（对应原 queryPost）
 */
export const queryPost = (number) => {
  return getAllPosts().find((o) => String(o.number) === String(number))
}

/**
 * 获取分类列表（对应原 queryCategory，GitHub milestones）
 */
export const queryCategory = () => {
  const posts = getAllPosts()
  const map = {}
  posts.forEach((o) => {
    const title = o.milestone ? o.milestone.title : null
    if (!title) return
    if (!map[title]) {
      const opts = config.categories[title] || {}
      map[title] = {
        id: title,
        number: title,
        title,
        open_issues: 0,
        summary: opts.summary || title,
        cover: opts.cover || config.defaultCover,
      }
    }
    map[title].open_issues += 1
  })
  return Object.values(map)
}

/**
 * 获取标签列表（对应原 queryTag，GitHub labels）
 */
export const queryTag = () => {
  const posts = getAllPosts()
  const map = {}
  posts.forEach((o) => {
    o.labels.forEach((label) => {
      if (!map[label.name]) {
        map[label.name] = { id: label.name, name: label.name, color: 'b28fce' }
      }
    })
  })
  return Object.values(map)
}

/**
 * 获取关于页段落（对应原 queryPage('about')）
 */
export const queryAbout = () => config.about

/**
 * 获取友链列表（对应原 queryPage('friend')）
 */
export const queryFriends = () => config.friends
