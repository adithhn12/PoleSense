import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createSimulator } from './simulator.js';

const PORT = Number(process.env.PORT) || 3001;
const FAULT_THRESHOLD = Number(process.env.FAULT_THRESHOLD) || 4.0;
const SIMULATE = String(process.env.SIMULATE).toLowerCase() === 'true';

const MAX_READINGS = 500;
const ONLINE_WINDOW_MS = 10_000; // Device is online if a reading arrived within 10s

const app = express();

// Enable CORS for frontend development
app.use(cors());
app.use(express.json());

// TODO: Add authentication (e.g., API key header for ESP32 & JWT for dashboard) before production deployment.

// In-memory state
const readings = [];
const events = [];
const sseClients = new Set();

let latestReading = null;
let lastReceivedAt = null;
let previousStatus = null;
let activeEvent = null;
let nextEventId = 1;

/**
 * Validates incoming reading JSON against the ESP32 data contract:
 * { "device_id": "esp32-01", "voltage": 4.82, "status": "NO_FAULT", "muted": false, "timestamp": 1718000000 }
 */
function validateReading(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object';
  }
  if (typeof body.device_id !== 'string' || body.device_id.trim() === '') {
    return 'Field "device_id" must be a non-empty string';
  }
  if (typeof body.voltage !== 'number' || !Number.isFinite(body.voltage)) {
    return 'Field "voltage" must be a finite number';
  }
  if (body.status !== 'NO_FAULT' && body.status !== 'FAULT') {
    return 'Field "status" must be "NO_FAULT" or "FAULT"';
  }
  if (typeof body.muted !== 'boolean') {
    return 'Field "muted" must be a boolean';
  }
  if (typeof body.timestamp !== 'number' || !Number.isFinite(body.timestamp)) {
    return 'Field "timestamp" must be a finite Unix epoch number (seconds)';
  }
  return null;
}

/**
 * Broadcasts an SSE event to all connected dashboard clients.
 */
function broadcastSSE(eventName, data) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

/**
 * Shared ingestion pipeline used by both POST /api/readings and the simulator.
 */
function ingestReading(reading) {
  const normalized = {
    device_id: reading.device_id.trim(),
    voltage: Number(reading.voltage),
    status: reading.status,
    muted: reading.muted,
    timestamp: Number(reading.timestamp),
  };

  readings.push(normalized);
  if (readings.length > MAX_READINGS) {
    readings.shift();
  }

  latestReading = normalized;
  lastReceivedAt = Date.now();

  // Outage event detection: NO_FAULT (or initial) -> FAULT opens an event; FAULT -> NO_FAULT closes it
  let eventChanged = false;
  if (previousStatus !== 'FAULT' && normalized.status === 'FAULT') {
    activeEvent = {
      id: nextEventId++,
      device_id: normalized.device_id,
      start_time: normalized.timestamp,
      end_time: null,
      duration_seconds: null,
      active: true,
    };
    events.unshift(activeEvent);
    eventChanged = true;
  } else if (previousStatus === 'FAULT' && normalized.status === 'NO_FAULT' && activeEvent) {
    activeEvent.end_time = normalized.timestamp;
    activeEvent.duration_seconds = Math.max(0, normalized.timestamp - activeEvent.start_time);
    activeEvent.active = false;
    activeEvent = null;
    eventChanged = true;
  }

  previousStatus = normalized.status;

  broadcastSSE('reading', {
    reading: normalized,
    online: true,
    received_at: lastReceivedAt,
  });

  if (eventChanged) {
    broadcastSSE('events', { events });
  }

  return normalized;
}

function getStatusSnapshot() {
  const now = Date.now();
  const online = lastReceivedAt !== null && now - lastReceivedAt <= ONLINE_WINDOW_MS;
  return {
    latest: latestReading,
    online,
    last_received_at: lastReceivedAt,
    fault_threshold: FAULT_THRESHOLD,
    simulate: SIMULATE,
    simulation_mode: simulator ? simulator.getMode() : null,
  };
}

// POST /api/readings - Endpoint for ESP32 (or test scripts) to submit voltage readings
app.post('/api/readings', (req, res) => {
  const error = validateReading(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  const saved = ingestReading(req.body);
  return res.status(201).json({ ok: true, reading: saved });
});

// GET /api/readings - Returns up to the last 500 stored readings
app.get('/api/readings', (_req, res) => {
  res.json({ readings });
});

// GET /api/status - Returns latest reading, online status (<= 10s), and config flags
app.get('/api/status', (_req, res) => {
  res.json(getStatusSnapshot());
});

// GET /api/events - Returns detected outage events (newest first)
app.get('/api/events', (_req, res) => {
  res.json({ events });
});

// GET /api/stream - Server-Sent Events stream for real-time dashboard updates
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  sseClients.add(res);

  // Send initial snapshot immediately upon connection
  res.write(`event: init\ndata: ${JSON.stringify({ ...getStatusSnapshot(), readings, events })}\n\n`);

  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 15_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

// Simulator setup (only active when SIMULATE=true)
const simulator = SIMULATE
  ? createSimulator({
      faultThreshold: FAULT_THRESHOLD,
      onReading: ingestReading,
    })
  : null;

// POST /api/simulate - Trigger "normal" or "outage" mode on demand when SIMULATE=true
app.post('/api/simulate', (req, res) => {
  if (!SIMULATE || !simulator) {
    return res.status(403).json({
      error: 'Simulator is disabled. Set SIMULATE=true in backend/.env to enable it.',
    });
  }

  const mode = req.body?.mode;
  if (mode !== 'normal' && mode !== 'outage') {
    return res.status(400).json({ error: 'Body must include { "mode": "normal" | "outage" }' });
  }

  simulator.setMode(mode);
  return res.json({ ok: true, mode });
});

app.listen(PORT, () => {
  console.log(`PoleSense backend listening on http://localhost:${PORT}`);
  console.log(`Fault threshold: ${FAULT_THRESHOLD} V | Simulator: ${SIMULATE ? 'ENABLED' : 'DISABLED'}`);
  if (simulator) {
    simulator.start();
  }
});
