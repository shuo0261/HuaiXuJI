import { generateOg } from '../docs/.vitepress/og.js'
import { validatePosts } from '../docs/.vitepress/post-validator.js'
import theme from '../docs/.vitepress/theme/config.js'
import { validateArtalk } from '../docs/.vitepress/artalk-config.js'

// npm docs:build 先校验文章 frontmatter 与本地资源、检查公开配置、生成 OG，再交给 VitePress 构建。
try {
  const { count } = validatePosts()
  console.log(`[文章校验] 已通过 ${count} 篇文章检查`)
  validateArtalk(theme.artalkConfig)
  await generateOg()
} catch (error) {
  console.error('[构建准备失败]', error)
  process.exitCode = 1
}
