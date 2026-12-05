export function getTopGpsPerformer(employees) {
  return employees
    .filter(employee => employee.total > 0)
    .sort((a, b) =>
      b.avgAchievementPct - a.avgAchievementPct ||
      b.achievedCount - a.achievedCount ||
      b.total - a.total ||
      a.member.localeCompare(b.member)
    )[0] || null;
}
