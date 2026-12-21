import React, { useEffect, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import AlertBanner from './components/AlertBanner.jsx';
import VoltageGauge from './components/VoltageGauge.jsx';
import StatusCard from './components/StatusCard.jsx';
import SimulationControls from './components/SimulationControls.jsx';
import VoltageChart from './components/VoltageChart.jsx';
import EventLog from './components/EventLog.jsx';

const API_BASE = import.meta.env.VITE_API_URL || '';
const ONLINE_WINDOW_MS = 10_000;

/**
 * Plays a short two-tone alert chime using the Web Audio API (no external audio files).
 */
function playAlertTone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [880, 660].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.18, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.15);
    });
  } catch {
    // Ignore autoplay restrictions before user interaction
  }
}

function sendBrowserNotification(reading) {
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    new Notification('PoleSense: FAULT DETECTED', {
      body: `${reading.device_id} reported ${reading.voltage.toFixed(2)} V`,
    });
  }
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('polesense-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [readings, setReadings] = useState([]);
  const [latest, setLatest] = useState(null);
  const [events, setEvents] = useState([]);
  const [threshold, setThreshold] = useState(4.0);
  const [simulate, setSimulate] = useState(false);
  const [simMode, setSimMode] = useState('normal');
  const [lastReceivedAt, setLastReceivedAt] = useState(null);
  const [online, setOnline] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(false);

  // Track whether we already alerted for the current outage
  const alertedForCurrentOutage = useRef(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('polesense-theme', theme);
  }, [theme]);

  // Request browser notification permission on load
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  // Periodically check whether the device is still online (within 10s window)
  useEffect(() => {
    const timer = setInterval(() => {
      if (!lastReceivedAt) {
        setOnline(false);
      } else {
        setOnline(Date.now() - lastReceivedAt <= ONLINE_WINDOW_MS);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lastReceivedAt]);

  function handleIncomingReading(reading, receivedAtMs) {
    setLatest(reading);
    setLastReceivedAt(receivedAtMs || Date.now());
    setOnline(true);

    setReadings((prev) => {
      const next = [...prev, reading];
      return next.length > 500 ? next.slice(next.length - 500) : next;
    });

    if (reading.status === 'FAULT') {
      if (!alertedForCurrentOutage.current) {
        alertedForCurrentOutage.current = true;
        setBannerVisible(true);
        playAlertTone();
        sendBrowserNotification(reading);
      }
    } else {
      alertedForCurrentOutage.current = false;
      setBannerVisible(false);
    }
  }

  // Subscribe to Server-Sent Events stream from backend
  useEffect(() => {
    const source = new EventSource(`${API_BASE}/api/stream`);

    source.addEventListener('init', (e) => {
      const data = JSON.parse(e.data);
      setReadings(data.readings || []);
      setLatest(data.latest || null);
      setEvents(data.events || []);
      setThreshold(data.fault_threshold ?? 4.0);
      setSimulate(Boolean(data.simulate));
      if (data.simulation_mode) setSimMode(data.simulation_mode);
      setLastReceivedAt(data.last_received_at || null);
      setOnline(Boolean(data.online));

      if (data.latest?.status === 'FAULT') {
        alertedForCurrentOutage.current = true;
        setBannerVisible(true);
      }
    });

    source.addEventListener('reading', (e) => {
      const data = JSON.parse(e.data);
      if (data.reading) {
        handleIncomingReading(data.reading, data.received_at);
      }
    });

    source.addEventListener('events', (e) => {
      const data = JSON.parse(e.data);
      setEvents(data.events || []);
    });

    return () => {
      source.close();
    };
  }, []);

  async function handleSetSimMode(nextMode) {
    const res = await fetch(`${API_BASE}/api/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: nextMode }),
    });
    if (res.ok) {
      setSimMode(nextMode);
    }
  }

  return (
    <div className="app-shell">
      <Header
        deviceId={latest?.device_id}
        online={online}
        lastUpdate={latest?.timestamp}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      />

      <main className="main-content">
        <AlertBanner
          visible={bannerVisible}
          reading={latest}
          onDismiss={() => setBannerVisible(false)}
        />

        <div className="top-grid">
          <VoltageGauge
            voltage={latest?.voltage}
            threshold={threshold}
            status={latest?.status}
          />
          <StatusCard reading={latest} threshold={threshold} />
          {simulate && (
            <SimulationControls mode={simMode} onSetMode={handleSetSimMode} />
          )}
        </div>

        <VoltageChart readings={readings} threshold={threshold} theme={theme} />

        <EventLog events={events} />
      </main>
    </div>
  );
}
