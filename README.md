# 槐序霁 · 暖米手账风 VitePress 静态博客框架

基于 [VitePress](https://vitepress.dev/) 与 Vue 3 打造的静态博客框架，灵感源自 [Aurora / 蝉时雨](https://github.com/chanshiyucx/aurora)，并在 `v2.0` 进一步演进为**暖米宣纸手账视觉 + 轻量化静态架构**。数据源完全基于本地 Markdown，无后端数据库与重型运行时依赖，开箱即用，也支持按需扩展评论与背景立绘。

仓库地址：[example-owner/HuaiXuJI](https://github.com/example-owner/HuaiXuJI) ｜ 致敬原主题：[chanshiyucx/aurora](https://github.com/chanshiyucx/aurora)

![VitePress](https://img.shields.io/badge/VitePress-1.6-646cff) ![Vue](https://img.shields.io/badge/Vue-3.5-42b883) ![CSS Budget](https://img.shields.io/badge/Main%20CSS-%3C180KB-b47b56) ![License](https://img.shields.io/badge/License-MIT-green)

> **版本说明**：本仓库同时保留 `v2.0`（`v2` 分支）与 `v1.0`（`main` 分支）供公开查看与下载。其中 **`v2.0` 为当前主流版本与后续唯一重点维护分支（默认推荐使用与下载）**；`v1.0` 已停止功能迭代与日常维护，仅作历史版本归档保留。

---

## 版本与获取方式

| 版本 | 对应分支 | 状态 | 定位与特点 | 获取方式 |
| --- | --- | --- | --- | --- |
| **v2.0** | `v2` | **当前主流（默认推荐）** | 后续重点维护分支；包含暖米宣纸手账视觉、长文阅读增强、分档背景立绘与小屏“纯赏立绘”模式、独立诗句文件与生僻字按需预热、移动端手账细节、180 KB 主样式预算与全量自动化验证 | `git clone -b v2 https://github.com/example-owner/HuaiXuJI.git` 或在 Releases / Tag（`v2.0.x`）下载源码包 |
| **v1.0** | `main` | 已停更（归档保留） | 早期经典 Aurora 复刻历史版本，不再持续维护，保留分支供公开查阅与下载 | `git clone -b main https://github.com/example-owner/HuaiXuJI.git` 或在 Releases / Tag（`v1.0.x`）下载源码包 |

- **网页直下**：默认推荐直接获取 `v2` 分支（点击 **Code → Download ZIP** 或在 **Releases / Tags** 下载 `v2.0.x` 压缩包）；如需回顾或下载历史 `v1.0` 版本，可切换至 `main` 分支或在 Releases / Tags 下载 `v1.0.x`。
- **命令行切换版本**：

```bash
# 默认推荐：直接获取当前主流 v2.0 分支
git clone -b v2 https://github.com/example-owner/HuaiXuJI.git
cd HuaiXuJI

# 如需查看或下载已停更归档的 v1.0 历史版本
git checkout main
```

---

## v2.0 框架特性

- **暖米宣纸手账视觉**：宣纸底纹与半透明温润卡片层次，兼顾桌面三栏/侧栏观感与长文阅读舒适度，全站主样式体积严格控制在 **180 KB** 预算内。
- **长文阅读增强**：构建期自动统计字数与预计阅读时长；文章页内置顶部阅读进度条、二级/三级标题自动目录（稳定中文锚点）、轻量语法高亮与代码一键复制、图片灯箱缩放、上一篇/下一篇与相关文章推荐。
- **分档背景立绘与小屏“纯赏立绘”沉浸模式**：
  - 支持在 `docs/public/img/portraits/` 下维护背景立绘，并结合主题预设（清透/纸感/沉浸）自由切换；
  - 仅在手机/小屏端提供按需懒加载的“纯赏立绘”沉浸视图（隐藏文章列表干扰、完整适配屏幕、支持自由切换立绘与返回原页面），不影响桌面端首屏体积。
- **独立诗句文件与生僻字按需预热**：
  - 侧栏诗句统一在 `docs/sidebar-poems.txt` 中维护（每行一条，支持 `#` 注释与 `|` 两行拆分，默认保留 1 条示例诗句）；
  - 内置打字机轮换动画（防跳动固定槽位、长句自动紧凑字阶、尊重 `prefers-reduced-motion`），并结合 Maple Mono NF CN 分包字库对命中扩展字区的生僻字按需预热，避免打字闪烁或缺字。
- **移动端轻量化手账细节**：
  - 移动端首页提供克制的“手账拾录”眉批与单篇预计阅读时长；
  - 小屏顶栏菜单左侧集成站内搜索快捷图标按钮；
  - 移动端导航抽屉内置“诗签换句 / 纸背切换 / 纯赏立绘”快捷入口；
  - 统一优化移动端全站 Markdown 有序/无序及嵌套列表的悬挂缩进、折行行高与间距。
- **开箱即用的静态站点能力**：
  - 构建期解析 Markdown（`virtual:posts-index` / `virtual:posts-bodies`），零前端 `gray-matter` / `Buffer` 负担；
  - 自动聚合首页、归档、分类、标签、纯前端站内搜索、RSS（`feed.xml`）、Sitemap、OG 分享图与自定义 404；
  - 内置 59 项 Node 自动化测试覆盖数据解析、SEO、性能预算、移动端交互与字库覆盖检查。

---

## 技术栈

| 分类 | 技术实现 |
| --- | --- |
| 站点框架 | [VitePress](https://vitepress.dev/) 1.6 + Vue 3.5（`<script setup>` 组合式 API） |
| 数据与构建 | Vite 虚拟模块构建期解析本地 Markdown（`posts-plugin.js`）+ [gray-matter](https://github.com/jonschlinkert/gray-matter) + [markdown-it](https://github.com/markdown-it/markdown-it) |
| 样式与预算 | 原生 CSS 自定义属性（暖米手账色板与响应式断点），唯一主样式严控 `< 180 KB` |
| 字体与图标 | Maple Mono NF CN 本地 WOFF2 分包（核心首屏 + 空闲扩展 + 生僻字按需预热）；高频图标使用内联 SVG `UiIcon.vue`，少量装饰图标保留本地 Fontello |
| 状态管理 | 轻量化组合式 store（零额外依赖） |
| 评论系统 | 集成 [Artalk](https://artalk.js.org/) 客户端（按需懒加载与样式隔离，默认关闭） |
| 测试验证 | Node 原生 `node --test`（零额外测试框架依赖） |

已剥离的旧依赖：Vuex、GitHub Issues API、LeanCloud、Gitalk、jQuery/backstretch、vue-progressbar、APlayer、Live2D 看板娘。

---

## 快速开始

> Node.js 要求：`^18.0.0 || >=20.0.0`（推荐官方 LTS 20+）。

```bash
# 1. 安装依赖（在仓库根目录执行）
npm ci

# 2. 本地开发（支持文章与 sidebar-poems.txt 热更新）
npm run docs:dev        # 默认打开 http://localhost:5173

# 3. 生产构建（自动生成 RSS/OG 并构建静态站点到 docs/.vitepress/dist）
npm run docs:build

# 4. 本地预览生产构建产物
npm run docs:preview

# 5. 运行全量自动化测试（建议在 build 之后执行，包含构建产物与预算校验）
npm test
```

---

## 目录结构

```text
.
├── docs/
│   ├── posts/                         # ★ 文章目录（写博客主要看这里）
│   ├── sidebar-poems.txt              # ★ 侧栏诗句/语录独立维护文件（默认含 1 条示例）
│   ├── index.md                       # 首页入口（由主题 Layout 渲染）
│   ├── archive.md / category.md / tag.md / search.md / friend.md / about.md
│   ├── post/
│   │   ├── [slug].md                  # 文章详情页动态路由
│   │   └── [slug].paths.js            # 扫描 posts 目录生成静态路由
│   ├── public/                        # 静态资源（favicon、robots.txt、images、img、fonts）
│   └── .vitepress/
│       ├── config.js                  # VitePress 站点配置（构建钩子、插件与 head）
│       ├── site.js                    # ★ 站点基础元信息（标题、副标题、正式域名、描述）
│       ├── posts-plugin.js            # 构建期 Markdown / 摘要 / 阅读时长 / 搜索索引插件
│       ├── sidebar-poems.js           # 侧栏诗句读取与生僻字分析模块
│       └── theme/
│           ├── index.js               # 主题入口
│           ├── Layout.vue             # 全局布局（Header / 视图 / Footer / 移动端背景浮层）
│           ├── config.js              # ★ 主题配置（友链、关于页、分类、Artalk、备案等）
│           ├── custom.css             # ★ 全站暖米手账样式与响应式规则
│           ├── code-highlight.js      # 轻量代码块语法高亮
│           ├── components/            # 通用组件（Header/Footer/Cover/MarkDown/ArtalkComment/MobilePortraitGallery…）
│           └── views/                 # 页面视图（Home/Post/Archive/Category/Tag/Search/Friend/About）
├── scripts/                           # 构建预处理（RSS/OG/背景清单）与全量自动化测试
├── README.md                          # 中文说明文档
├── README.en.md                       # 英文说明文档
└── package.json
```

---

## 写作与图片管理

在 `docs/posts/` 下新建 Markdown 文件，**文件名必须以日期开头**（`YYYY-MM-DD-slug.md`）。Frontmatter 的 `date` 决定排序，去掉日期前缀后的 `slug` 决定访问地址（`/post/<slug>.html`）。可先参考 [文章模板](docs/文章模板.md)、[写作规范](docs/写作规范.md) 与站内示例文章 [Markdown 写作指南](docs/posts/2026-10-25-markdown-writing-guide.md)。

### Frontmatter 示例

```yaml
---
title: 文章标题 # 必填
date: 2026-01-10 # 必填，发布时间（用于展示与排序）
category: 前端 # 可选，分类页自动聚合
tags: [Vue, 笔记] # 可选，标签页自动聚合
cover: '/images/covers/example.webp' # 可选，支持本地路径或完整 HTTPS 地址
coverTitle: 封面副标 # 可选，标题条右侧副标
description: 摘要文字 # 可选，列表卡片摘要，省略时自动提取正文首段
hot: 99 # 可选，热度数值，默认 1
---
```

### 图片约定

- **文章封面**：放在 `docs/public/images/covers/`；省略 `cover` 时按 `slug` 稳定映射到少量本地默认占位图，加载失败自动回退。
- **正文插图**：推荐放在 `docs/public/images/posts/`，使用站点根相对路径 `![说明](/images/posts/example.webp)`（支持自动圆角、懒加载与点击灯箱缩放），也可使用外部 HTTPS 图床。
- **背景与立绘**：通用背景图可放在 `docs/public/img/`；如需启用分档背景立绘与小屏“纯赏立绘”模式，可将自备授权立绘放入 `docs/public/img/portraits/`（构建或启动时自动生成清单，默认不随框架仓库分发个人立绘图库）。

---

## 常见定制项

| 定制项 | 修改位置 |
| --- | --- |
| 站点标题、副标题、正式域名、SEO 描述 | `docs/.vitepress/site.js`（正式 `url` 留空时不输出绝对链接，填写后自动同步 canonical、OG、sitemap、RSS） |
| 侧栏诗句 / 语录 | `docs/sidebar-poems.txt`（每行一条，`\|` 拆分两行，支持热更新与生僻字自动预热） |
| 友链、关于页、分类封面、邮箱、备案号 | `docs/.vitepress/theme/config.js` |
| 评论系统（Artalk） | `docs/.vitepress/theme/config.js` → `artalkConfig`（将 `enable` 设为 `true` 并填入自建 `server` 与 `site` 即可自动懒加载） |
| 暖米色板与全局样式 | `docs/.vitepress/theme/custom.css`（注意保持主样式体积在 180 KB 预算内） |
| 背景图 / 立绘库 | `docs/public/img/` 与 `docs/public/img/portraits/`（支持 JPG/PNG/WebP/AVIF） |
| 页面与组件 | `docs/.vitepress/theme/views/`、`docs/.vitepress/theme/components/` |

> 注意：`docs/posts/*.md` 作为文章数据源已在 `docs/.vitepress/config.js` 中通过 `srcExclude` 排除，不会直接编译为裸页面，所有文章统一经 `/post/<slug>.html` 渲染。

---

## 部署说明

生产构建产物位于 `docs/.vitepress/dist/`，为纯静态文件，可部署到 GitHub Pages、Cloudflare Pages、Vercel、Netlify、Nginx、IIS 或 Docker。完整实操请参考站内文档 [IIS、Nginx 与 Docker 部署指南](docs/posts/2026-10-25-huaixuji-deployment-guide.md)。

- **自定义 404**：构建会生成 `404.html`，静态服务器请保留 HTTP `404` 状态码（如 Nginx 使用 `try_files $uri $uri.html $uri/ =404;` 与 `error_page 404 /404.html;`），切勿将未知路径重写为首页 `200`。
- **路径说明**：当前自定义路由、静态资源与 `site.js` 按站点根路径（`/`）设计，建议部署在独立域名或子域名根目录。
- **Vercel / Netlify**：Build Command 填 `npm run docs:build`，Output Directory 填 `docs/.vitepress/dist`。

### GitHub Pages（GitHub Actions 示例）

```yaml
name: Deploy
on:
  push:
    branches: [v2] # 当前主流维护分支（v2.0）
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: npm ci
      - run: npm run docs:build
      - uses: actions/upload-pages-artifact@v3
        with: { path: docs/.vitepress/dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
    steps:
      - uses: actions/deploy-pages@v4
```

---

## 致谢

- [Aurora / 蝉时雨](https://github.com/chanshiyucx/aurora) — 原版博客设计灵感与视觉参考
- [VitePress](https://vitepress.dev/) — 静态站点框架
- [Maple Mono](https://github.com/subframe7536/maple-font) — 本地分包字体方案基础

English documentation: [README.en.md](./README.en.md)
