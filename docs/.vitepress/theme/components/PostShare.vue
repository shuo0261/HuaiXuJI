<template>
  <div class="post-actions">
    <button
      type="button"
      class="post-share-trigger cursor"
      aria-haspopup="dialog"
      :aria-expanded="open"
      @click="openModal"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.6 13.5 6.8 4m0-11-6.8 4" />
      </svg>
      <span>分享文章</span>
    </button>
  </div>

  <Teleport to="body">
    <div
      v-if="open"
      class="share-modal"
      role="dialog"
      aria-modal="true"
      aria-label="分享文章"
      @click.self="closeModal"
    >
      <div class="share-dialog">
        <div class="share-header">
          <h2>分享文章</h2>
          <button type="button" class="share-close cursor" aria-label="关闭分享窗口" @click="closeModal">
            <i class="icon icon-cancel-outline" aria-hidden="true"></i>
          </button>
        </div>

        <div class="share-preview">
          <img
            v-if="previewUrl"
            :src="previewUrl"
            :alt="`${post.title} 分享卡片预览`"
            class="share-preview-img"
          />
          <p v-else class="share-loading" role="status">
            {{ generating ? '正在生成分享卡片…' : '分享卡片生成失败，您仍可复制下方文章链接。' }}
          </p>
        </div>

        <div class="share-url-row">
          <input
            type="text"
            class="share-url-input"
            :value="shareUrl"
            readonly
            aria-label="文章分享链接"
            @focus="$event.target.select()"
          />
          <button type="button" class="share-btn cursor" @click="copyLink">复制链接</button>
        </div>

        <div class="share-actions">
          <button
            type="button"
            class="share-btn primary cursor"
            :disabled="!previewUrl"
            @click="downloadImage"
          >
            下载图片
          </button>
          <button
            type="button"
            class="share-btn cursor"
            :disabled="!imageBlob"
            @click="copyImage"
          >
            复制图片
          </button>
        </div>

        <p v-if="statusMessage" class="share-status" role="status" aria-live="polite">
          {{ statusMessage }}
        </p>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
/**
 * PostShare：文章页轻量分享组件，挂载于 Post.vue 文末操作区。
 * 使用纯前端 Canvas 2D 生成米白纸纹风格分享卡片（无重型截图库依赖），
 * 支持预览、下载 PNG、复制图片（含降级提示）及按 site.js / 当前域名解析复制文章链接。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import config from '../config.js'
import { extractShareOriginLabel, isSameOriginAsset, resolveShareUrl, wrapTextLines } from '../post-share.js'

const props = defineProps({
  post: {
    type: Object,
    required: true,
  },
})

const open = ref(false)
const generating = ref(false)
const previewUrl = ref('')
const imageBlob = ref(null)
const statusMessage = ref('')
let savedBodyOverflow = ''
let renderSerial = 0

const shareUrl = computed(() => resolveShareUrl({
  slug: props.post?.number,
  siteUrl: config.siteUrl,
  currentOrigin: typeof window !== 'undefined' ? window.location.origin : '',
}))

function revokePreview() {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  }
  imageBlob.value = null
}

function handleKeydown(event) {
  if (event.key === 'Escape') closeModal()
}

function setScrollLock(locked) {
  if (typeof document === 'undefined') return
  if (locked) {
    savedBodyOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeydown)
  } else {
    document.body.style.overflow = savedBodyOverflow
    window.removeEventListener('keydown', handleKeydown)
  }
}

function openModal() {
  statusMessage.value = ''
  open.value = true
  setScrollLock(true)
  generateShareImage()
}

function closeModal() {
  if (!open.value) return
  open.value = false
  setScrollLock(false)
}

watch(() => props.post?.number, () => {
  closeModal()
  revokePreview()
})

onBeforeUnmount(() => {
  if (open.value) setScrollLock(false)
  revokePreview()
})

/**
 * 安全加载封面图：同源路径直接加载，外部链接显式启用 crossOrigin="anonymous" 并设置超时，
 * 任何加载失败或跨域限制均返回 null，由调用方安全降级到本地封面或纯纸纹版式，避免污染画布。
 */
function loadImageSafely(src, timeoutMs = 3500) {
  return new Promise((resolve) => {
    if (!src || typeof Image === 'undefined') return resolve(null)
    const img = new Image()
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    if (!isSameOriginAsset(src, window.location.origin)) {
      img.crossOrigin = 'anonymous'
    }
    img.decoding = 'async'
    img.onload = () => finish(img.naturalWidth > 0 ? img : null)
    img.onerror = () => finish(null)
    img.src = src
  })
}

/** 绘制圆角矩形路径。 */
function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

/** 按 cover 模式将图片居中裁切绘制到圆角矩形区域内。 */
function drawCoverImage(ctx, img, x, y, w, h, radius) {
  const imgRatio = img.naturalWidth / img.naturalHeight
  const boxRatio = w / h
  let sx = 0
  let sy = 0
  let sw = img.naturalWidth
  let sh = img.naturalHeight
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio
    sx = (img.naturalWidth - sw) / 2
  } else {
    sh = img.naturalWidth / boxRatio
    sy = (img.naturalHeight - sh) / 2
  }
  ctx.save()
  roundRectPath(ctx, x, y, w, h, radius)
  ctx.clip()
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
  ctx.restore()
}

/** 生成纸纹温暖风格分享卡片（1200×760 PNG）；遇外链封面跨域或失败时自动回退本地封面或纯文字版式。 */
async function generateShareImage() {
  if (typeof document === 'undefined' || !props.post) return
  const taskId = ++renderSerial
  generating.value = true
  revokePreview()

  // 等待站点字体短暂就绪（超时不阻塞），尽量与页面字体保持一致。
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 600))])
  }
  if (taskId !== renderSerial) return

  const primarySrc = props.post.cover?.src
    ? (props.post.cover.src.startsWith('/') && !props.post.cover.src.startsWith('//')
      ? withBase(props.post.cover.src)
      : props.post.cover.src)
    : ''
  const fallbackSrc = props.post.cover?.fallback ? withBase(props.post.cover.fallback) : ''

  let coverImg = primarySrc ? await loadImageSafely(primarySrc) : null
  if (!coverImg && fallbackSrc && fallbackSrc !== primarySrc) {
    coverImg = await loadImageSafely(fallbackSrc)
  }
  if (taskId !== renderSerial) return

  const renderCard = (imgToDraw) => {
    const width = 1200
    const height = imgToDraw ? 760 : 620
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')

    // 1. 米白纸底与轻斜纸纹
    ctx.fillStyle = '#faf8f1'
    ctx.fillRect(0, 0, width, height)
    ctx.strokeStyle = 'rgba(93, 83, 72, 0.032)'
    ctx.lineWidth = 1
    for (let x = -height; x < width + height; x += 22) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + height * 0.45, height)
      ctx.stroke()
    }

    // 2. 卡片内框与顶部珊瑚强调线
    roundRectPath(ctx, 36, 36, width - 72, height - 72, 18)
    ctx.fillStyle = 'rgba(255, 253, 248, 0.92)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(93, 83, 72, 0.16)'
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.fillStyle = '#b04c42'
    roundRectPath(ctx, 72, 70, 56, 6, 3)
    ctx.fill()

    const fontStack = "'Maple Mono NF CN', 'Microsoft YaHei', sans-serif"

    // 3. 站点品牌头
    ctx.fillStyle = '#b04c42'
    ctx.font = `700 28px ${fontStack}`
    ctx.fillText(config.title || '槐序霁', 72, 118)
    ctx.fillStyle = '#646b76'
    ctx.font = `400 20px ${fontStack}`
    ctx.fillText(config.subtitle || '槐序初霁 花落满径', 184, 117)

    let cursorY = 148
    if (imgToDraw) {
      drawCoverImage(ctx, imgToDraw, 72, cursorY, width - 144, 290, 12)
      roundRectPath(ctx, 72, cursorY, width - 144, 290, 12)
      ctx.strokeStyle = 'rgba(93, 83, 72, 0.12)'
      ctx.lineWidth = 1.5
      ctx.stroke()
      cursorY += 340
    } else {
      cursorY += 36
    }

    // 4. 文章标题（最多两行自动折行）
    ctx.fillStyle = '#35404e'
    ctx.font = `700 40px ${fontStack}`
    const titleLines = wrapTextLines(props.post.title, width - 144, (s) => ctx.measureText(s).width, 2)
    for (const line of titleLines) {
      ctx.fillText(line, 72, cursorY)
      cursorY += 54
    }

    // 5. 文章摘要（最多两行自动折行）
    const summaryText = String(props.post.description || '').replace(/[#>*`[\]()]/g, '').trim()
    if (summaryText) {
      cursorY += 8
      ctx.fillStyle = '#5b626c'
      ctx.font = `400 24px ${fontStack}`
      const summaryLines = wrapTextLines(summaryText, width - 144, (s) => ctx.measureText(s).width, 2)
      for (const line of summaryLines) {
        ctx.fillText(line, 72, cursorY)
        cursorY += 38
      }
    }

    // 6. 底部分隔线与元信息（分类、日期、域名）
    const footerY = height - 82
    ctx.strokeStyle = 'rgba(93, 83, 72, 0.14)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(72, footerY - 34)
    ctx.lineTo(width - 72, footerY - 34)
    ctx.stroke()

    const categoryText = props.post.milestone?.title || '随笔'
    const metaLeft = `${categoryText}  ·  ${props.post.created_at || ''}`
    ctx.fillStyle = '#646b76'
    ctx.font = `400 21px ${fontStack}`
    ctx.fillText(metaLeft, 72, footerY)

    const hostLabel = extractShareOriginLabel(shareUrl.value)
    if (hostLabel) {
      ctx.fillStyle = '#a8453d'
      ctx.font = `600 22px ${fontStack}`
      const hostWidth = ctx.measureText(hostLabel).width
      ctx.fillText(hostLabel, width - 72 - hostWidth, footerY)
    }

    return canvas
  }

  const exportCanvasToBlob = (canvas) => new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob || null), 'image/png')
    } catch {
      // 若浏览器判定外部资源污染画布，捕获 SecurityError 以便外层回退纯文字版式。
      resolve(null)
    }
  })

  let blob = await exportCanvasToBlob(renderCard(coverImg))
  if (!blob && coverImg) {
    // 封面引发画布污染时自动降级为纯纸纹文字卡片，确保始终可下载/复制。
    blob = await exportCanvasToBlob(renderCard(null))
  }

  if (taskId !== renderSerial) return
  generating.value = false
  if (blob) {
    imageBlob.value = blob
    previewUrl.value = URL.createObjectURL(blob)
  }
}

async function copyLink() {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl.value)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = shareUrl.value
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      const ok = document.execCommand('copy')
      textarea.remove()
      if (!ok) throw new Error('copy failed')
    }
    statusMessage.value = '已复制文章链接'
  } catch {
    statusMessage.value = '复制链接失败，请手动选中上方地址复制。'
  }
}

function downloadImage() {
  if (!previewUrl.value) return
  const link = document.createElement('a')
  link.href = previewUrl.value
  link.download = `huaixuji-${props.post.number || 'share'}.png`
  document.body.appendChild(link)
  link.click()
  link.remove()
  statusMessage.value = '已开始下载分享图片'
}

async function copyImage() {
  if (!imageBlob.value) return
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
    statusMessage.value = '当前浏览器不支持直接复制图片，请点击下载或长按图片保存。'
    return
  }
  try {
    // 直接传入已就绪的 Blob，避免异步中断导致 Safari 等浏览器拒绝剪贴板写入。
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': imageBlob.value })])
    statusMessage.value = '已复制分享图片到剪贴板'
  } catch {
    statusMessage.value = '当前环境无法直接复制图片，请点击下载或长按图片保存。'
  }
}
</script>

<style scoped>
.post-actions {
  display: flex;
  justify-content: flex-end;
  padding: 0 24px 16px;
}
.post-share-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 16px;
  border: 1px solid var(--surface-border);
  border-radius: var(--card-radius);
  background: var(--bg-white-dim);
  color: var(--link-color);
  font-size: var(--font-size-base);
  box-shadow: var(--card-shadow-light);
  transition: background-color 140ms ease-out;
}
.post-share-trigger:hover {
  background: var(--accent-soft);
}
@media (max-width: 767px) {
  /* 与文章正文/上下篇导航共用 32px 左避让通道，避免与返回按钮重叠。 */
  .post-actions {
    padding: 0 14px 14px 32px;
  }
}

.share-modal {
  position: fixed;
  inset: 0;
  z-index: var(--zindex-4);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  height: 100vh;
  height: 100dvh;
  background: rgba(45, 38, 34, 0.42);
  backdrop-filter: blur(2px);
}
.share-dialog {
  width: min(520px, 100%);
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  padding: 18px 20px 20px;
  border: 1px solid var(--surface-border);
  border-radius: 12px;
  background: var(--paper-color);
  box-shadow: var(--card-shadow-hover);
  color: var(--text-color);
}
.share-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.share-header h2 {
  margin: 0;
  font-size: var(--font-size-larger);
  font-weight: var(--font-weight-normal);
  color: var(--heading-color);
}
.share-close {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-right: -8px;
  border-radius: 50%;
  background: transparent;
  color: var(--text-muted);
  font-size: 20px;
}
.share-close:hover {
  background: var(--accent-soft);
  color: var(--link-color);
}
.share-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 180px;
  margin-bottom: 14px;
  border: 1px solid var(--surface-border);
  border-radius: var(--card-radius);
  background: var(--surface-reading);
  overflow: hidden;
}
.share-preview-img {
  display: block;
  width: 100%;
  height: auto;
}
.share-loading {
  padding: 24px 16px;
  color: var(--text-muted);
  text-align: center;
  font-size: var(--font-size-small);
}
.share-url-row {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.share-url-input {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--surface-border);
  border-radius: var(--card-radius);
  background: var(--surface-reading);
  color: var(--text-color);
  font-size: var(--font-size-small);
}
.share-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.share-btn {
  flex: 1 1 140px;
  min-height: 44px;
  padding: 8px 16px;
  border: 1px solid var(--surface-border);
  border-radius: var(--card-radius);
  background: var(--surface-reading);
  color: var(--link-color);
  font-size: var(--font-size-base);
  transition: background-color 140ms ease-out;
}
.share-url-row .share-btn {
  flex: none;
}
.share-btn.primary {
  border-color: var(--link-color);
  background: var(--link-color);
  color: white;
}
.share-btn:hover:not(:disabled) {
  background: var(--accent-soft);
}
.share-btn.primary:hover:not(:disabled) {
  background: var(--purple-dim);
}
.share-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed !important;
}
.share-status {
  margin: 12px 0 0;
  color: var(--link-color);
  font-size: var(--font-size-small);
  line-height: 1.6;
}

@media (max-width: 767px) {
  .share-dialog {
    padding: 16px;
  }
  .share-url-row {
    flex-direction: column;
  }
  .share-url-row .share-btn {
    width: 100%;
  }
}
</style>
