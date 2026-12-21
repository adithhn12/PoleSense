/**
 * Built-in ESP32 Voltage Simulator
 *
 * Generates readings every 2 seconds using the exact same JSON contract
 * as the real ESP32 firmware:
 * {
 *   "device_id": "esp32-01",
 *   "voltage": 4.82,
 *   "status": "NO_FAULT",
 *   "muted": false,
 *   "timestamp": 1718000000
 * }
 */

export function createSimulator({ faultThreshold, onReading }) {
  let mode = 'normal'; // 'normal' | 'outage'
  let intervalId = null;

  function randomInRange(min, max) {
    return Number((min + Math.random() * (max - min)).toFixed(2));
  }

  function generateReading() {
    // Normal mode: 4.80 V - 5.20 V (230 V-equivalent scaled by RATIO = 5.0)
    // Outage mode: 1.80 V - 3.40 V (below DETECT_V = 4.0 V threshold)
    const voltage =
      mode === 'normal' ? randomInRange(4.8, 5.2) : randomInRange(1.8, 3.4);

    // Matches firmware logic: bool noFault = (volt > DETECT_V);
    const status = voltage > faultThreshold ? 'NO_FAULT' : 'FAULT';

    const payload = {
      device_id: 'esp32-01',
      voltage,
      status,
      muted: false,
      timestamp: Math.floor(Date.now() / 1000),
    };

    onReading(payload);
  }

  function start() {
    if (intervalId) return;
    // Emit one reading immediately on startup, then every 2 seconds
    generateReading();
    intervalId = setInterval(generateReading, 2000);
  }

  function stop() {
    if (!intervalId) return;
    clearInterval(intervalId);
    intervalId = null;
  }

  function setMode(nextMode) {
    if (nextMode !== 'normal' && nextMode !== 'outage') {
      throw new Error('Mode must be "normal" or "outage"');
    }
    mode = nextMode;
    // Emit immediately so the dashboard reflects the mode change right away
    generateReading();
    return mode;
  }

  function getMode() {
    return mode;
  }

  return { start, stop, setMode, getMode };
}
