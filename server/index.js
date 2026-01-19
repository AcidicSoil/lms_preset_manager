/* eslint-disable no-undef */
import express from 'express';
import { getLmStudioContext } from './lmstudioPaths.js';
import * as local from './presetsLocal.js';
import * as hub from './presetsHub.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(express.json());

// Middleware to get context for every request
app.use(async (req, res, next) => {
  try {
    req.ctx = await getLmStudioContext();
    next();
  } catch (err) {
    console.error('Context Error:', err);
    res.status(500).json({ error: 'Failed to load LM Studio context' });
  }
});

// Helper to handle async route errors
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// --- Status ---
app.get('/api/status', asyncHandler(async (req, res) => {
  res.json(req.ctx);
}));

// --- Local Presets ---
app.get('/api/local', asyncHandler(async (req, res) => {
  const items = await local.listLocalPresets(req.ctx);
  res.json({ ok: true, items });
}));

app.get('/api/local/:filename', asyncHandler(async (req, res) => {
  const { filename } = req.params;
  try {
    const item = await local.getLocalPreset(req.ctx, filename);
    res.json({ ok: true, item });
  } catch (err) {
    if (err.message === 'NOT_FOUND') return res.status(404).json({ error: 'Not found' });
    throw err;
  }
}));

app.post('/api/local', asyncHandler(async (req, res) => {
  const { dryRun } = req.query;
  const result = await local.upsertLocalPreset(req.ctx, req.body, { dryRun: dryRun === 'true' });
  res.json({ ok: true, ...result });
}));

app.delete('/api/local/:filename', asyncHandler(async (req, res) => {
  const { filename } = req.params;
  const { dryRun } = req.query;
  const result = await local.deleteLocalPreset(req.ctx, filename, { dryRun: dryRun === 'true' });
  res.json({ ok: true, ...result });
}));

// --- Hub Presets ---
app.get('/api/hub', asyncHandler(async (req, res) => {
  const items = await hub.listHubPresets(req.ctx);
  res.json({ ok: true, items });
}));

// Express 5 / path-to-regexp v8 wildcard workaround: Use Regex
app.get(/^\/api\/hub\/(.+)$/, asyncHandler(async (req, res) => {
  const relPath = req.params[0];
  try {
    const item = await hub.getHubPreset(req.ctx, relPath);
    res.json({ ok: true, item });
  } catch (err) {
    if (err.message === 'NOT_FOUND') return res.status(404).json({ error: 'Not found' });
    throw err;
  }
}));

app.post('/api/hub', asyncHandler(async (req, res) => {
  const { dryRun } = req.query;
  
  if (req.method === 'PUT' || (req.body.relPath && req.body._method === 'UPDATE')) {
      const result = await hub.updateHubPreset(req.ctx, req.body, { dryRun: dryRun === 'true' });
      return res.json({ ok: true, ...result });
  }
  
  const result = await hub.createHubPreset(req.ctx, req.body, { dryRun: dryRun === 'true' });
  res.json({ ok: true, ...result });
}));

app.put('/api/hub', asyncHandler(async (req, res) => {
  const { dryRun } = req.query;
  const result = await hub.updateHubPreset(req.ctx, req.body, { dryRun: dryRun === 'true' });
  res.json({ ok: true, ...result });
}));

app.delete(/^\/api\/hub\/(.+)$/, asyncHandler(async (req, res) => {
  const relPath = req.params[0];
  const { dryRun } = req.query;
  const result = await hub.deleteHubPreset(req.ctx, relPath, { dryRun: dryRun === 'true' });
  res.json({ ok: true, ...result });
}));

app.post('/api/hub/pull', asyncHandler(async (req, res) => {
  const { dryRun } = req.query;
  const result = await hub.pullHubPresetViaLms(req.ctx, req.body, { dryRun: dryRun === 'true' });
  res.json({ ok: true, ...result });
}));


// Error handling middleware
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ ok: false, error: err.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});