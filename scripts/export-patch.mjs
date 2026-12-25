/**
 * 静态站点增量发布补丁包导出脚本（适用于 IIS / 手动拖拽覆盖等无 rsync 场景）。
 *
 * 谁调用这里：
 * - 执行 npm run docs:build 后，按需调用：
 *   - npm run docs:patch          ：按 SHA-256 对比上次发布清单，只把新增或内容变化的文件导出到 dist-patch/
 *   - npm run docs:patch:baseline ：把当前 dist/ 记为已部署基线（不导出文件，适合服务器已有完整包时首次建档）
 *   - npm run docs:patch:full     ：强制导出完整包到 dist-patch/ 并重置基线（适合首次部署或重装站点）
 *
 * 为什么按内容哈希而非文件修改时间判断：
 * - VitePress 每次 docs:build 都会重建 dist/ 并刷新全部文件时间戳，但字体、立绘、未改动的图片与页面内容完全一致；
 * - 按 SHA-256 对比可跳过 90%+ 未变更静态资源，实现“首次全量、后续增量”的发布体验。
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const DEFAULT_DIST_DIR = path.join(rootDir, 'docs/.vitepress/dist')
const DEFAULT_PATCH_DIR = path.join(rootDir, 'dist-patch')
const DEFAULT_MANIFEST_PATH = path.join(rootDir, '.deploy-manifest.json')
const DEFAULT_PREV_MANIFEST_PATH = path.join(rootDir, '.deploy-manifest.prev.json')

/** 递归扫描目录，返回 { "相对路径(/)": { hash, size } } 映射。 */
export function collectDistManifest(distDir) {
  const files = {}
  function walk(currentDir, prefix = '') {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name)
      const relPath = prefix ? `${prefix}/${entry.name}` : entry.name
      if (entry.isDirectory()) {
        walk(fullPath, relPath)
      } else if (entry.isFile()) {
        const content = fs.readFileSync(fullPath)
        const hash = crypto.createHash('sha256').update(content).digest('hex')
        files[relPath] = { hash, size: content.length }
      }
    }
  }
  walk(distDir)
  return files
}

/** 对比前后两份文件哈希清单，拆分新增、修改、未变与待删除项。 */
export function diffManifests(previousFiles = {}, currentFiles = {}) {
  const added = []
  const modified = []
  const unchanged = []
  const removed = []

  for (const [relPath, meta] of Object.entries(currentFiles)) {
    const prev = previousFiles[relPath]
    if (!prev) {
      added.push(relPath)
    } else if (prev.hash !== meta.hash) {
      modified.push(relPath)
    } else {
      unchanged.push(relPath)
    }
  }

  for (const relPath of Object.keys(previousFiles)) {
    if (!(relPath in currentFiles)) {
      removed.push(relPath)
    }
  }

  added.sort()
  modified.sort()
  unchanged.sort()
  removed.sort()
  return { added, modified, unchanged, removed }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * 为服务器生成可选的旧文件清理脚本（如旧哈希 JS/CSS）。
 * 仅删除相对站点根目录的明确文件，不会触碰 web.config 或外部路径。
 */
function buildCleanupScript(removedPaths) {
  const lines = [
    '# 可选：在站点根目录执行本脚本，以清理已被新构建替换的旧哈希文件（不会影响 web.config）',
    '# 用法：在服务器 PowerShell 中进入站点根目录后运行 .\\cleanup-removed.ps1',
    '$ErrorActionPreference = "SilentlyContinue"',
    '$files = @(',
    ...removedPaths.map((p) => `  '${p.replace(/'/g, "''")}'`),
    ')',
    'foreach ($f in $files) {',
    '  if (Test-Path -LiteralPath $f) {',
    '    Remove-Item -LiteralPath $f -Force',
    '    Write-Host "已删除旧文件: $f"',
    '  }',
    '}',
    '',
  ]
  return lines.join('\r\n')
}

function readJsonSafely(filePath) {
  if (!fs.existsSync(filePath)) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

function saveManifest(manifestPath, prevManifestPath, files) {
  if (fs.existsSync(manifestPath) && prevManifestPath) {
    fs.copyFileSync(manifestPath, prevManifestPath)
  }
  const payload = {
    updatedAt: new Date().toISOString(),
    fileCount: Object.keys(files).length,
    files,
  }
  fs.writeFileSync(manifestPath, JSON.stringify(payload, null, 2), 'utf8')
}

/**
 * 执行增量导出主流程（可由 CLI 直接运行，也可由单测传入临时目录调用）。
 */
export function runExportPatch({
  distDir = DEFAULT_DIST_DIR,
  patchDir = DEFAULT_PATCH_DIR,
  manifestPath = DEFAULT_MANIFEST_PATH,
  prevManifestPath = DEFAULT_PREV_MANIFEST_PATH,
  mode = 'patch',
} = {}) {
  if (!fs.existsSync(distDir)) {
    throw new Error(`未找到构建产物目录：${distDir}，请先执行 npm run docs:build`)
  }

  const currentFiles = collectDistManifest(distDir)

  if (mode === 'baseline') {
    saveManifest(manifestPath, prevManifestPath, currentFiles)
    return {
      mode: 'baseline',
      exported: [],
      unchanged: Object.keys(currentFiles),
      removed: [],
      exportedBytes: 0,
      skippedBytes: Object.values(currentFiles).reduce((sum, m) => sum + m.size, 0),
    }
  }

  const previous = mode === 'full' ? null : readJsonSafely(manifestPath)
  const previousFiles = previous?.files || {}
  const diff = diffManifests(previousFiles, currentFiles)
  const exported = [...diff.added, ...diff.modified]

  fs.rmSync(patchDir, { recursive: true, force: true })

  if (exported.length > 0 || diff.removed.length > 0) {
    fs.mkdirSync(patchDir, { recursive: true })
    for (const relPath of exported) {
      const src = path.join(distDir, relPath)
      const dest = path.join(patchDir, relPath)
      fs.mkdirSync(path.dirname(dest), { recursive: true })
      fs.copyFileSync(src, dest)
    }
    if (diff.removed.length > 0) {
      fs.writeFileSync(path.join(patchDir, 'cleanup-removed.ps1'), buildCleanupScript(diff.removed), 'utf8')
    }
  }

  saveManifest(manifestPath, prevManifestPath, currentFiles)

  const exportedBytes = exported.reduce((sum, p) => sum + currentFiles[p].size, 0)
  const skippedBytes = diff.unchanged.reduce((sum, p) => sum + currentFiles[p].size, 0)

  return {
    mode: previous ? mode : 'full-initial',
    exported,
    added: diff.added,
    modified: diff.modified,
    unchanged: diff.unchanged,
    removed: diff.removed,
    exportedBytes,
    skippedBytes,
  }
}

// 仅作为独立脚本运行时执行 CLI 输出，单测 import 时不触发副作用。
const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCliEntry) {
  const args = new Set(process.argv.slice(2))
  const mode = args.has('--baseline') ? 'baseline' : args.has('--full') ? 'full' : 'patch'
  const result = runExportPatch({ mode })

  if (result.mode === 'baseline') {
    console.log(`[增量发布] 已将当前 dist/（${result.unchanged.length} 个文件，${formatBytes(result.skippedBytes)}）记录为基线清单。`)
  } else if (result.exported.length === 0 && result.removed.length === 0) {
    console.log(`[增量发布] 所有 ${result.unchanged.length} 个文件内容均未变化，无需上传。`)
  } else {
    const label = result.mode === 'full-initial' ? '首次全量导出' : result.mode === 'full' ? '强制全量导出' : '增量补丁导出'
    console.log(`[增量发布] ${label}完成 → dist-patch/`)
    console.log(`  导出文件：${result.exported.length} 个（新增 ${result.added.length}，修改 ${result.modified.length}），共 ${formatBytes(result.exportedBytes)}`)
    console.log(`  跳过未变：${result.unchanged.length} 个，节省上传 ${formatBytes(result.skippedBytes)}`)
    if (result.removed.length > 0) {
      console.log(`  待清理旧文件：${result.removed.length} 个（已生成 dist-patch/cleanup-removed.ps1，可选在站点根目录运行）`)
    }
    console.log('  上传方式：将 dist-patch/ 内文件复制到服务器站点根目录覆盖即可（不覆盖服务器原有 web.config）。')
  }
}
