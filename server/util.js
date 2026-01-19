import fs from 'fs/promises'
import path from 'path'

export async function pathExists(p) {
  try {
    await fs.access(p)
    return true
  } catch {
    return false
  }
}

export function isPlainObject(x) {
  return Boolean(x) && typeof x === 'object' && !Array.isArray(x)
}

export function assertNoPathTraversal(relPath) {
  const normalized = relPath.replace(/\\/g, '/')
  if (normalized.includes('..')) {
    throw new Error('INVALID_PATH: traversal is not allowed')
  }
  if (normalized.startsWith('/') || normalized.startsWith('~')) {
    throw new Error('INVALID_PATH: absolute paths are not allowed')
  }
}

export function ensureLocalFilename(filename) {
  if (!filename || typeof filename !== 'string') throw new Error('INVALID_FILENAME')
  if (filename.includes('/') || filename.includes('\\')) throw new Error('INVALID_FILENAME')
  if (!filename.endsWith('.preset.json')) throw new Error('INVALID_FILENAME: must end with .preset.json')
  return filename
}

export async function ensureDir(p, { dryRun }) {
  if (dryRun) return
  await fs.mkdir(p, { recursive: true })
}

export async function writeFileAtomic(filePath, content, { dryRun }) {
  const dir = path.dirname(filePath)
  await ensureDir(dir, { dryRun })

  if (dryRun) {
    return { plan: `writeFileAtomic ${filePath} (${content.length} bytes)` }
  }

  const tmp = filePath + `.tmp-${Date.now()}`
  await fs.writeFile(tmp, content, 'utf-8')
  await fs.rename(tmp, filePath)
  return { plan: null }
}

export function stableJsonStringify(obj) {
  return JSON.stringify(obj, null, 2) + '\n'
}

export function safeSlug(s) {
  const raw = String(s || '').trim().toLowerCase()
  const dashed = raw.replace(/\s+/g, '-')
  const cleaned = dashed.replace(/[^a-z0-9._-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '')
  return cleaned || 'preset'
}
