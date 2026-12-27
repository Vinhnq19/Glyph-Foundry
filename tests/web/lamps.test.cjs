// Lamps: the lamps of one gate stay lit only when one cast lights them all.
// No real room has lamps yet: room 1 is emptied and refilled, through createRooms, so that a
// reset or a restart brings the same layout back.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain, lampReach } = require('./harness.cjs');

const engine = loadEngine();
engine.run(`
  var lampLayout = null;
  const realRooms = createRooms;
  createRooms = () => {
    const rooms = realRooms();
    if (lampLayout) Object.assign(rooms[0], JSON.parse(lampLayout));
    return rooms;
  };
`);

const rect = (id, x, y, width = 40, height = 40, extra = {}) => ({ id, x, y, width, height, ...extra });
// A lamp by its centre.
const lamp = (id, cx, cy, gate = 'gate_lamps') => rect(id, cx - 20, cy - 20, 40, 40, { linkedGateId: gate });
const gateOf = (requires, id = 'gate_lamps') => rect(id, 960, 300, 24, 120, { isOpen: false, requires });
const OUTER = [rect('top', 40, 40, 1200, 24), rect('bottom', 40, 656, 1200, 24), rect('left', 40, 40, 24, 640), rect('right', 1216, 40, 24, 640)];

// Two lamps due east of the spawn, and three round (600, 360).
const LINE = [lamp('near', 360, 360), lamp('far', 480, 360)];
const RING = [lamp('north', 600, 250), lamp('south_west', 505, 415), lamp('south_east', 695, 415)];

// The player at (160, 360) on open floor. `room` overrides any part of the layout.
function arena(room, spells = []) {
  const layout = {
    playerSpawn: { x: 160, y: 360 }, walls: OUTER, crates: [], woods: [], waters: [], plates: [],
    gates: [gateOf(['lamps'])], spikes: [], dummy: null, enemy: null, exit: null, inscription: null,
    lamps: LINE, ...room
  };
  engine.run(`lampLayout = ${JSON.stringify(JSON.stringify(layout))}`);
  return makeBot(engine, 0, ...spells);
}

const lamps = bot => bot.room().lamps;
const lit = bot => lamps(bot).filter(l => l.isLit).map(l => l.id);
const flaring = bot => lamps(bot).filter(l => l.flare > 0).map(l => l.id);
const gateOpen = bot => bot.room().gates[0].isOpen;
const floating = (bot, text) => bot.st.floatingTexts.filter(t => t.text === text).length;
const logged = (bot, part) => bot.st.reactionLogs.filter(l => l.text.includes(part)).length;
const standAt = (bot, x, y) => Object.assign(bot.st.player, { x, y });
const east = bot => [bot.st.player.x + 99, bot.st.player.y];
const castEast = (bot, slot = 0) => bot.cast(slot, ...east(bot));

test('one beam through two lamps in line lights the group and opens the gate', () => {
  const bot = arena({}, ['beam-fire']);
  castEast(bot);
  assert.deepEqual(plain(lit(bot)), ['near', 'far']);
  assert.equal(floating(bot, 'CÙNG SÁNG!'), 1);
  assert.equal(bot.st.events.includes('lampsLit'), true);
  bot.wait(0.1);
  assert.equal(gateOpen(bot), true);
  bot.wait(10);
  assert.deepEqual(plain(lit(bot)), ['near', 'far'], 'lit for good');
  assert.equal(gateOpen(bot), true);
  assert.equal(logged(bot, 'đèn tắt'), 0);
});

test('one area cast lights three lamps at once', () => {
  const bot = arena({ lamps: RING }, ['area-fire']);
  standAt(bot, 600, 360);
  castEast(bot);
  assert.equal(lit(bot).length, 3);
  bot.wait(0.1);
  assert.equal(gateOpen(bot), true);
});

test('a lone lamp of a group flares for 0.8 s, dies and says how many were hit', () => {
  const bot = arena({ lamps: RING }, ['projectile-fire']);
  standAt(bot, 600, 360);
  bot.cast(0, 600, 250);
  bot.wait(0.3);
  assert.deepEqual(plain(flaring(bot)), ['north']);
  bot.wait(0.6);
  assert.deepEqual(plain(flaring(bot)), ['north'], 'the flare runs from the hit');
  bot.wait(0.2);
  assert.deepEqual(plain(flaring(bot)), []);
  assert.deepEqual(plain(lit(bot)), []);
  assert.equal(floating(bot, 'TẮT — MỚI 1/3'), 1);
  assert.equal(logged(bot, 'đèn tắt'), 1);
  assert.equal(gateOpen(bot), false);
});

test('the flare lasts CONFIG.LAMP_FLARE, and panels pause it', () => {
  assert.equal(engine.CONFIG.LAMP_FLARE, 0.8);
  const bot = arena({ lamps: RING }, ['beam-fire']);
  standAt(bot, 600, 360);
  bot.cast(0, 600, 250);
  bot.st.isNotebookOpen = true;
  bot.wait(5);
  assert.deepEqual(plain(flaring(bot)), ['north']);
  bot.st.isNotebookOpen = false;
  bot.wait(0.75);
  assert.deepEqual(plain(flaring(bot)), ['north']);
  bot.wait(0.1);
  assert.deepEqual(plain(flaring(bot)), []);
});

test('one beam that lights two of three says 2/3, once, and plays the lamp-out sound', () => {
  const bot = arena({ lamps: [...LINE, lamp('aside', 600, 200)] }, ['beam-fire']);
  castEast(bot);
  assert.deepEqual(plain(flaring(bot)), ['near', 'far']);
  bot.st.events.length = 0;
  bot.wait(0.9);
  assert.equal(floating(bot, 'TẮT — MỚI 2/3'), 1);
  assert.deepEqual(plain(bot.st.events), ['lampOut']);
});

test('three casts from three slots in the same instant do not count together', () => {
  const bot = arena({ lamps: RING }, ['beam-fire', 'projectile-fire', 'area-fire']);
  standAt(bot, 600, 360);
  RING.forEach((l, slot) => {
    if (slot === 2) standAt(bot, 695, 500); // the wave reaches the last lamp only
    assert.equal(engine.castSpell(bot.st, slot, l.x + 20, l.y + 20), true);
  });
  bot.wait(0.3);
  assert.equal(flaring(bot).length, 3);
  assert.deepEqual(plain(lit(bot)), []);
  bot.wait(0.9);
  assert.equal(floating(bot, 'TẮT — MỚI 1/3'), 3);
  assert.equal(gateOpen(bot), false);
});

test('a later cast on a flaring lamp takes it over; the other keeps its own count', () => {
  const bot = arena({ lamps: [...LINE, lamp('aside', 600, 150)] }, ['beam-fire', 'area-fire']);
  castEast(bot);
  bot.wait(0.4);
  standAt(bot, 600, 360); // the wave reaches the far lamp only
  castEast(bot, 1);
  assert.deepEqual(plain(flaring(bot)), ['near', 'far']);
  bot.wait(0.5);
  assert.deepEqual(plain(flaring(bot)), ['far'], 'its flare started again');
  assert.equal(floating(bot, 'TẮT — MỚI 2/3'), 1);
  bot.wait(0.4);
  assert.equal(floating(bot, 'TẮT — MỚI 1/3'), 1);
  assert.deepEqual(plain(lit(bot)), []);
});

test('two delayed and immediate casts that go off together are still two casts', () => {
  const bot = arena({ lamps: RING }, ['beam-fire-delay', 'area-fire']);
  standAt(bot, 600, 360);
  bot.cast(0, 600, 250);
  standAt(bot, 505, 500); // the wave reaches the south-west lamp only
  bot.wait(1.98);
  bot.release(0);
  bot.cast(1, 505, 415);
  bot.wait(0.05);
  assert.equal(flaring(bot).length, 2);
  assert.deepEqual(plain(lit(bot)), []);
});

test('a delayed cast is one cast, counted when it goes off', () => {
  const bot = arena({}, ['beam-fire-delay']);
  castEast(bot);
  bot.wait(1);
  assert.deepEqual(plain([...lit(bot), ...flaring(bot)]), []);
  bot.wait(1);
  assert.deepEqual(plain([...lit(bot), ...flaring(bot)]), []);
  bot.release(0);
  bot.wait(0.2);
  assert.deepEqual(plain(lit(bot)), ['near', 'far']);
});

// The mirror at (400, 340) turns an eastward shot south.
const BENT = [lamp('before', 300, 360), lamp('after', 420, 500)];
function putMirror(bot) {
  Object.assign(bot.st.mirror, { owned: true, held: false, x: 400, y: 340, facing: '\\' });
}

test('the segments of a bent beam are one cast', () => {
  const bot = arena({ lamps: BENT }, ['beam-fire']);
  putMirror(bot);
  castEast(bot);
  assert.deepEqual(plain(lit(bot)), ['before', 'after']);
  const straight = arena({ lamps: BENT }, ['beam-fire']);
  castEast(straight);
  assert.deepEqual(plain(lit(straight)), []);
});

test('a projectile stops at the first lamp, bent or not', () => {
  const bot = arena({}, ['projectile-fire']);
  castEast(bot);
  bot.wait(0.6);
  assert.deepEqual(plain(flaring(bot)), ['near']);
  assert.equal(bot.st.projectiles.length, 0);
  bot.wait(0.8);
  assert.equal(floating(bot, 'TẮT — MỚI 1/2'), 1);
  const bent = arena({ lamps: BENT }, ['projectile-fire']);
  putMirror(bent);
  castEast(bent);
  bent.wait(0.8);
  assert.deepEqual(plain(flaring(bent)), ['before']);
});

test('a lamp that is a group of its own is lit by a single shot', () => {
  const bot = arena({ lamps: [lamp('only', 360, 360)] }, ['projectile-fire']);
  castEast(bot);
  bot.wait(0.6);
  assert.deepEqual(plain(lit(bot)), ['only']);
});

test('ice and push do nothing to a lamp; a projectile of either still stops there', () => {
  for (const effect of ['ice', 'push']) {
    for (const form of ['projectile', 'beam', 'area']) {
      const bot = arena({}, [`${form}-${effect}`]);
      standAt(bot, 300, 360);
      const before = plain(lamps(bot));
      castEast(bot);
      bot.wait(0.5);
      assert.deepEqual(plain(lamps(bot)), before, `${form}-${effect}`);
      assert.equal(logged(bot, 'Đèn chỉ bắt lửa'), 1, `${form}-${effect}: said once`);
      assert.equal(bot.st.projectiles.length, 0);
    }
  }
});

test('a wall or a shut gate keeps the fire from a lamp', () => {
  for (const part of [{ walls: [...OUTER, rect('mid', 410, 300, 20, 120)] },
    { gates: [gateOf(['lamps']), rect('door', 410, 300, 20, 120, { isOpen: false })] }]) {
    for (const [spell, x, y] of [['beam-fire', 300, 360], ['area-fire', 390, 420]]) {
      const bot = arena(part, [spell]);
      standAt(bot, x, y);
      castEast(bot);
      assert.deepEqual(plain(flaring(bot)), ['near'], spell);
    }
  }
});

test('beams and areas pass a lamp: what is behind it is still hit', () => {
  for (const spell of ['beam-fire', 'area-fire']) {
    const bot = arena({ woods: [rect('wood', 400, 340)] }, [spell]);
    standAt(bot, 300, 360);
    castEast(bot);
    assert.equal(bot.room().woods[0].destroyed, true, spell);
  }
});

test('reset, a change of room and a restart put the lamps out', () => {
  for (const again of [
    st => engine.resetCurrentRoom(st),
    st => { engine.initRoom(st, 1); engine.initRoom(st, 0); },
    st => engine.restartGame(st, true)
  ]) {
    const bot = arena({}, ['beam-fire']);
    castEast(bot);
    again(bot.st);
    assert.equal(lamps(bot).length, 2);
    assert.deepEqual(plain([...lit(bot), ...flaring(bot)]), []);
    bot.wait(1);
    assert.equal(gateOpen(bot), false);
  }
});

test('the lamp condition combines with a plate and with an enemy', () => {
  const plate = { plates: [rect('plate', 140, 420, 40, 40, { isPressed: false, linkedGateId: 'gate_lamps' })], gates: [gateOf(['lamps', 'plate'])] };
  const bot = arena(plate, ['beam-fire']);
  standAt(bot, 160, 440);
  bot.wait(0.1);
  assert.equal(gateOpen(bot), false, 'the plate alone');
  standAt(bot, 160, 360);
  castEast(bot);
  bot.wait(0.1);
  assert.equal(gateOpen(bot), false, 'the lamps alone');
  standAt(bot, 160, 440);
  bot.wait(0.1);
  assert.equal(gateOpen(bot), true);

  const guarded = arena({ gates: [gateOf(['lamps', 'enemy'])], enemy: { id: 'foe', kind: 'guard', x: 1100, y: 150, radius: 16, hp: 3, maxHp: 3, isFrozen: true, freezeTimer: 99, isDead: false } }, ['beam-fire']);
  castEast(guarded);
  guarded.wait(0.1);
  assert.equal(gateOpen(guarded), false);
  guarded.room().enemy.isDead = true;
  guarded.wait(0.1);
  assert.equal(gateOpen(guarded), true);
});

test('each group answers for itself', () => {
  const bot = arena({
    lamps: [...LINE, lamp('other_a', 420, 360, 'gate_other'), lamp('other_b', 600, 200, 'gate_other')],
    gates: [gateOf(['lamps']), rect('gate_other', 960, 100, 24, 80, { isOpen: false, requires: ['lamps'] })]
  }, ['beam-fire']);
  castEast(bot);
  assert.deepEqual(plain(lit(bot)), ['near', 'far']);
  bot.wait(1);
  assert.equal(floating(bot, 'TẮT — MỚI 1/2'), 1);
  assert.deepEqual(bot.room().gates.map(g => g.isOpen).join(), 'true,false');
});

test('a hit on a lit group changes nothing', () => {
  const bot = arena({}, ['beam-fire', 'projectile-fire']);
  castEast(bot);
  bot.wait(3);
  const before = plain(lamps(bot));
  bot.st.events.length = 0;
  for (const slot of [0, 1]) {
    castEast(bot, slot);
    bot.wait(0.3);
  }
  // And ice, in place of the beam of fire.
  assert.ok(engine.assignSpellSlot(bot.st, 0, { version: 2, form: 'beam', effect: 'ice', modifier: null }));
  castEast(bot, 0);
  bot.wait(0.3);
  assert.deepEqual(plain(lamps(bot)), before);
  assert.equal(logged(bot, 'Đèn chỉ bắt lửa'), 0);
  assert.equal(floating(bot, 'CÙNG SÁNG!'), 0);
  assert.equal(bot.st.events.some(name => name.startsWith('lamp')), false);
});

test('one cast counts a lamp once', () => {
  const bot = arena({});
  const target = lamps(bot)[0];
  bot.st.castHits[7] = new Set();
  engine.applySpellEffect(bot.st, 7, 'fire', 'lamp', target, 1, 0, {});
  target.flare = 0.5;
  engine.applySpellEffect(bot.st, 7, 'fire', 'lamp', target, 1, 0, {});
  assert.equal(target.flare, 0.5);
});

// Water and lamps in the same cast. Whatever the order in which the cast meets them, a reset
// wins: the player is back at the spawn in a room with every lamp out.
const ice = (x, y) => rect('ice', x, y, 40, 40, { isFrozen: true });

test('fire that melts the ice underfoot resets before it lights anything', () => {
  for (const spell of ['beam-fire', 'area-fire', 'projectile-fire']) {
    const bot = arena({ waters: [ice(260, 340)] }, [spell]);
    standAt(bot, 280, 360);
    const revision = bot.st.roomRevision;
    castEast(bot);
    bot.wait(0.3);
    assert.equal(bot.st.roomRevision, revision + 1, spell);
    assert.deepEqual(plain([...lit(bot), ...flaring(bot)]), [], spell);
    assert.equal(logged(bot, 'Cả bộ đèn'), 0, spell);
  }
});

test('fire that lights the group and then melts the ice under the player leaves no lamp lit', () => {
  // A delayed bent beam: both lamps on the first leg, the player standing on ice on the second.
  const bot = arena({ lamps: [lamp('a', 250, 360), lamp('b', 330, 360)], waters: [ice(400, 440)] }, ['beam-fire-delay']);
  putMirror(bot);
  castEast(bot);
  standAt(bot, 420, 460);
  const revision = bot.st.roomRevision;
  bot.release(0);
  assert.equal(bot.st.roomRevision, revision + 1);
  assert.equal(logged(bot, 'Cả bộ đèn'), 1, 'they did catch first');
  assert.deepEqual(plain([...lit(bot), ...flaring(bot)]), []);
  bot.wait(0.2);
  assert.equal(gateOpen(bot), false);
});

test('a delayed wave from ice the player has left lights the group and resets nothing', () => {
  const bot = arena({ lamps: LINE, waters: [ice(380, 380)] }, ['area-fire-delay']);
  standAt(bot, 400, 400);
  castEast(bot);
  standAt(bot, 160, 360);
  const revision = bot.st.roomRevision;
  bot.wait(2);
  bot.release(0);
  assert.equal(bot.st.roomRevision, revision);
  assert.equal(lit(bot).length, 2);
});

test('a lamp stops a body and a stone, and takes no mirror', () => {
  const bot = arena({ crates: [rect('stone', 560, 340)] });
  assert.equal(bot.go([600, 360]), false);
  assert.ok(bot.st.player.x < 340 - engine.CONFIG.PLAYER_RADIUS + 1);
  engine.applySpellEffect(bot.st, 1, 'push', 'crate', bot.room().crates[0], -1, 0, {});
  assert.equal(bot.room().crates[0].x, 520);
  engine.applySpellEffect(bot.st, 2, 'push', 'crate', bot.room().crates[0], -1, 0, {});
  assert.ok(bot.room().crates[0].x >= 500, 'it stops against the lamp');
  assert.equal(engine.isFloorFree(bot.st, { x: 340, y: 340, width: 40, height: 40 }), false);
  assert.equal(engine.isFloorFree(bot.st, { x: 400, y: 340, width: 40, height: 40 }), true);
});

test('every room starts with a list of lamps, empty in the real ones but room 8', () => {
  const real = loadEngine();
  const st = real.createGameState(0);
  // The prologue rooms, 10 and up, are checked by prologue.test.cjs.
  for (let i = 0; i < 10; i++) {
    real.initRoom(st, i);
    assert.equal(st.rooms[i].lamps.length, i === 7 ? 5 : 0, `room ${i + 1}`);
  }
});

// The sweep helper: the most lamps of a group that one cast can light from any floor pixel.
const reach = (room, options = {}) => lampReach(engine, arena(room).st, { gateId: 'gate_lamps', step: 8, ...options });
const counts = result => Object.fromEntries(Object.entries(result).map(([form, r]) => [form, r.count]));

test('sweep: lamps in line are a beam\'s, lamps in a wide triangle only a wave\'s', () => {
  const line = reach({ lamps: [...LINE, lamp('third', 600, 360)] });
  assert.deepEqual(counts(line), { area: 3, beam: 3, projectile: 1 });
  const wide = reach({ lamps: [lamp('n', 640, 215), lamp('sw', 520, 420), lamp('se', 760, 420)] });
  assert.deepEqual(counts(wide), { area: 3, beam: 2, projectile: 1 });
});

test('sweep: its witness really does it', () => {
  const room = { lamps: [lamp('n', 640, 215), lamp('sw', 520, 420), lamp('se', 760, 420)] };
  const { beam } = reach(room);
  const bot = arena(room, ['beam-fire']);
  standAt(bot, beam.witness.x, beam.witness.y);
  const rad = beam.witness.angle;
  bot.cast(0, beam.witness.x + Math.cos(rad) * 100, beam.witness.y + Math.sin(rad) * 100);
  assert.equal(flaring(bot).length + lit(bot).length, beam.count);
});

test('sweep: a wall between two lamps is found, and the mirror that gets round it', () => {
  // The two cannot see each other past the block; one bend south of the mirror cell joins them.
  const room = {
    walls: [...OUTER, rect('block', 400, 360, 130, 110)],
    lamps: [lamp('west', 400, 500), lamp('north', 560, 340)]
  };
  const bare = reach(room, { forms: ['beam'] });
  assert.equal(bare.beam.count, 1);
  const mirrored = reach(room, { forms: ['beam'], mirror: true, cells: [{ x: 540, y: 480 }] });
  assert.equal(mirrored.beam.count, 2);
  assert.equal(mirrored.beam.witness.mirror.x, 540);
});
