// Live progress and the daily streak (app/src/lib/plan.js). Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDays, streak } from '../../app/src/lib/plan.js';

// A two-week plan, enough to test streaks across a week boundary.
const days = (n) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({ day }));
const plan = { weeks: [{ n: 1, cycle: 1, days: days() }, { n: 2, cycle: 1, days: days() }] };
const clockAt = (dayIndex) => ({ phase: 'during', dayIndex });

test('blocks and hours come only from ticks', () => {
  const d = planDays(plan, { 'c1-w1-Mon': { study: true, produce: true }, 'c1-w1-Sun': { study: true } });
  assert.equal(d.length, 14);
  assert.equal(d[0].done, 2);
  assert.equal(d[0].hours, 3.5);
  assert.equal(d[6].total, 1, 'Sunday has one block');
  assert.equal(d[6].hours, 1.25);
  assert.equal(d[1].active, false);
});

test('no streak until the planner has a start date', () => {
  assert.equal(streak(planDays(plan, {}), { phase: 'unset' }), null);
  assert.equal(streak(planDays(plan, {}), { phase: 'before' }), null);
});

test('the streak counts consecutive active days and survives an open today', () => {
  const t = { 'c1-w1-Thu': { study: true }, 'c1-w1-Fri': { records: true }, 'c1-w1-Sat': { produce: true } };
  const s = streak(planDays(plan, t), clockAt(6)); // Sunday, not ticked yet
  assert.equal(s.current, 3);
  assert.equal(s.todayDone, false);
  const s2 = streak(planDays(plan, { ...t, 'c1-w1-Sun': { study: true } }), clockAt(6));
  assert.equal(s2.current, 4);
  assert.equal(s2.best, 4);
});

test('a missed day breaks the streak but keeps the best', () => {
  const t = { 'c1-w1-Mon': { study: true }, 'c1-w1-Tue': { study: true }, 'c1-w1-Thu': { study: true } };
  const s = streak(planDays(plan, t), clockAt(4)); // Friday
  assert.equal(s.current, 1);
  assert.equal(s.best, 2);
});
