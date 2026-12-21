# PoleSense — ESP32 Voltage Monitoring Dashboard

PoleSense is a real-time line voltage monitoring dashboard and backend for an ESP32-based fault detector. It tracks live voltage readings, detects `NO_FAULT` ↔ `FAULT` outage transitions, logs outage durations, and alerts operators via banner, audio chime, and browser notifications.

---

## Project Structure

```text
PoleSense/
├── README.md
├── backend/
│   ├── .env                 # Port, fault threshold, and SIMULATE flag
│   ├── .env.example         # Template environment file
│   ├── package.json
│   ├── server.js            # Express API, SSE stream, outage detector
│   ├── simulator.js         # Built-in ESP32 simulator (SIMULATE=true)
│   └── test-flow.js         # End-to-end Normal -> Fault -> Normal test
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js       # Proxies /api to backend port 3001
    └── src/
        ├── App.jsx
        ├── App.css
        ├── main.jsx
        └── components/
            ├── AlertBanner.jsx
            ├── EventLog.jsx
            ├── Header.jsx
            ├── SimulationControls.jsx
            ├── StatusCard.jsx
            ├── VoltageChart.jsx
            └── VoltageGauge.jsx
```

---

## ESP32 Data Contract

The ESP32 firmware must send an HTTP `POST` to `/api/readings` with `Content-Type: application/json` and the following exact JSON shape:

```json
{
  "device_id": "esp32-01",
  "voltage": 4.82,
  "status": "NO_FAULT",
  "muted": false,
  "timestamp": 1718000000
}
```

| Field | Type | Description |
| :--- | :--- | :--- |
| `device_id` | `string` | Unique identifier of the ESP32 device |
| `voltage` | `number` | Scaled line voltage in Volts (`float`) |
| `status` | `string` | `"NO_FAULT"` when `voltage > 4.0`, otherwise `"FAULT"` |
| `muted` | `boolean` | `true` when the hardware buzzer is silenced during a fault |
| `timestamp` | `number` | Unix epoch time in seconds |

---

## Installation

Install dependencies for both the backend and frontend:

```bash
cd backend
npm install

cd ../frontend
npm install
```

---

## Running in Simulation Mode

1. Ensure `backend/.env` has `SIMULATE=true`:
   ```env
   PORT=3001
   FAULT_THRESHOLD=4.0
   SIMULATE=true
   ```
2. Start the backend:
   ```bash
   cd backend
   npm start
   ```
3. In a second terminal, start the frontend:
   ```bash
   cd frontend
   npm run dev
   ```
4. Open `http://localhost:5173` in your browser.

---

## Testing Outage Alerts

### Option 1: Dashboard Simulator Controls
When `SIMULATE=true`, the **Simulator Controls** card appears on the dashboard:
- Click **Simulate outage** to drop simulated voltage below `4.0 V`.
- Observe the red **FAULT DETECTED** status, alert banner, audio chime, browser notification, and new row in **Outage Event Log**.
- Click **Restore normal** to return to `4.8 – 5.2 V` and close the outage event with its duration.

### Option 2: Automated Test Script
With the backend running (with `SIMULATE=false` or `true`), run:

```bash
cd backend
npm test
```

This sends a `NO_FAULT` reading, then a `FAULT` reading, then a `NO_FAULT` recovery reading, and verifies `/api/events` and `/api/status`.

### Option 3: Sample `curl` Command (Testing Without Hardware)

**Bash / macOS / Linux:**
```bash
curl -X POST http://localhost:3001/api/readings \
  -H "Content-Type: application/json" \
  -d "{\"device_id\":\"esp32-01\",\"voltage\":3.25,\"status\":\"FAULT\",\"muted\":false,\"timestamp\":$(date +%s)}"
```

**Windows PowerShell:**
```powershell
$ts = [int][double]::Parse((Get-Date -UFormat %s))
Invoke-RestMethod -Uri "http://localhost:3001/api/readings" -Method Post -ContentType "application/json" -Body "{`"device_id`":`"esp32-01`",`"voltage`":3.25,`"status`":`"FAULT`",`"muted`":false,`"timestamp`":$ts}"
```
