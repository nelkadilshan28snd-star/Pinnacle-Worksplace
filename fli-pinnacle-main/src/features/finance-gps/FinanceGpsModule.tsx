import React, { useState } from 'react';
import { Activity, BarChart3, FileSpreadsheet } from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { MasterFilters, MasterTableView } from './components/MasterTableView';
import { ReportsCenterView } from './components/ReportsCenterView';
import {
  DEFAULT_ACTIVITIES,
  DEFAULT_EMPLOYEES,
  DEPARTMENT_GOAL,
} from './data/defaultGpsData';
import {
  ActivityStatus,
  GpsActivity,
  PriorityCode,
  TabKey,
} from './types/gps';

const EMPTY_CUSTOM_STRATEGIES: Record<PriorityCode, string[]> = {
  P1: [],
  P2: [],
  P3: [],
  P4: [],
};

const TABS: { key: TabKey; label: string; icon: typeof Activity }[] = [
  { key: 'dashboard', label: 'Executive Dashboard', icon: BarChart3 },
  { key: 'master', label: 'Finance 1414 GPS', icon: FileSpreadsheet },
  { key: 'reports', label: 'Reports & Import', icon: Activity },
];

interface FinanceGpsModuleProps {
  activities: GpsActivity[];
  onActivitiesChange: (activities: GpsActivity[]) => void;
  customEmployees: string[];
  onCustomEmployeesChange: (employees: string[]) => void;
  customStrategies: Record<PriorityCode, string[]>;
  onCustomStrategiesChange: (
    strategies: Record<PriorityCode, string[]>
  ) => void;
  managerNotes: Record<string, string>;
  onManagerNoteChange: (member: string, note: string) => void;
  onManagerNotesChange: (notes: Record<string, string>) => void;
  canManageData: boolean;
}

export default function FinanceGpsModule({
  activities,
  onActivitiesChange,
  customEmployees,
  onCustomEmployeesChange,
  customStrategies,
  onCustomStrategiesChange,
  managerNotes,
  onManagerNoteChange,
  onManagerNotesChange,
  canManageData,
}: FinanceGpsModuleProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [masterFilters, setMasterFilters] = useState<MasterFilters>({
    priority: 'ALL',
    member: 'ALL',
    freq: 'ALL',
    status: 'ALL',
    search: '',
  });

  const handleUpdateActivity = (ref: string, patch: Partial<GpsActivity>) => {
    onActivitiesChange(
      activities.map((item) => (item.ref === ref ? { ...item, ...patch } : item))
    );
  };

  const handleAddEmployee = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || ['nipuni', 'janaka'].includes(trimmed.toLowerCase())) return;
    if (
      customEmployees.some(
        (employee) => employee.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      return;
    }
    onCustomEmployeesChange([...customEmployees, trimmed]);
  };

  const handleAddStrategy = (priority: PriorityCode, strategy: string) => {
    const trimmed = strategy.trim();
    if (!trimmed) return;
    const existing = customStrategies[priority] || [];
    if (existing.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      return;
    }
    onCustomStrategiesChange({
      ...customStrategies,
      [priority]: [...existing, trimmed],
    });
  };

  const handleResetDefault = () => {
    onActivitiesChange(DEFAULT_ACTIVITIES.map((activity) => ({ ...activity })));
    onCustomEmployees([...DEFAULT_EMPLOYEES]);
    onCustomStrategies({ ...EMPTY_CUSTOM_STRATEGIES });
    onManagerNotesChange({});
  };

  const handleNavigateToMaster = (filter?: {
    priority?: PriorityCode | 'ALL';
    member?: string;
    status?: ActivityStatus | 'ALL';
  }) => {
    setMasterFilters({
      priority: filter?.priority ?? 'ALL',
      member: filter?.member ?? 'ALL',
      freq: 'ALL',
      status: filter?.status ?? 'ALL',
      search: '',
    });
    setActiveTab('master');
  };

  return (
    <div className="space-y-5">
      <section
        aria-label="Finance Department 1414 GPS goal"
        className="rounded-3xl border border-[#17375D] bg-[#0F2942] px-5 py-4 text-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-blue-100">
          <span className="font-black text-white">
            Finance Department 1414 GPS &amp; Strategy Compliance System
          </span>
          <span className="tabular-nums">
            {DEPARTMENT_GOAL.period} · Target: {DEPARTMENT_GOAL.targetDate} ·
            Owner: {DEPARTMENT_GOAL.owner}
          </span>
        </div>
        <p className="mt-2 max-w-5xl text-sm leading-relaxed text-blue-50">
          <strong className="text-amber-300">Goal:</strong>{' '}
          {DEPARTMENT_GOAL.title}
        </p>
      </section>

      <nav
        aria-label="Finance GPS sections"
        className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-700 dark:bg-[#0F1B33]"
      >
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            aria-current={activeTab === key ? 'page' : undefined}
            className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-black transition ${
              activeTab === key
                ? 'bg-[#0D2B5B] text-amber-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </nav>

      {activeTab === 'dashboard' && (
        <DashboardView
          activities={activities}
          customEmployees={customEmployees}
          customStrategies={customStrategies}
          onNavigateToMaster={handleNavigateToMaster}
          onAddEmployee={handleAddEmployee}
          managerNotes={managerNotes}
          onManagerNoteChange={onManagerNoteChange}
          canManageData={canManageData}
        />
      )}

      {activeTab === 'master' && (
        <MasterTableView
          activities={activities}
          customEmployees={customEmployees}
          customStrategies={customStrategies}
          filters={masterFilters}
          onFiltersChange={setMasterFilters}
          onUpdateActivity={handleUpdateActivity}
          onAddActivity={(activity) =>
            onActivitiesChange([...activities, activity])
          }
          onDeleteActivity={(ref) =>
            onActivitiesChange(activities.filter((item) => item.ref !== ref))
          }
          onAddEmployee={handleAddEmployee}
          onAddStrategy={handleAddStrategy}
          onResetDefault={handleResetDefault}
          canManageData={canManageData}
        />
      )}

      {activeTab === 'reports' && (
        <ReportsCenterView
          activities={activities}
          customEmployees={customEmployees}
          managerNotes={managerNotes}
          onImportActivities={onActivitiesChange}
        />
      )}
    </div>
  );
}
