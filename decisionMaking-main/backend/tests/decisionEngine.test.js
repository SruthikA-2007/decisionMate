const test = require('node:test');
const assert = require('node:assert/strict');
const {
  evaluateDecision,
  compareOptions,
  normalizeWeights,
} = require('../src/engine/decisionEngine');

const sampleDecision = {
  criteria: [
    { key: 'salary', name: 'Compensation', weight: 60 },
    { key: 'balance', name: 'Work-Life Balance', weight: 40 },
  ],
  options: [
    { key: 'a', name: 'Offer A', scores: { salary: 9, balance: 6 } },
    { key: 'b', name: 'Offer B', scores: { salary: 6, balance: 9 } },
    { key: 'c', name: 'Offer C', scores: { salary: 5, balance: 5 } },
  ],
};

test('normalizeWeights ensures criterion weights sum to 100%', () => {
  const normalized = normalizeWeights([
    { key: 'x', weight: 3 },
    { key: 'y', weight: 1 },
  ]);
  assert.equal(normalized[0].weightPercent, 75);
  assert.equal(normalized[1].weightPercent, 25);
});

test('evaluateDecision computes Weighted Score = Sum(Normalized Weight * Rating [1-10])', () => {
  const result = evaluateDecision(sampleDecision);
  assert.equal(result.summary.ready, true);

  // Offer A: 0.6 * 9 + 0.4 * 6 = 5.4 + 2.4 = 7.8
  // Offer B: 0.6 * 6 + 0.4 * 9 = 3.6 + 3.6 = 7.2
  // Offer C: 0.6 * 5 + 0.4 * 5 = 5.0
  assert.equal(result.rankings[0].key, 'a');
  assert.equal(result.rankings[0].score, 7.8);
  assert.equal(result.rankings[1].key, 'b');
  assert.equal(result.rankings[1].score, 7.2);
  assert.equal(result.rankings[2].key, 'c');
  assert.equal(result.rankings[2].score, 5.0);

  // Strongest & weakest criteria checks
  assert.equal(result.byOption.a.strongestCriteria[0].key, 'salary');
  assert.equal(result.byOption.a.weakestCriteria[0].key, 'balance');

  // Offer C is Pareto-dominated by both A and B
  assert.equal(result.byOption.c.pareto.isParetoOptimal, false);
});

test('What-If weight override immediately recalculates rankings', () => {
  const updated = evaluateDecision(sampleDecision, { salary: 20, balance: 80 });
  // Offer B: 0.2 * 6 + 0.8 * 9 = 1.2 + 7.2 = 8.4
  // Offer A: 0.2 * 9 + 0.8 * 6 = 1.8 + 4.8 = 6.6
  assert.equal(updated.rankings[0].key, 'b');
  assert.equal(updated.rankings[0].score, 8.4);
});

test('compareOptions returns exact weighted differences between options', () => {
  const cmp = compareOptions(sampleDecision, 'a', 'b');
  assert.ok(cmp);
  assert.equal(cmp.netWeightedDelta, 0.6);
  assert.equal(cmp.advantagesA[0].criterionKey, 'salary');
  assert.equal(cmp.advantagesB[0].criterionKey, 'balance');
});
