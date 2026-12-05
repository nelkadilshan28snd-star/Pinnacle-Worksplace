export type PriorityCode = 'P1' | 'P2' | 'P3' | 'P4';

export type ActivityStatus =
  | 'Not started'
  | 'On track'
  | 'At risk'
  | 'Delayed'
  | 'Completed';

export type FrequencyType =
  | 'Daily'
  | 'Weekly'
  | 'Monthly'
  | 'One-off'
  | 'As per LRA schedule';

export type TargetUnit = '%' | 'LKR Mn' | 'Count';

export type CalcMode = 'latest' | 'cumulative' | 'average';

export type RiskLevel = 'On Target' | 'Low Risk' | 'Moderate Risk' | 'High Risk';

export type TabKey = 'dashboard' | 'master' | 'reports';

export type DashboardFocus = 'goal' | 'compliance' | 'scope';

export interface GpsActivity {
  ref: string;
  p: PriorityCode;
  strategy: string;
  activity: string;
  owner: string;
  ownerDetail?: string;
  freq: FrequencyType;
  due: string;
  kpi: string;
  evidence: string;
  target: number;
  unit: TargetUnit;
  calcMode: CalcMode;
  dec: number | null;
  jan: number | null;
  feb: number | null;
  mar: number | null;
  status: ActivityStatus;
  verified?: boolean;
}

export interface PriorityMeta {
  code: PriorityCode;
  shortTitle: string;
  fullTitle: string;
  strategies: string[];
}

export interface ActivityAnalysis {
  achieved: number;
  achievementPct: number;
  clampedPct: number;
  remaining: number;
  riskPct: number;
  riskLevel: RiskLevel;
  isAchieved: boolean;
  monthsEntered: number;
}

export interface StrategyOwnerSummary {
  member: string;
  activityCount: number;
  avgAchievementPct: number;
  achievedCount: number;
  riskLevel: RiskLevel;
}

export interface StrategyAnalysis {
  strategy: string;
  priority: PriorityCode;
  color: string;
  activityCount: number;
  achievedCount: number;
  avgAchievementPct: number;
  riskPct: number;
  riskLevel: RiskLevel;
  monthlyAverages: {
    dec: number | null;
    jan: number | null;
    feb: number | null;
    mar: number | null;
  };
  owners: StrategyOwnerSummary[];
  activities: GpsActivity[];
}

export interface EmployeeAnalysis {
  member: string;
  total: number;
  daily: number;
  weekly: number;
  monthly: number;
  oneoff: number;
  achievedCount: number;
  onTrackCount: number;
  atRiskCount: number;
  avgAchievementPct: number;
  riskPct: number;
  riskLevel: RiskLevel;
  rows: GpsActivity[];
}
