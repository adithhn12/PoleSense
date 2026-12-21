/**
 * End-to-end test script for PoleSense backend.
 * Sends: Normal -> Fault -> Normal readings via POST /api/readings,
 * then checks GET /api/status and GET /api/events to verify the outage lifecycle.
 *
 * Usage: node test-flow.js (while backend server is running)
 */

const BASE_URL = process.env.API_URL || 'http://localhost:3001';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function postReading(reading) {
  const res = await fetch(`${BASE_URL}/api/readings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reading),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`POST /api/readings failed (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

async function run() {
  const deviceId = 'esp32-test-01';
  const nowSec = () => Math.floor(Date.now() / 1000);

  console.log(`Testing PoleSense API at ${BASE_URL}...`);

  // 1. Normal reading
  console.log('1) Sending NO_FAULT reading (4.85 V)...');
  await postReading({
    device_id: deviceId,
    voltage: 4.85,
    status: 'NO_FAULT',
    muted: false,
    timestamp: nowSec(),
  });

  await sleep(1100);

  // 2. Fault reading
  console.log('2) Sending FAULT reading (2.40 V)...');
  await postReading({
    device_id: deviceId,
    voltage: 2.4,
    status: 'FAULT',
    muted: false,
    timestamp: nowSec(),
  });

  // Verify active outage event exists
  const midEventsRes = await fetch(`${BASE_URL}/api/events`);
  const midEvents = await midEventsRes.json();
  const openEvent = midEvents.events.find((e) => e.device_id === deviceId && e.active);
  if (!openEvent) {
    throw new Error('Expected an active outage event after FAULT reading, but none was found.');
  }
  console.log(`   -> Active outage event #${openEvent.id} opened.`);

  await sleep(1100);

  // 3. Recovery reading
  console.log('3) Sending NO_FAULT recovery reading (4.92 V)...');
  await postReading({
    device_id: deviceId,
    voltage: 4.92,
    status: 'NO_FAULT',
    muted: false,
    timestamp: nowSec(),
  });

  // Verify outage event closed with duration
  const [statusRes, eventsRes] = await Promise.all([
    fetch(`${BASE_URL}/api/status`),
    fetch(`${BASE_URL}/api/events`),
  ]);
  const statusData = await statusRes.json();
  const eventsData = await eventsRes.json();

  const closedEvent = eventsData.events.find((e) => e.id === openEvent.id);
  if (!closedEvent || closedEvent.active || closedEvent.duration_seconds === null) {
    throw new Error('Expected outage event to close with a recorded duration.');
  }

  console.log(`   -> Outage event #${closedEvent.id} closed. Duration: ${closedEvent.duration_seconds}s`);
  console.log(`   -> Device online: ${statusData.online}, latest status: ${statusData.latest?.status}`);
  console.log('PASS: Full alert and outage lifecycle verified.');
}

run().catch((err) => {
  console.error('FAIL:', err.message);
  process.exit(1);
});
