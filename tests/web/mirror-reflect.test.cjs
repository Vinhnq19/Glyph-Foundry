// Beams and projectiles bending at the bronze mirror.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const rect = (x, y, width = 40, height = 40, extra = {}) => ({ id: `t_${x}_${y}`, x, y, width, height, ...extra });
const guard = (x, y) => ({ id: 't_guard', x, y, radius: 16, hp: 3, maxHp: 3, isFrozen: true, freezeTimer: 99, isDead: false });
const UP = { x: 0, y: -1 };
const DOWN = { x: 0, y: 1 };
const LEFT = { x: -1, y: 0 };
const RIGHT = { x: 1, y: 0 };

// Room index 0 emptied into an open floor; the player at (220, 380) and a '/' mirror
// whose centre (520, 380) is 300 px to the right.
const PX = 220;
const PY = 380;
const MX = 520;
function setup(spell = 'beam-fire', facing = '/') {
  const engine = loadEngine();
  const bot = makeBot(engine, 0, spell);
  const st = bot.st;
  const room = bot.room();
  Object.assign(room, { walls: [], crates: [], woods: [], waters: [], plates: [], gates: [], spikes: [], dummy: null, enemy: null, exit: null });
  Object.assign(st.mirror, { owned: true, held: false, x: MX - 20, y: PY - 20, facing });
  Object.assign(st.player, { x: PX, y: PY });
  return {
    engine, bot, st, room,
    cast: (x = MX, y = PY) => assert.equal(engine.castSpell(st, 0, x, y), true),
    fly(dt = 1 / 60) {
      for (let i = 0; i < 300 && st.projectiles.length; i++) engine.updateGame(st, dt);
      assert.equal(st.projectiles.length, 0);
    }
  };
}

test('reflect turns all 8 direction and facing pairs', () => {
  const { reflect } = loadEngine();
  const table = [
    ['/', RIGHT, UP], ['/', UP, RIGHT], ['/', LEFT, DOWN], ['/', DOWN, LEFT],
    ['\\', RIGHT, DOWN], ['\\', DOWN, RIGHT], ['\\', LEFT, UP], ['\\', UP, LEFT]
  ];
  for (const [facing, from, to] of table) {
    assert.deepStrictEqual(plain(reflect(from.x, from.y, facing)), to, `${facing} ${from.x},${from.y}`);
  }
});

test('the dominant axis decides, a tie counts as horizontal, the exit is an exact axis', () => {
  const { reflect } = loadEngine();
  const rad = 20 * Math.PI / 180;
  assert.deepStrictEqual(plain(reflect(Math.cos(rad), Math.sin(rad), '/')), UP);
  assert.deepStrictEqual(plain(reflect(Math.sin(rad), -Math.cos(rad), '/')), RIGHT);
  assert.deepStrictEqual(plain(reflect(Math.SQRT1_2, Math.SQRT1_2, '/')), UP);
});

test('the remaining range carries over the bend', () => {
  const { tracePath } = loadEngine();
  const mirror = rect(MX - 20, PY - 20, 40, 40, { facing: '/' });
  assert.deepStrictEqual(plain(tracePath(PX, PY, 1, 0, 400, [], mirror)), [
    { ox: PX, oy: PY, dirX: 1, dirY: 0, length: 300, bent: false },
    { ox: MX, oy: PY, dirX: 0, dirY: -1, length: 100, bent: true }
  ]);
});

test('walls stop a path, before the mirror and after it', () => {
  const { tracePath } = loadEngine();
  const mirror = rect(MX - 20, PY - 20, 40, 40, { facing: '/' });
  const before = tracePath(PX, PY, 1, 0, 400, [rect(400, 360, 24, 40)], mirror);
  assert.equal(before.length, 1);
  assert.equal(before[0].length, 180);
  const after = tracePath(PX, PY, 1, 0, 400, [rect(500, 316, 40, 24)], mirror);
  assert.equal(after[1].length, 40);
});

test('MAX_BENDS caps the bends, and grazing a cell edge terminates', () => {
  const engine = loadEngine();
  const mirror = rect(MX - 20, PY - 20, 40, 40, { facing: '/' });
  assert.equal(engine.CONFIG.MAX_BENDS, 4);
  for (const y of [PY - 20, PY + 20]) {
    const path = engine.tracePath(PX, y, 1, 0, 400, [], mirror);
    assert.equal(path.length, 2, `edge ${y}`);
    assert.ok(path.every(s => Number.isFinite(s.length) && s.length >= 0));
  }
  engine.CONFIG.MAX_BENDS = 0;
  assert.equal(engine.tracePath(PX, PY, 1, 0, 400, [], mirror).length, 1);
});

for (const form of ['beam', 'projectile']) {
  test(`${form}: bends to hit a target off the aim, and not one behind the mirror`, () => {
    const { st, room, cast, fly } = setup(`${form}-fire`);
    room.woods.push(rect(MX - 20, 280, 40, 40, { destroyed: false }));
    room.dummy = { id: 't_dummy', x: 580, y: PY, radius: 18, hitCount: 0 };
    cast();
    fly();
    assert.equal(room.woods[0].destroyed, true);
    assert.equal(room.dummy.hitCount, 0);
    assert.equal(st.mirror.identified, true);
    assert.equal(st.events.filter(e => e === 'reflect').length, 1);
  });

  test(`${form}: push follows the bent direction`, () => {
    const { room, cast, fly } = setup(`${form}-push`);
    room.crates.push(rect(MX - 20, 280));
    cast();
    fly();
    assert.deepStrictEqual([room.crates[0].x, room.crates[0].y], [MX - 20, 240]);
  });

  test(`${form}: a wall between mirror and target stops the shot`, () => {
    const { room, cast, fly } = setup(`${form}-fire`);
    room.walls.push(rect(MX - 20, 330, 40, 24));
    room.woods.push(rect(MX - 20, 280, 40, 40, { destroyed: false }));
    cast();
    fly();
    assert.equal(room.woods[0].destroyed, false);
  });

  test(`${form}: stops short of a target beyond the remaining range`, () => {
    const { st, room, cast, fly } = setup(`${form}-fire`);
    st.player.x = PX - (form === 'beam' ? 0 : 80); // 100 px of range left after the mirror
    room.woods.push(rect(MX - 20, 200, 40, 40, { destroyed: false }));
    cast();
    fly();
    assert.equal(room.woods[0].destroyed, false);
    room.woods[0].y = 262;
    st.slotCooldowns[0].left = 0;
    cast();
    fly();
    assert.equal(room.woods[0].destroyed, true);
  });

  test(`${form}: a cast from the cell next to the mirror bends`, () => {
    const { st, room, cast, fly } = setup(`${form}-fire`);
    st.player.x = MX - 34;
    room.woods.push(rect(MX - 20, 280, 40, 40, { destroyed: false }));
    cast();
    fly();
    assert.equal(room.woods[0].destroyed, true);
  });

  test(`${form}: the pedestal mirror bends, a held one and a racked one do not`, () => {
    for (const [owned, held, bends] of [[false, false, true], [true, true, false], [true, false, false]]) {
      const { st, room, cast, fly } = setup(`${form}-fire`);
      Object.assign(st.mirror, { owned, held, x: null, y: null });
      room.mirrorPedestal = { x: MX - 20, y: PY - 20, facing: '/' };
      room.woods.push(rect(MX - 20, 280, 40, 40, { destroyed: false }));
      cast();
      fly();
      assert.equal(room.woods[0].destroyed, bends, `${owned},${held}`);
    }
  });
}

test('beam: hits in front of the mirror, and each target once across both segments', () => {
  const { room, cast, st, engine } = setup('beam-fire');
  room.dummy = { id: 't_dummy', x: 360, y: PY, radius: 18, hitCount: 0 };
  // Covers the corner, so both segments cross it.
  room.enemy = guard(MX - 20, PY - 20);
  cast();
  assert.equal(room.dummy.hitCount, 1);
  assert.equal(room.enemy.hp, 2);
  assert.equal(st.activeBeams[0].path.length, 2);
  engine.updateGame(st, 1);
  assert.equal(st.activeBeams.length, 0);
});

test('beam: melting ice underfoot on the first segment stops the rest', () => {
  const { room, st, cast } = setup('beam-fire');
  room.waters.push(rect(PX - 20, PY - 20, 80, 40, { isFrozen: true }));
  cast();
  assert.equal(st.lastResetReason, 'Rơi xuống nước tan chảy');
  assert.equal(st.activeBeams.length, 0);
});

test('projectile: bends the same at any frame time up to 0.1', () => {
  for (const dt of [1 / 144, 1 / 60, 0.033, 0.07, 0.1]) {
    for (const offset of [-19, 0, 19]) {
      const { room, cast, fly } = setup('projectile-fire');
      room.woods.push(rect(MX - 20, 280, 40, 40, { destroyed: false }));
      cast(MX, PY + offset);
      fly(dt);
      assert.equal(room.woods[0].destroyed, true, `dt ${dt} offset ${offset}`);
    }
  }
});

test('projectile: the remaining range carries across the bend', () => {
  const { engine, st, cast } = setup('projectile-fire');
  cast();
  let top = PY;
  while (st.projectiles.length) {
    top = Math.min(top, st.projectiles[0].y);
    engine.updateGame(st, 0.001);
  }
  assert.ok(Math.abs(top - (PY - 180)) < 1, `top ${top}`);
});

test('area ignores the mirror', () => {
  const { room, st, cast } = setup('area-fire');
  st.player.x = MX - 60;
  room.woods.push(rect(MX + 20, PY - 20, 40, 40, { destroyed: false }));
  cast();
  assert.equal(room.woods[0].destroyed, true);
  assert.equal(st.mirror.identified, false);
  assert.ok(!st.events.includes('reflect'));
});

test('every hit is told where it came from', () => {
  for (const [spell, expected] of [
    ['beam-fire', { fromX: MX, fromY: PY, direct: false, delayed: false, bent: true }],
    ['projectile-fire', { fromX: MX, fromY: PY, direct: false, delayed: false, bent: true }],
    ['area-fire', { fromX: PX, fromY: PY, direct: true, delayed: false, bent: false }]
  ]) {
    const { engine, room, cast, fly } = setup(spell);
    room.woods.push(spell === 'area-fire'
      ? rect(PX - 20, 280, 40, 40, { destroyed: false })
      : rect(MX - 20, 280, 40, 40, { destroyed: false }));
    engine.run('var seen = []; const inner = applySpellEffect; applySpellEffect = (...a) => { seen.push(a[7]); inner(...a); };');
    cast();
    fly();
    assert.deepStrictEqual(plain(engine.run('seen')), [expected], spell);
  }
});

test('fireSpell fires from any point, and castSpell marks its shot direct', () => {
  const { engine, st, room } = setup('beam-fire');
  room.woods.push(rect(MX - 20, 280, 40, 40, { destroyed: false }));
  engine.fireSpell(st, { castId: 50, form: 'beam', effect: 'fire', ox: PX + 100, oy: PY, dirX: 1, dirY: 0, direct: false });
  assert.equal(room.woods[0].destroyed, true);
  assert.equal(st.slotCooldowns[0].left, 0);
  assert.equal(st.stats.casts, 0);
});

test('a mirror behind a wall or closed gate cannot be placed or picked up', () => {
  for (const kind of ['walls', 'gates']) {
    const { engine, st, room } = setup();
    Object.assign(st.player, { x: 365, y: 380 });
    // The barrier is inside the player's own cell, so the neighbouring cell is free floor.
    room[kind].push(rect(382, 340, 18, 80, { isOpen: false }));
    Object.assign(st.mirror, { x: 400, y: 360 });
    assert.equal(engine.useMirror(st, 600, 380), false, `pick up, ${kind}`);
    assert.equal(st.mirror.x, 400);
    Object.assign(st.mirror, { held: true, x: null, y: null });
    assert.equal(engine.getPlacementCell(st, 600, 380).valid, false, `place, ${kind}`);
  }
});

test('a slit the player looks straight through still allows placing and picking up', () => {
  const { engine, st, room } = setup();
  Object.assign(st.player, { x: 365, y: 380 });
  room.walls.push(rect(382, 300, 18, 68), rect(382, 392, 18, 68));
  Object.assign(st.mirror, { held: true, x: null, y: null });
  assert.equal(engine.useMirror(st, 600, 380), true);
  assert.equal(st.mirror.x, 400);
  assert.equal(engine.useMirror(st, 600, 380), true);
  assert.equal(st.mirror.held, true);
});

test('the step back out of the mirror cell never lands in the exit', () => {
  const { engine, st, room } = setup();
  Object.assign(st.mirror, { held: true, x: null, y: null });
  Object.assign(st.player, { x: 430, y: 380 }); // overlaps the cell at (440, 360)
  assert.equal(engine.getPlacementCell(st, 600, 380).valid, true);
  room.exit = rect(374, 360, 40, 40);
  assert.equal(engine.getPlacementCell(st, 600, 380).valid, false);
});
