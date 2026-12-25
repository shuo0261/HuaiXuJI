import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { collectDistManifest, diffManifests, runExportPatch } from './export-patch.mjs'

function writeFixture(root, relPath, content) {
  const full = path.join(root, relPath)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, content, 'utf8')
}

test('静态站点增量补丁脚本支持基线建档、按内容哈希仅导出变更文件、生成旧文件清理脚本与全量回退', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'huaixu-patch-'))
  const distDir = path.join(tmp, 'dist')
  const patchDir = path.join(tmp, 'dist-patch')
  const manifestPath = path.join(tmp, '.deploy-manifest.json')
  const prevManifestPath = path.join(tmp, '.deploy-manifest.prev.json')

  try {
    // 1) 初始构建产物并登记基线（模拟服务器已有完整包，不导出文件）
    writeFixture(distDir, 'index.html', '<h1>v1</h1>')
    writeFixture(distDir, 'fonts/maple.woff2', 'font-binary-unchanged')
    writeFixture(distDir, 'assets/chunks/theme.OLD.js', 'old-chunk')

    const base = runExportPatch({ distDir, patchDir, manifestPath, prevManifestPath, mode: 'baseline' })
    assert.equal(base.mode, 'baseline')
    assert.equal(base.unchanged.length, 3)
    assert.equal(fs.existsSync(patchDir), false)
    assert.equal(fs.existsSync(manifestPath), true)

    // 2) 模拟第二次构建：仅改动 index.html、替换旧哈希 chunk，字体内容不变（即使重写时间戳）
    writeFixture(distDir, 'index.html', '<h1>v2</h1>')
    writeFixture(distDir, 'fonts/maple.woff2', 'font-binary-unchanged')
    fs.unlinkSync(path.join(distDir, 'assets/chunks/theme.OLD.js'))
    writeFixture(distDir, 'assets/chunks/theme.NEW.js', 'new-chunk')

    const patch = runExportPatch({ distDir, patchDir, manifestPath, prevManifestPath, mode: 'patch' })
    assert.deepEqual(patch.added, ['assets/chunks/theme.NEW.js'])
    assert.deepEqual(patch.modified, ['index.html'])
    assert.deepEqual(patch.unchanged, ['fonts/maple.woff2'])
    assert.deepEqual(patch.removed, ['assets/chunks/theme.OLD.js'])

    // 验证 dist-patch/ 仅包含变更文件，跳过未变字体，并生成清理脚本
    assert.equal(fs.existsSync(path.join(patchDir, 'index.html')), true)
    assert.equal(fs.existsSync(path.join(patchDir, 'assets/chunks/theme.NEW.js')), true)
    assert.equal(fs.existsSync(path.join(patchDir, 'fonts/maple.woff2')), false)
    const cleanup = fs.readFileSync(path.join(patchDir, 'cleanup-removed.ps1'), 'utf8')
    assert.ok(cleanup.includes("'assets/chunks/theme.OLD.js'"))
    assert.equal(fs.existsSync(prevManifestPath), true)

    // 3) 再次执行无变化时清空 dist-patch/
    const noop = runExportPatch({ distDir, patchDir, manifestPath, prevManifestPath, mode: 'patch' })
    assert.equal(noop.exported.length, 0)
    assert.equal(noop.removed.length, 0)
    assert.equal(fs.existsSync(patchDir), false)

    // 4) 强制全量导出包含所有文件
    const full = runExportPatch({ distDir, patchDir, manifestPath, prevManifestPath, mode: 'full' })
    assert.equal(full.exported.length, 3)
    assert.equal(fs.existsSync(path.join(patchDir, 'fonts/maple.woff2')), true)

    // 5) 纯函数辅助校验
    const m = collectDistManifest(distDir)
    assert.equal(Object.keys(m).length, 3)
    assert.equal(diffManifests(m, m).unchanged.length, 3)
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
