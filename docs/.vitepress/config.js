import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'
import { backgroundImagesPlugin } from './background-images.js'
import { postsPlugin } from './posts-plugin.js'
import { sidebarPoemsPlugin } from './sidebar-poems.js'
import site, { getSiteUrl } from './site.js'
import { transformPageData, writeRobots } from './seo.js'
import { writeRss } from './rss.js'
import theme from './theme/config.js'
import { validateArtalk } from './artalk-config.js'

validateArtalk(theme.artalkConfig)

const siteUrl = getSiteUrl()
if (!siteUrl) console.warn('[SEO] 正式域名未配置：暂不生成 canonical、og:url、sitemap 及 robots 的 Sitemap 地址。')

/**
 * 从首屏字体样式表中提取常规字重（400）的拉丁与高频核心汉字分包精确 URL（含 ?v= 哈希），
 * 在 HTML <head> 中注入 <link rel="preload" as="font">，消除“先下主 CSS 再发现字体”的瀑布延迟；
 * 与 CSS 中 @font-face 的 src 保持字节级一致，避免浏览器重复下载。
 */
function readCoreFontPreloadLinks() {
  try {
    const cssPath = fileURLToPath(new URL('./theme/assets/maple-mono-nf-cn.css', import.meta.url))
    const css = fs.readFileSync(cssPath, 'utf8')
    const targets = [
      /\/fonts\/maple-mono-nf-cn\/MapleMono-NF-CN-Regular-latin-symbols\.woff2(?:\?v=[0-9a-f]+)?/,
      /\/fonts\/maple-mono-nf-cn\/MapleMono-NF-CN-Regular-cjk-common-core\.woff2(?:\?v=[0-9a-f]+)?/,
    ]
    const links = []
    for (const pattern of targets) {
      const hit = css.match(pattern)
      if (hit) {
        links.push(['link', { rel: 'preload', href: hit[0], as: 'font', type: 'font/woff2', crossorigin: '' }])
      }
    }
    return links
  } catch {
    return []
  }
}

const coreFontPreloads = readCoreFontPreloadLinks()

/**
 * VitePress 站点配置；原生页面数据输出 title/description，SEO 构建钩子补齐 OG 与正式地址。
 * robots 的规则来自 public/robots.txt，Sitemap 地址在构建结束时按 site.js 生成。
 */
export default defineConfig({
  lang: 'zh-Hans',
  title: site.title,
  description: site.description,

  // 数据源文章和写作维护文档仅供读取，不生成站点页面；避免自定义 Layout 将维护文档回退显示为首页。
  srcExclude: ['**/posts/*.md', '写作规范.md', '文章模板.md'],

  ignoreDeadLinks: true,

  head: [
    // SEO meta
    ['meta', { name: 'author', content: site.title }],
    ['meta', { name: 'keywords', content: 'Code, ACG, Aurora, 槐序霁, VitePress' }],
    ['meta', { name: 'robots', content: 'index,follow' }],
    ['meta', { name: 'referrer', content: 'no-referrer' }],
    // Favicon
    ['link', { rel: 'apple-touch-icon', sizes: '180x180', href: '/assets/apple-touch-icon.png' }],
    // 浏览器标签沿用标题区的原创槐花印记，触屏图标及封面兜底仍各自独立。
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/assets/huai-mark.svg' }],
    // 提前并行拉取常规字重拉丁与高频核心汉字分包，消除等待主 CSS 解析后的首屏字体延迟。
    ...coreFontPreloads,
    // 提供标准 RSS 自动发现入口；正式域名填写后与 feed.xml 同步使用绝对地址。
    ['link', { rel: 'alternate', type: 'application/rss+xml', title: site.title, href: siteUrl ? `${siteUrl}/feed.xml` : '/feed.xml' }],
  ],

  // 未确认域名时不产出虚假的站点地图；填好 site.url 后与 canonical/robots 一并启用。
  sitemap: siteUrl ? { hostname: siteUrl } : undefined,
  transformPageData,
  buildEnd(siteConfig) {
    writeRobots(siteConfig)
    writeRss(siteConfig)
  },

  // 关闭 VitePress 默认链接预取：本站正文不依赖空壳 post_*.lean.js，避免首页弱网下并发预取排队。
  router: {
    prefetchLinks: false,
  },

  markdown: {
    // Aurora 自带代码高亮配色，由主题 custom.css 提供
    theme: 'github-dark'
  },

  vite: {
    // 文章索引与正文、背景清单及侧栏诗句清单均通过构建期虚拟模块注入，避免客户端额外请求与解析。
    plugins: [backgroundImagesPlugin(), postsPlugin(), sidebarPoemsPlugin()],
  }
})
