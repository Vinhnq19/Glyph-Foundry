// Room 6, no mirror on the floor: no shot from anywhere the player can stand burns the fence.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, reachablePoints, sweepShots } = require('./harness.cjs');

const engine = loadEngine();
const ALL = ['beam', 'projectile', 'area'].flatMap(form => ['fire', 'ice', 'push'].map(effect => `${form}-${effect}`));

const holdMirror = st => { st.mirror.owned = st.mirror.held = true; };
// The fence burns, or the guard behind it is hurt.
const broken = st => st.rooms[5].woods[0].destroyed || st.rooms[5].enemy.isDead;

test('the sweep does report shots that work', () => {
  const found = sweepShots(engine, 5, {
    spells: ['beam-fire'],
    setup: st => Object.assign(st.mirror, { owned: true, held: false, x: 600, y: 360 }),
    success: broken,
    points: [[560, 380]]
  });
  assert.ok(found.some(shot => shot.angle === 0));
});

for (const spell of ALL) {
  test(`room 6 without the mirror, ${spell}: nothing reaches the fence`, () => {
    assert.deepEqual(sweepShots(engine, 5, { spells: [spell], setup: holdMirror, success: broken }), []);
  });
}
