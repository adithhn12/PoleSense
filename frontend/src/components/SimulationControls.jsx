import React, { useState } from 'react';

export default function SimulationControls({ mode, onSetMode }) {
  const [busy, setBusy] = useState(false);

  async function handleMode(nextMode) {
    setBusy(true);
    try {
      await onSetMode(nextMode);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card sim-card">
      <div className="card-header">
        <h2>Simulator Controls</h2>
        <span className="sim-badge">SIMULATE=true</span>
      </div>

      <p className="sim-description">
        Built-in ESP32 simulator is active (2s interval). Trigger an outage or restore normal line voltage for demos.
      </p>

      <div className="sim-actions">
        <button
          type="button"
          className={`btn btn-danger ${mode === 'outage' ? 'active' : ''}`}
          disabled={busy || mode === 'outage'}
          onClick={() => handleMode('outage')}
        >
          Simulate outage
        </button>

        <button
          type="button"
          className={`btn btn-success ${mode === 'normal' ? 'active' : ''}`}
          disabled={busy || mode === 'normal'}
          onClick={() => handleMode('normal')}
        >
          Restore normal
        </button>
      </div>
    </section>
  );
}
