import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Layers,
  Target,
  UserPlus,
  Users,
} from 'lucide-react';
import { PRIORITIES, STATUS_OPTIONS } from '../data/defaultGpsData';
import {
  ActivityStatus,
  DashboardFocus,
  GpsActivity,
  PriorityCode,
} from '../types/gps';
import {
  analyzeActivity,
  calcAllStrategiesAnalysis,
  calcEmployeeAnalysis,
  calcGoalOverview,
  calcStatusBreakdown,
  formatFigure,
} from '../utils/compliance';
import { calculateStrategyComplianceRatings } from '../utils/strategyCompliance.js';
import { DonutChart, DonutSegment } from './DonutChart';
import { RiskIndicator, StatusIndicator } from './StatusAndGrade';

interface DashboardViewProps {
  activities: GpsActivity[];
  customEmployees: string[];
  customStrategies: Record<PriorityCode, string[]>;
  onNavigateToMaster: (filter?: {
    priority?: PriorityCode | 'ALL';
    member?: string;
    status?: ActivityStatus | 'ALL';
  }) => void;
  onAddEmployee: (name: string) => void;
  managerNotes: Record<string, string>;
  onManagerNoteChange: (member: string, note: string) => void;
  canManageData: boolean;
}

const STATUS_COLORS: Record<ActivityStatus, string> = {
  Completed: '#10B981',
  'On track': '#0284C7',
  'At risk': '#F59E0B',
  Delayed: '#E11D48',
  'Not started': '#94A3B8',
};

const RISK_COLORS = {
  'On Target': '#10B981',
  'Low Risk': '#0D9488',
  'Moderate Risk': '#F59E0B',
  'High Risk': '#E11D48',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  activities,
  customEmployees,
  customStrategies,
  onNavigateToMaster,
  onAddEmployee,
  managerNotes,
  onManagerNoteChange,
  canManageData,
}) => {
  const [focus, setFocus] = useState<DashboardFocus>('goal');
  const [selectedStrategyKey, setSelectedStrategyKey] = useState<string | null>(
    null
  );
  const [scopePriorityFilter, setScopePriorityFilter] = useState<
    PriorityCode | 'ALL'
  >('ALL');
  const [scopeStatusFilter, setScopeStatusFilter] = useState<
    ActivityStatus | 'ALL'
  >('ALL');
  const [newEmpName, setNewEmpName] = useState('');
  const [empMsg, setEmpMsg] = useState('');

  const goalOverview = useMemo(
    () => calcGoalOverview(activities),
    [activities]
  );

  const strategiesAnalysis = useMemo(
    () => calcAllStrategiesAnalysis(activities, customStrategies),
    [activities, customStrategies]
  );

  const employeeAnalysis = useMemo(
    () => calcEmployeeAnalysis(activities, customEmployees),
    [activities, customEmployees]
  );

  const strategyComplianceRatings = useMemo(
    () =>
      calculateStrategyComplianceRatings(
        activities,
        employeeAnalysis.map((employee) => employee.member),
        (activity) => analyzeActivity(activity).clampedPct
      ),
    [activities, employeeAnalysis]
  );

  const statusBreakdown = useMemo(
    () => calcStatusBreakdown(activities),
    [activities]
  );

  const activeStrategy = useMemo(() => {
    if (strategiesAnalysis.length === 0) return null;
    const match = strategiesAnalysis.find(
      (s) => `${s.priority}::${s.strategy}` === selectedStrategyKey
    );
    return match || strategiesAnalysis[0];
  }, [strategiesAnalysis, selectedStrategyKey]);

  const deptAvgCompliance = useMemo(() => {
    const active = employeeAnalysis.filter((e) => e.total > 0);
    if (active.length === 0) return 0;
    return Math.round(
      active.reduce((s, e) => s + e.avgAchievementPct, 0) / active.length
    );
  }, [employeeAnalysis]);

  const strategyDonutSegments: DonutSegment[] = useMemo(
    () =>
      strategiesAnalysis.map((s) => ({
        id: `${s.priority}::${s.strategy}`,
        label: `${s.priority} · ${s.strategy}`,
        value: Math.max(s.avgAchievementPct, 4),
        displayValue: `${s.avgAchievementPct}%`,
        color: s.color,
      })),
    [strategiesAnalysis]
  );

  const goalRiskDonutSegments: DonutSegment[] = useMemo(
    () => [
      {
        id: 'on-target',
        label: 'On Target (100%)',
        value: goalOverview.onTargetCount,
        color: RISK_COLORS['On Target'],
      },
      {
        id: 'low-risk',
        label: 'Low Risk (75–99%)',
        value: goalOverview.lowRiskCount,
        color: RISK_COLORS['Low Risk'],
      },
      {
        id: 'mod-risk',
        label: 'Moderate Risk (50–74%)',
        value: goalOverview.moderateRiskCount,
        color: RISK_COLORS['Moderate Risk'],
      },
      {
        id: 'high-risk',
        label: 'High Risk (<50% / Delayed)',
        value: goalOverview.highRiskCount,
        color: RISK_COLORS['High Risk'],
      },
    ],
    [goalOverview]
  );

  const employeeRiskDonutSegments: DonutSegment[] = useMemo(() => {
    const withTasks = employeeAnalysis.filter((e) => e.total > 0);
    return [
      {
        id: 'emp-ontarget',
        label: 'On Target (100%)',
        value: withTasks.filter((e) => e.riskLevel === 'On Target').length,
        color: RISK_COLORS['On Target'],
      },
      {
        id: 'emp-low',
        label: 'Low Risk (75–99%)',
        value: withTasks.filter((e) => e.riskLevel === 'Low Risk').length,
        color: RISK_COLORS['Low Risk'],
      },
      {
        id: 'emp-mod',
        label: 'Moderate Risk (50–74%)',
        value: withTasks.filter((e) => e.riskLevel === 'Moderate Risk').length,
        color: RISK_COLORS['Moderate Risk'],
      },
      {
        id: 'emp-high',
        label: 'High Risk (<50%)',
        value: withTasks.filter((e) => e.riskLevel === 'High Risk').length,
        color: RISK_COLORS['High Risk'],
      },
    ];
  }, [employeeAnalysis]);

  const statusDonutSegments: DonutSegment[] = useMemo(
    () =>
      statusBreakdown.map((sb) => ({
        id: sb.status,
        label: sb.status,
        value: sb.count,
        displayValue: `${sb.count} (${sb.pct}%)`,
        color: STATUS_COLORS[sb.status],
      })),
    [statusBreakdown]
  );

  const scopeFilteredActivities = useMemo(() => {
    return activities.filter((a) => {
      if (scopePriorityFilter !== 'ALL' && a.p !== scopePriorityFilter)
        return false;
      if (scopeStatusFilter !== 'ALL' && a.status !== scopeStatusFilter)
        return false;
      return true;
    });
  }, [activities, scopePriorityFilter, scopeStatusFilter]);

  const handleQuickAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newEmpName.trim();
    if (!trimmed) return;
    if (
      trimmed.toLowerCase() === 'nipuni' ||
      trimmed.toLowerCase() === 'janaka'
    ) {
      setEmpMsg('Nipuni and Janaka are excluded from this system.');
      return;
    }
    onAddEmployee(trimmed);
    setNewEmpName('');
    setEmpMsg(`Added "${trimmed}" to the department roster.`);
  };

  return (
    <div className="space-y-6">
      {/* 3 Interactive Executive Cards (Evidence & Completion card removed) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setFocus('goal')}
          className={`text-left rounded-lg p-5 border transition-all cursor-pointer ${
            focus === 'goal'
              ? 'bg-white border-[#1E3A8A] ring-2 ring-[#1E3A8A]/15'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              Overall Goal Progress
            </span>
            <Target className="w-4 h-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {goalOverview.overallAchievementPct}%
            </span>
            <span className="text-xs font-semibold text-amber-700 font-mono tabular-nums">
              {goalOverview.overallRiskPct}% Target Gap
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#2563EB] via-[#0D9488] to-[#10B981] rounded-full transition-all duration-300"
              style={{ width: `${goalOverview.overallAchievementPct}%` }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-600">
            Click to explore Strategy Donut &amp; Target vs Actual analysis
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFocus('compliance')}
          className={`text-left rounded-lg p-5 border transition-all cursor-pointer ${
            focus === 'compliance'
              ? 'bg-white border-[#0D9488] ring-2 ring-[#0D9488]/15'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              Dept Strategy Compliance
            </span>
            <Users className="w-4 h-4 text-[#0D9488]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-[#0F2942] font-mono tabular-nums">
              {deptAvgCompliance}%
            </span>
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              {employeeAnalysis.length} Active Team Members
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#0D9488] to-[#10B981] rounded-full transition-all duration-300"
              style={{ width: `${deptAvgCompliance}%` }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-600">
            Click to view employee-wise target vs achievement charts
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFocus('scope')}
          className={`text-left rounded-lg p-5 border transition-all cursor-pointer ${
            focus === 'scope'
              ? 'bg-white border-[#7C3AED] ring-2 ring-[#7C3AED]/15'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              1414 GPS Execution Scope
            </span>
            <Layers className="w-4 h-4 text-[#7C3AED]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-slate-900 font-mono tabular-nums">
              {activities.length} Activities
            </span>
            <span className="text-xs font-semibold text-emerald-700 font-mono tabular-nums">
              {goalOverview.achievedCount} Achieved
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#7C3AED] to-[#2563EB] rounded-full transition-all duration-300"
              style={{
                width: `${
                  activities.length
                    ? Math.round(
                        (goalOverview.achievedCount / activities.length) * 100
                      )
                    : 0
                }%`,
              }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-600">
            Click to view activity-wise achieved status &amp; target gaps
          </div>
        </button>
      </div>

      {/* VIEW 1: OVERALL GOAL PROGRESS (Colorful Strategy Donuts + Dynamic Strategy Analyzer + Responsible Owners Side Panel) */}
      {focus === 'goal' && (
        <div className="space-y-6">
          {/* Top Donut Visuals */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Colorful Strategy Mix Donut */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Strategy Achievement Overview (Click a Strategy to Analyze)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Each strategy is color-coded. Select any strategy segment or item to update the analytical dashboard below.
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {strategiesAnalysis.length} Strategies
                </span>
              </div>

              <div className="mt-5 flex flex-col sm:flex-row items-center gap-6 flex-1">
                <DonutChart
                  segments={strategyDonutSegments}
                  centerLabel={`${goalOverview.overallAchievementPct}%`}
                  centerSublabel="Overall Goal Achieved"
                  size={220}
                  strokeWidth={32}
                  selectedId={
                    activeStrategy
                      ? `${activeStrategy.priority}::${activeStrategy.strategy}`
                      : null
                  }
                  onSelectSegment={(id) => setSelectedStrategyKey(id)}
                />

                <div className="flex-1 w-full max-h-[260px] overflow-y-auto pr-1 space-y-1.5">
                  {strategiesAnalysis.map((st) => {
                    const key = `${st.priority}::${st.strategy}`;
                    const isSelected =
                      activeStrategy &&
                      `${activeStrategy.priority}::${activeStrategy.strategy}` ===
                        key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedStrategyKey(key)}
                        className={`w-full text-left px-3 py-2 rounded-md border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50/70 hover:bg-slate-100 text-slate-800 border-slate-200/80'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-sm shrink-0"
                            style={{ backgroundColor: st.color }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {st.priority} · {st.strategy}
                            </div>
                            <div
                              className={`text-[11px] tabular-nums ${
                                isSelected ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {st.activityCount} activities · Risk: {st.riskPct}%
                            </div>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-xs tabular-nums shrink-0">
                          {st.avgAchievementPct}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Target Risk Exposure Donut */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
              <div className="pb-3 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">
                  Target vs Risk Exposure Breakdown
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live risk assessment across all {activities.length} activities against FY 2026/27 targets.
                </p>
              </div>

              <div className="my-4 flex flex-col sm:flex-row items-center gap-5">
                <DonutChart
                  segments={goalRiskDonutSegments}
                  centerLabel={`${goalOverview.overallRiskPct}%`}
                  centerSublabel="Remaining Target Gap"
                  size={190}
                  strokeWidth={28}
                />
                <div className="flex-1 w-full space-y-2.5">
                  {goalRiskDonutSegments.map((seg) => (
                    <div
                      key={seg.id}
                      className="flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="text-slate-700 font-medium">
                          {seg.label}
                        </span>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-slate-900">
                        {seg.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {goalOverview.highRiskCount + goalOverview.moderateRiskCount}{' '}
                    activities need attention to close target gaps
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateToMaster()}
                  className="font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Update Figures
                </button>
              </div>
            </section>
          </div>

          {/* Dynamic Selected Strategy Deep-Dive + Responsible Owners Side Panel */}
          {activeStrategy && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 8 cols: Strategy Performance & Monthly Actuals vs Target */}
              <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-slate-100">
                  <div className="flex items-start gap-3">
                    <span
                      className="w-3.5 h-3.5 rounded-sm mt-1 shrink-0"
                      style={{ backgroundColor: activeStrategy.color }}
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-500">
                        {PRIORITIES[activeStrategy.priority].fullTitle}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">
                        {activeStrategy.strategy}
                      </h3>
                    </div>
                  </div>
                  <RiskIndicator
                    riskLevel={activeStrategy.riskLevel}
                    riskPct={activeStrategy.riskPct}
                  />
                </div>

                {/* Strategy Donut + Monthly Dec 31 – Mar Actual Trajectory */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                  <div className="md:col-span-5 flex items-center gap-4">
                    <DonutChart
                      segments={[
                        {
                          id: 'achieved',
                          label: 'Achieved vs Target',
                          value: activeStrategy.avgAchievementPct,
                          color: activeStrategy.color,
                        },
                        {
                          id: 'remaining',
                          label: 'Remaining / Target Risk',
                          value: activeStrategy.riskPct,
                          color: '#E2E8F0',
                        },
                      ]}
                      centerLabel={`${activeStrategy.avgAchievementPct}%`}
                      centerSublabel="Target Achieved"
                      size={156}
                      strokeWidth={22}
                    />
                    <div className="space-y-2 text-xs">
                      <div>
                        <div className="text-slate-500">Achieved Tasks</div>
                        <div className="font-mono font-bold text-slate-900 tabular-nums">
                          {activeStrategy.achievedCount} /{' '}
                          {activeStrategy.activityCount}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Remaining Gap</div>
                        <div className="font-mono font-bold text-amber-700 tabular-nums">
                          {activeStrategy.riskPct}%
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Monthly Trajectory Dec 31 -> Mar */}
                  <div className="md:col-span-7 bg-slate-50 border border-slate-200/80 rounded-lg p-4">
                    <div className="flex items-center justify-between text-xs mb-3">
                      <span className="font-semibold text-slate-800">
                        Monthly Actual Progress vs Target (FY 2026/27)
                      </span>
                      <span className="text-slate-500 font-mono">
                        Dec 31 – Mar 31
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-3 items-end h-28">
                      {(
                        [
                          { label: 'Dec 31', val: activeStrategy.monthlyAverages.dec },
                          { label: 'Jan', val: activeStrategy.monthlyAverages.jan },
                          { label: 'Feb', val: activeStrategy.monthlyAverages.feb },
                          { label: 'Mar', val: activeStrategy.monthlyAverages.mar },
                        ] as const
                      ).map((m) => (
                        <div
                          key={m.label}
                          className="flex flex-col items-center h-full justify-end gap-1.5"
                        >
                          <span className="text-[11px] font-mono font-bold tabular-nums text-slate-800">
                            {m.val !== null ? `${m.val}%` : '—'}
                          </span>
                          <div className="w-full max-w-[44px] h-16 bg-slate-200/70 rounded overflow-hidden flex items-end">
                            <div
                              className="w-full rounded-t transition-all duration-200"
                              style={{
                                height: `${m.val ?? 0}%`,
                                backgroundColor:
                                  m.val !== null ? activeStrategy.color : '#CBD5E1',
                              }}
                            />
                          </div>
                          <span className="text-[11px] font-medium text-slate-600">
                            {m.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Activities under this Strategy */}
                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                        <th className="py-2 px-3 font-semibold">Ref</th>
                        <th className="py-2 px-3 font-semibold">Activity</th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Target
                        </th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Achieved
                        </th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Gap Left
                        </th>
                        <th className="py-2 px-3 font-semibold">Risk</th>
                        <th className="py-2 px-3 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeStrategy.activities.map((act) => {
                        const an = analyzeActivity(act);
                        return (
                          <tr key={act.ref} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                              {act.ref}
                            </td>
                            <td className="py-2 px-3 text-slate-800">
                              <div>{act.activity}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {act.freq} · Due {act.due}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                              {formatFigure(act.target, act.unit)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                              {formatFigure(an.achieved, act.unit)} ({an.achievementPct}%)
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                              {formatFigure(an.remaining, act.unit)}
                            </td>
                            <td className="py-2 px-3">
                              <RiskIndicator riskLevel={an.riskLevel} />
                            </td>
                            <td className="py-2 px-3">
                              <StatusIndicator status={act.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Right 4 cols: Responsible Owners Side Panel */}
              <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                <div className="pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-900">
                    Strategy Accountability &amp; Performance
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Employees responsible for this strategy and their current target achievement.
                  </p>
                </div>

                <div className="space-y-3">
                  {activeStrategy.owners.map((owner) => (
                    <div
                      key={owner.member}
                      className="p-3 rounded-md border border-slate-200 bg-slate-50/60 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToMaster({ member: owner.member })
                          }
                          className="text-sm font-bold text-[#1E3A8A] hover:underline cursor-pointer"
                        >
                          {owner.member}
                        </button>
                        <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                          {owner.avgAchievementPct}%
                        </span>
                      </div>

                      <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${owner.avgAchievementPct}%`,
                            backgroundColor: activeStrategy.color,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                        <span>
                          {owner.achievedCount}/{owner.activityCount} activities
                          achieved
                        </span>
                        <RiskIndicator riskLevel={owner.riskLevel} />
                      </div>
                    </div>
                  ))}
                </div>
              </aside>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: DEPT STRATEGY COMPLIANCE (Employee-wise Target vs Achievement Charts) */}
      {focus === 'compliance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Employee Risk Distribution Donut */}
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
              <div className="pb-3 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">
                  Team Target Compliance Distribution
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Share of active team members by target achievement and risk band.
                </p>
              </div>

              <div className="my-5 flex flex-col sm:flex-row items-center gap-5">
                <DonutChart
                  segments={employeeRiskDonutSegments}
                  centerLabel={`${deptAvgCompliance}%`}
                  centerSublabel="Team Avg Target"
                  size={200}
                  strokeWidth={30}
                />
                <div className="flex-1 w-full space-y-2.5">
                  {employeeRiskDonutSegments.map((seg) => (
                    <div
                      key={seg.id}
                      className="flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0"
                          style={{ backgroundColor: seg.color }}
                        />
                        <span className="text-slate-700 font-medium">
                          {seg.label}
                        </span>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-slate-900">
                        {seg.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Add Employee */}
              <form
                onSubmit={handleQuickAddEmployee}
                className="pt-3 border-t border-slate-100 space-y-2"
              >
                <div className="text-xs font-semibold text-slate-700">
                  Add New Team Member
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newEmpName}
                    onChange={(e) => setNewEmpName(e.target.value)}
                    placeholder="Enter employee name..."
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:outline-none focus:border-[#1E3A8A]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0D9488] rounded-md hover:bg-teal-800 cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
                {empMsg && (
                  <div className="text-[11px] font-medium text-teal-800">
                    {empMsg}
                  </div>
                )}
              </form>
            </section>

            {/* Employee Target vs Achievement Bar Chart */}
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Employee Target vs Achievement Chart
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Visual comparison of target attainment (%) and remaining target gap per employee.
                  </p>
                </div>
                <BarChart3 className="w-4 h-4 text-slate-400" />
              </div>

              <div className="mt-4 space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {employeeAnalysis.map((emp) => {
                  const barColor = RISK_COLORS[emp.riskLevel];
                  return (
                    <div key={emp.member} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToMaster({ member: emp.member })
                          }
                          className="font-semibold text-slate-900 hover:text-[#1E3A8A] hover:underline cursor-pointer"
                        >
                          {emp.member}{' '}
                          <span className="text-slate-400 font-normal tabular-nums">
                            ({emp.total} tasks · {emp.achievedCount} achieved)
                          </span>
                        </button>
                        <div className="flex items-center gap-2.5 font-mono tabular-nums">
                          <span className="font-bold text-slate-900">
                            {emp.avgAchievementPct}%
                          </span>
                          <span className="text-[11px] text-slate-500">
                            ({emp.riskPct}% left)
                          </span>
                        </div>
                      </div>
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${emp.avgAchievementPct}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* VIEW 3: 1414 GPS EXECUTION SCOPE (Activity-wise Achievement & Status) */}
      {focus === 'scope' && (
        <div className="space-y-6">
          {/* Top Donut Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
              <div className="pb-3 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">
                  Activity Execution Status Donut
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any status slice to filter the activity achievement table below.
                </p>
              </div>
              <div className="mt-4 flex flex-col sm:flex-row items-center gap-6">
                <DonutChart
                  segments={statusDonutSegments}
                  centerLabel={`${activities.length}`}
                  centerSublabel="Total Activities"
                  size={195}
                  strokeWidth={28}
                  selectedId={
                    scopeStatusFilter === 'ALL' ? null : scopeStatusFilter
                  }
                  onSelectSegment={(id) =>
                    setScopeStatusFilter((prev) =>
                      prev === id ? 'ALL' : (id as ActivityStatus)
                    )
                  }
                />
                <div className="flex-1 w-full space-y-2">
                  {statusBreakdown.map((sb) => (
                    <button
                      key={sb.status}
                      type="button"
                      onClick={() =>
                        setScopeStatusFilter((prev) =>
                          prev === sb.status ? 'ALL' : sb.status
                        )
                      }
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs cursor-pointer transition-colors ${
                        scopeStatusFilter === sb.status
                          ? 'bg-slate-900 text-white'
                          : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: STATUS_COLORS[sb.status] }}
                        />
                        {sb.status}
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        {sb.count} ({sb.pct}%)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Priority Achievement Summary */}
            <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
              <div className="pb-3 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">
                  Priority-Wise Achievement Progress
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click a Priority to filter activities below.
                </p>
              </div>
              <div className="mt-4 space-y-3.5">
                {(['P1', 'P2', 'P3', 'P4'] as PriorityCode[]).map((pk, idx) => {
                  const rows = activities.filter((a) => a.p === pk);
                  const avg = rows.length
                    ? Math.round(
                        rows.reduce(
                          (s, r) => s + analyzeActivity(r).clampedPct,
                          0
                        ) / rows.length
                      )
                    : 0;
                  const achieved = rows.filter(
                    (r) => analyzeActivity(r).isAchieved
                  ).length;
                  const colors = ['#2563EB', '#0D9488', '#7C3AED', '#EA580C'];
                  const isSel = scopePriorityFilter === pk;
                  return (
                    <button
                      key={pk}
                      type="button"
                      onClick={() =>
                        setScopePriorityFilter((prev) =>
                          prev === pk ? 'ALL' : pk
                        )
                      }
                      className={`w-full text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                        isSel
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">
                          {PRIORITIES[pk].fullTitle}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-slate-900">
                          {avg}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${avg}%`,
                            backgroundColor: colors[idx],
                          }}
                        />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                        {achieved} of {rows.length} activities achieved
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Activity-wise Achieved / Not Achieved Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Activity-Wise Achievement &amp; Status Register
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  Showing {scopeFilteredActivities.length} of {activities.length}{' '}
                  activities
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  aria-label="Filter scope by priority"
                  value={scopePriorityFilter}
                  onChange={(e) =>
                    setScopePriorityFilter(
                      e.target.value as PriorityCode | 'ALL'
                    )
                  }
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                >
                  <option value="ALL">All Priorities</option>
                  <option value="P1">P1</option>
                  <option value="P2">P2</option>
                  <option value="P3">P3</option>
                  <option value="P4">P4</option>
                </select>
                <select
                  aria-label="Filter scope by status"
                  value={scopeStatusFilter}
                  onChange={(e) =>
                    setScopeStatusFilter(
                      e.target.value as ActivityStatus | 'ALL'
                    )
                  }
                  className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                >
                  <option value="ALL">All Statuses</option>
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[520px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#0F2942] text-white">
                    <th className="py-2.5 px-3 font-semibold">Ref</th>
                    <th className="py-2.5 px-3 font-semibold min-w-[220px]">
                      Activity
                    </th>
                    <th className="py-2.5 px-3 font-semibold">Owner(s)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Target
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Achieved
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Remaining
                    </th>
                    <th className="py-2.5 px-3 font-semibold">Achieved?</th>
                    <th className="py-2.5 px-3 font-semibold">Risk</th>
                    <th className="py-2.5 px-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {scopeFilteredActivities.map((a) => {
                    const an = analyzeActivity(a);
                    return (
                      <tr key={a.ref} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {a.ref}
                        </td>
                        <td className="py-2.5 px-3 text-slate-800">
                          <div className="font-medium">{a.activity}</div>
                          <div className="text-[11px] text-slate-500">
                            {a.p} · {a.strategy}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-medium">
                          {a.ownerDetail || a.owner}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatFigure(a.target, a.unit)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                          {formatFigure(an.achieved, a.unit)} ({an.achievementPct}%)
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                          {formatFigure(an.remaining, a.unit)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {an.isAchieved ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Achieved
                            </span>
                          ) : (
                            <span className="text-slate-600 font-medium">
                              In Progress ({an.achievementPct}%)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <RiskIndicator riskLevel={an.riskLevel} />
                        </td>
                        <td className="py-2.5 px-3">
                          <StatusIndicator status={a.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Employee Strategy Compliance Rating
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Score = 50% execution status + 30% Dec–Mar GPS achievement + 20%
              evidence verified.
            </p>
          </div>
          <span className="text-xs text-slate-500">
            Evidence verification and manager notes are available to GPS managers.
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[980px] text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0F2942] text-white">
                <th className="py-2.5 px-3 font-semibold">Employee</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Activities
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Completed
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Avg. GPS Progress
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Evidence Rate
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Compliance Score
                </th>
                <th className="py-2.5 px-3 font-semibold">Strategy Rating</th>
                <th className="py-2.5 px-3 font-semibold min-w-[190px]">
                  Manager Review Note
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {strategyComplianceRatings
                .slice()
                .sort(
                  (a, b) =>
                    b.score - a.score || a.member.localeCompare(b.member)
                )
                .map((rating) => (
                  <tr key={rating.member} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-semibold">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigateToMaster({ member: rating.member })
                        }
                        className="text-[#1E3A8A] hover:underline"
                      >
                        {rating.member}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {rating.total}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {rating.completed} / {rating.total}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {rating.avgProgress}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {rating.evidenceRate}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                      {rating.score}%
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 font-semibold ${
                          rating.grade === 'A+' || rating.grade === 'A'
                            ? 'bg-emerald-50 text-emerald-700'
                            : rating.grade === 'B'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {rating.grade} — {rating.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        key={`${rating.member}:${managerNotes[rating.member] || ''}`}
                        aria-label={`Manager review note for ${rating.member}`}
                        maxLength={5000}
                        defaultValue={managerNotes[rating.member] || ''}
                        placeholder="Add manager remark..."
                        disabled={!canManageData}
                        onBlur={(event) => {
                          const note = event.currentTarget.value;
                          if (note !== (managerNotes[rating.member] || '')) {
                            onManagerNoteChange(rating.member, note);
                          }
                        }}
                        className="w-full min-w-[180px] rounded border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 disabled:bg-slate-50 disabled:text-slate-500"
                      />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
