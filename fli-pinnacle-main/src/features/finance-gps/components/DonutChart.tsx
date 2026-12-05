import React, { useState } from 'react';

export interface DonutSegment {
  id: string;
  label: string;
  value: number;
  displayValue?: string;
  color: string;
}

interface DonutChartProps {
  segments: DonutSegment[];
  centerLabel: string;
  centerSublabel?: string;
  size?: number;
  strokeWidth?: number;
  selectedId?: string | null;
  onSelectSegment?: (id: string) => void;
}

export const DonutChart: React.FC<DonutChartProps> = ({
  segments,
  centerLabel,
  centerSublabel,
  size = 210,
  strokeWidth = 30,
  selectedId,
  onSelectSegment,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const positiveSegments = segments.filter((s) => s.value > 0);
  const total = positiveSegments.reduce((sum, s) => sum + s.value, 0);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const cx = size / 2;
  const cy = size / 2;

  const chartSegments = positiveSegments.map((seg, index) => {
    const fraction = seg.value / total;
    const offset = positiveSegments
      .slice(0, index)
      .reduce((sum, previous) => sum + (previous.value / total) * circumference, 0);
    const gap = positiveSegments.length > 1 ? 3 : 0;
    return {
      seg,
      dashLength: Math.max(0, fraction * circumference - gap),
      dashOffset: -offset,
    };
  });

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
        role="img"
        aria-label={centerLabel}
      >
        {/* Background track */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="#F1F5F9"
          strokeWidth={strokeWidth}
        />

        {total > 0 &&
          chartSegments.map(({ seg, dashLength, dashOffset }) => {
            const isActive =
              selectedId === seg.id || hoveredId === seg.id;

            return (
              <circle
                key={seg.id}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={isActive ? strokeWidth + 5 : strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectSegment?.(seg.id)}
                className={`transition-all duration-150 ${
                  onSelectSegment ? 'cursor-pointer' : ''
                }`}
                style={{
                  opacity:
                    selectedId && selectedId !== seg.id && hoveredId !== seg.id
                      ? 0.55
                      : 1,
                }}
              >
                <title>
                  {seg.label}: {seg.displayValue ?? seg.value}
                </title>
              </circle>
            );
          })}
      </svg>

      {/* Center Label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
        <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums leading-none">
          {centerLabel}
        </span>
        {centerSublabel && (
          <span className="mt-1 text-[11px] font-medium text-slate-500 leading-tight max-w-[110px]">
            {centerSublabel}
          </span>
        )}
      </div>
    </div>
  );
};
