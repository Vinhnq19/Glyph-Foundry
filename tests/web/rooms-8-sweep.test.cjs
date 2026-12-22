// Room 8 without the mirror: even delayed, no push that would reach the stone leaves time to
// get to the plate. So without the delay either.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, reachablePoints } = require('./harness.cjs');
const { PUSH, candidates, assertTooFar, grid } = require('./sweep-78.cjs');

const engine = loadEngine();
const points = reachablePoints(engine, engine.createGameState(7));
const holdMirror = st => { st.mirror.owned = st.mirror.held = true; };
const delay = engine.CONFIG.DELAY_TIME;

for (const spell of PUSH) {
  test(`room 8 without the mirror, ${spell} delayed: too far from the plate wherever it works`, () => {
    const found = candidates(engine, 7, { spells: [spell], points, setup: holdMirror });
    if (spell !== 'area-push') assert.ok(found.length > 20, 'the sweep does find shots');
    assertTooFar(engine, 7, found, { delay, setup: holdMirror });
  });
}

test('room 8 without the mirror: fine grids at the slit and around the plate find nothing that works', () => {
  const near = [...grid(590, 650, 202, 262, 2), ...grid(816, 884, 224, 296, 4)];
  assert.deepEqual(candidates(engine, 7, { points: near, setup: holdMirror }), []);
});
