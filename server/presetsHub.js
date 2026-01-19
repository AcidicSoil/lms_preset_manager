import fs from 'fs/promises'
import path from 'path'
import { spawn } from 'child_process'
import {
  assertNoPathTraversal,
  ensureDir,
  isPlainObject,
  safeSlug,
  stableJsonStringify,
  writeFileAtomic,
  pathExists
} from './util.js'

async function readJsonFile(p) {
  const raw = await fs.readFile(p, 'utf-8')
  return JSON.parse(raw)
}

async function findManifestDirs(root) {
  const out = []

  async function walk(dir) {
    let entries
    try {
      entries = await fs.readdir(dir, { withFileTypes: true })
    } catch {
      return
    }

    // fast path: if manifest.json exists in this dir
    const hasManifest = entries.some(e => e.isFile() && e.name === 'manifest.json')
    const hasPreset = entries.some(e => e.isFile() && e.name === 'preset.json')
    if (hasManifest && hasPreset) {
      out.push(dir)
      return
    }

    // else, descend
    for (const e of entries) {
      if (e.isDirectory()) {
        // Skip very deep or huge dirs? (kept simple)
        await walk(path.join(dir, e.name))
      }
    }
  }

  if (await pathExists(root)) {
    await walk(root)
  }

  out.sort((a, b) => a.localeCompare(b))
  return out
}

function relToHubRoot(hubRoot, absDir) {
  const rel = path.relative(hubRoot, absDir).split(path.sep).join('/')
  return rel
}

export async function listHubPresets(ctx) {
  const hubRoot = ctx.hubPresetsRoot
  const dirs = await findManifestDirs(hubRoot)

  const items = []
  for (const d of dirs) {
    const manifestPath = path.join(d, 'manifest.json')
    const presetPath = path.join(d, 'preset.json')
    let manifest = null
    let preset = null
    try { manifest = await readJsonFile(manifestPath) } catch {}
    try { preset = await readJsonFile(presetPath) } catch {}

    // Filter by manifest.type === 'preset' if present
    if (manifest?.type != null && manifest.type !== 'preset') continue

    items.push({
      relPath: relToHubRoot(hubRoot, d),
      owner: manifest?.owner || null,
      name: manifest?.name || null,
      revision: manifest?.revision ?? null,
      identifier: preset?.identifier || null,
      displayName: preset?.name || manifest?.name || relToHubRoot(hubRoot, d)
    })
  }

  // stable ordering by relPath
  items.sort((a, b) => a.relPath.localeCompare(b.relPath))
  return items
}

export async function getHubPreset(ctx, relPath) {
  const hubRoot = ctx.hubPresetsRoot
  if (!relPath) throw new Error('INVALID_RELPATH')

  const decoded = decodeURIComponent(relPath)
  assertNoPathTraversal(decoded)

  const absDir = path.join(hubRoot, decoded)
  const manifestPath = path.join(absDir, 'manifest.json')
  const presetPath = path.join(absDir, 'preset.json')

  try {
    const [manifest, preset] = await Promise.all([readJsonFile(manifestPath), readJsonFile(presetPath)])
    return { relPath: decoded, absDir, manifest, preset }
  } catch (err) {
    if (String(err?.code) === 'ENOENT') throw new Error('NOT_FOUND')
    throw err
  }
}

// Body: { relPath?: string, manifest: object, preset: object }
export async function createHubPreset(ctx, body, { dryRun }) {
  if (!isPlainObject(body)) throw new Error('INVALID_BODY')
  const manifest = body.manifest
  const preset = body.preset
  if (!isPlainObject(manifest)) throw new Error('INVALID_BODY: manifest must be an object')
  if (!isPlainObject(preset)) throw new Error('INVALID_BODY: preset must be an object')

  const hubRoot = ctx.hubPresetsRoot
  await ensureDir(hubRoot, { dryRun })

  let relPath = body.relPath
  if (relPath) {
    relPath = decodeURIComponent(String(relPath))
    assertNoPathTraversal(relPath)
  } else {
    const slug = safeSlug(manifest.name || preset.name || 'preset')
    relPath = `dirty-data/${slug}`
  }

  const absDir = path.join(hubRoot, relPath)
  const manifestPath = path.join(absDir, 'manifest.json')
  const presetPath = path.join(absDir, 'preset.json')

  const plans = []
  plans.push((await writeFileAtomic(manifestPath, stableJsonStringify(manifest), { dryRun })).plan)
  plans.push((await writeFileAtomic(presetPath, stableJsonStringify(preset), { dryRun })).plan)

  return { relPath, absDir, dryRun, plans: plans.filter(Boolean) }
}

// Body: { relPath: string, manifest?: object, preset?: object }
export async function updateHubPreset(ctx, body, { dryRun }) {
  if (!isPlainObject(body)) throw new Error('INVALID_BODY')
  const relPath = decodeURIComponent(String(body.relPath || ''))
  if (!relPath) throw new Error('INVALID_BODY: relPath required')
  assertNoPathTraversal(relPath)

  const hubRoot = ctx.hubPresetsRoot
  const absDir = path.join(hubRoot, relPath)
  const manifestPath = path.join(absDir, 'manifest.json')
  const presetPath = path.join(absDir, 'preset.json')

  // Ensure exists
  if (!(await pathExists(manifestPath)) || !(await pathExists(presetPath))) {
    throw new Error('NOT_FOUND')
  }

  const plans = []
  if (body.manifest != null) {
    if (!isPlainObject(body.manifest)) throw new Error('INVALID_BODY: manifest must be object')
    plans.push((await writeFileAtomic(manifestPath, stableJsonStringify(body.manifest), { dryRun })).plan)
  }
  if (body.preset != null) {
    if (!isPlainObject(body.preset)) throw new Error('INVALID_BODY: preset must be object')
    plans.push((await writeFileAtomic(presetPath, stableJsonStringify(body.preset), { dryRun })).plan)
  }

  return { relPath, absDir, dryRun, plans: plans.filter(Boolean) }
}

export async function deleteHubPreset(ctx, relPath, { dryRun }) {
  const hubRoot = ctx.hubPresetsRoot
  const decoded = decodeURIComponent(String(relPath || ''))
  if (!decoded) throw new Error('INVALID_RELPATH')
  assertNoPathTraversal(decoded)

  const absDir = path.join(hubRoot, decoded)

  if (dryRun) {
    return { dryRun: true, plan: `rm -rf ${absDir}` }
  }

  await fs.rm(absDir, { recursive: true, force: true })
  return { deleted: true, relPath: decoded }
}

// Body: { spec: string }
export async function pullHubPresetViaLms(ctx, body, { dryRun }) {
  if (!isPlainObject(body)) throw new Error('INVALID_BODY')
  const spec = String(body.spec || '').trim()
  if (!spec) throw new Error('INVALID_BODY: spec required')

  if (dryRun) {
    return { dryRun: true, plan: `lms get ${spec}` }
  }

  // Must have `lms` in PATH.
  const result = await execLms(['get', spec])
  return result
}

function execLms(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('lms', args, { shell: process.platform === 'win32' })

    let stdout = ''
    let stderr = ''

    child.stdout.on('data', d => { stdout += String(d) })
    child.stderr.on('data', d => { stderr += String(d) })

    child.on('error', err => {
      reject(new Error(`LMS_CLI_ERROR: ${String(err?.message || err)}`))
    })

    child.on('close', code => {
      resolve({ exitCode: code, stdout, stderr })
    })
  })
}
