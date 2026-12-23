// Room 5, the slow searches: nothing opens without the mirror, projectile spells never do, and
// only the two pockets make the mirror count. The sweeps sample a grid: evidence, not proof.
// Nothing here covers the delayed spell, which the player does not have on the first visit.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain, reachablePoints, sweepShots, searchPushes } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 4;
const FORMS = ['projectile', 'beam', 'area'];
const spellsOf = effect => FORMS.map(form => `${form}-${effect}`);
const ALL = [...spellsOf('fire'), ...spellsOf('ice'), ...spellsOf('push')];
const POCKETS = ['760,160 \\', '760,440 /'];

const room = st => st.rooms[ROOM];
const freeze = (st, ...names) => {
  for (const w of room(st).waters) if (names.some(name => w.id.startsWith(name))) w.isFrozen = true;
};
const freezeAll = st => freeze(st, 'canal', 'pool');
const nudge = st => {
  room(st).crates[0].x = 714;
};
const hold = st => Object.assign(st.mirror, { owned: true, held: true, x: null, y: null });
const burnt = st => st.stats.resets === 0 && room(st).woods[0].destroyed;
// Gone counts: the stone leaves the room only by sinking westwards.
const movedWest = st => !room(st).crates.length || room(st).crates[0].x < 704;
const onPlate = st => room(st).crates.some(c => engine.checkAABB(c, room(st).plates[0]));

// The walkable points on the 20 px grid, and a finer one before the slits and windows.
const FINE = [[740, 830, 216, 330], [740, 810, 560, 640], [356, 392, 160, 210]];
function points(setup) {
  const bot = makeBot(engine, ROOM);
  setup(bot.st);
  const found = reachablePoints(engine, bot.st);
  const solids = engine.getSolidObstacles(bot.st);
  for (const [x0, x1, y0, y1] of FINE) {
    for (let x = x0; x <= x1; x += 6) {
      for (let y = y0; y <= y1; y += 6) {
        if (!solids.some(o => engine.circleIntersectsRect(x, y, 14, o.x, o.y, o.width, o.height))) found.push([x, y]);
      }
    }
  }
  return found;
}
// Only a shot that passes near the door or the stone, or meets the mirror, can change them. The
// margin is generous: half the diagonal of the box, 30 px more, and nothing for walls.
function aimsAt({ x: left, y: top, width, height }) {
  const reach = Math.hypot(width, height) / 2 + 30;
  return (x, y, angle) => {
    const rad = angle * Math.PI / 180;
    const [vx, vy] = [left + width / 2 - x, top + height / 2 - y];
    return vx * Math.cos(rad) + vy * Math.sin(rad) > -reach && Math.abs(vx * Math.sin(rad) - vy * Math.cos(rad)) <= reach;
  };
}
const { crates: [STONE], woods: [DOOR], mirrorPedestal } = engine.createRooms()[ROOM];
const DOOR_AIM = aimsAt(DOOR);
const STONE_AIM = aimsAt(STONE);
const shots = (spells, success, setup, aim) => sweepShots(engine, ROOM, { spells, setup, success, aim, points: points(setup), answerGates: true });

// Without the mirror -------------------------------------------------------

const orPedestal = aim => {
  const bounce = aimsAt({ x: mirrorPedestal.x, y: mirrorPedestal.y, width: 40, height: 40 });
  return (x, y, angle) => aim(x, y, angle) || bounce(x, y, angle);
};

for (const [mirror, place] of [['on its pedestal', () => {}], ['in hand', hold]]) {
  for (const [ice, frozen] of [['dry', () => {}], ['pool frozen', st => freeze(st, 'pool')], ['both frozen', freezeAll]]) {
    test(`room 5, mirror ${mirror}, ${ice}: no spell burns the door`, () => {
      assert.deepEqual(shots(ALL, burnt, st => { place(st); frozen(st); }, orPedestal(DOOR_AIM)), []);
    });
  }
  for (const [name, before] of [
    ['dry', () => {}],
    ['canal frozen', st => freeze(st, 'canal')],
    ['both frozen', freezeAll],
    ['both frozen, the stone nudged', st => { freezeAll(st); nudge(st); }]
  ]) {
    test(`room 5, mirror ${mirror}, ${name}: no push sends the stone west`, () => {
      assert.deepEqual(shots(spellsOf('push'), movedWest, st => { place(st); before(st); }, orPedestal(STONE_AIM)), []);
    });
  }
  test(`room 5, mirror ${mirror}: with every tile frozen no pushes put the stone on the plate`, () => {
    const setup = st => { place(st); freezeAll(st); };
    assert.equal(searchPushes(engine, ROOM, { spells: spellsOf('push'), maxFrozen: 0, setup, success: onPlate }), null);
  });
}

// Every cell the mirror can be put on -------------------------------------

// Every cell F accepts from somewhere the player can walk, with all the water frozen.
function placeableCells() {
  const bot = makeBot(engine, ROOM);
  const st = bot.st;
  hold(st);
  freezeAll(st);
  const cells = new Map();
  for (const [x, y] of points(s => { hold(s); freezeAll(s); })) {
    for (let turn = 0; turn < 8; turn++) {
      Object.assign(st.player, { x, y });
      const cell = engine.getPlacementCell(st, x + Math.cos(turn * Math.PI / 4) * 100, y + Math.sin(turn * Math.PI / 4) * 100);
      if (cell.valid) cells.set(`${cell.x},${cell.y}`, { x: cell.x, y: cell.y });
    }
  }
  return [...cells.values()];
}

// A shot leaves a mirror from the cell's centre along an axis, so a cell whose four axes meet
// neither the stone nor the door is of no use, wherever the shot came from.
function canReachSomething({ x, y }) {
  const st = makeBot(engine, ROOM).st;
  hold(st);
  const targets = [...room(st).crates, ...room(st).woods];
  const walls = engine.getShotBlockers(st);
  const stoneShifted = { ...room(st).crates[0], x: 714 };
  return [...targets, stoneShifted].some(t => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) =>
    engine.isTargetHitByBeam(x + 20, y + 20, dx, dy, engine.CONFIG.PROJECTILE_RANGE, engine.CONFIG.BEAM_WIDTH, t, walls)));
}

const placeable = placeableCells();
const useful = placeable.filter(canReachSomething);
console.log(`${placeable.length} placeable cells, ${useful.length} of them can reach the stone or the door`);
const mirrorAt = (cell, facing) => st => Object.assign(st.mirror, { owned: true, held: false, x: cell.x, y: cell.y, facing });
// True for the shots from (x, y) that meet a mirror on `cell`. Any other shot does what it does in
// the room without the mirror there, and those are covered above.
function meets(cell) {
  const walls = engine.getShotBlockers(makeBot(engine, ROOM).st);
  const mirror = { ...cell, width: 40, height: 40 };
  return (x, y, angle) => {
    if (Math.abs(x - cell.x - 20) > 500 && Math.abs(y - cell.y - 20) > 500) return false;
    const rad = angle * Math.PI / 180;
    const [dx, dy] = [Math.cos(rad), Math.sin(rad)];
    const t = engine.rayIntersectsRect(x, y, dx, dy, engine.CONFIG.PROJECTILE_RANGE, cell.x, cell.y, mirror.width, mirror.height);
    return t !== null && engine.hasLineOfSight(x, y, x + dx * t, y + dy * t, walls);
  };
}

// The cells and diagonals from which some of the spells do something. Area ignores the mirror.
function working(spells) {
  const found = [];
  for (const cell of useful) {
    const aim = meets(cell);
    for (const facing of ['/', '\\']) {
      const mirror = mirrorAt(cell, facing);
      const does = (effect, success, frozen) => {
        const chosen = spells.filter(s => s.endsWith(effect) && !s.startsWith('area-'));
        return chosen.length > 0 && frozen.some(ice => shots(chosen, success, st => { mirror(st); ice(st); }, aim).length > 0);
      };
      if (does('fire', burnt, [() => {}, st => freeze(st, 'pool')]) ||
          does('push', movedWest, [st => freeze(st, 'canal')])) found.push(`${cell.x},${cell.y} ${facing}`);
    }
  }
  return found.sort();
}

test('room 5: the two pockets are among the cells the mirror can be put on', () => {
  for (const key of ['760,160', '760,440']) assert.ok(useful.some(c => `${c.x},${c.y}` === key), key);
  assert.ok(placeable.length > 100, `${placeable.length} cells`);
});

test('room 5: only the two pockets, each with its own diagonal, make the mirror count', () => {
  assert.deepEqual(working(ALL), POCKETS);
});

// Projectiles alone -------------------------------------------------------

test('room 5: projectile fire burns the door from no cell the mirror can be on', () => {
  assert.deepEqual(working(['projectile-fire']), []);
});

test('room 5: projectile push moves the stone only from behind it, with the canal already frozen', () => {
  assert.deepEqual(working(['projectile-push']), [POCKETS[0]]);
});

// The one push that cell gives runs west, so what decides is the ice: freeze any of the canal's
// tiles, push until the stone stops, and see where it is.
function pushedHome(frozen) {
  const st = makeBot(engine, ROOM).st;
  room(st).waters.filter((w, i) => frozen & 1 << i).forEach(w => { w.isFrozen = true; });
  for (let i = 0; i < 10 && room(st).crates.length; i++) engine.pushCrate(st, room(st).crates[0], -1, 0);
  return onPlate(st);
}

test('room 5: with the 5 tiles projectile ice can hold, no push westwards reaches the plate', () => {
  assert.deepEqual(plain(room(makeBot(engine, ROOM).st).waters.slice(0, 7).map(w => w.id.slice(0, 5))), Array(7).fill('canal'));
  const bits = n => n.toString(2).replaceAll('0', '').length;
  const home = Array.from({ length: 128 }, (_, frozen) => frozen).filter(pushedHome);
  // The check can find the route it is meant to rule out.
  assert.ok(home.includes(127));
  assert.deepEqual(home.filter(frozen => bits(frozen) <= 5), []);
});

// The pocket before the pool is out of reach ------------------------------

test('room 5: no hand on dry floor puts the mirror into the pocket before the pool', () => {
  const st = makeBot(engine, ROOM).st;
  hold(st);
  freeze(st, 'canal');
  const found = [];
  for (const [x, y] of points(s => { hold(s); freeze(s, 'canal'); })) {
    for (let turn = 0; turn < 8; turn++) {
      Object.assign(st.player, { x, y });
      const cell = engine.getPlacementCell(st, x + Math.cos(turn * Math.PI / 4) * 100, y + Math.sin(turn * Math.PI / 4) * 100);
      if (cell.valid && cell.x === 760 && cell.y === 440) found.push([x, y]);
    }
  }
  assert.deepEqual(plain(found), []);
});

test('room 5: a mirror can be taken back from every cell it can be put on', () => {
  const lost = placeable.filter(cell => {
    const bot = makeBot(engine, ROOM);
    mirrorAt(cell, '/')(bot.st);
    freezeAll(bot.st);
    // A 10 px grid reaches the slits. The mirror may stand over the spawn, hence `anyStart`.
    return !reachablePoints(engine, bot.st, 10, true).some(([x, y]) => {
      Object.assign(bot.st.player, { x, y });
      return engine.isNextToPlayer(bot.st, { ...cell, width: 40, height: 40 }) && engine.canSeeCell(bot.st, { ...cell, width: 40, height: 40 });
    });
  });
  assert.deepEqual(plain(lost), []);
});
