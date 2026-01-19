import React, { useEffect, useMemo, useState } from 'react';
import { Terminal, RefreshCw, Plus, Save, Trash2, Play, AlertCircle, Folder, HardDrive, Download, Scan } from 'lucide-react';

// Real API Functions
const api = {
  getStatus: async () => {
    const res = await fetch('/api/status');
    if (!res.ok) throw new Error('Failed to get status');
    return res.json();
  },

  getLocalPresets: async () => {
    const res = await fetch('/api/local');
    if (!res.ok) throw new Error('Failed to get local presets');
    return res.json();
  },

  getLocalPresetItem: async (filename) => {
    const res = await fetch(`/api/local/${filename}`);
    if (!res.ok) throw new Error('Failed to get preset');
    return res.json();
  },

  upsertLocalPreset: async (payload, dryRun) => {
    const res = await fetch(`/api/local?dryRun=${dryRun}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to save preset');
    }
    return res.json();
  },

  deleteLocalPreset: async (filename, dryRun) => {
    const res = await fetch(`/api/local/${filename}?dryRun=${dryRun}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Failed to delete preset');
    return res.json();
  },

  getHubPresets: async () => {
    const res = await fetch('/api/hub');
    if (!res.ok) throw new Error('Failed to get hub presets');
    return res.json();
  },

  getHubPresetItem: async (relPath) => {
    const res = await fetch(`/api/hub/${relPath}`);
    if (!res.ok) throw new Error('Failed to get hub preset');
    return res.json();
  },

  createHubPreset: async (payload, dryRun) => {
    const res = await fetch(`/api/hub?dryRun=${dryRun}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to create hub preset');
    }
    return res.json();
  },

  updateHubPreset: async (payload, dryRun) => {
    const res = await fetch(`/api/hub?dryRun=${dryRun}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to update hub preset');
    }
    return res.json();
  },

  deleteHubPreset: async (relPath, dryRun) => {
    const res = await fetch(`/api/hub/${relPath}?dryRun=${dryRun}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error('Failed to delete hub preset');
    return res.json();
  },

  pullHubPreset: async (spec, dryRun) => {
    const res = await fetch(`/api/hub/pull?dryRun=${dryRun}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ spec })
    });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to pull preset');
    }
    return res.json();
  },

  syncFromDisk: async () => {
    return { ok: true, updated: true };
  }
};

/**
 * --- COMPONENTS ---
 */

function TopBar({ title, subtitle, right }) {
  return (
    <div className="flex-none flex items-center justify-between px-4 py-3 bg-[#121622] border-b border-white/10">
      <div>
        <div className="text-base font-bold text-gray-200">{title}</div>
        <div className="text-xs text-gray-400 mt-0.5 font-mono">{subtitle}</div>
      </div>
      <div>{right}</div>
    </div>
  );
}

function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex border-b border-white/10 flex-none">
      {tabs.map(t => (
        <button
          key={t.id}
          className={`flex-1 px-3 py-3 text-sm font-medium transition-colors ${t.id === value
              ? 'bg-white/5 text-white'
              : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.02]'}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

function PresetList({ mode, items, selectedKey, onSelect, subtitleFor, metaFor }) {
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return items;
    return items.filter(it => {
      const key = mode === 'local' ? it.filename : it.relPath;
      const parts = [
        String(it.displayName || it.name || it.filename || ''),
        String(key || ''),
        String(subtitleFor?.(it) || ''),
        String(it.identifier || '')
      ].join(' ').toLowerCase();
      return parts.includes(needle);
    });
  }, [items, q, mode, subtitleFor]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#121622]">
      <div className="p-2.5 flex-none">
        <input
          className="w-full px-3 py-2 bg-[#0f1115] border border-white/10 rounded-lg text-sm text-gray-200 focus:outline-none focus:border-white/20 transition-colors placeholder-gray-600"
          placeholder="Search presets..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 pb-2.5 space-y-2 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent custom-scrollbar">
        {filtered.map(it => {
          const key = mode === 'local' ? it.filename : it.relPath;
          const label = it.displayName || it.name || it.filename || key;
          const subtitle = subtitleFor?.(it) || '';
          const meta = metaFor?.(it) || '';

          return (
            <button
              key={key}
              className={`w-full text-left p-3 rounded-xl border transition-all duration-200 ${key === selectedKey
                  ? 'bg-white/10 border-white/20 shadow-sm'
                  : 'bg-white/5 border-white/5 hover:bg-white/[0.08] hover:border-white/10'}`}
              onClick={() => onSelect(key)}
            >
              <div className="font-semibold text-sm text-gray-200 mb-1 truncate">{label}</div>
              {subtitle && <div className="text-xs text-gray-400 truncate font-mono">{subtitle}</div>}
              {meta && <div className="mt-1.5 text-[10px] text-gray-500 font-mono">{meta}</div>}
            </button>
          );
        })}

        {filtered.length === 0 && (
          <div className="p-4 text-center text-gray-500 text-sm italic">
            No presets found.
          </div>
        )}
      </div>
    </div>
  );
}

function JsonEditor({ value, onChange, className, height }) {
  const [err, setErr] = useState('');

  const stats = useMemo(() => {
    if (!value) return { valid: false, bytes: 0 };
    try {
      JSON.parse(value);
      return { valid: true, bytes: new Blob([value]).size };
    } catch {
      return { valid: false, bytes: new Blob([value]).size };
    }
  }, [value]);

  function format() {
    try {
      const obj = JSON.parse(value);
      const next = JSON.stringify(obj, null, 2);
      onChange(next);
      setErr('');
    } catch (e) {
      setErr(String(e?.message || e));
    }
  }

  function validate() {
    try {
      JSON.parse(value);
      setErr('');
    } catch (e) {
      setErr(String(e?.message || e));
    }
  }

  return (
    <div className={`border border-white/10 rounded-xl overflow-hidden bg-[#0f1115] flex flex-col ${className || ''}`} style={height ? { height } : undefined}>
      <div className="flex items-center gap-2 p-2.5 border-b border-white/10 bg-white/[0.03] flex-none">
        <div className={`text-[10px] px-2 py-0.5 rounded-full border ${stats.valid ? 'border-green-500/30 text-green-400 bg-green-500/10' : 'border-red-500/30 text-red-400 bg-red-500/10'}`}>
          {stats.valid ? 'Valid JSON' : 'Invalid JSON'}
        </div>
        <div className="text-[10px] text-gray-500 font-mono">{stats.bytes} bytes</div>
        <div className="flex-1" />
        <button className="px-3 py-1 text-xs font-medium text-gray-300 bg-white/5 border border-white/10 rounded-md hover:bg-white/10 transition-colors" onClick={validate}>Validate</button>
        <button className="px-3 py-1 text-xs font-medium text-gray-300 bg-white/5 border border-white/10 rounded-md hover:bg-white/10 transition-colors disabled:opacity-50" onClick={format} disabled={!value}>Format</button>
      </div>

      {err && <div className="p-2 m-2 mb-0 text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-lg flex-none">{err}</div>}

      <textarea
        className="w-full flex-1 resize-none bg-[#0f1115] text-gray-300 p-3 text-xs font-mono leading-relaxed focus:outline-none custom-scrollbar"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </div>
  );
}

function HubPull({ disabled, onPull, className }) {
  const [spec, setSpec] = useState('');
  const [out, setOut] = useState('');

  async function runPull(dryRun) {
    const s = spec.trim();
    if (!s) return;
    setOut('');
    const r = await onPull(s, { dryRun });
    if (!r) return;

    if (r.dryRun) {
      setOut(r.plan);
      return;
    }

    const parts = [];
    parts.push(`exitCode: ${r.exitCode}`);
    if (r.stdout) parts.push(`\n--- stdout ---\n${r.stdout}`);
    if (r.stderr) parts.push(`\n--- stderr ---\n${r.stderr}`);
    setOut(parts.join('\n'));
  }

  return (
    <div className={`border border-white/10 rounded-xl overflow-hidden bg-[#121622] flex flex-col ${className || ''}`}>
      <div className="p-3 border-b border-white/10 bg-white/[0.03] text-xs font-bold text-gray-300 flex items-center gap-2 flex-none">
        <Download size={14} />
        Pull from Hub (LMS CLI)
      </div>
      <div className="p-3 space-y-3 flex-1 flex flex-col min-h-0">
        <div className="flex gap-2 flex-none">
          <input
            className="flex-1 px-3 py-2 bg-[#0f1115] border border-white/10 rounded-lg text-sm text-gray-200 focus:outline-none focus:border-white/20 placeholder-gray-600"
            placeholder="Spec (e.g. dirty-data/cool-preset or owner/name)"
            value={spec}
            onChange={(e) => setSpec(e.target.value)}
            disabled={disabled}
          />
          <button className="px-3 py-2 text-sm font-medium text-gray-300 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 disabled:opacity-50" onClick={() => runPull(true)} disabled={disabled || !spec.trim()}>Dry-run</button>
          <button className="px-3 py-2 text-sm font-medium text-white bg-blue-600 border border-blue-500 rounded-lg hover:bg-blue-500 disabled:opacity-50" onClick={() => runPull(false)} disabled={disabled || !spec.trim()}>Pull</button>
        </div>

        {out && (
          <pre className="p-3 rounded-lg bg-black/30 border border-white/5 text-[11px] text-gray-400 font-mono overflow-auto whitespace-pre-wrap flex-1 custom-scrollbar">
            {out}
          </pre>
        )}
      </div>
    </div>
  );
}

function Button({ children, onClick, disabled, variant = 'default', className = '' }) {
  const base = "flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed border";
  const variants = {
    default: "bg-white/5 border-white/10 text-gray-200 hover:bg-white/10",
    primary: "bg-blue-600/20 border-blue-500/50 text-blue-100 hover:bg-blue-600/30 hover:border-blue-400/60",
    danger: "bg-red-500/10 border-red-500/20 text-red-300 hover:bg-red-500/20 hover:border-red-500/30"
  };

  return (
    <button className={`${base} ${variants[variant]} ${className}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

/**
 * --- MAIN APP COMPONENT ---
 */

function prettyDate(ms) {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString();
  } catch {
    return '';
  }
}

export default function App() {
  const [status, setStatus] = useState(null);
  const [tab, setTab] = useState('local');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Local state
  const [localItems, setLocalItems] = useState([]);
  const [selectedLocal, setSelectedLocal] = useState(null); // {filename,data}
  const [localDraft, setLocalDraft] = useState('');

  // Hub state
  const [hubItems, setHubItems] = useState([]);
  const [selectedHub, setSelectedHub] = useState(null); // {relPath,manifest,preset}
  const [hubManifestDraft, setHubManifestDraft] = useState('');
  const [hubPresetDraft, setHubPresetDraft] = useState('');

  useEffect(() => {
    refreshAll();
  }, []);

  async function refreshAll() {
    try {
      setError('');
      setBusy(true);
      const s = await api.getStatus();
      setStatus(s);
      const l = await api.getLocalPresets();
      setLocalItems(l.items || []);
      const h = await api.getHubPresets();
      setHubItems(h.items || []);
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  // Sync handler (Scanning disk)
  async function onSync() {
    try {
      setError('');
      setBusy(true);
      const r = await api.syncFromDisk();
      if (r.updated) {
        await refreshAll();
      }
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  // --- Local Handlers ---

  async function onSelectLocal(filename) {
    try {
      setError('');
      setBusy(true);
      const r = await api.getLocalPresetItem(filename);
      setSelectedLocal(r.item);
      setLocalDraft(JSON.stringify(r.item.data, null, 2));
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  function onNewLocal() {
    setSelectedLocal({ filename: null, data: null });
    setLocalDraft(JSON.stringify({
      identifier: '@local:my-preset',
      name: 'My New Preset',
      meta: { kind: 'preset', version: 1 },
      operation: { fields: [] }
    }, null, 2));
  }

  async function onSaveLocal({ dryRun }) {
    if (!localDraft) return;
    try {
      setError('');
      setBusy(true);
      const data = JSON.parse(localDraft);
      const payload = {
        filename: selectedLocal?.filename,
        data
      };
      const r = await api.upsertLocalPreset(payload, dryRun);
      if (!dryRun) {
        // Refresh list
        const l = await api.getLocalPresets();
        setLocalItems(l.items || []);
        // Re-select
        await onSelectLocal(r.filename);
      }
      return r;
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteLocal(filename, { dryRun }) {
    try {
      setError('');
      setBusy(true);
      const r = await api.deleteLocalPreset(filename, dryRun);
      if (!dryRun) {
        setSelectedLocal(null);
        setLocalDraft('');
        const l = await api.getLocalPresets();
        setLocalItems(l.items || []);
      }
      return r;
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  // --- Hub Handlers ---

  async function onSelectHub(relPath) {
    try {
      setError('');
      setBusy(true);
      const r = await api.getHubPresetItem(relPath);
      setSelectedHub(r.item);
      setHubManifestDraft(JSON.stringify(r.item.manifest, null, 2));
      setHubPresetDraft(JSON.stringify(r.item.preset, null, 2));
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  function onNewHub() {
    const manifest = {
      type: 'preset',
      owner: 'dirty-data',
      name: 'new-hub-preset',
      revision: 1
    };
    const preset = {
      identifier: '@local:new-hub-preset',
      name: 'New Hub Preset',
      meta: { kind: 'preset', version: 1 },
      operation: { fields: [] }
    };
    setSelectedHub({ relPath: '', manifest, preset });
    setHubManifestDraft(JSON.stringify(manifest, null, 2));
    setHubPresetDraft(JSON.stringify(preset, null, 2));
  }

  async function onCreateHub({ dryRun }) {
    try {
      setError('');
      setBusy(true);
      const manifest = JSON.parse(hubManifestDraft);
      const preset = JSON.parse(hubPresetDraft);
      const payload = {
        relPath: selectedHub?.relPath || undefined,
        manifest,
        preset
      };
      const r = await api.createHubPreset(payload, dryRun);
      if (!dryRun) {
        const h = await api.getHubPresets();
        setHubItems(h.items || []);
        await onSelectHub(r.relPath);
      }
      return r;
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  async function onSaveHub({ dryRun }) {
    if (!selectedHub?.relPath) return;
    try {
      setError('');
      setBusy(true);
      const manifest = JSON.parse(hubManifestDraft);
      const preset = JSON.parse(hubPresetDraft);
      const payload = { relPath: selectedHub.relPath, manifest, preset };
      const r = await api.updateHubPreset(payload, dryRun);
      if (!dryRun) {
        const h = await api.getHubPresets();
        setHubItems(h.items || []);
        await onSelectHub(selectedHub.relPath);
      }
      return r;
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteHub(relPath, { dryRun }) {
    try {
      setError('');
      setBusy(true);
      const r = await api.deleteHubPreset(relPath, dryRun);
      if (!dryRun) {
        setSelectedHub(null);
        setHubManifestDraft('');
        setHubPresetDraft('');
        const h = await api.getHubPresets();
        setHubItems(h.items || []);
      }
      return r;
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col h-screen bg-[#0f1115] text-[#e8e8ea] font-sans overflow-hidden">
      <TopBar
        title="LM Studio Preset Manager"
        subtitle={status ? `LM Root: ${status.lmRoot}` : 'connecting...'}
        right={
          <div className="flex items-center gap-2">
            <Button onClick={onSync} disabled={busy}>
              <Scan size={14} className={busy ? 'animate-pulse' : ''} />
              Sync Disk
            </Button>
            <Button onClick={refreshAll} disabled={busy}>
              <RefreshCw size={14} className={busy ? 'animate-spin' : ''} />
              Refresh
            </Button>
            <Button onClick={() => (tab === 'local' ? onNewLocal() : onNewHub())} disabled={busy}>
              <Plus size={14} />
              New
            </Button>
          </div>
        }
      />

      <div className="flex-1 grid grid-cols-1 md:grid-cols-[minmax(250px,25%)_1fr] gap-3 p-3 min-h-0">

        {/* Sidebar */}
        <div className="flex flex-col border border-white/10 rounded-xl overflow-hidden bg-[#121622] shadow-lg">
          <Tabs
            tabs={[
              { id: 'local', label: <span className="flex items-center gap-2"><HardDrive size={14}/> Local</span> },
              { id: 'hub', label: <span className="flex items-center gap-2"><Folder size={14}/> Hub</span> }
            ]}
            value={tab}
            onChange={(id) => { setTab(id); setSelectedLocal(null); setSelectedHub(null); }}
          />

          <div className="flex-1 min-h-0">
            {tab === 'local' ? (
              <PresetList
                mode="local"
                items={localItems}
                selectedKey={selectedLocal?.filename || ''}
                onSelect={onSelectLocal}
                subtitleFor={(it) => (it.identifier ? it.identifier : '')}
                metaFor={(it) => `Modified: ${prettyDate(it.mtimeMs)} | ${it.size ?? '-'} bytes`}
              />
            ) : (
              <PresetList
                mode="hub"
                items={hubItems}
                selectedKey={selectedHub?.relPath || ''}
                onSelect={onSelectHub}
                subtitleFor={(it) => (it.owner && it.name ? `${it.owner}/${it.name}` : '')}
                metaFor={(it) => `rev: ${it.revision ?? '-'} | ${it.relPath}`}
              />
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="flex flex-col border border-white/10 rounded-xl overflow-hidden bg-[#121622] shadow-lg min-h-0">
          {error && (
            <div className="mx-3 mt-3 p-3 rounded-lg border border-red-500/20 bg-red-500/10 text-red-300 text-sm flex items-center gap-2 flex-none">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <div className="flex-1 p-4 min-h-0 flex flex-col">
            {tab === 'local' ? (
              <div className="flex flex-col h-full gap-4">
                <div className="flex items-center justify-between pb-4 border-b border-white/10 flex-none">
                  <div>
                    <h1 className="text-xl font-bold text-gray-100 flex items-center gap-2">
                      <HardDrive size={20} className="text-gray-400" />
                      Local Preset
                    </h1>
                    <div className="text-sm text-gray-500 mt-1 font-mono">
                      {selectedLocal?.filename ? `File: ${selectedLocal.filename}` : 'Create a new preset or select one.'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button onClick={() => onSaveLocal({ dryRun: true })} disabled={busy || !localDraft}>
                      <Terminal size={14} /> Dry-run
                    </Button>
                    <Button variant="primary" onClick={() => onSaveLocal({ dryRun: false })} disabled={busy || !localDraft}>
                      <Save size={14} /> Save
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => {
                        if (!selectedLocal?.filename) return;
                        onDeleteLocal(selectedLocal.filename, { dryRun: false });
                      }}
                      disabled={busy || !selectedLocal?.filename}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>

                <JsonEditor className="flex-1 min-h-0" value={localDraft} onChange={setLocalDraft} />
              </div>
            ) : (
              <div className="flex flex-col h-full gap-4">
                 <div className="flex items-center justify-between pb-4 border-b border-white/10 flex-none">
                  <div>
                    <h1 className="text-xl font-bold text-gray-100 flex items-center gap-2">
                      <Folder size={20} className="text-gray-400" />
                      Hub Preset
                    </h1>
                    <div className="text-sm text-gray-500 mt-1 font-mono">
                      {selectedHub?.relPath ? `Path: ${selectedHub.relPath}` : 'Pull existing or create new package.'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedHub?.relPath ? (
                      <>
                        <Button onClick={() => onSaveHub({ dryRun: true })} disabled={busy || !hubPresetDraft}><Terminal size={14}/> Dry-run</Button>
                        <Button variant="primary" onClick={() => onSaveHub({ dryRun: false })} disabled={busy || !hubPresetDraft}><Save size={14}/> Save</Button>
                        <Button variant="danger" onClick={() => onDeleteHub(selectedHub.relPath, { dryRun: false })} disabled={busy}><Trash2 size={14}/></Button>
                      </>
                    ) : (
                      <>
                        <Button onClick={() => onCreateHub({ dryRun: true })} disabled={busy || !hubPresetDraft}><Terminal size={14}/> Dry-run</Button>
                        <Button variant="primary" onClick={() => onCreateHub({ dryRun: false })} disabled={busy || !hubPresetDraft}><Play size={14}/> Create</Button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-0">
                  <div className="flex flex-col gap-2 min-h-0">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-wider pl-1 flex-none">manifest.json</div>
                    <JsonEditor className="flex-1 min-h-0" value={hubManifestDraft} onChange={setHubManifestDraft} />
                  </div>
                  <div className="flex flex-col gap-2 min-h-0">
                    <div className="text-xs font-bold text-gray-400 uppercase tracking-wider pl-1 flex-none">preset.json</div>
                    <JsonEditor className="flex-1 min-h-0" value={hubPresetDraft} onChange={setHubPresetDraft} />
                  </div>
                </div>

                <HubPull
                  className="flex-none max-h-[30%] min-h-[120px]"
                  disabled={busy}
                  onPull={async (spec, { dryRun }) => {
                    setError('');
                    setBusy(true);
                    try {
                      const r = await api.pullHubPreset(spec, dryRun);
                      if (!dryRun) await refreshAll();
                      return r;
                    } catch (e) {
                      setError(String(e?.message || e));
                      return null;
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              </div>
            )}
          </div>

          {status && (
            <div className="p-3 bg-[#0f1115] border-t border-white/10 text-[10px] text-gray-600 font-mono space-y-1 flex-none">
              <div className="flex gap-2">
                <span className="text-gray-500">Local Dir:</span>
                <span className="text-gray-400">{status.localDir}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500">Hub Dir:</span>
                <span className="text-gray-400">{status.hubPresetsRoot}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
