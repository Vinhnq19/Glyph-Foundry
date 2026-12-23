// searchPushes with a mirror in place: room 5's sweeps rely on it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, searchPushes } = require('./harness.cjs');

const engine = loadEngine();

// A stone under a niche the player cannot enter: only a mirror in the niche sends a push south.
const setup = placed => st => {
  const room = st.rooms[0];
  const wall = (id, x, y, width, height) => ({ id, x, y, width, height });
  Object.assign(room, {
    walls: [
      wall('t', 64, 296, 600, 24), wall('end', 40, 296, 24, 88), wall('b', 64, 360, 536, 24),
      wall('right', 640, 320, 24, 144), wall('left', 576, 360, 24, 104), wall('floor', 576, 440, 88, 24),
      wall('jambTop', 588, 320, 8, 8), wall('jambLow', 588, 352, 8, 8)
    ],
    crates: [{ id: 'stone', x: 600, y: 360, width: 40, height: 40 }],
    woods: [], waters: [], plates: [], gates: [], spikes: [], enemy: null, dummy: null, exit: null
  });
  Object.assign(st.player, { x: 140, y: 340 });
  Object.assign(st.mirror, { owned: true, held: !placed, x: placed ? 600 : null, y: placed ? 320 : null, facing: '\\' });
};

const options = placed => ({
  spells: ['beam-push', 'projectile-push', 'area-push'],
  maxFrozen: 0,
  setup: setup(placed),
  success: st => st.rooms[0].crates[0].y > 360
});

test('searchPushes finds a push that needs the mirror', () => {
  const path = searchPushes(engine, 0, options(true));
  assert.ok(path);
  assert.equal(path.length, 1);
});

test('searchPushes finds no such push without the mirror', () => {
  assert.equal(searchPushes(engine, 0, options(false)), null);
});
