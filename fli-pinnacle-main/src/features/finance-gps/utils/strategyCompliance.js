const STATUS_POINTS = {
  Completed: 100,
  'On track': 80,
  'At risk': 45,
  Delayed: 20,
  'Not started': 0,
};

/**
 * @typedef {{
 *   member: string;
 *   total: number;
 *   completed: number;
 *   avgProgress: number;
 *   evidenceRate: number;
 *   score: number;
 *   grade: string;
 *   label: string;
 * }} StrategyComplianceRating
 */

/**
 * @param {import('../types/gps').GpsActivity[]} activities
 * @param {string[]} employeeNames
 * @param {(activity: import('../types/gps').GpsActivity) => number} getProgressPct
 * @returns {StrategyComplianceRating[]}
 */
export function calculateStrategyComplianceRatings(
  activities,
  employeeNames,
  getProgressPct
) {
  const activitiesByMember = new Map();
  employeeNames
    .map((name) => name.trim())
    .filter(Boolean)
    .forEach((member) => activitiesByMember.set(member, []));
  activities.forEach((activity) => {
    new Set(
      activity.owner
        .split('/')
        .map((owner) => owner.trim())
        .filter(Boolean)
    ).forEach((owner) => {
      if (!activitiesByMember.has(owner)) activitiesByMember.set(owner, []);
      activitiesByMember.get(owner).push(activity);
    });
  });

  return Array.from(activitiesByMember)
    .map(([member, rows]) => {
      const total = rows.length;
      const completed = rows.filter(
        (activity) => activity.status === 'Completed'
      ).length;
      const avgStatus = total
        ? rows.reduce(
            (sum, activity) => sum + (STATUS_POINTS[activity.status] || 0),
            0
          ) / total
        : 0;
      const avgProgress = total
        ? rows.reduce((sum, activity) => {
            const progress = Number(getProgressPct(activity));
            const boundedProgress = Number.isFinite(progress)
              ? Math.min(100, Math.max(0, progress))
              : 0;
            return sum + boundedProgress;
          }, 0) / total
        : 0;
      const evidenceRate = total
        ? Math.round(
            (rows.filter((activity) => activity.verified === true).length /
              total) *
              100
          )
        : 0;
      const avgProgressRounded = Math.round(avgProgress);
      const score = Math.round(
        avgStatus * 0.5 + avgProgressRounded * 0.3 + evidenceRate * 0.2
      );

      let grade = 'C';
      let label = 'Action Required';
      if (score >= 90) {
        grade = 'A+';
        label = 'Exemplary Compliance';
      } else if (score >= 75) {
        grade = 'A';
        label = 'Compliant / On Track';
      } else if (score >= 60) {
        grade = 'B';
        label = 'Needs Monitoring';
      }

      return {
        member,
        total,
        completed,
        avgProgress: avgProgressRounded,
        evidenceRate,
        score,
        grade,
        label,
      };
    })
    .sort((a, b) => a.member.localeCompare(b.member));
}
