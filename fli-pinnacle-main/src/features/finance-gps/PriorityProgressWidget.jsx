import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight } from 'lucide-react';
import { PRIORITIES, STATUS_OPTIONS } from './data/defaultGpsData.ts';
import {
  analyzeActivity,
  calcAllStrategiesAnalysis,
  calcGoalOverview,
  calcStatusBreakdown,
  formatFigure
} from './utils/compliance.ts';
import { DonutChart } from './components/DonutChart.tsx';

const STATUS_COLORS = {
  Completed: 'bg-emerald-500',
  'On track': 'bg-sky-500',
  'At risk': 'bg-amber-400',
  Delayed: 'bg-rose-500',
  'Not started': 'bg-slate-400'
};

const STATUS_TEXT = {
  Completed: 'text-emerald-700 dark:text-emerald-300',
  'On track': 'text-sky-700 dark:text-sky-300',
  'At risk': 'text-amber-700 dark:text-amber-300',
  Delayed: 'text-rose-700 dark:text-rose-300',
  'Not started': 'text-slate-600 dark:text-slate-300'
};

const RISK_COLORS = {
  'On Target': '#10B981',
  'Low Risk': '#0D9488',
  'Moderate Risk': '#F59E0B',
  'High Risk': '#E11D48'
};

export default function PriorityProgressWidget({
  gpsActivities,
  customStrategies,
  cardSurface,
  widgetOrder,
  onNavigate
}) {
  const [selectedStrategyKey, setSelectedStrategyKey] = useState(null);
  const strategiesAnalysis = useMemo(
    () => calcAllStrategiesAnalysis(gpsActivities, customStrategies),
    [gpsActivities, customStrategies]
  );
  const goalOverview = useMemo(
    () => calcGoalOverview(gpsActivities),
    [gpsActivities]
  );
  const activeStrategy = useMemo(
    () => strategiesAnalysis.find(strategy =>
      `${strategy.priority}::${strategy.strategy}` === selectedStrategyKey
    ) || strategiesAnalysis[0] || null,
    [strategiesAnalysis, selectedStrategyKey]
  );
  const strategyDonutSegments = useMemo(
    () => strategiesAnalysis.map(strategy => ({
      id: `${strategy.priority}::${strategy.strategy}`,
      label: `${strategy.priority} · ${strategy.strategy}`,
      value: Math.max(strategy.avgAchievementPct, 4),
      displayValue: `${strategy.avgAchievementPct}%`,
      color: strategy.color
    })),
    [strategiesAnalysis]
  );
  const riskDonutSegments = useMemo(
    () => [
      {
        id: 'on-target',
        label: 'On Target (100%)',
        value: goalOverview.onTargetCount,
        color: RISK_COLORS['On Target']
      },
      {
        id: 'low-risk',
        label: 'Low Risk (75–99%)',
        value: goalOverview.lowRiskCount,
        color: RISK_COLORS['Low Risk']
      },
      {
        id: 'moderate-risk',
        label: 'Moderate Risk (50–74%)',
        value: goalOverview.moderateRiskCount,
        color: RISK_COLORS['Moderate Risk']
      },
      {
        id: 'high-risk',
        label: 'High Risk (<50% / Delayed)',
        value: goalOverview.highRiskCount,
        color: RISK_COLORS['High Risk']
      }
    ],
    [goalOverview]
  );
  const priorities = useMemo(
    () => Object.values(PRIORITIES).map(meta => {
      const rows = gpsActivities.filter(activity => activity.p === meta.code);
      const analyses = rows.map(analyzeActivity);
      return {
        meta,
        total: rows.length,
        achievementAvg: rows.length
          ? Math.round(analyses.reduce((sum, analysis) => sum + analysis.clampedPct, 0) / rows.length)
          : 0,
        completedCount: rows.filter(activity => activity.status === 'Completed').length,
        monthsEntered: analyses.reduce((sum, analysis) => sum + analysis.monthsEntered, 0)
      };
    }),
    [gpsActivities]
  );
  const overallStatus = useMemo(
    () => calcStatusBreakdown(gpsActivities),
    [gpsActivities]
  );

  return (
    <section
      className={`rounded-3xl border p-4 ${cardSurface}`}
      style={{ order: widgetOrder }}
      aria-labelledby="finance-gps-summary-title"
    >
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <div>
            <h2
              id="finance-gps-summary-title"
              className="text-sm font-black text-[#0D2B5B] dark:text-amber-300"
            >
              Priority-Wise Progress &amp; Activity Status Breakdown
            </h2>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Live from Finance Department 1414 GPS · {gpsActivities.length} activities
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('finance-gps')}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-[10px] font-black text-[#0D2B5B] hover:bg-blue-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          Open GPS system <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </header>

      <div className="mb-4 flex flex-wrap gap-x-4 gap-y-2" aria-label="Overall activity status counts">
        {overallStatus.map(({ status, count }) => (
          <span key={status} className={`inline-flex items-center gap-1.5 text-[10px] font-bold ${STATUS_TEXT[status]}`}>
            <span className={`h-2 w-2 rounded-full ${STATUS_COLORS[status]}`} aria-hidden="true" />
            {status}: {count}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {priorities.map(priority => {
          const rows = gpsActivities.filter(activity => activity.p === priority.meta.code);
          const statuses = calcStatusBreakdown(rows);
          return (
            <article
              key={priority.meta.code}
              className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-900/40"
              aria-label={`${priority.meta.code} ${priority.meta.shortTitle}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wide text-amber-600 dark:text-amber-300">
                    {priority.meta.code} · {priority.total} activities
                  </div>
                  <h3 className="mt-1 text-xs font-extrabold leading-snug text-[#0D2B5B] dark:text-slate-100">
                    {priority.meta.shortTitle}
                  </h3>
                </div>
                <span className="shrink-0 text-sm font-black tabular-nums text-[#0D2B5B] dark:text-amber-300">
                  {priority.achievementAvg}%
                </span>
              </div>

              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                role="img"
                aria-label={`${priority.meta.code} target achievement: ${priority.achievementAvg}%`}
              >
                <div
                  className="h-full rounded-full bg-[#1E3A8A] transition-[width] dark:bg-amber-400"
                  style={{ width: `${priority.achievementAvg}%` }}
                />
              </div>
              <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                Average target achievement · {priority.completedCount} completed · {priority.monthsEntered} monthly actuals
              </div>

              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                {STATUS_OPTIONS.map(status => {
                  const count = statuses.find(item => item.status === status)?.count || 0;
                  return (
                    <span key={status} className={`inline-flex items-center gap-1 text-[9px] font-bold ${STATUS_TEXT[status]}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_COLORS[status]}`} aria-hidden="true" />
                      {status} {count}
                    </span>
                  );
                })}
              </div>
            </article>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-900/40 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-700">
            <div>
              <h3 className="text-xs font-black text-[#0D2B5B] dark:text-slate-100">
                Strategy Achievement Overview (Click a Strategy to Analyze)
              </h3>
              <p className="mt-1 text-[10px] text-slate-600 dark:text-slate-300">
                Select a strategy to view its activities, achievement and monthly actuals.
              </p>
            </div>
            <span className="text-[10px] font-mono tabular-nums text-slate-500">
              {strategiesAnalysis.length} strategies
            </span>
          </div>
          <div className="mt-3 flex flex-col items-center gap-3 md:flex-row">
            <DonutChart
              segments={strategyDonutSegments}
              centerLabel={`${goalOverview.overallAchievementPct}%`}
              centerSublabel="Overall Goal Achieved"
              size={164}
              strokeWidth={25}
              selectedId={activeStrategy
                ? `${activeStrategy.priority}::${activeStrategy.strategy}`
                : null}
              onSelectSegment={setSelectedStrategyKey}
            />
            <div className="max-h-56 w-full flex-1 space-y-1 overflow-y-auto pr-1">
              {strategiesAnalysis.map(strategy => {
                const key = `${strategy.priority}::${strategy.strategy}`;
                const isSelected = activeStrategy &&
                  `${activeStrategy.priority}::${activeStrategy.strategy}` === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={Boolean(isSelected)}
                    onClick={() => setSelectedStrategyKey(key)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                      isSelected
                        ? 'border-[#0D2B5B] bg-[#0D2B5B] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: strategy.color }}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[10px] font-bold">
                          {strategy.priority} · {strategy.strategy}
                        </span>
                        <span className={`block text-[9px] tabular-nums ${
                          isSelected ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                        }`}>
                          {strategy.activityCount} activities · Risk: {strategy.riskPct}%
                        </span>
                      </span>
                    </span>
                    <span className="shrink-0 text-[10px] font-black tabular-nums">
                      {strategy.avgAchievementPct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-900/40 xl:col-span-5">
          <div className="border-b border-slate-200 pb-2 dark:border-slate-700">
            <h3 className="text-xs font-black text-[#0D2B5B] dark:text-slate-100">
              Target vs Risk Exposure Breakdown
            </h3>
            <p className="mt-1 text-[10px] text-slate-600 dark:text-slate-300">
              Live risk assessment across {gpsActivities.length} 1414 GPS activities.
            </p>
          </div>
          <div className="my-3 flex flex-col items-center gap-3 sm:flex-row">
            <DonutChart
              segments={riskDonutSegments}
              centerLabel={`${goalOverview.overallRiskPct}%`}
              centerSublabel="Remaining Target Gap"
              size={148}
              strokeWidth={23}
            />
            <div className="w-full flex-1 space-y-2">
              {riskDonutSegments.map(segment => (
                <div key={segment.id} className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: segment.color }}
                    />
                    <span className="truncate text-slate-700 dark:text-slate-200">{segment.label}</span>
                  </span>
                  <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {segment.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-1.5 border-t border-slate-200 pt-2 text-[10px] text-slate-600 dark:border-slate-700 dark:text-slate-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              {goalOverview.highRiskCount + goalOverview.moderateRiskCount} activities need attention to close target gaps.
            </span>
          </div>
        </section>
      </div>

      {activeStrategy && (
        <section className="rounded-2xl border border-slate-200/80 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-900/40">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-700">
            <div className="flex items-start gap-2">
              <span
                className="mt-1 h-3 w-3 shrink-0 rounded-sm"
                style={{ backgroundColor: activeStrategy.color }}
              />
              <div>
                <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {PRIORITIES[activeStrategy.priority].fullTitle}
                </p>
                <h3 className="text-xs font-black text-[#0D2B5B] dark:text-slate-100">
                  {activeStrategy.strategy}
                </h3>
              </div>
            </div>
            <span className="text-[10px] font-black text-amber-700 dark:text-amber-300">
              {activeStrategy.riskLevel} · {activeStrategy.riskPct}% gap
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                <p className="text-[9px] text-slate-500 dark:text-slate-400">Average achievement</p>
                <p className="text-sm font-black text-[#0D2B5B] dark:text-amber-300">
                  {activeStrategy.avgAchievementPct}%
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800">
                <p className="text-[9px] text-slate-500 dark:text-slate-400">Completed activities</p>
                <p className="text-sm font-black text-[#0D2B5B] dark:text-amber-300">
                  {activeStrategy.achievedCount}/{activeStrategy.activityCount}
                </p>
              </div>
              <div className="col-span-2 grid grid-cols-4 gap-2">
                {([
                  { label: 'Dec', value: activeStrategy.monthlyAverages.dec },
                  { label: 'Jan', value: activeStrategy.monthlyAverages.jan },
                  { label: 'Feb', value: activeStrategy.monthlyAverages.feb },
                  { label: 'Mar', value: activeStrategy.monthlyAverages.mar }
                ]).map(month => (
                  <div key={month.label} className="text-center">
                    <p className="text-[9px] font-bold text-slate-500 dark:text-slate-400">{month.label}</p>
                    <p className="text-[10px] font-black tabular-nums text-slate-800 dark:text-slate-100">
                      {month.value === null ? '—' : `${month.value}%`}
                    </p>
                    <div className="mt-1 h-1.5 overflow-hidden rounded bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded"
                        style={{
                          width: `${month.value ?? 0}%`,
                          backgroundColor: month.value === null ? '#CBD5E1' : activeStrategy.color
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto lg:col-span-2">
              <table className="w-full text-left text-[10px]">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    <th className="py-1.5 pr-2 font-bold">Activity</th>
                    <th className="whitespace-nowrap px-2 py-1.5 text-right font-bold">Target</th>
                    <th className="whitespace-nowrap px-2 py-1.5 text-right font-bold">Achieved</th>
                    <th className="whitespace-nowrap px-2 py-1.5 text-right font-bold">Gap</th>
                    <th className="whitespace-nowrap py-1.5 pl-2 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {activeStrategy.activities.map(activity => {
                    const analysis = analyzeActivity(activity);
                    return (
                      <tr key={activity.ref}>
                        <td className="py-1.5 pr-2 text-slate-800 dark:text-slate-200">
                          <span className="mr-1 font-mono font-bold">{activity.ref}</span>
                          {activity.activity}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
                          {formatFigure(activity.target, activity.unit)}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
                          {formatFigure(analysis.achieved, activity.unit)}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
                          {formatFigure(analysis.remaining, activity.unit)}
                        </td>
                        <td className="whitespace-nowrap py-1.5 pl-2">{activity.status}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {activeStrategy.activities.length === 0 && (
                <p className="py-3 text-center text-[10px] text-slate-500 dark:text-slate-400">
                  No activities are assigned to this strategy yet.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </section>
  );
}
