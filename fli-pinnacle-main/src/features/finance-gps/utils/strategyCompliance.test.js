import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateStrategyComplianceRatings } from './strategyCompliance.js';

test('calculates weighted GPS compliance from status, progress, and evidence', () => {
  const ratings = calculateStrategyComplianceRatings(
    [
      {
        owner: 'Kanishka',
        status: 'On track',
        verified: true,
        progress: 50,
      },
    ],
    ['Kanishka'],
    (activity) => activity.progress
  );

  assert.deepEqual(ratings[0], {
    member: 'Kanishka',
    total: 1,
    completed: 0,
    avgProgress: 50,
    evidenceRate: 100,
    score: 75,
    grade: 'A',
    label: 'Compliant / On Track',
  });
});

test('counts shared activities for each owner and gives unassigned employees a zero rating', () => {
  const ratings = calculateStrategyComplianceRatings(
    [
      {
        owner: 'Hansi / Danushka',
        status: 'Completed',
        verified: true,
        progress: 120,
      },
    ],
    ['Hansi', 'Danushka', 'Dilshan'],
    (activity) => activity.progress
  );

  assert.equal(ratings.find((rating) => rating.member === 'Hansi').total, 1);
  assert.equal(ratings.find((rating) => rating.member === 'Danushka').score, 100);
  assert.deepEqual(
    ratings.find((rating) => rating.member === 'Dilshan'),
    {
      member: 'Dilshan',
      total: 0,
      completed: 0,
      avgProgress: 0,
      evidenceRate: 0,
      score: 0,
      grade: 'C',
      label: 'Action Required',
    }
  );
});
