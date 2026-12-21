import React from 'react';

const MIN_V = 0;
const MAX_V = 6;

// 240-degree sweep from 150deg to 390deg
const START_ANGLE = 150;
const SWEEP_ANGLE = 240;

function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

export default function VoltageGauge({ voltage, threshold = 4.0, status }) {
  const hasReading = typeof voltage === 'number' && Number.isFinite(voltage);
  const clamped = hasReading ? Math.min(MAX_V, Math.max(MIN_V, voltage)) : 0;

  const valueFraction = (clamped - MIN_V) / (MAX_V - MIN_V);
  const valueAngle = START_ANGLE + valueFraction * SWEEP_ANGLE;

  const thresholdFraction = (threshold - MIN_V) / (MAX_V - MIN_V);
  const thresholdAngle = START_ANGLE + thresholdFraction * SWEEP_ANGLE;

  const cx = 130;
  const cy = 120;
  const radius = 92;

  const trackPath = describeArc(cx, cy, radius, START_ANGLE, START_ANGLE + SWEEP_ANGLE);
  const valuePath =
    valueFraction > 0.005
      ? describeArc(cx, cy, radius, START_ANGLE, valueAngle)
      : '';

  const markerInner = polarToCartesian(cx, cy, radius - 14, thresholdAngle);
  const markerOuter = polarToCartesian(cx, cy, radius + 14, thresholdAngle);
  const markerLabel = polarToCartesian(cx, cy, radius + 28, thresholdAngle);

  const isFault = status === 'FAULT' || (hasReading && voltage <= threshold);
  const arcColor = !hasReading
    ? 'var(--text-muted)'
    : isFault
    ? 'var(--danger)'
    : 'var(--success)';

  return (
    <section className="card gauge-card">
      <div className="card-header">
        <h2>Live Line Voltage</h2>
        <span className="card-meta">Range: 0 – 6 V</span>
      </div>

      <div className="gauge-wrapper">
        <svg viewBox="0 0 260 220" className="gauge-svg" aria-label="Voltage circular gauge">
          {/* Background track */}
          <path
            d={trackPath}
            fill="none"
            stroke="var(--gauge-track)"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Active value arc */}
          {valuePath && (
            <path
              d={valuePath}
              fill="none"
              stroke={arcColor}
              strokeWidth="16"
              strokeLinecap="round"
              style={{ transition: 'stroke 0.25s ease' }}
            />
          )}

          {/* Threshold marker at 4.0 V */}
          <line
            x1={markerInner.x}
            y1={markerInner.y}
            x2={markerOuter.x}
            y2={markerOuter.y}
            stroke="var(--warning)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <text
            x={markerLabel.x}
            y={markerLabel.y}
            textAnchor="middle"
            dominantBaseline="middle"
            className="gauge-threshold-label"
          >
            {threshold.toFixed(1)}V
          </text>

          {/* Center readout */}
          <text x={cx} y={cy - 6} textAnchor="middle" className="gauge-value">
            {hasReading ? voltage.toFixed(2) : '--.--'}
          </text>
          <text x={cx} y={cy + 22} textAnchor="middle" className="gauge-unit">
            VOLTS
          </text>

          {/* Min / Max labels */}
          <text x="38" y="186" textAnchor="middle" className="gauge-scale-label">
            0 V
          </text>
          <text x="222" y="186" textAnchor="middle" className="gauge-scale-label">
            6 V
          </text>
        </svg>
      </div>
    </section>
  );
}
