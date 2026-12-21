import React from 'react';

export default function StatusCard({ reading, threshold = 4.0 }) {
  const isFault = reading?.status === 'FAULT';
  const isMuted = Boolean(reading?.muted);
  const hasReading = Boolean(reading);

  return (
    <section
      className={`card status-card ${
        !hasReading ? 'neutral' : isFault ? 'fault' : 'normal'
      }`}
    >
      <div className="card-header">
        <h2>System Status</h2>
        <span className="card-meta">Threshold: &gt; {threshold.toFixed(1)} V</span>
      </div>

      <div className="status-body">
        <div className="status-badge-large">
          {!hasReading ? 'WAITING FOR DATA' : isFault ? 'FAULT DETECTED' : 'NO FAULT'}
        </div>

        <p className="status-description">
          {!hasReading
            ? 'Waiting for the ESP32 or simulator to send the first reading.'
            : isFault
            ? 'Line voltage is at or below the fault threshold.'
            : 'Line voltage is within normal operating limits.'}
        </p>

        {isFault && (
          <div className={`mute-indicator ${isMuted ? 'muted' : 'active'}`}>
            <span aria-hidden="true">{isMuted ? '🔇' : '🔔'}</span>
            <span>{isMuted ? 'Buzzer muted' : 'Alarm active'}</span>
          </div>
        )}
      </div>
    </section>
  );
}
