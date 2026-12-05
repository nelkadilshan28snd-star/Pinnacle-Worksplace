import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Search, Trash2, UserPlus, X } from 'lucide-react';
import {
  FREQUENCY_OPTIONS,
  PRIORITIES,
  STATUS_OPTIONS,
  UNIT_OPTIONS,
} from '../data/defaultGpsData';
import {
  ActivityStatus,
  CalcMode,
  FrequencyType,
  GpsActivity,
  PriorityCode,
  TargetUnit,
} from '../types/gps';
import {
  analyzeActivity,
  formatFigure,
  getAllMembers,
  getStrategiesForPriority,
  splitOwners,
} from '../utils/compliance';
import { RiskIndicator, StatusIndicator } from './StatusAndGrade';

export interface MasterFilters {
  priority: PriorityCode | 'ALL';
  member: string;
  freq: FrequencyType | 'ALL';
  status: ActivityStatus | 'ALL';
  search: string;
}

interface MasterTableViewProps {
  activities: GpsActivity[];
  customEmployees: string[];
  customStrategies: Record<PriorityCode, string[]>;
  filters: MasterFilters;
  onFiltersChange: (next: MasterFilters) => void;
  onUpdateActivity: (ref: string, patch: Partial<GpsActivity>) => void;
  onAddActivity: (activity: GpsActivity) => void;
  onDeleteActivity: (ref: string) => void;
  onAddEmployee: (name: string) => void;
  onAddStrategy: (priority: PriorityCode, strategy: string) => void;
  onResetDefault: () => void;
  canManageData: boolean;
}

export const MasterTableView: React.FC<MasterTableViewProps> = ({
  activities,
  customEmployees,
  customStrategies,
  filters,
  onFiltersChange,
  onUpdateActivity,
  onAddActivity,
  onDeleteActivity,
  onAddEmployee,
  onAddStrategy,
  onResetDefault,
  canManageData,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [newEmployeeInput, setNewEmployeeInput] = useState('');
  const [empFeedback, setEmpFeedback] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const members = useMemo(
    () => getAllMembers(activities, customEmployees),
    [activities, customEmployees]
  );

  const [newAct, setNewAct] = useState<{
    ref: string;
    p: PriorityCode;
    useCustomStrategy: boolean;
    strategy: string;
    customStrategyName: string;
    activity: string;
    selectedOwners: string[];
    freq: FrequencyType;
    due: string;
    kpi: string;
    evidence: string;
    target: number;
    unit: TargetUnit;
    calcMode: CalcMode;
  }>({
    ref: '',
    p: 'P1',
    useCustomStrategy: false,
    strategy: PRIORITIES.P1.strategies[0],
    customStrategyName: '',
    activity: '',
    selectedOwners: ['Kanishka'],
    freq: 'Monthly',
    due: '2027-03-31',
    kpi: '',
    evidence: '',
    target: 100,
    unit: '%',
    calcMode: 'average',
  });
  const [formError, setFormError] = useState('');

  const availableStrategies = useMemo(
    () => getStrategiesForPriority(newAct.p, activities, customStrategies),
    [newAct.p, activities, customStrategies]
  );

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return activities.filter((a) => {
      if (filters.priority !== 'ALL' && a.p !== filters.priority) return false;
      if (
        filters.member !== 'ALL' &&
        !splitOwners(a.owner).includes(filters.member)
      ) {
        return false;
      }
      if (filters.freq !== 'ALL' && a.freq !== filters.freq) return false;
      if (filters.status !== 'ALL' && a.status !== filters.status) return false;
      if (q) {
        const haystack = [
          a.ref,
          a.strategy,
          a.activity,
          a.owner,
          a.ownerDetail,
          a.kpi,
          a.evidence,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [activities, filters]);

  const hasActiveFilters =
    filters.priority !== 'ALL' ||
    filters.member !== 'ALL' ||
    filters.freq !== 'ALL' ||
    filters.status !== 'ALL' ||
    filters.search.trim() !== '';

  const clearFilters = () => {
    onFiltersChange({
      priority: 'ALL',
      member: 'ALL',
      freq: 'ALL',
      status: 'ALL',
      search: '',
    });
  };

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newEmployeeInput.trim();
    if (!trimmed) return;
    if (
      trimmed.toLowerCase() === 'nipuni' ||
      trimmed.toLowerCase() === 'janaka'
    ) {
      setEmpFeedback('Nipuni and Janaka are excluded from this system.');
      return;
    }
    onAddEmployee(trimmed);
    setEmpFeedback(`Employee "${trimmed}" added.`);
    setNewEmployeeInput('');
  };

  const toggleOwnerInNewForm = (member: string) => {
    setNewAct((prev) => {
      const exists = prev.selectedOwners.includes(member);
      const next = exists
        ? prev.selectedOwners.filter((m) => m !== member)
        : [...prev.selectedOwners, member];
      return { ...prev, selectedOwners: next };
    });
  };

  const handleCreateActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const refTrim = newAct.ref.trim();
    const finalStrategy = newAct.useCustomStrategy
      ? newAct.customStrategyName.trim()
      : newAct.strategy;

    if (!refTrim || !newAct.activity.trim() || !finalStrategy) {
      setFormError('Ref No, Strategy, and Activity Description are required.');
      return;
    }
    if (newAct.selectedOwners.length === 0) {
      setFormError('Select at least one responsible employee.');
      return;
    }
    if (activities.some((a) => a.ref.toLowerCase() === refTrim.toLowerCase())) {
      setFormError(`Ref No "${refTrim}" already exists in the register.`);
      return;
    }

    if (newAct.useCustomStrategy) {
      onAddStrategy(newAct.p, finalStrategy);
    }

    onAddActivity({
      ref: refTrim,
      p: newAct.p,
      strategy: finalStrategy,
      activity: newAct.activity.trim(),
      owner: newAct.selectedOwners.join('/'),
      freq: newAct.freq,
      due: newAct.due || '2027-03-31',
      kpi: newAct.kpi.trim() || 'Target met on schedule',
      evidence: newAct.evidence.trim() || 'Supporting report',
      target: Number(newAct.target) || 100,
      unit: newAct.unit,
      calcMode: newAct.calcMode,
      dec: null,
      jan: null,
      feb: null,
      mar: null,
      status: 'Not started',
    });

    setFormError('');
    setShowAddForm(false);
    setNewAct({
      ref: '',
      p: 'P1',
      useCustomStrategy: false,
      strategy: PRIORITIES.P1.strategies[0],
      customStrategyName: '',
      activity: '',
      selectedOwners: [members[0] || 'Kanishka'],
      freq: 'Monthly',
      due: '2027-03-31',
      kpi: '',
      evidence: '',
      target: 100,
      unit: '%',
      calcMode: 'average',
    });
  };

  const handleMonthChange = (
    ref: string,
    key: 'dec' | 'jan' | 'feb' | 'mar',
    rawVal: string
  ) => {
    if (rawVal.trim() === '') {
      onUpdateActivity(ref, { [key]: null });
      return;
    }
    const parsed = Number(rawVal);
    if (!Number.isNaN(parsed)) {
      onUpdateActivity(ref, { [key]: Math.max(0, parsed) });
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        {/* Toolbar Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Finance 1414 GPS Master Register (FY 2026/27 Monthly Tracker)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              Showing {filtered.length} of {activities.length} activities · Edit Targets &amp; Dec 31 – Mar Actuals inline to update Dashboard analytics
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setShowAddEmployee((prev) => !prev);
                setShowAddForm(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0D9488] bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Employee
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAddForm((prev) => !prev);
                setShowAddEmployee(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded-md hover:bg-[#172e6e] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Strategy / Activity
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                Reset Default
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 border border-rose-200 rounded-md text-xs">
                <span className="text-rose-800 font-medium">
                  Restore defaults?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetDefault();
                    setConfirmReset(false);
                  }}
                  className="px-2 py-0.5 bg-rose-700 text-white font-semibold rounded hover:bg-rose-800 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2 py-0.5 text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Add Employee Panel */}
        {showAddEmployee && (
          <form
            onSubmit={handleSaveEmployee}
            className="mt-4 p-4 bg-teal-50/50 border border-teal-200 rounded-lg space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Add New Team Member ({members.length} Active Members)
              </h3>
              <button
                type="button"
                onClick={() => setShowAddEmployee(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close add employee form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newEmployeeInput}
                onChange={(e) => setNewEmployeeInput(e.target.value)}
                placeholder="Enter new employee full name..."
                className="flex-1 min-w-[220px] px-3 py-1.5 text-xs border border-slate-300 rounded bg-white"
              />
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0D9488] rounded hover:bg-teal-800 cursor-pointer"
              >
                Save Employee
              </button>
            </div>
            {empFeedback && (
              <div className="text-xs font-medium text-teal-800">
                {empFeedback}
              </div>
            )}
            <div className="text-[11px] text-slate-600">
              Current active roster: {members.join(', ')}
            </div>
          </form>
        )}

        {/* Add Strategy & Activity Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateActivity}
            className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                New 1414 GPS Strategy / Activity
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close add activity form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {formError && (
              <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded">
                {formError}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Ref No
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1.4.1"
                  value={newAct.ref}
                  onChange={(e) =>
                    setNewAct((s) => ({ ...s, ref: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Priority
                </label>
                <select
                  value={newAct.p}
                  onChange={(e) => {
                    const p = e.target.value as PriorityCode;
                    const strats = getStrategiesForPriority(
                      p,
                      activities,
                      customStrategies
                    );
                    setNewAct((s) => ({
                      ...s,
                      p,
                      strategy: strats[0] || PRIORITIES[p].strategies[0],
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  {(Object.keys(PRIORITIES) as PriorityCode[]).map((pk) => (
                    <option key={pk} value={pk}>
                      {pk} - {PRIORITIES[pk].shortTitle}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="font-medium text-slate-700">Strategy</label>
                  <button
                    type="button"
                    onClick={() =>
                      setNewAct((s) => ({
                        ...s,
                        useCustomStrategy: !s.useCustomStrategy,
                      }))
                    }
                    className="text-[11px] font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                  >
                    {newAct.useCustomStrategy
                      ? 'Choose existing strategy'
                      : '+ Add new strategy'}
                  </button>
                </div>
                {newAct.useCustomStrategy ? (
                  <input
                    type="text"
                    placeholder="e.g. Strategy 4 - Automate daily treasury sweep"
                    value={newAct.customStrategyName}
                    onChange={(e) =>
                      setNewAct((s) => ({
                        ...s,
                        customStrategyName: e.target.value,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                ) : (
                  <select
                    value={newAct.strategy}
                    onChange={(e) =>
                      setNewAct((s) => ({ ...s, strategy: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {availableStrategies.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">
                  Activity Description
                </label>
                <input
                  type="text"
                  placeholder="Describe the task or activity..."
                  value={newAct.activity}
                  onChange={(e) =>
                    setNewAct((s) => ({ ...s, activity: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Target Figure &amp; Unit
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={newAct.target}
                    onChange={(e) =>
                      setNewAct((s) => ({
                        ...s,
                        target: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-24 px-2 py-1.5 border border-slate-300 rounded bg-white font-mono"
                  />
                  <select
                    value={newAct.unit}
                    onChange={(e) =>
                      setNewAct((s) => ({
                        ...s,
                        unit: e.target.value as TargetUnit,
                      }))
                    }
                    className="flex-1 px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Calc Mode
                  </label>
                  <select
                    value={newAct.calcMode}
                    onChange={(e) =>
                      setNewAct((s) => ({
                        ...s,
                        calcMode: e.target.value as CalcMode,
                      }))
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    <option value="average">Monthly Avg</option>
                    <option value="cumulative">Cumulative Sum</option>
                    <option value="latest">Latest Month</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">
                    Frequency
                  </label>
                  <select
                    value={newAct.freq}
                    onChange={(e) =>
                      setNewAct((s) => ({
                        ...s,
                        freq: e.target.value as FrequencyType,
                      }))
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded bg-white"
                  >
                    {FREQUENCY_OPTIONS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="md:col-span-4">
                <label className="block font-medium text-slate-700 mb-1">
                  Assign Employees (click to select one or multiple)
                </label>
                <div className="flex flex-wrap gap-1.5 p-2 bg-white border border-slate-200 rounded">
                  {members.map((m) => {
                    const checked = newAct.selectedOwners.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleOwnerInNewForm(m)}
                        className={`px-2.5 py-1 text-xs rounded border transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] font-semibold'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={newAct.due}
                  onChange={(e) =>
                    setNewAct((s) => ({ ...s, due: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">
                  Measure / Target (KPI)
                </label>
                <input
                  type="text"
                  placeholder="Measurable KPI target..."
                  value={newAct.kpi}
                  onChange={(e) =>
                    setNewAct((s) => ({ ...s, kpi: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Required Report
                </label>
                <input
                  type="text"
                  placeholder="Supporting report..."
                  value={newAct.evidence}
                  onChange={(e) =>
                    setNewAct((s) => ({ ...s, evidence: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold text-white bg-[#1E3A8A] rounded hover:bg-[#172e6e] cursor-pointer"
              >
                Save Activity
              </button>
            </div>
          </form>
        )}

        {/* Filter Controls */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by Priority"
            value={filters.priority}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                priority: e.target.value as PriorityCode | 'ALL',
              })
            }
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-800"
          >
            <option value="ALL">All Priorities (P1–P4)</option>
            <option value="P1">P1 - Cash Flow &amp; Liquidity</option>
            <option value="P2">P2 - Cost of Funds &amp; Funding</option>
            <option value="P3">P3 - Profitability &amp; Cost Control</option>
            <option value="P4">P4 - Financial Position &amp; Rating</option>
          </select>

          <select
            aria-label="Filter by Team Member"
            value={filters.member}
            onChange={(e) =>
              onFiltersChange({ ...filters, member: e.target.value })
            }
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-800"
          >
            <option value="ALL">All Employees ({members.length})</option>
            {members.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Frequency"
            value={filters.freq}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                freq: e.target.value as FrequencyType | 'ALL',
              })
            }
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-800"
          >
            <option value="ALL">All Frequencies</option>
            {FREQUENCY_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Status"
            value={filters.status}
            onChange={(e) =>
              onFiltersChange({
                ...filters,
                status: e.target.value as ActivityStatus | 'ALL',
              })
            }
            className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-800"
          >
            <option value="ALL">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search activities or KPIs"
              value={filters.search}
              onChange={(e) =>
                onFiltersChange({ ...filters, search: e.target.value })
              }
              placeholder="Search ref, activity, KPI..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="px-2.5 py-1.5 text-xs font-medium text-[#1E3A8A] hover:underline cursor-pointer whitespace-nowrap"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Master Data Grid (Evidence Submitted removed; Target + Dec 31, Jan, Feb, Mar + Achieved/Risk added) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <div className="text-sm font-semibold text-slate-800">
              No matching 1414 GPS activities found
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Adjust your filters or add a new activity to the register.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A8A] rounded-md hover:bg-[#172e6e] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[680px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#0F2942] text-white">
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    Ref
                  </th>
                  <th className="py-2.5 px-3 font-semibold min-w-[180px]">
                    Priority &amp; Strategy
                  </th>
                  <th className="py-2.5 px-3 font-semibold min-w-[210px]">
                    Activity Description
                  </th>
                  <th className="py-2.5 px-3 font-semibold min-w-[130px]">
                    Person Responsible
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    Evidence Verified
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    Freq / Due
                  </th>
                  <th className="py-2.5 px-3 font-semibold min-w-[155px]">
                    Measure / Target (KPI)
                  </th>
                  <th className="py-2.5 px-3 font-semibold min-w-[150px]">
                    Manual Target
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                    Dec 31
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                    Jan
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                    Feb
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">
                    Mar
                  </th>
                  <th className="py-2.5 px-3 font-semibold min-w-[140px]">
                    Achieved &amp; Risk
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    Status
                  </th>
                  <th className="py-2.5 px-2 font-semibold text-center whitespace-nowrap">
                    Del
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((a) => {
                  const an = analyzeActivity(a);
                  return (
                    <tr
                      key={a.ref}
                      className="hover:bg-slate-50/80 transition-colors align-top"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {a.ref}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#1E3A8A]">
                          {a.p}
                        </div>
                        <div className="text-[11px] text-slate-600 leading-snug mt-0.5">
                          {a.strategy}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-800 leading-snug">
                        {a.activity}
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900">
                        {a.ownerDetail || a.owner}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Evidence verified for ${a.ref}`}
                          checked={a.verified === true}
                          disabled={!canManageData}
                          onChange={(e) =>
                            onUpdateActivity(a.ref, { verified: e.target.checked })
                          }
                          className="h-4 w-4 accent-emerald-700 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800">
                          {a.freq}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                          {a.due}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 leading-snug">
                        <div>{a.kpi}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Report: {a.evidence}
                        </div>
                      </td>

                      {/* Editable Target + Unit + Calc Mode */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            aria-label={`Target figure for ${a.ref}`}
                            value={a.target}
                            onChange={(e) => {
                              const val = Math.max(
                                0,
                                Number(e.target.value) || 0
                              );
                              onUpdateActivity(a.ref, { target: val });
                            }}
                            className="w-16 px-1.5 py-1 text-right font-mono tabular-nums text-xs font-semibold border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-[#1E3A8A]"
                          />
                          <select
                            aria-label={`Target unit for ${a.ref}`}
                            value={a.unit}
                            onChange={(e) =>
                              onUpdateActivity(a.ref, {
                                unit: e.target.value as TargetUnit,
                              })
                            }
                            className="px-1 py-1 text-[11px] border border-slate-200 rounded bg-white text-slate-700"
                          >
                            {UNIT_OPTIONS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                        <select
                          aria-label={`Calculation mode for ${a.ref}`}
                          value={a.calcMode}
                          onChange={(e) =>
                            onUpdateActivity(a.ref, {
                              calcMode: e.target.value as CalcMode,
                            })
                          }
                          className="mt-1 w-full px-1.5 py-0.5 text-[11px] border border-slate-200 rounded bg-slate-50 text-slate-600"
                        >
                          <option value="average">Avg across months</option>
                          <option value="cumulative">Sum across months</option>
                          <option value="latest">Latest month</option>
                        </select>
                      </td>

                      {/* Monthly Actuals: Dec 31, Jan, Feb, Mar */}
                      {(['dec', 'jan', 'feb', 'mar'] as const).map((mKey) => (
                        <td key={mKey} className="py-2.5 px-2 text-right">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="—"
                            aria-label={`${mKey.toUpperCase()} actual for ${a.ref}`}
                            value={a[mKey] === null ? '' : a[mKey]}
                            onChange={(e) =>
                              handleMonthChange(a.ref, mKey, e.target.value)
                            }
                            className="w-16 px-1.5 py-1 text-right font-mono tabular-nums text-xs border border-slate-200 rounded bg-white text-slate-900 placeholder:text-slate-300 focus:outline-none focus:border-[#1E3A8A]"
                          />
                        </td>
                      ))}

                      {/* Live Achieved & Risk Analysis */}
                      <td className="py-2.5 px-3 space-y-1 whitespace-nowrap">
                        <div className="font-mono font-bold tabular-nums text-slate-900">
                          {formatFigure(an.achieved, a.unit)}{' '}
                          <span className="text-[#1E3A8A]">
                            ({an.achievementPct}%)
                          </span>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          Left: {formatFigure(an.remaining, a.unit)}
                        </div>
                        <div>
                          <RiskIndicator riskLevel={an.riskLevel} />
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-2.5 px-3">
                        <div className="space-y-1">
                          <select
                            aria-label={`Status for ${a.ref}`}
                            value={a.status}
                            onChange={(e) =>
                              onUpdateActivity(a.ref, {
                                status: e.target.value as ActivityStatus,
                              })
                            }
                            className="px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-800 focus:outline-none focus:border-[#1E3A8A]"
                          >
                            {STATUS_OPTIONS.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <div>
                            <StatusIndicator status={a.status} />
                          </div>
                        </div>
                      </td>

                      {/* Delete */}
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => onDeleteActivity(a.ref)}
                          aria-label={`Delete activity ${a.ref}`}
                          title="Delete activity"
                          className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
