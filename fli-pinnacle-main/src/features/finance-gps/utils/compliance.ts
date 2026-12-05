import {
  DEFAULT_EMPLOYEES,
  PRIORITIES,
  STATUS_OPTIONS,
  STRATEGY_COLORS,
} from '../data/defaultGpsData';
import {
  ActivityAnalysis,
  EmployeeAnalysis,
  GpsActivity,
  PriorityCode,
  RiskLevel,
  StrategyAnalysis,
  StrategyOwnerSummary,
} from '../types/gps';

const EXCLUDED_EMPLOYEES = new Set(['nipuni', 'janaka']);

export function splitOwners(ownerField: string): string[] {
  return ownerField
    .split('/')
    .map((x) => x.trim())
    .filter((x) => x.length > 0 && !EXCLUDED_EMPLOYEES.has(x.toLowerCase()));
}

export function getAllMembers(
  activities: GpsActivity[],
  customEmployees: string[] = []
): string[] {
  const set = new Set<string>(DEFAULT_EMPLOYEES);
  customEmployees.forEach((e) => {
    const trimmed = e.trim();
    if (trimmed && !EXCLUDED_EMPLOYEES.has(trimmed.toLowerCase())) {
      set.add(trimmed);
    }
  });
  activities.forEach((a) => {
    splitOwners(a.owner).forEach((m) => set.add(m));
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function getStrategiesForPriority(
  priority: PriorityCode,
  activities: GpsActivity[],
  customStrategies: Record<PriorityCode, string[]>
): string[] {
  const set = new Set<string>(PRIORITIES[priority].strategies);
  (customStrategies[priority] || []).forEach((s) => {
    if (s.trim()) set.add(s.trim());
  });
  activities
    .filter((a) => a.p === priority && a.strategy.trim())
    .forEach((a) => set.add(a.strategy.trim()));
  return Array.from(set);
}

export function getAllStrategies(
  activities: GpsActivity[],
  customStrategies: Record<PriorityCode, string[]>
): Array<{ priority: PriorityCode; strategy: string; color: string }> {
  const list: Array<{ priority: PriorityCode; strategy: string; color: string }> =
    [];
  let idx = 0;
  (['P1', 'P2', 'P3', 'P4'] as PriorityCode[]).forEach((p) => {
    getStrategiesForPriority(p, activities, customStrategies).forEach(
      (strategy) => {
        list.push({
          priority: p,
          strategy,
          color: STRATEGY_COLORS[idx % STRATEGY_COLORS.length],
        });
        idx++;
      }
    );
  });
  return list;
}

export function roundNum(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatFigure(value: number, unit: string): string {
  const formatted = Number.isInteger(value)
    ? value.toLocaleString()
    : value.toLocaleString(undefined, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 2,
      });
  if (unit === '%') return `${formatted}%`;
  return `${formatted} ${unit}`;
}

export function getRiskLevelFromPct(
  achievementPct: number,
  status: GpsActivity['status']
): RiskLevel {
  if (status === 'Completed' || achievementPct >= 100) return 'On Target';
  if (status === 'Delayed') return 'High Risk';
  if (status === 'At risk') {
    return achievementPct >= 60 ? 'Moderate Risk' : 'High Risk';
  }
  if (achievementPct >= 75) return 'Low Risk';
  if (achievementPct >= 50) return 'Moderate Risk';
  return 'High Risk';
}

export function analyzeActivity(a: GpsActivity): ActivityAnalysis {
  const months = [a.dec, a.jan, a.feb, a.mar].filter(
    (v): v is number => v !== null && !Number.isNaN(v)
  );
  const monthsEntered = months.length;

  let achieved = 0;
  if (monthsEntered > 0) {
    if (a.calcMode === 'cumulative') {
      achieved = months.reduce((sum, v) => sum + v, 0);
    } else if (a.calcMode === 'latest') {
      achieved = months[months.length - 1];
    } else {
      achieved = months.reduce((sum, v) => sum + v, 0) / monthsEntered;
    }
  }
  achieved = roundNum(achieved);

  const rawPct =
    a.target > 0
      ? Math.round((achieved / a.target) * 100)
      : a.status === 'Completed'
      ? 100
      : 0;
  const effectivePct =
    a.status === 'Completed' && rawPct < 100 ? 100 : Math.max(0, rawPct);
  const clampedPct = Math.min(100, effectivePct);
  const remaining = roundNum(Math.max(0, a.target - achieved));
  const riskPct = Math.max(0, 100 - clampedPct);
  const isAchieved = a.status === 'Completed' || effectivePct >= 100;
  const riskLevel = getRiskLevelFromPct(effectivePct, a.status);

  return {
    achieved,
    achievementPct: effectivePct,
    clampedPct,
    remaining,
    riskPct,
    riskLevel,
    isAchieved,
    monthsEntered,
  };
}

export function calcAllStrategiesAnalysis(
  activities: GpsActivity[],
  customStrategies: Record<PriorityCode, string[]>
): StrategyAnalysis[] {
  const catalog = getAllStrategies(activities, customStrategies);

  return catalog.map(({ priority, strategy, color }) => {
    const rows = activities.filter(
      (a) => a.p === priority && a.strategy === strategy
    );
    const analyses = rows.map((r) => ({ row: r, an: analyzeActivity(r) }));
    const count = rows.length;

    const avgAchievementPct = count
      ? Math.round(
          analyses.reduce((sum, x) => sum + x.an.clampedPct, 0) / count
        )
      : 0;
    const achievedCount = analyses.filter((x) => x.an.isAchieved).length;
    const riskPct = Math.max(0, 100 - avgAchievementPct);

    let riskLevel: RiskLevel = 'On Target';
    if (avgAchievementPct < 50) riskLevel = 'High Risk';
    else if (avgAchievementPct < 75) riskLevel = 'Moderate Risk';
    else if (avgAchievementPct < 100) riskLevel = 'Low Risk';

    const monthAvg = (key: 'dec' | 'jan' | 'feb' | 'mar'): number | null => {
      const pcts = rows
        .map((r) => {
          const val = r[key];
          if (val === null || Number.isNaN(val) || r.target <= 0) return null;
          return Math.min(100, Math.round((val / r.target) * 100));
        })
        .filter((v): v is number => v !== null);
      if (pcts.length === 0) return null;
      return Math.round(pcts.reduce((s, v) => s + v, 0) / pcts.length);
    };

    // Owner rollup for side panel
    const ownerMap = new Map<string, Array<{ an: ActivityAnalysis }>>();
    analyses.forEach(({ row, an }) => {
      splitOwners(row.owner).forEach((m) => {
        const cur = ownerMap.get(m) || [];
        cur.push({ an });
        ownerMap.set(m, cur);
      });
    });

    const owners: StrategyOwnerSummary[] = Array.from(ownerMap.entries())
      .map(([member, items]) => {
        const avg = Math.round(
          items.reduce((s, i) => s + i.an.clampedPct, 0) / items.length
        );
        const ach = items.filter((i) => i.an.isAchieved).length;
        const rLevel: RiskLevel =
          avg >= 100
            ? 'On Target'
            : avg >= 75
            ? 'Low Risk'
            : avg >= 50
            ? 'Moderate Risk'
            : 'High Risk';
        return {
          member,
          activityCount: items.length,
          avgAchievementPct: avg,
          achievedCount: ach,
          riskLevel: rLevel,
        };
      })
      .sort((a, b) => b.avgAchievementPct - a.avgAchievementPct);

    return {
      strategy,
      priority,
      color,
      activityCount: count,
      achievedCount,
      avgAchievementPct,
      riskPct,
      riskLevel,
      monthlyAverages: {
        dec: monthAvg('dec'),
        jan: monthAvg('jan'),
        feb: monthAvg('feb'),
        mar: monthAvg('mar'),
      },
      owners,
      activities: rows,
    };
  });
}

export function calcEmployeeAnalysis(
  activities: GpsActivity[],
  customEmployees: string[] = []
): EmployeeAnalysis[] {
  const members = getAllMembers(activities, customEmployees);

  return members.map((member) => {
    const mine = activities.filter((a) => splitOwners(a.owner).includes(member));
    const total = mine.length;

    let daily = 0;
    let weekly = 0;
    let monthly = 0;
    let oneoff = 0;
    let achievedCount = 0;
    let onTrackCount = 0;
    let atRiskCount = 0;
    let sumPct = 0;

    mine.forEach((a) => {
      if (a.freq === 'Daily') daily++;
      else if (a.freq === 'Weekly') weekly++;
      else if (a.freq === 'Monthly') monthly++;
      else oneoff++;

      const an = analyzeActivity(a);
      sumPct += an.clampedPct;
      if (an.isAchieved) achievedCount++;
      if (a.status === 'On track' || a.status === 'Completed') onTrackCount++;
      if (
        a.status === 'At risk' ||
        a.status === 'Delayed' ||
        an.riskLevel === 'High Risk'
      ) {
        atRiskCount++;
      }
    });

    const avgAchievementPct = total > 0 ? Math.round(sumPct / total) : 0;
    const riskPct = total > 0 ? Math.max(0, 100 - avgAchievementPct) : 0;
    const riskLevel: RiskLevel =
      total === 0
        ? 'Low Risk'
        : avgAchievementPct >= 100
        ? 'On Target'
        : avgAchievementPct >= 75
        ? 'Low Risk'
        : avgAchievementPct >= 50
        ? 'Moderate Risk'
        : 'High Risk';

    return {
      member,
      total,
      daily,
      weekly,
      monthly,
      oneoff,
      achievedCount,
      onTrackCount,
      atRiskCount,
      avgAchievementPct,
      riskPct,
      riskLevel,
      rows: mine,
    };
  });
}

export function calcGoalOverview(activities: GpsActivity[]) {
  const total = activities.length;
  if (total === 0) {
    return {
      overallAchievementPct: 0,
      overallRiskPct: 0,
      achievedCount: 0,
      onTargetCount: 0,
      lowRiskCount: 0,
      moderateRiskCount: 0,
      highRiskCount: 0,
    };
  }

  const analyses = activities.map((a) => analyzeActivity(a));
  const overallAchievementPct = Math.round(
    analyses.reduce((sum, an) => sum + an.clampedPct, 0) / total
  );
  const overallRiskPct = Math.max(0, 100 - overallAchievementPct);

  return {
    overallAchievementPct,
    overallRiskPct,
    achievedCount: analyses.filter((a) => a.isAchieved).length,
    onTargetCount: analyses.filter((a) => a.riskLevel === 'On Target').length,
    lowRiskCount: analyses.filter((a) => a.riskLevel === 'Low Risk').length,
    moderateRiskCount: analyses.filter((a) => a.riskLevel === 'Moderate Risk')
      .length,
    highRiskCount: analyses.filter((a) => a.riskLevel === 'High Risk').length,
  };
}

export function calcStatusBreakdown(activities: GpsActivity[]) {
  const total = activities.length || 1;
  return STATUS_OPTIONS.map((status) => {
    const count = activities.filter((a) => a.status === status).length;
    return {
      status,
      count,
      pct: Math.round((count / total) * 100),
    };
  });
}
