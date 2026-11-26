import MarkdownIt from 'markdown-it'
import { readPostSources } from './post-source.js'
import { coverFallback } from './theme/article-covers.js'
import { formatUpdatedDate, parseTime } from './theme/utils.js'

const dateFmt = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
const summaryMd = new MarkdownIt({ html: true, linkify: false })

/**
 * 构建期统计文章正文可读字数（仅输出数值到轻量索引，供归档年度总览汇总，不将正文带入首屏客户端）。
 * 规则：CJK 表意字符按单字计，拉丁/数字连续词段按词计，去除常见 Markdown 标记符号避免虚高。
 */
export function countPostWords(markdown) {
  const plain = String(markdown || '')
    .replace(/```[^\n]*\n?|\n?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*`_~|]/g, ' ')
  const cjk = (plain.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length
  const latin = (
    plain
      .replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, ' ')
      .match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []
  ).length
  return cjk + latin
}

/**
 * 构建期把本地 Markdown 文章拆为“轻量索引 + 正文映射”两份静态数据。
 * 由 Vite 虚拟模块插件和单元测试共同调用：
 * - index 仅保留标题、摘要 HTML、封面、分类、标签等元数据，供首页/归档/搜索秒级同步读取；
 * - bodies 单独输出给文章详情异步 chunk，避免首页首屏携带全量正文与 gray-matter/Buffer 解析器。
 */
export function buildPostsArtifacts(sources = readPostSources()) {
  const index = []
  const bodies = {}

  sources.forEach((source, coverIndex) => {
    const number = source.slug
    const data = source.data || {}
    const title = String(data.title || '未命名文章')
    const date = data.date ? new Date(data.date) : new Date()
    const body = String(source.content || '').trim()
    const description =
      data.description ||
      body.split('\n').find((line) => line.trim() && !line.trim().startsWith('<')) ||
      ''

    bodies[number] = body
    index.push({
      id: number,
      number,
      title,
      description,
      // 首页摘要在构建期直接预渲染为 HTML，让 Home.vue 彻底脱离客户端 markdown-it。
      descriptionHtml: description ? summaryMd.render(description) : '',
      cover: {
        title: data.coverTitle || '',
        src: data.cover || coverFallback(number),
        fallback: coverFallback(number),
        key: number,
        index: coverIndex,
      },
      created_at: dateFmt.format(date),
      updated_at: formatUpdatedDate(data.updated, source.matter),
      createdRaw: parseTime(date, '{y}-{m}-{d}'),
      wordCount: countPostWords(body),
      labels: (data.tags || []).map((name, idx) => ({ id: `${number}-${idx}`, name })),
      milestone: data.category ? { title: data.category } : null,
    })
  })

  // 与原 Aurora 保持一致：按发布日期倒序排列。
  index.sort((a, b) => (a.createdRaw < b.createdRaw ? 1 : -1))
  return { index, bodies }
}

/**
 * VitePress 构建/开发插件：向客户端注入 virtual:posts-index 与 virtual:post-bodies。
 * 开发时监听 docs/posts/*.md 变更自动失效刷新，保持本地写作热更新体验。
 */
export function postsPlugin() {
  const indexId = 'virtual:posts-index'
  const bodiesId = 'virtual:post-bodies'
  const resolvedIndexId = `\0${indexId}`
  const resolvedBodiesId = `\0${bodiesId}`
  let cached = null

  const getArtifacts = () => {
    if (!cached) cached = buildPostsArtifacts()
    return cached
  }

  return {
    name: 'huaixu-posts-data',
    buildStart() {
      cached = null
    },
    resolveId(id) {
      if (id === indexId) return resolvedIndexId
      if (id === bodiesId) return resolvedBodiesId
    },
    load(id) {
      if (id === resolvedIndexId) return `export default ${JSON.stringify(getArtifacts().index)}`
      if (id === resolvedBodiesId) return `export default ${JSON.stringify(getArtifacts().bodies)}`
    },
    handleHotUpdate(ctx) {
      if (ctx.file.replace(/\\/g, '/').includes('/docs/posts/') && ctx.file.endsWith('.md')) {
        cached = null
        const mods = [resolvedIndexId, resolvedBodiesId]
          .map((id) => ctx.server.moduleGraph.getModuleById(id))
          .filter(Boolean)
        return mods
      }
    },
  }
}
