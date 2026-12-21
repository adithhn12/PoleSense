import React, { useEffect, useRef } from 'react';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
  Legend,
} from 'chart.js';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
  Legend
);

const FIVE_MINUTES_SEC = 5 * 60;

export default function VoltageChart({ readings, threshold = 4.0, theme }) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  const latestTs =
    readings.length > 0 ? readings[readings.length - 1].timestamp : Math.floor(Date.now() / 1000);
  const cutoff = latestTs - FIVE_MINUTES_SEC;
  const recent = readings.filter((r) => r.timestamp >= cutoff);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    const isDark = theme === 'dark';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
    const textColor = isDark ? '#94a3b8' : '#475569';

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Line Voltage (V)',
            data: [],
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.12)',
            borderWidth: 2.5,
            pointRadius: 2,
            pointHoverRadius: 5,
            tension: 0.25,
            fill: true,
          },
          {
            label: `Threshold (${threshold.toFixed(1)} V)`,
            data: [],
            borderColor: '#f59e0b',
            borderWidth: 1.5,
            borderDash: [6, 6],
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            labels: { color: textColor },
          },
          tooltip: {
            callbacks: {
              label: (item) => `${item.dataset.label}: ${Number(item.raw).toFixed(2)} V`,
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: textColor,
              maxTicksLimit: 8,
            },
            grid: { color: gridColor },
          },
          y: {
            min: 0,
            max: 6,
            ticks: {
              color: textColor,
              stepSize: 1,
              callback: (val) => `${val} V`,
            },
            grid: { color: gridColor },
          },
        },
      },
    });

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [theme, threshold]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const labels = recent.map((r) => new Date(r.timestamp * 1000).toLocaleTimeString());
    const values = recent.map((r) => r.voltage);
    const thresholdLine = recent.map(() => threshold);

    chart.data.labels = labels;
    chart.data.datasets[0].data = values;
    chart.data.datasets[1].data = thresholdLine;
    chart.update('none');
  }, [recent, threshold]);

  return (
    <section className="card chart-card">
      <div className="card-header">
        <h2>Voltage History (Last 5 Minutes)</h2>
        <span className="card-meta">{recent.length} samples</span>
      </div>
      <div className="chart-container">
        <canvas ref={canvasRef} />
      </div>
    </section>
  );
}
