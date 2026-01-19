import fs from 'fs/promises'
import path from 'path'
import { ensureDir, ensureLocalFilename, isPlainObject, stableJsonStringify, writeFileAtomic, safeSlug } from './util.js'

async function readJsonFile(p) {
  const raw = await fs.readFile(p, 'utf-8')
  return JSON.parse(raw)
}

export async function listLocalPresets(ctx) {
  const dir = ctx.localDir
  console.log(`[presetsLocal] Listing local presets in: ${dir}`);
  let entries = []
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch (err) {
    console.error(`[presetsLocal] Failed to readdir ${dir}:`, err);
    return []
  }

  const files = entries
    .filter(d => d.isFile() && d.name.endsWith('.preset.json'))
    .map(d => d.name)
    .sort((a, b) => a.localeCompare(b))

  console.log(`[presetsLocal] Found ${files.length} preset files.`);

  const items = []
  for (const name of files) {
    const p = path.join(dir, name)
    try {
      const st = await fs.stat(p)
      const data = await readJsonFile(p)
      items.push({
        filename: name,
        name: data?.name || name,
        identifier: data?.identifier || null,
        mtimeMs: st.mtimeMs,
        size: st.size
      })
    } catch (err) {
      console.error(`[presetsLocal] Failed to read/parse ${name}:`, err);
      items.push({ filename: name, name, identifier: null, mtimeMs: null, size: null })
    }
  }

  return items
}

export async function getLocalPreset(ctx, filename) {
  const safe = ensureLocalFilename(filename)
  const p = path.join(ctx.localDir, safe)

  try {
    const data = await readJsonFile(p)
    return { filename: safe, data }
  } catch (err) {
    if (String(err?.code) === 'ENOENT') throw new Error('NOT_FOUND')
    throw err
  }
}

// Body: { filename?: string, data: object }
export async function upsertLocalPreset(ctx, body, { dryRun }) {
  if (!isPlainObject(body)) throw new Error('INVALID_BODY')
  const data = body.data
  if (!isPlainObject(data)) throw new Error('INVALID_BODY: data must be an object')

  let filename = body.filename
  if (filename) {
    filename = ensureLocalFilename(filename)
  } else {
    const base = safeSlug(data?.name || 'preset')
    filename = `${base}.preset.json`
  }

  const p = path.join(ctx.localDir, filename)
  await ensureDir(ctx.localDir, { dryRun })

  const content = stableJsonStringify(data)
  const { plan } = await writeFileAtomic(p, content, { dryRun })

  return {
    filename,
    path: p,
    dryRun,
    plan: plan || (dryRun ? `write ${p}` : null)
  }
}

export async function deleteLocalPreset(ctx, filename, { dryRun }) {
  const safe = ensureLocalFilename(filename)
  const p = path.join(ctx.localDir, safe)

  if (dryRun) {
    return { dryRun: true, plan: `unlink ${p}` }
  }

  await fs.unlink(p)
  return { deleted: true, filename: safe }
}