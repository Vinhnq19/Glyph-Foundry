// Room 3, the slow searches: projectiles alone open neither way.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, searchPushes, dryWoodShots, sweepShots, reachablePoints } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 2;
const onPlate = st => {
  const room = st.rooms[ROOM];
  const plate = room.plates[0];
  return room.crates.some(c => engine.checkAABB(c, plate));
};
const PUSHES = ['projectile-push', 'beam-push', 'area-push'];
const freezePool = st => {
  for (const w of st.rooms[ROOM].waters) if (w.id.startsWith('pool')) w.isFrozen = true;
};

// The pool is left out: it cannot touch the stone, and three more tiles would make five times as
// many sets to search. As plain floor it only gives the player more places to stand.
const withoutPool = {
  ...engine,
  createGameState(index) {
    const st = engine.createGameState(index);
    st.rooms[index].waters = st.rooms[index].waters.filter(w => w.id.startsWith('canal'));
    return st;
  }
};

test('room 3: with 5 tiles frozen, no push brings the stone to the plate', () => {
  assert.equal(searchPushes(withoutPool, ROOM, { spells: PUSHES, maxFrozen: 5, success: onPlate }), null);
});

// Through the gaps beside stone and water too: from anywhere, the lane's mouth included.
test('room 3: no projectile ice reaches the canal past the stone', () => {
  const froze = st => st.rooms[ROOM].waters.some(w => w.id.startsWith('canal') && w.isFrozen);
  const points = reachablePoints(engine, engine.createGameState(ROOM));
  for (let x = 300; x <= 386; x += 2) for (let y = 166; y <= 194; y += 2) points.push([x, y]);
  assert.deepEqual(sweepShots(engine, ROOM, { spells: ['projectile-ice'], success: froze, points }), []);
});

// The search can find the route it is meant to rule out.
test('room 3: with all 7 canal tiles frozen, one push does', () => {
  const freezeCanal = st => {
    for (const w of st.rooms[ROOM].waters) if (w.id.startsWith('canal')) w.isFrozen = true;
  };
  const path = searchPushes(engine, ROOM, { spells: ['projectile-push'], maxFrozen: 0, success: onPlate, setup: freezeCanal });
  assert.equal(path.length, 1);
});

for (const [name, setup] of [['liquid', undefined], ['frozen', freezePool]]) {
  test(`room 3: no dry projectile-fire reaches the door, pool ${name}`, () => {
    assert.deepEqual(dryWoodShots(engine, ROOM, 'wood_r3', ['projectile-fire'], setup), []);
  });
  // On a replay the delay glyph is already owned.
  test(`room 3: no dry delayed projectile-fire reaches the door either, pool ${name}`, () => {
    assert.deepEqual(dryWoodShots(engine, ROOM, 'wood_r3', ['projectile-fire-delay'], setup), []);
  });
}
