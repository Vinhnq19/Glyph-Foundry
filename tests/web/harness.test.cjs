// The helpers that look for forbidden solutions must find the solutions that do exist.
const test = require('node:test');
const assert = require('node:assert');
const { loadEngine, makeBot, reachablePoints, regionFrom, roomKey, searchPushes, dryWoodShots } = require('./harness.cjs');

const engine = loadEngine();
const stoneOnPlate = st => st.rooms[1].plates[0].isPressed;
const room2 = { spells: ['projectile-push'], success: stoneOnPlate };

// Plays the moves of a path in a fresh room 2 and checks that they really put the stone on the plate.
function replay(path, spells, setup = () => {}) {
  const st = makeBot(engine, 1).st;
  setup(st);
  const room = st.rooms[1];
  for (const water of room.waters) water.isFrozen = path.frozen.includes(water.id);
  for (const { x, y, angle, spell } of path) {
    assert.ok(reachablePoints(engine, st).some(p => p[0] === x && p[1] === y), `cannot walk to ${x},${y}`);
    st.player.x = x;
    st.player.y = y;
    // One form holds one element, so each move arms its own spell first.
    assert.ok(spells.includes(spell));
    const [form, effect] = spell.split('-');
    assert.ok(engine.assignSpellSlot(st, 0, { version: 2, form, effect, modifier: null }));
    st.slotCooldowns[0].left = 0;
    const rad = angle * Math.PI / 180;
    engine.updateGates(st, room);
    assert.ok(engine.castSpell(st, 0, x + Math.cos(rad) * 100, y + Math.sin(rad) * 100));
    if (st.projectiles.length) engine.advanceProjectile(st, st.projectiles.pop(), 2);
    engine.updateGates(st, room);
  }
  assert.strictEqual(st.stats.resets, 0);
  assert.ok(stoneOnPlate(st));
  assert.ok(room.gates[0].isOpen);
}

test('search: with one tile frozen, room 2 gives a multi-push solution that replays', () => {
  const path = searchPushes(engine, 1, { ...room2, maxFrozen: 1 });
  assert.ok(path, 'no solution found');
  assert.ok(path.length > 1, `the plate is more than one push away, got ${path.length}`);
  assert.deepStrictEqual([...path.frozen], ['water_r1']);

  replay(path, ['projectile-push']);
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

// Room 1 with nothing between the spawn and the exit fence.
const openRoom = st => Object.assign(st.rooms[0], {
  walls: [
    { id: 't_top', x: 40, y: 40, width: 1200, height: 24 },
    { id: 't_bottom', x: 40, y: 656, width: 1200, height: 24 },
    { id: 't_left', x: 40, y: 40, width: 24, height: 640 },
    { id: 't_right', x: 1216, y: 40, width: 24, height: 640 },
    { id: 't_exit_top', x: 1040, y: 64, width: 24, height: 236 },
    { id: 't_exit_bottom', x: 1040, y: 420, width: 24, height: 236 }
  ],
  crates: [], waters: [], plates: [], gates: []
});

for (const spell of ['projectile-fire', 'projectile-fire-delay']) {
  test(`dryWood: ${spell} burns the exit fence of room 1`, () => {
    const shots = dryWoodShots(engine, 0, 'wood_exit', [spell], openRoom);
    assert.ok(shots.length > 0);
    assert.strictEqual(shots[0].spell, spell);
  });
}

test('dryWood: a gate that the caster holds open from its plate does not hide the shot', () => {
  // A second gate shuts off the exit fence; it is open only while something is on its plate.
  const shutOff = st => {
    openRoom(st);
    st.rooms[0].gates.push({ id: 'gate_test', x: 1000, y: 280, width: 24, height: 160, isOpen: false, requires: ['plate'] });
    st.rooms[0].walls.push({ id: 'w_test_top', x: 1000, y: 64, width: 24, height: 216 }, { id: 'w_test_bottom', x: 1000, y: 440, width: 24, height: 216 });
    st.rooms[0].plates.push({ id: 'plate_test', x: 900, y: 336, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_test' });
  };
  const shots = dryWoodShots(engine, 0, 'wood_exit', ['projectile-fire'], shutOff);
  assert.ok(shots.length > 0);
  assert.ok(shots.every(({ x, y }) => engine.circleIntersectsRect(x, y, 14, 900, 336, 48, 48)));
});

for (const [spell, maxFrozen] of [['beam-push', 0], ['area-push', 1]]) {
  test(`search: ${spell} solutions replay in room 2`, () => {
    const path = searchPushes(engine, 1, { ...room2, spells: [spell], maxFrozen });
    assert.ok(path && path.length > 1);
    replay(path, [spell]);
  });
}

test('search: a fence against the stone must be burnt before the stone reaches the plate', () => {
  const setup = st => st.rooms[1].woods.push({ id: 'wood_test', x: 600, y: 304, width: 20, height: 112, hp: 1, destroyed: false });
  const search = spells => searchPushes(engine, 1, { ...room2, spells, setup, maxFrozen: 0 });
  assert.strictEqual(search(['beam-push']), null);
  const spells = ['beam-push', 'beam-fire'];
  const path = search(spells);
  assert.ok(path && path.some(move => move.spell === 'beam-fire'));
  replay(path, spells, setup);
});

// Room 2 with its water frozen and a fence inside the cell, seen from a point on the ice.
function burnsFromIce(spell) {
  const setup = st => {
    st.rooms[1].waters[0].isFrozen = true;
    st.rooms[1].woods.push({ id: 'wood_test', x: 500, y: 340, width: 20, height: 40, hp: 1, destroyed: false });
  };
  return dryWoodShots(engine, 1, 'wood_test', [spell], setup).some(shot => shot.x === 420 && shot.y === 360 && shot.angle === 0);
}

test('dryWood: a delayed fire cast from ice leaves time to step off', () => {
  assert.ok(burnsFromIce('beam-fire-delay'));
  assert.ok(burnsFromIce('projectile-fire-delay') === false, 'a projectile melts the ice and stops there');
});

test('dryWood: an immediate fire that melts the ice underfoot is a reset, not a shot', () => {
  assert.ok(!burnsFromIce('beam-fire'));
});

// An L of two corridors with a stone against the corner: only the spot under its edge joins them.
test('search: a region grown from under a stone keeps its own identity', () => {
  const st = engine.createGameState(0);
  const wall = (x, y, width, height) => ({ id: `w_${x}_${y}`, x, y, width, height });
  Object.assign(st.rooms[0], {
    walls: [wall(40, 40, 140, 140), wall(40, 220, 168, 200), wall(220, 40, 100, 168), wall(20, 160, 20, 80), wall(160, 20, 80, 20)],
    gates: [], woods: [], waters: [], plates: [], crates: [{ id: 'stone', x: 208, y: 208, width: 40, height: 40 }]
  });
  const west = regionFrom(engine, st, 180, 200);
  const north = regionFrom(engine, st, 200, 180);
  const under = regionFrom(engine, st, 200, 200);
  assert.ok(!west.cells.has('200,180'), 'the corridors are apart');
  assert.ok(under.cells.has('180,200') && under.cells.has('200,180'), 'the spot under the stone joins them');
  assert.notStrictEqual(under.id, west.id);
  assert.notStrictEqual(under.id, north.id);
});

test('search: rooms that differ in where a frozen enemy faces are different states', () => {
  const room = (isFrozen, x, y) => ({ enemy: { x: 100, y: 100, isFrozen, facing: { x, y } } });
  for (const cell of [undefined, 5]) {
    assert.notStrictEqual(roomKey(room(true, 1, 0), cell), roomKey(room(true, 0, 1), cell));
    assert.strictEqual(roomKey(room(false, 1, 0), cell), roomKey(room(false, 0, 1), cell));
  }
});

// Room 2 with a tall tile of ice under the stone, and a wall that hides the stone, but not the
// middle of the tile, from the only floor the caster can walk.
function stoneOnHiddenIce(st) {
  const room = st.rooms[1];
  room.waters = [{ id: 'water_r1', x: 560, y: 80, width: 40, height: 320, isFrozen: false }];
  room.walls.push({ id: 'w_screen', x: 40, y: 290, width: 1200, height: 20 });
  Object.assign(st.player, { x: 500, y: 200 });
}

test('search: melting the ice under a stone is a move, even from where the stone cannot be hit', () => {
  const success = st => st.rooms[1].sunk.length === 1 && st.rooms[1].crates.length === 0;
  const path = searchPushes(engine, 1, { spells: ['beam-fire'], maxFrozen: 1, maxPushes: 1, setup: stoneOnHiddenIce, success });
  assert.ok(path, 'no melt found');
  assert.deepStrictEqual([...path.frozen], ['water_r1']);
});

test('search: freezing water is a move, with nothing else in the room to aim at', () => {
  const setup = st => { st.rooms[1].crates = []; };
  const success = st => st.rooms[1].waters.find(w => w.id === 'water_r1').isFrozen;
  for (const spell of ['beam-ice', 'beam-ice-delay']) {
    assert.ok(searchPushes(engine, 1, { spells: [spell], maxFrozen: 0, maxPushes: 1, setup, success }), spell);
  }
});

test('search: stones are told apart at their exact positions', () => {
  const room = x => ({ crates: [{ x, y: 340 }], enemy: { x: 100 + x / 1000, y: 100 } });
  assert.notStrictEqual(roomKey(room(560), 5), roomKey(room(562), 5));
  assert.strictEqual(roomKey({ crates: [], enemy: { x: 100, y: 100 } }, 5), roomKey({ crates: [], enemy: { x: 101, y: 100 } }, 5));
});

// The UI scripts are not loaded above, so a name of theirs could silently replace an engine one.
test('no two scripts of the page declare the same top-level name', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const root = path.join(__dirname, '..', '..');
  const owner = new Map();
  for (const [, file] of fs.readFileSync(path.join(root, 'index.html'), 'utf8').matchAll(/<script\s+src="([^"]+)"/g)) {
    if (file.startsWith('web/vendor/')) continue;
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [, name] of source.matchAll(/^(?:(?:async\s+)?function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) {
      assert.strictEqual(owner.get(name), undefined, `${name} is in both ${owner.get(name)} and ${file}`);
      owner.set(name, file);
    }
  }
  assert.ok(!owner.has('PIXI'));
});
