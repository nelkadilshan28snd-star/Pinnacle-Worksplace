import assert from 'node:assert/strict';
import test from 'node:test';
import { getTopGpsPerformer } from './leaderboard.js';

test('GPS leaderboard selects the employee with the highest achievement', () => {
  const employees = [
    { member: 'A', total: 3, avgAchievementPct: 72, achievedCount: 1 },
    { member: 'B', total: 2, avgAchievementPct: 94, achievedCount: 1 },
    { member: 'C', total: 5, avgAchievementPct: 94, achievedCount: 3 }
  ];

  assert.equal(getTopGpsPerformer(employees).member, 'C');
});

test('GPS leaderboard ignores employees without activities and handles no data', () => {
  const employeeWithoutActivities = {
    member: 'A',
    total: 0,
    avgAchievementPct: 100,
    achievedCount: 0
  };

  assert.equal(getTopGpsPerformer([employeeWithoutActivities]), null);
  assert.equal(getTopGpsPerformer([]), null);
});
