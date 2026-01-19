import os from 'os'
import path from 'path'
import fs from 'fs/promises'
import { pathExists } from './util.js'

function defaultRootCandidates() {
  const home = os.homedir()
  const candidates = [
    path.join(home, '.lmstudio'),
    path.join(home, '.cache', 'lm-studio')
  ]
  
  // WSL Check: Check for /mnt/c existence to enable windows checks
  if (process.platform === 'linux') {
    const user = process.env.USER || 'user'
    
    // Check specific user
    candidates.push(`/mnt/c/Users/${user}/.lmstudio`)
    candidates.push(`/mnt/c/Users/${user}/.cache/lm-studio`)
    
    // Check 'user' generic
    if (user !== 'user') {
       candidates.push('/mnt/c/Users/user/.lmstudio')
       candidates.push('/mnt/c/Users/user/.cache/lm-studio')
    }
    
    // Check 'User' capitalized (unlikely but possible)
    if (user !== 'User') {
        candidates.push('/mnt/c/Users/User/.lmstudio')
        candidates.push('/mnt/c/Users/User/.cache/lm-studio')
    }
  }
  
  return candidates
}

async function detectRoot() {
  const explicit = process.env.LMSTUDIO_ROOT
  if (explicit) {
      console.log(`[lmstudioPaths] Using explicit root: ${explicit}`);
      return explicit
  }

  const candidates = defaultRootCandidates()
  console.log('[lmstudioPaths] Detecting root from candidates:', candidates);
  
  const existing = []
  for (const c of candidates) {
    if (await pathExists(c)) {
        existing.push(c)
    }
  }
  
  console.log('[lmstudioPaths] Existing candidates:', existing);
  
  if (existing.length === 0) {
      console.warn('[lmstudioPaths] No candidates found. Defaulting to:', candidates[0]);
      return candidates[0] // Default to first candidate
  }
  
  // Sort by validation
  for (const root of existing) {
      const p = path.join(root, 'config-presets')
      if (await pathExists(p)) {
          console.log(`[lmstudioPaths] Found valid config-presets at: ${p}`);
          return root
      }
  }
  
  // Fallback: return the first one found
  console.log('[lmstudioPaths] No config-presets found in candidates. Returning first existing:', existing[0]);
  return existing[0]
}

async function detectHubPresetsRoot(lmRoot) {
  const a = path.join(lmRoot, 'hub', 'presets')
  const b = path.join(lmRoot, 'hub')

  if (await pathExists(a)) return a
  if (await pathExists(b)) return b

  // default even if not existing yet
  return a
}

export async function getLmStudioContext() {
  const lmRoot = await detectRoot()
  const localDir = path.join(lmRoot, 'config-presets')
  const hubPresetsRoot = await detectHubPresetsRoot(lmRoot)

  // do not create dirs on status; only report
  const exists = {
    lmRoot: await pathExists(lmRoot),
    localDir: await pathExists(localDir),
    hubPresetsRoot: await pathExists(hubPresetsRoot)
  }

  // Best-effort: if hubPresetsRoot is <root>/hub, treat presets root as <root>/hub/presets if present.
  const normalized = {
    lmRoot,
    localDir,
    hubPresetsRoot
  }

  // `lms` CLI presence check (best-effort; server/presetsHub.js will re-check)
  const hasLms = Boolean(process.env.PATH)

  return { ...normalized, exists, hasLms }
}
