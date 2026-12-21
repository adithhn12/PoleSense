import React from 'react';

export default function Header({
  deviceId,
  online,
  lastUpdate,
  theme,
  onToggleTheme,
}) {
  const formattedTime = lastUpdate
    ? new Date(lastUpdate * 1000).toLocaleTimeString()
    : 'No readings yet';

  return (
    <header className="header">
      <div className="header-left">
        <div className="brand">
          <span className="brand-icon" aria-hidden="true">⚡</span>
          <div>
            <h1 className="brand-title">PoleSense</h1>
            <p className="brand-subtitle">
              Device: <code>{deviceId || 'esp32-01'}</code>
            </p>
          </div>
        </div>
      </div>

      <div className="header-right">
        <div className={`status-pill ${online ? 'online' : 'offline'}`}>
          <span className="status-dot" />
          <span>{online ? 'Online' : 'Offline'}</span>
        </div>

        <div className="last-update">
          <span className="label">Last update</span>
          <span className="value">{formattedTime}</span>
        </div>

        <button
          type="button"
          className="theme-toggle"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
        </button>
      </div>
    </header>
  );
}
