import React, { useId } from 'react';

interface SparklineProps {
  data: number[];
  color: string;
  fillColor?: string;
  height?: number;
  min?: number;
  max?: number;
}

export const Sparkline: React.FC<SparklineProps> = ({
  data,
  color,
  fillColor,
  height = 32,
  min,
  max,
}) => {
  const gradientId = `sparkline-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (!data || data.length === 0) {
    return (
      <div
        style={{ height }}
        className="d-flex align-items-center justify-content-center text-slate-500 font-mono text-[10px]"
      >
        Sem histórico
      </div>
    );
  }

  const minVal = min !== undefined ? min : Math.min(...data);
  const maxVal = max !== undefined ? max : Math.max(...data);
  const range = maxVal - minVal || 1;

  const points = data.map((val, idx) => {
    const x = (idx / Math.max(data.length - 1, 1)) * 100;
    const y = 28 - Math.min(1, Math.max(0, (val - minVal) / range)) * 22;
    return { x, y };
  });

  const linePath = points.reduce(
    (acc, pt, idx) =>
      idx === 0 ? `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}` : `${acc} L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
    ''
  );
  const areaPath = `${linePath} L 100 32 L 0 32 Z`;

  return (
    <svg
      viewBox="0 0 100 32"
      className="w-100"
      style={{ height, overflow: 'visible' }}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.4" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      {fillColor !== 'none' && <path d={areaPath} fill={`url(#${gradientId})`} />}
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {points.length > 0 && (
        <circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="2.5" fill={color} />
      )}
    </svg>
  );
};
