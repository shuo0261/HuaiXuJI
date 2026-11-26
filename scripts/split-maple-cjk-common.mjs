/**
 * 离线拆分 Maple Mono NF CN 的 cjk-common.woff2（6763 常用汉字）为高频核心包 + 4 个其余常用字包。
 * 调用时机：仅在维护者调整字体分包时手动运行，不参与日常 npm run docs:build。
 * 设计目的：保留 GB2312 全部 6763 个常用字（一字不丢），将首屏下载体积从 ~1.62 MB 降至 ~330 KB。
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import subsetFont from 'subset-font'

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const FONT_DIR = path.join(ROOT, 'docs/public/fonts/maple-mono-nf-cn')
const CSS_FILE = path.join(ROOT, 'docs/.vitepress/theme/assets/maple-mono-nf-cn.css')
const POSTS_DIR = path.join(ROOT, 'docs/posts')
const THEME_DIR = path.join(ROOT, 'docs/.vitepress/theme')

const BEGIN = '/* 常用汉字分包开始：由 scripts/split-maple-cjk-common.mjs 离线生成。 */'
const END = '/* 常用汉字分包结束。 */'

// 现代汉语高频常用字基础集（约 1000 字），确保站点未来新增中文文章的高频字优先命中 core 包。
const HIGH_FREQ_SEED = `
的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经十三之进着等部度家电力里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比或但质气第向道命此变条只没结解问意建月公无系军很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改清己美再采转更单风切打白教速花带安场身车例真务具万每目至达走积示议声报斗完类八离华名确才科张信马节话米整空元况今集温传土许步群广石记需段研界拉林律叫且究观越织装影算低持音众书布复容儿须际商非验连断深难近矿千周委素技备半办青省列习响约支般史感劳便团往酸历市克何除消构府称太准精值号率族维划选标写存候毛亲快效斯院查江型眼王按格养易置派层片始却专状育厂京识适属圆包火住调满县局照参红细引听该铁价严
龙飞歌春秋冬夏风雪雨云山河湖海星空月星晨晚早夜明暗清静雅淡暖冷寒凉微轻重深浅高低远近左右前后上下内外间边旁角底顶背怀诗画词曲文笔墨纸砚书卷茶花叶树林木草竹松梅兰菊桃李樱柳槐序初霁落满径蝉鸣夏虫低语萤火流光岁月拾遗知己相逢凡心所向素履以往生如绚烂匆匆时光日常记录随笔游记杂谈笔记教程指南实践部署配置安装启动构建预览发布调试排查优化压缩缓存加速域名解析证书代理容器镜像服务端口进程日志权限备份迁移恢复源码仓库提交分支合并拉取推送脚本测试校验断言覆盖边界异常报错提示信息状态进度加载完成失败重试等待延迟超时轮询异步同步并发队列锁事件监听回调响应请求地址路径参数查询过滤排序分页分组归档分类标签搜索目录锚点滚动返回顶底导航菜单侧栏页脚卡片阴影圆角边框背景插画立绘水印透明度色彩配色主题亮暗模式字体图标矢量图形像素尺寸比例适配桌面平板手机窄屏宽屏触控键盘焦点无障碍语义规范模板写作排版标题段落列表引用表格链接图片代码高亮复制评论热度点赞分享生成保存下载上传导入导出读取写入删除新增修改替换更新维护简单直接清晰稳定可用体验细节氛围层次节奏呼吸留白
`.replace(/\s+/g, '')

/** 将 CSS unicode-range 字符串解析为排序后的码点数组。 */
function parseUnicodeRange(rangeText) {
  const codepoints = new Set()
  for (const part of rangeText.split(',')) {
    const token = part.trim()
    if (!token) continue
    const match = token.match(/^U\+([0-9A-Fa-f]+)(?:-([0-9A-Fa-f]+))?$/)
    if (!match) throw new Error(`无法解析 unicode-range 片段：${token}`)
    const start = parseInt(match[1], 16)
    const end = match[2] ? parseInt(match[2], 16) : start
    for (let cp = start; cp <= end; cp++) codepoints.add(cp)
  }
  return [...codepoints].sort((a, b) => a - b)
}

/** 将码点集合合并为紧凑的 CSS unicode-range 字符串。 */
function formatUnicodeRange(codepoints) {
  const sorted = [...codepoints].sort((a, b) => a - b)
  const ranges = []
  let start = null
  let prev = null
  for (const cp of sorted) {
    if (prev === null || cp !== prev + 1) {
      if (prev !== null) {
        ranges.push(start === prev ? `U+${start.toString(16).toUpperCase()}` : `U+${start.toString(16).toUpperCase()}-${prev.toString(16).toUpperCase()}`)
      }
      start = cp
    }
    prev = cp
  }
  if (prev !== null) {
    ranges.push(start === prev ? `U+${start.toString(16).toUpperCase()}` : `U+${start.toString(16).toUpperCase()}-${prev.toString(16).toUpperCase()}`)
  }
  return ranges.join(',')
}

/** 扫描当前文章与主题界面出现过的全部汉字，确保站内常规页面首屏命中单包 core。 */
function collectSiteHanCodepoints() {
  const set = new Set()
  const scanText = (text) => {
    for (const ch of text) {
      const cp = ch.codePointAt(0)
      if (cp >= 0x4e00 && cp <= 0x9fff) set.add(cp)
    }
  }
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(md|vue|js|ts|css)$/i.test(entry.name) && !entry.name.includes('maple-mono-nf-cn')) {
        scanText(fs.readFileSync(full, 'utf8'))
      }
    }
  }
  scanText(HIGH_FREQ_SEED)
  walk(POSTS_DIR)
  walk(THEME_DIR)
  return set
}

/** 将完整 6763 个常用汉字划分为 1 个高频核心包 + 4 个其余常用字包，严格校验互斥与全覆盖。 */
function buildGroups(allCommonCodepoints) {
  const allSet = new Set(allCommonCodepoints)
  const siteAndSeed = collectSiteHanCodepoints()
  const core = allCommonCodepoints.filter((cp) => siteAndSeed.has(cp))
  const coreSet = new Set(core)
  const rest = allCommonCodepoints.filter((cp) => !coreSet.has(cp))

  const restCount = 4
  const chunkSize = Math.ceil(rest.length / restCount)
  const groups = [['core', core]]
  for (let index = 0; index < restCount; index++) {
    groups.push([String(index + 2).padStart(2, '0'), rest.slice(index * chunkSize, (index + 1) * chunkSize)])
  }

  const union = new Set()
  let total = 0
  for (const [name, list] of groups) {
    if (!list.length) throw new Error(`分包 ${name} 为空`)
    total += list.length
    for (const cp of list) union.add(cp)
  }
  if (total !== allCommonCodepoints.length || union.size !== allSet.size) {
    throw new Error(`分包完整性校验失败：期望 ${allSet.size} 字，实际 total=${total}, union=${union.size}`)
  }
  return groups
}

/** 从现有 maple-mono-nf-cn.css 中提取 Regular cjk-common 的完整码点列表。 */
function readCommonCodepointsFromCss(cssText) {
  const match = cssText.match(
    /@font-face\s*\{[^}]*MapleMono-NF-CN-Regular-cjk-common\.woff2[^}]*unicode-range:\s*([^;]+);[^}]*\}/
  )
  if (!match) {
    throw new Error('未在 maple-mono-nf-cn.css 中找到原始 Regular-cjk-common 声明')
  }
  return parseUnicodeRange(match[1])
}

async function main() {
  const cssText = fs.readFileSync(CSS_FILE, 'utf8')
  const allCommon = readCommonCodepointsFromCss(cssText)
  const groups = buildGroups(allCommon)
  console.log(`[cjk-common] 原始总字数: ${allCommon.length}，拆分为 ${groups.length} 包：`)
  for (const [name, list] of groups) console.log(`  - ${name}: ${list.length} 字`)

  const faces = []
  const weights = [
    { style: 'Regular', weight: 400 },
    { style: 'Bold', weight: 700 },
  ]

  for (const { style, weight } of weights) {
    const srcPath = path.join(FONT_DIR, `MapleMono-NF-CN-${style}-cjk-common.woff2`)
    if (!fs.existsSync(srcPath)) throw new Error(`缺少源字体文件：${srcPath}`)
    const srcBuffer = fs.readFileSync(srcPath)

    for (const [groupName, codepoints] of groups) {
      const text = codepoints.map((cp) => String.fromCodePoint(cp)).join('')
      const outBuffer = await subsetFont(srcBuffer, text, { targetFormat: 'woff2' })
      const filename = `MapleMono-NF-CN-${style}-cjk-common-${groupName}.woff2`
      const outPath = path.join(FONT_DIR, filename)
      fs.writeFileSync(outPath, outBuffer)
      const version = crypto.createHash('sha256').update(outBuffer).digest('hex').slice(0, 12)
      faces.push(`@font-face {
  font-family: 'Maple Mono NF CN';
  font-style: normal;
  font-weight: ${weight};
  font-display: swap;
  src: url('/fonts/maple-mono-nf-cn/${filename}?v=${version}') format('woff2');
  unicode-range: ${formatUnicodeRange(codepoints)};
}`)
      console.log(`  写出 ${filename} (${codepoints.length} 字, ${(outBuffer.length / 1024).toFixed(1)} KB, v=${version})`)
    }
  }

  let updatedCss = cssText
  if (updatedCss.includes(BEGIN)) {
    updatedCss = updatedCss.replace(new RegExp(`${BEGIN.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'), '')
  }
  updatedCss = updatedCss.replace(/@font-face\s*\{[^}]*-cjk-common\.woff2[^}]*\}\s*/g, '')

  // 将常用汉字分包块插入扩展字库分包块之前，保持声明顺序清晰。
  const extMarker = '/* 扩展字库分包开始：'
  const block = `${BEGIN}\n${faces.join('\n')}\n${END}\n\n`
  if (updatedCss.includes(extMarker)) {
    updatedCss = updatedCss.replace(extMarker, `${block}${extMarker}`)
  } else {
    updatedCss = `${updatedCss.trimEnd()}\n\n${block}`
  }
  fs.writeFileSync(CSS_FILE, updatedCss, 'utf8')
  console.log(`[cjk-common] 已更新 CSS：${CSS_FILE}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
