# HuaiXuJi · Warm-Paper Hand-Journal VitePress Blog Framework

A lightweight static blog framework built with [VitePress](https://vitepress.dev/) and Vue 3, inspired by [Aurora](https://github.com/chanshiyucx/aurora) and evolved in `v2.0` into a **warm-paper hand-journal visual style** with build-time Markdown parsing, mobile reading polish, and strict asset budgets. No backend database or heavy runtime dependencies required.

Repository: [example-owner/HuaiXuJI](https://github.com/example-owner/HuaiXuJI) ｜ Original inspiration: [chanshiyucx/aurora](https://github.com/chanshiyucx/aurora)

![VitePress](https://img.shields.io/badge/VitePress-1.6-646cff) ![Vue](https://img.shields.io/badge/Vue-3.5-42b883) ![CSS Budget](https://img.shields.io/badge/Main%20CSS-%3C180KB-b47b56) ![License](https://img.shields.io/badge/License-MIT-green)

> **Versions**: Both `v2.0` (`v2` branch) and `v1.0` (`main` branch) remain publicly accessible and downloadable in this repository. **`v2.0` is the current mainstream version and the primary focus of ongoing maintenance (recommended by default)**, while `v1.0` is discontinued and retained as a historical archive for browsing and download.

---

## Versions & Downloads

| Version | Branch | Status | Highlights | How to Get It |
| --- | --- | --- | --- | --- |
| **v2.0** | `v2` | **Mainstream (Recommended)** | Actively maintained primary branch; warm-paper hand-journal styling, long-article reading enhancements, tiered background portraits & mobile-only "Pure Portrait" immersive mode, standalone `sidebar-poems.txt` with rare-glyph preheating, mobile eyebrow/reading-time/topbar-search polish, `< 180 KB` main CSS budget, and 59 automated tests | `git clone -b v2 https://github.com/example-owner/HuaiXuJI.git` or download a `v2.0.x` Release / Tag archive |
| **v1.0** | `main` | Discontinued (Archived) | Historical Aurora-style baseline; no longer actively maintained, kept publicly available for reference and download | `git clone -b main https://github.com/example-owner/HuaiXuJI.git` or download a `v1.0.x` Release / Tag archive |

- **Direct ZIP download**: Download the mainstream `v2` branch by default (**Code → Download ZIP** or `v2.0.x` archives in **Releases / Tags**). To browse or download the archived `v1.0` release, switch to the `main` branch or pick `v1.0.x` under **Releases / Tags**.
- **Switch versions via Git**:

```bash
# Recommended: clone the mainstream v2.0 branch directly
git clone -b v2 https://github.com/example-owner/HuaiXuJI.git
cd HuaiXuJI

# Optional: inspect or download the archived historical v1.0 branch
git checkout main
```

---

## What's New in v2.0

- **Warm-Paper Hand-Journal Visual System**: Subtle paper texture, translucent layered cards, refined typography hierarchy, and a strictly enforced **`< 180 KB`** single main CSS bundle budget.
- **Long-Article Reading Enhancements**: Build-time word count & estimated reading time, top reading progress bar, auto-generated H2/H3 TOC with stable Chinese/Unicode anchors, lightweight built-in code syntax highlighting with one-click copy, image lightbox, and prev/next + related posts navigation.
- **Tiered Background Portraits & Mobile-Only "Pure Portrait" Mode**:
  - Supports background portraits placed under `docs/public/img/portraits/` with switchable visual presets;
  - Adds a mobile-only lazy-loaded immersive "Pure Portrait" gallery mode (hides article clutter, adapts cleanly to phone viewports, allows switching portraits and returning seamlessly) without inflating desktop first-load bundles.
- **Standalone Sidebar Poems & Rare-Character Font Preheating**:
  - Maintain sidebar poems/quotes in `docs/sidebar-poems.txt` (one entry per line, `#` comments, optional `|` split for two lines; ships with 1 clean default example);
  - Fixed-height typewriter rotation (layout-shift free, automatic compact sizing for long lines, honors `prefers-reduced-motion`) paired with split Maple Mono NF CN WOFF2 subsets and on-demand glyph preheating for rare CJK characters.
- **Mobile Hand-Journal Polish**:
  - Subtle mobile list eyebrow header and per-card estimated reading time;
  - Compact site-search shortcut icon next to the mobile header menu button;
  - Quick poem-switch, background-preset, and pure-portrait entries inside the mobile navigation drawer;
  - Responsive Markdown ordered/unordered/nested list hanging indentation and line-wrap spacing across all posts.
- **Batteries-Included Static Site Pipeline**:
  - Build-time Markdown compilation (`virtual:posts-index` / `virtual:posts-bodies`) with zero browser `gray-matter` / `Buffer` overhead;
  - Automatic Home, Archive, Category, Tag, client-side Search, RSS (`feed.xml`), Sitemap, OG cards, and custom `404.html`;
  - 59 built-in `node --test` checks covering data parsing, SEO, asset budgets, mobile UI, and font glyph coverage.

---

## Tech Stack

| Category | Technology |
| --- | --- |
| Framework | [VitePress](https://vitepress.dev/) 1.6 + Vue 3.5 (`<script setup>` Composition API) |
| Data & Build | Build-time Vite virtual modules (`posts-plugin.js`) + [gray-matter](https://github.com/jonschlinkert/gray-matter) + [markdown-it](https://github.com/markdown-it/markdown-it) |
| Styling | Native CSS custom properties (warm-paper palette & responsive breakpoints), single main CSS `< 180 KB` |
| Fonts & Icons | Self-hosted split Maple Mono NF CN WOFF2 subsets (core + idle-loaded extended + rare-glyph preheating); inline SVG `UiIcon.vue` for primary UI icons + local Fontello for decorative accents |
| State | Lightweight composable store (zero extra deps) |
| Comments | Built-in lazy-loaded [Artalk](https://artalk.js.org/) client with style isolation (disabled by default) |
| Testing | Built-in Node test runner (`node --test`) |

Removed legacy dependencies: Vuex, GitHub Issues API, LeanCloud, Gitalk, jQuery/backstretch, vue-progressbar, APlayer, Live2D waifu.

---

## Quick Start

> Requires Node.js `^18.0.0 || >=20.0.0` (Node 20 LTS recommended).

```bash
# 1. Install dependencies (from the repository root)
npm ci

# 2. Local development (hot reload for posts and sidebar-poems.txt)
npm run docs:dev        # opens http://localhost:5173

# 3. Production build (generates RSS/OG assets and builds to docs/.vitepress/dist)
npm run docs:build

# 4. Preview production build locally
npm run docs:preview

# 5. Run the full test suite (run after docs:build to validate dist & asset budgets)
npm test
```

---

## Project Structure

```text
.
├── docs/
│   ├── posts/                         # ★ Markdown posts directory
│   ├── sidebar-poems.txt              # ★ Standalone sidebar poems/quotes file (1 default sample)
│   ├── index.md                       # Home entry (rendered by the theme)
│   ├── archive.md / category.md / tag.md / search.md / friend.md / about.md
│   ├── post/
│   │   ├── [slug].md                  # Post detail dynamic route
│   │   └── [slug].paths.js            # Static route generator from docs/posts/
│   ├── public/                        # Static assets (favicon, robots.txt, images, img, fonts)
│   └── .vitepress/
│       ├── config.js                  # VitePress config (plugins, hooks, head)
│       ├── site.js                    # ★ Core site metadata (title, subtitle, canonical URL, description)
│       ├── posts-plugin.js            # Build-time Markdown, reading time & search index plugin
│       ├── sidebar-poems.js           # Sidebar poems loader & rare-glyph collector
│       └── theme/
│           ├── index.js               # Theme entry
│           ├── Layout.vue             # Global layout (Header / Views / Footer / Mobile backdrop)
│           ├── config.js              # ★ Theme config (friends, about, categories, Artalk, ICP)
│           ├── custom.css             # ★ Global warm-paper styles & responsive rules
│           ├── code-highlight.js      # Lightweight syntax highlighter
│           ├── components/            # Shared components (Header/Footer/Cover/MarkDown/ArtalkComment/MobilePortraitGallery…)
│           └── views/                 # Page views (Home/Post/Archive/Category/Tag/Search/Friend/About)
├── scripts/                           # Build pre-scripts (RSS/OG/backgrounds) & automated tests
├── README.md                          # Chinese documentation
├── README.en.md                       # English documentation
└── package.json
```

---

## Writing Posts & Managing Assets

Create Markdown files under `docs/posts/` using a **date-prefixed filename** (`YYYY-MM-DD-your-slug.md`). Frontmatter `date` controls sorting, and the slug after the date prefix defines the route (`/post/<slug>.html`).

### Frontmatter Reference

```yaml
---
title: Post title                      # required
date: 2026-01-10                       # required, publish date (display & sorting)
category: Frontend                     # optional, aggregated on the Category page
tags: [Vue, Notes]                     # optional, aggregated on the Tag page
cover: '/images/covers/example.webp'   # optional, local path or HTTPS URL
coverTitle: Caption                    # optional, small caption beside the title bar
description: Summary                   # optional, card summary (defaults to first paragraph)
hot: 99                                # optional, popularity counter (defaults to 1)
---
```

### Images & Backgrounds

- **Post covers**: Place files in `docs/public/images/covers/`. If `cover` is omitted, each post deterministically maps to a built-in local fallback SVG by slug.
- **Inline post images**: Place files in `docs/public/images/posts/` and reference them with root-relative paths (`![Alt](/images/posts/example.webp)`), or use external HTTPS URLs. Images automatically receive rounded corners, lazy loading, and lightbox zoom.
- **Backgrounds & portraits**: Put general backgrounds in `docs/public/img/`, or place your own authorized portrait images in `docs/public/img/portraits/` to enable tiered portrait backgrounds and the mobile "Pure Portrait" viewer (personal portrait packs are intentionally excluded from the framework repository).

---

## Customization

| What to Change | Where |
| --- | --- |
| Site title, subtitle, canonical URL, SEO description | `docs/.vitepress/site.js` (leave `url` empty until you have a production domain; filling it syncs canonical, OG, sitemap, and RSS) |
| Sidebar poems / quotes | `docs/sidebar-poems.txt` (one entry per line, `\|` for two lines, hot-reloads in dev) |
| Friend links, About page, categories, contact email, footer | `docs/.vitepress/theme/config.js` |
| Comments (Artalk) | `docs/.vitepress/theme/config.js` → `artalkConfig` (set `enable: true` with your own `server` and `site`) |
| Warm-paper palette & global styles | `docs/.vitepress/theme/custom.css` (keep total main CSS under the 180 KB budget) |
| Backgrounds & portrait gallery | `docs/public/img/` and `docs/public/img/portraits/` (JPG/PNG/WebP/AVIF) |
| Pages & components | `docs/.vitepress/theme/views/`, `docs/.vitepress/theme/components/` |

> Note: `docs/posts/*.md` are excluded via `srcExclude` in `docs/.vitepress/config.js` so they are processed only as data sources and rendered through `/post/<slug>.html`.

---

## Deployment

The production output in `docs/.vitepress/dist/` is pure static HTML/CSS/JS and works on GitHub Pages, Cloudflare Pages, Vercel, Netlify, Nginx, IIS, or Docker.

- **Custom 404**: Preserve HTTP `404` status for missing routes (for Nginx: `try_files $uri $uri.html $uri/ =404;` with `error_page 404 /404.html;`). Do not rewrite unknown routes to `index.html` with HTTP `200`.
- **Root path**: Custom routes and static asset links assume deployment at the domain or subdomain root (`/`).
- **Vercel / Netlify**: Build Command `npm run docs:build`, Output Directory `docs/.vitepress/dist`.

### GitHub Pages (GitHub Actions Example)

```yaml
name: Deploy
on:
  push:
    branches: [v2] # mainstream v2.0 branch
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

## Credits

- [Aurora](https://github.com/chanshiyucx/aurora) — original theme inspiration (chanshiyucx)
- [VitePress](https://vitepress.dev/) — static site framework
- [Maple Mono](https://github.com/subframe7536/maple-font) — self-hosted split font foundation

中文文档：[README.md](./README.md)
