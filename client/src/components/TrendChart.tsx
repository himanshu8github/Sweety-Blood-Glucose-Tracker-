import { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import type { ReadingRecord } from '../../../shared.ts';

interface TrendChartProps {
  rows: ReadingRecord[];
  day: string;
}

interface ChartPoint {
  dayNum: number;
  avg: number;
  count: number;
}

export function TrendChart({ rows, day }: TrendChartProps) {
  const [hovered, setHovered] = useState<ChartPoint | null>(null);

  const totalDays = Number(day.slice(-2));
  const points: ChartPoint[] = [];

  for (let d = 1; d <= totalDays; d++) {
    const matches = rows.filter((r) => Number(r.day.slice(-2)) === d);
    if (matches.length) {
      const avg = matches.reduce((sum, r) => sum + r.value, 0) / matches.length;
      points.push({ dayNum: d, avg, count: matches.length });
    }
  }

  if (!points.length) {
    return (
      <div className="chart-empty">
        <div className="empty-icon">
          <TrendingUp size={22} />
        </div>
        <strong>No trend data yet</strong>
        <p>Add readings this month to visualize your daily average curve.</p>
      </div>
    );
  }

  const width = 560;
  const height = 240;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const vals = points.map((p) => p.avg);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const minVal = Math.max(0, Math.floor((rawMin - 10) / 10) * 10);
  const maxVal = Math.ceil((rawMax + 10) / 10) * 10;
  const span = Math.max(40, maxVal - minVal);
  const step = Math.ceil(span / 4 / 10) * 10;

  const x = (d: number) =>
    padLeft + (plotW * (d - 1)) / Math.max(1, totalDays - 1);
  const y = (v: number) =>
    padTop + plotH - (plotH * (v - minVal)) / (step * 4);

  const linePoints = points.map((p) => `${x(p.dayNum)},${y(p.avg)}`).join(' ');
  const areaPoints = [
    `${x(points[0].dayNum)},${padTop + plotH}`,
    linePoints,
    `${x(points[points.length - 1].dayNum)},${padTop + plotH}`,
  ].join(' ');

  const xTickStep = Math.max(1, Math.ceil(totalDays / 7));
  const xTicks = Array.from({ length: totalDays }, (_, i) => i + 1).filter(
    (d) => d === 1 || d === totalDays || d % xTickStep === 0,
  );

  const monthLabel = new Date(day).toLocaleDateString('en-GB', {
    month: 'short',
    timeZone: 'UTC',
  });

  return (
    <div className="chart-wrap">
      <div className="chart-tooltip-bar">
        {hovered ? (
          <>
            <span className="tooltip-date">
              {hovered.dayNum} {monthLabel}
            </span>
            <strong className="tooltip-value">
              {hovered.avg.toFixed(1)} mg/dl
            </strong>
            <span className="tooltip-count">
              {hovered.count} reading{hovered.count === 1 ? '' : 's'}
            </span>
          </>
        ) : (
          <span className="tooltip-placeholder">
            Hover a data point to inspect daily average
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="trend-svg"
        role="img"
        aria-label="Month-to-date daily average glucose in mg/dl"
        onMouseLeave={() => setHovered(null)}
      >
        <defs>
          <linearGradient id="sweetyArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#111111" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#111111" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3, 4].map((i) => {
          const val = minVal + i * step;
          const posY = y(val);
          return (
            <g key={i}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={posY}
                y2={posY}
                stroke="#e5e5e7"
                strokeDasharray={i === 0 ? undefined : '4 4'}
              />
              <text
                x={padLeft - 10}
                y={posY + 4}
                textAnchor="end"
                className="axis-label"
              >
                {val}
              </text>
            </g>
          );
        })}

        {xTicks.map((d) => (
          <text
            key={d}
            x={x(d)}
            y={height - 10}
            textAnchor="middle"
            className="axis-label"
          >
            {d}
          </text>
        ))}

        <polygon fill="url(#sweetyArea)" points={areaPoints} />
        <polyline
          points={linePoints}
          fill="none"
          stroke="#111111"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {hovered && (
          <line
            x1={x(hovered.dayNum)}
            x2={x(hovered.dayNum)}
            y1={padTop}
            y2={padTop + plotH}
            stroke="#a1a1aa"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        )}

        {points.map((p) => {
          const isActive = hovered?.dayNum === p.dayNum;
          return (
            <g
              key={p.dayNum}
              className="chart-point"
              onMouseEnter={() => setHovered(p)}
            >
              <circle cx={x(p.dayNum)} cy={y(p.avg)} r="12" fill="transparent" />
              <circle
                cx={x(p.dayNum)}
                cy={y(p.avg)}
                r={isActive ? 6 : 4}
                fill={isActive ? '#111111' : '#ffffff'}
                stroke="#111111"
                strokeWidth="2.2"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
