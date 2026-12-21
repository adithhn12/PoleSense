import React from 'react';

export default function AlertBanner({ visible, reading, onDismiss }) {
  if (!visible || !reading) return null;

  return (
    <div className="alert-banner" role="alert">
      <div className="alert-banner-content">
        <span className="alert-icon" aria-hidden="true">🚨</span>
        <div>
          <strong>FAULT DETECTED on {reading.device_id}</strong>
          <span className="alert-detail">
            {' '}
            — Line voltage dropped to {reading.voltage.toFixed(2)} V
            {reading.muted ? ' (Buzzer muted)' : ' (Alarm active)'}
          </span>
        </div>
      </div>
      <button
        type="button"
        className="alert-dismiss"
        onClick={onDismiss}
        aria-label="Dismiss alert banner"
      >
        Dismiss
      </button>
    </div>
  );
}
