// Debug panel: the pure functions behind it and the two cheats the engine honours.
const test = require('node:test');
const assert = require('node:assert');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const gear = st => [st.mirror.owned, st.glyphs.delay.owned, st.glyphs.delay.known];

test('jumping to a room gives the gear normally owned there', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  assert.equal(engine.debugJumpToRoom(st, 5), true);
  assert.equal(st.currentRoomIndex, 4);
  assert.deepStrictEqual(plain(gear(st)), [false, false, false]);
  engine.debugJumpToRoom(st, 6);
  assert.deepStrictEqual(plain([...gear(st), st.mirror.held]), [true, false, false, true]);
  engine.debugJumpToRoom(st, 7); // the rack keeps the mirror at the entrance
  assert.deepStrictEqual(plain([st.mirror.owned, st.mirror.held]), [true, false]);
  engine.debugJumpToRoom(st, 8);
  assert.deepStrictEqual(plain(gear(st)), [true, true, true]);
});

test('jumping back takes the gear away, delayed spells included', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  engine.debugJumpToRoom(st, 8);
  engine.debugFillSlots(st, ['area-fire-delay']);
  engine.debugJumpToRoom(st, 2);
  assert.deepStrictEqual(plain(gear(st)), [false, false, false]);
  assert.deepStrictEqual(plain(st.spellSlots[0]), { version: 2, form: 'area', effect: 'fire', modifier: null });
});

test('jumping to a room that does not exist changes nothing', () => {
  const engine = loadEngine();
  const st = engine.createGameState(2);
  const revision = st.roomRevision;
  for (const number of [0, 15, 1.5, NaN]) assert.equal(engine.debugJumpToRoom(st, number), false);
  assert.deepStrictEqual(plain([st.currentRoomIndex, st.roomRevision]), [2, revision]);
});

test('jumping leaves a finished run', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  st.isCompleted = true;
  engine.debugJumpToRoom(st, 3);
  assert.equal(st.isCompleted, false);
});

test('filling the slots equips the spells and empties the rest', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  assert.equal(engine.debugFillSlots(st, ['beam-ice', 'projectile-push', 'area-fire-delay']), true);
  assert.deepStrictEqual(plain(st.spellSlots.map(s => [s.form, s.effect, s.modifier])),
    [['beam', 'ice', null], ['projectile', 'push', null], ['area', 'fire', 'delay']]);
  assert.deepStrictEqual(plain([st.glyphs.delay.owned, st.selectedSlot]), [true, 0]);
  assert.equal(engine.debugFillSlots(st, ['', 'projectile-fire', '']), true);
  assert.deepStrictEqual(plain(st.spellSlots.map(Boolean)), [false, true, false]);
  assert.equal(engine.debugFillSlots(st, ['nonsense']), false);
});

// A guard room with the player in a pool and the guard at their side.
function cornered(engine) {
  const st = engine.createGameState(0);
  const index = st.rooms.findIndex(r => r.enemy && engine.getEnemySpec(r.enemy).name === 'Lính Đá Rêu');
  engine.initRoom(st, index);
  const room = st.rooms[index];
  const p = st.player;
  room.waters.push({ id: 'debug-pool', x: p.x - 20, y: p.y - 20, width: 40, height: 40, isFrozen: false });
  Object.assign(room.enemy, { x: p.x + p.radius, y: p.y });
  return st;
}

const idle = (engine, st, seconds) => {
  for (let i = 0; i < seconds * 60; i++) engine.updateGame(st, 1 / 60);
};

test('an invulnerable player stands in water and beside the guard unharmed', () => {
  const engine = loadEngine();
  const st = cornered(engine);
  st.debug = { invulnerable: true };
  const revision = st.roomRevision;
  idle(engine, st, 5);
  assert.deepStrictEqual(plain([st.player.hp, st.roomRevision]), [5, revision]);
});

test('without state.debug water and the guard behave as before', () => {
  const engine = loadEngine();
  const st = cornered(engine);
  assert.equal(engine.isInvulnerable(st), false);
  idle(engine, st, 1 / 60);
  assert.equal(st.lastResetReason, 'Rơi xuống nước');

  const dry = cornered(engine);
  dry.rooms[dry.currentRoomIndex].waters.pop();
  idle(engine, dry, 1 / 60);
  assert.equal(dry.player.hp, 5, 'the guard warns first');
  idle(engine, dry, engine.CONFIG.STRIKE_WINDUP);
  assert.equal(dry.player.hp, 4);
});

test('melting the ice underfoot drowns only a player who is not invulnerable', () => {
  const engine = loadEngine();
  for (const invulnerable of [false, true]) {
    const st = engine.createGameState(0);
    if (invulnerable) st.debug = { invulnerable };
    const ice = { id: 'ice', x: st.player.x - 20, y: st.player.y - 20, width: 40, height: 40, isFrozen: true };
    st.rooms[0].waters.push(ice);
    st.castHits[1] = new Set();
    const revision = st.roomRevision;
    engine.applySpellEffect(st, 1, 'fire', 'water', ice, 1, 0, { fromX: ice.x, fromY: ice.y, direct: true });
    assert.equal(ice.isFrozen, false);
    assert.equal(st.roomRevision === revision, invulnerable);
  }
});

test('noCooldown allows two casts in a row', () => {
  const engine = loadEngine();
  const bot = makeBot(engine, 0, 'beam-fire');
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
  bot.wait(1 / 60);
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), false, 'no state.debug: the cooldown holds');
  bot.st.debug = { noCooldown: true };
  bot.wait(1 / 60);
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
  bot.wait(1 / 60);
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
});

test('noCooldown also drops the shared ice cooldown', () => {
  const engine = loadEngine();
  const bot = makeBot(engine, 0, 'beam-ice');
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
  // The same beam, moved to another slot.
  engine.assignSpellSlot(bot.st, 1, { version: 2, form: 'beam', effect: 'ice', modifier: null });
  bot.wait(1 / 60);
  assert.equal(engine.castSpell(bot.st, 1, 900, 360), false);
  bot.st.debug = { noCooldown: true };
  bot.wait(1 / 60);
  assert.equal(engine.castSpell(bot.st, 1, 900, 360), true);
});

test('debug speed runs large steps as several of at most 1/60 s; pause and step', () => {
  const engine = loadEngine();
  const run = (speed, paused = false, step = false) => {
    const control = { speed, paused, step };
    return { steps: plain(engine.debugSteps(control, 1 / 60)), control };
  };
  for (const speed of [0.25, 0.5, 1]) assert.deepStrictEqual(run(speed).steps, [speed / 60]);
  assert.equal(run(2).steps.length, 2);
  const four = plain(engine.debugSteps({ speed: 4, paused: false, step: false }, 0.02));
  assert.equal(four.length, 5);
  assert.ok(four.every(dt => dt <= 1 / 60 + 1e-12));
  assert.ok(Math.abs(four.reduce((a, b) => a + b) - 0.08) < 1e-9);
  assert.deepStrictEqual(run(4, true).steps, []);
  const stepped = run(4, true, true);
  assert.deepStrictEqual(stepped.steps, [1 / 60]);
  assert.equal(stepped.control.step, false);
});

test('draw times give their mean and 95th percentile', () => {
  const engine = loadEngine();
  assert.strictEqual(engine.debugDrawStats([]), null);
  const samples = Array.from({ length: 100 }, (_, i) => 100 - i);
  assert.deepStrictEqual(plain(engine.debugDrawStats(samples)), { mean: 50.5, p95: 95 });
});

// Paused, no frame runs between two casts.
test('noCooldown holds with no frame in between, as while paused', () => {
  const engine = loadEngine();
  const st = makeBot(engine, 0, 'beam-ice').st;
  assert.equal(engine.castSpell(st, 0, 900, 360), true);
  assert.equal(engine.castSpell(st, 0, 900, 360), false);
  st.debug = { noCooldown: true };
  assert.equal(engine.castSpell(st, 0, 900, 360), true);
  assert.equal(engine.castSpell(st, 0, 900, 360), true);
});

test('jumping to an earlier room drops a waiting spell', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  engine.debugJumpToRoom(st, 8);
  engine.debugFillSlots(st, ['area-fire-delay']);
  assert.equal(engine.castSpell(st, 0, 900, 360), true);
  assert.equal(st.pending.length, 1);
  engine.debugJumpToRoom(st, 2);
  assert.equal(st.pending.length, 0);
});
