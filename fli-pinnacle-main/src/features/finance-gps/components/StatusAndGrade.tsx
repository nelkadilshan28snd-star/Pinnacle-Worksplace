import React from 'react';
import { ActivityStatus, RiskLevel } from '../types/gps';

export function StatusIndicator({ status }: { status: ActivityStatus }) {
  const styles: Record<ActivityStatus, string> = {
    Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'On track': 'bg-sky-50 text-sky-800 border-sky-200',
    'At risk': 'bg-amber-50 text-amber-800 border-amber-200',
    Delayed: 'bg-rose-50 text-rose-800 border-rose-200',
    'Not started': 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-block px-2 py-0.5 text-xs font-semibold border rounded whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function RiskIndicator({
  riskLevel,
  riskPct,
}: {
  riskLevel: RiskLevel;
  riskPct?: number;
}) {
  const styles: Record<RiskLevel, string> = {
    'On Target': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'Low Risk': 'bg-teal-50 text-teal-800 border-teal-200',
    'Moderate Risk': 'bg-amber-50 text-amber-800 border-amber-200',
    'High Risk': 'bg-rose-50 text-rose-800 border-rose-200',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold border rounded whitespace-nowrap ${styles[riskLevel]}`}
    >
      <span>{riskLevel}</span>
      {typeof riskPct === 'number' && riskPct > 0 && (
        <span className="font-mono tabular-nums opacity-80">
          ({riskPct}% gap)
        </span>
      )}
    </span>
  );
}
