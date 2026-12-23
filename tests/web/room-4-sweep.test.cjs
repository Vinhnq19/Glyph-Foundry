// Room 4, the slow searches: projectiles alone never win, and neither does repeating one spell or
// running in circles. Alternating spells without looking does win now and then; nothing here
// claims it cannot.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, searchPushes, maxFrozenTiles } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 3;
const onPlate = st => st.rooms[ROOM].crates.some(c => engine.checkAABB(c, st.rooms[ROOM].plates[0]));
const freezeAll = st => {
  for (const w of st.rooms[ROOM].waters) w.isFrozen = true;
};

test('room 4: projectile ice keeps at most 5 tiles of a straight canal frozen', () => {
  assert.equal(maxFrozenTiles(engine, { tiles: 7 }), 5);
});

test('room 4: with 5 tiles frozen, no projectile push brings the stone to the plate', () => {
  assert.equal(searchPushes(engine, ROOM, { spells: ['projectile-push'], maxFrozen: 5, success: onPlate }), null);
});

// The search can find the route it is meant to rule out.
test('room 4: with all 7 canal tiles frozen, one push does', () => {
  const path = searchPushes(engine, ROOM, { spells: ['projectile-push'], maxFrozen: 0, success: onPlate, setup: freezeAll });
  assert.equal(path.length, 1);
});

// A fixed pseudo-random stream per seed.
function random(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ a >>> 15, a | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Casts whenever a slot is ready, the slots in turn, for `seconds`. True if the gate ever opens.
function blind(seed, spells, { seconds = 90, circle = false, aimAtGuard = false } = {}) {
  const rnd = random(seed);
  const { st } = makeBot(engine, ROOM, ...spells);
  let move = [0, 0];
  let hold = 0;
  let next = 0;
  for (let frame = 0; frame < seconds * 60; frame++) {
    const room = st.rooms[st.currentRoomIndex];
    if (circle) {
      const a = Math.atan2(st.player.y - 530, st.player.x - 520) + 0.5;
      const dx = 520 + Math.cos(a) * 300 - st.player.x;
      const dy = 530 + Math.sin(a) * 100 - st.player.y;
      move = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
    } else if (--hold <= 0) {
      hold = 18 + Math.floor(rnd() * 90);
      const a = rnd() * 2 * Math.PI;
      move = [Math.cos(a), Math.sin(a)];
    }
    const angle = aimAtGuard ? Math.atan2(room.enemy.y - st.player.y, room.enemy.x - st.player.x) : rnd() * 2 * Math.PI;
    if (engine.castSpell(st, next % spells.length, st.player.x + Math.cos(angle) * 300, st.player.y + Math.sin(angle) * 300)) next++;
    engine.updateGame(st, 1 / 60, { moveX: move[0], moveY: move[1], aimX: 0, aimY: 0 });
    if (st.currentRoomIndex !== ROOM || st.rooms[ROOM].gates[0].isOpen) return true;
  }
  return false;
}
const wins = (spells, options) => [1, 2, 3, 4].filter(seed => blind(seed, spells, options));

for (const form of ['projectile', 'beam', 'area']) {
  for (const effect of ['fire', 'ice', 'push']) {
    test(`room 4: ${form}-${effect} alone, repeated, never opens the gate`, () => {
      assert.deepEqual(wins([`${form}-${effect}`]), []);
      assert.deepEqual(wins([`${form}-${effect}`], { aimAtGuard: true }), []);
    });
  }
}

test('room 4: projectile spells together, cast without looking, never open the gate', () => {
  const spells = ['projectile-ice', 'projectile-push', 'projectile-fire'];
  assert.deepEqual(wins(spells), []);
  assert.deepEqual(wins(spells, { aimAtGuard: true }), []);
});

for (const spells of [['beam-ice', 'beam-push'], ['area-ice', 'area-push'], ['beam-ice', 'beam-fire'], ['area-push', 'area-fire']]) {
  test(`room 4: running in circles with ${spells.join(' and ')} never opens the gate`, () => {
    assert.deepEqual(wins(spells, { circle: true }), []);
    assert.deepEqual(wins(spells, { circle: true, aimAtGuard: true }), []);
  });
}
