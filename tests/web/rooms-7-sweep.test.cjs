// Room 7: without the delay, no push from anywhere can be followed by getting to the plate
// before it has to be open.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, reachablePoints } = require('./harness.cjs');
const { PUSH, candidates, assertTooFar, grid } = require('./sweep-78.cjs');

const engine = loadEngine();
const points = reachablePoints(engine, engine.createGameState(6));

for (const spell of PUSH) {
  test(`room 7 without the delay, ${spell}: too far from the plate wherever it works`, () => {
    const found = candidates(engine, 6, { spells: [spell], points });
    if (spell !== 'area-push') assert.ok(found.length > 20, 'the sweep does find shots');
    assertTooFar(engine, 6, found);
  });
}

test('room 7 without the delay: a fine grid around the gate and on the plate', () => {
  const near = [...grid(560, 624, 320, 400, 4), ...grid(408, 480, 488, 560, 4)];
  assertTooFar(engine, 6, candidates(engine, 6, { points: near }));
});
