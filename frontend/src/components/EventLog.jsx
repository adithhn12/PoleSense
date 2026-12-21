import React from 'react';

function formatTime(unixSeconds) {
  if (!unixSeconds) return '—';
  return new Date(unixSeconds * 1000).toLocaleString();
}

function formatDuration(seconds, active) {
  if (active) return 'Ongoing';
  if (seconds === null || seconds === undefined) return '—';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

export default function EventLog({ events }) {
  return (
    <section className="card events-card">
      <div className="card-header">
        <h2>Outage Event Log</h2>
        <span className="card-meta">{events.length} total</span>
      </div>

      {events.length === 0 ? (
        <p className="empty-state">No outage events recorded yet.</p>
      ) : (
        <div className="table-wrapper">
          <table className="events-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Device</th>
                <th>Start Time</th>
                <th>End Time</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {events.map((ev) => (
                <tr key={ev.id} className={ev.active ? 'event-active' : ''}>
                  <td>{ev.id}</td>
                  <td>
                    <code>{ev.device_id}</code>
                  </td>
                  <td>{formatTime(ev.start_time)}</td>
                  <td>{ev.active ? <span className="ongoing-pill">Active</span> : formatTime(ev.end_time)}</td>
                  <td>{formatDuration(ev.duration_seconds, ev.active)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
