// The helpers that look for forbidden solutions must find the solutions that do exist.
const test = require('node:test');
const assert = require('node:assert');
const { loadEngine, makeBot, reachablePoints, searchPushes, dryWoodShots } = require('./harness.cjs');

const engine = loadEngine();
const stoneOnPlate = st => st.rooms[1].plates[0].isPressed;
const room2 = { spells: ['projectile-push'], success: stoneOnPlate };

test('search: with one tile frozen, room 2 gives a multi-push solution that replays', () => {
  const path = searchPushes(engine, 1, { ...room2, maxFrozen: 1 });
  assert.ok(path, 'no solution found');
  assert.ok(path.length > 1, `the plate is more than one push away, got ${path.length}`);
  assert.deepStrictEqual([...path.frozen], ['water_r1']);

  const st = makeBot(engine, 1, 'projectile-push').st;
  const room = st.rooms[1];
  for (const water of room.waters) water.isFrozen = path.frozen.includes(water.id);
  for (const { x, y, angle } of path) {
    assert.ok(reachablePoints(engine, st).some(p => p[0] === x && p[1] === y), `cannot walk to ${x},${y}`);
    st.player.x = x;
    st.player.y = y;
    st.slotCooldowns[0].left = 0;
    const rad = angle * Math.PI / 180;
    assert.ok(engine.castSpell(st, 0, x + Math.cos(rad) * 100, y + Math.sin(rad) * 100));
    engine.advanceProjectile(st, st.projectiles.pop(), 2);
    engine.updateGates(st, room);
  }
  assert.ok(stoneOnPlate(st));
  assert.ok(room.gates[0].isOpen);
});

test('search: with no tile frozen, projectiles never reach the stone of room 2', () => {
  assert.strictEqual(searchPushes(engine, 1, { ...room2, maxFrozen: 0 }), null);
});

test('search: the push limit is respected', () => {
  assert.strictEqual(searchPushes(engine, 1, { ...room2, maxFrozen: 1, maxPushes: 1 }), null);
});

test('search: delayed pushes are played out', () => {
  assert.ok(searchPushes(engine, 1, { ...room2, spells: ['projectile-push-delay'], maxFrozen: 1 }));
});

for (const spell of ['projectile-fire', 'projectile-fire-delay']) {
  test(`dryWood: ${spell} burns the exit fence of room 1`, () => {
    const shots = dryWoodShots(engine, 0, 'wood_exit', [spell]);
    assert.ok(shots.length > 0);
    assert.strictEqual(shots[0].spell, spell);
  });
}

test('dryWood: a gate that the caster holds open from its plate does not hide the shot', () => {
  // A second gate shuts off the exit fence; it is open only while something is on its plate.
  const shutOff = st => {
    st.rooms[0].gates.push({ id: 'gate_test', x: 1000, y: 280, width: 24, height: 160, isOpen: false, requires: ['plate'] });
    st.rooms[0].walls.push({ id: 'w_test_top', x: 1000, y: 64, width: 24, height: 216 }, { id: 'w_test_bottom', x: 1000, y: 440, width: 24, height: 216 });
    st.rooms[0].plates.push({ id: 'plate_test', x: 900, y: 336, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_test' });
  };
  const shots = dryWoodShots(engine, 0, 'wood_exit', ['projectile-fire'], shutOff);
  assert.ok(shots.length > 0);
  assert.ok(shots.every(({ x, y }) => engine.circleIntersectsRect(x, y, 14, 900, 336, 48, 48)));
});
