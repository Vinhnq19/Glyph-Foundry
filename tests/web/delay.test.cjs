// The "Trễ" modifier: a spell that fires 2 s later from where it was cast, and the glyph for it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const DT = 1 / 60;
const PX = 220;
const PY = 380;
const rect = (x, y, width = 40, height = 40, extra = {}) => ({ id: `t_${x}_${y}`, x, y, width, height, ...extra });

// Room index 0 emptied into an open floor, the player at (PX, PY), aiming right.
function setup(...spells) {
  const engine = loadEngine();
  const bot = makeBot(engine, 0, ...(spells.length ? spells : ['projectile-fire-delay']));
  const st = bot.st;
  const room = bot.room();
  Object.assign(room, { walls: [], crates: [], woods: [], waters: [], plates: [], gates: [], spikes: [], dummy: null, enemy: null, exit: null });
  Object.assign(st.player, { x: PX, y: PY });
  const step = (seconds, input) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) engine.updateGame(st, DT, input);
  };
  const cast = (slot = 0, x = PX + 300, y = PY) => engine.castSpell(st, slot, x, y);
  return { engine, bot, st, room, step, cast };
}

test('a delayed spell fires after 2 s from the spot and direction of the cast', () => {
  const { st, room, step, cast } = setup('beam-fire-delay');
  room.woods.push(rect(400, 360));
  assert.equal(cast(), true);
  assert.equal(st.stats.casts, 1);
  Object.assign(st.player, { x: 100, y: 100 });
  step(1.9);
  assert.equal(st.activeBeams.length, 0);
  assert.equal(st.pending.length, 1);
  assert.equal(room.woods[0].destroyed, undefined);
  step(0.1);
  assert.equal(st.pending.length, 0);
  assert.equal(room.woods[0].destroyed, true);
  assert.deepEqual(plain(st.activeBeams[0].path.map(s => [s.ox, s.oy, s.dirX, s.dirY])), [[PX, PY, 1, 0]]);
});

test('a delayed projectile and area leave from the old spot, not marked direct', () => {
  const { st, step, cast } = setup('projectile-fire-delay', 'area-ice-delay');
  cast(0);
  cast(1);
  st.player.y = 100;
  step(2);
  const [p] = st.projectiles;
  assert.equal(p.y, PY);
  assert.equal(p.direct, false);
  assert.deepEqual([st.activeAreas[0].ox, st.activeAreas[0].oy], [PX, PY]);
});

test('walls, gates and the mirror are read when the spell fires', () => {
  const walled = setup('beam-fire-delay');
  walled.room.woods.push(rect(400, 360));
  walled.cast();
  walled.room.gates.push(rect(320, 360, 40, 40, { isOpen: false }));
  walled.step(2);
  assert.equal(walled.room.woods[0].destroyed, undefined);

  const mirrored = setup('beam-fire-delay');
  mirrored.room.woods.push(rect(500, 300));
  mirrored.cast();
  Object.assign(mirrored.st.mirror, { owned: true, held: false, x: 500, y: 360, facing: '/' });
  mirrored.step(2);
  assert.equal(mirrored.room.woods[0].destroyed, true);
});

test('the cooldown starts at the cast and a waiting slot cannot cast again', () => {
  const { engine, st, step, cast } = setup('projectile-push-delay');
  cast();
  assert.equal(st.slotCooldowns[0].total, engine.CONFIG.SPELL_COOLDOWNS['projectile-push']);
  assert.equal(st.slotCooldowns[0].left, st.slotCooldowns[0].total);
  step(1);
  assert.equal(st.slotCooldowns[0].left, 0);
  assert.equal(cast(), false);
  assert.equal(st.stats.casts, 1);
  step(1);
  assert.equal(cast(), true);
  assert.equal(st.stats.casts, 2);
});

test('re-crafting a slot leaves the waiting spell as it was cast', () => {
  const { engine, st, step, cast } = setup('beam-ice-delay');
  cast();
  engine.assignSpellSlot(st, 0, { version: 2, form: 'area', effect: 'fire', modifier: null });
  assert.equal(cast(), false);
  step(2);
  assert.equal(st.activeBeams[0].effect, 'ice');
  assert.equal(st.activeAreas.length, 0);
});

test('the crafting panel stops the countdown', () => {
  const { engine, st, step, cast } = setup();
  cast();
  step(1);
  engine.setCraftingOpen(st, true);
  step(5);
  assert.equal(st.pending.length, 1);
  assert.ok(Math.abs(st.pending[0].left - 1) < 1e-6);
  engine.setCraftingOpen(st, false);
  step(1);
  assert.equal(st.pending.length, 0);
});

test('reset, room change and restart drop waiting spells', () => {
  for (const act of [
    (e, st) => e.resetCurrentRoom(st),
    (e, st) => e.initRoom(st, 1),
    (e, st) => e.restartGame(st, true)
  ]) {
    const { engine, st, step, cast } = setup();
    cast();
    act(engine, st);
    assert.equal(st.pending.length, 0);
    step(3);
    assert.equal(st.projectiles.length, 0);
    assert.equal(st.glyphs.delay.known, false);
  }
});

test('when a delayed spell resets the room, the other waiting ones never fire', () => {
  const { engine, st, room, step, cast } = setup('area-fire-delay', 'beam-fire-delay');
  room.waters.push(rect(200, 360, 40, 40, { isFrozen: true }));
  cast(0);
  cast(1);
  const revision = st.roomRevision;
  step(2);
  assert.equal(st.roomRevision, revision + 1);
  assert.equal(st.pending.length, 0);
  assert.equal(st.activeBeams.length, 0);
  assert.equal(st.stats.resets, 1);
  // It did fire, so the glyph is decoded and the notice shows in the fresh room.
  assert.equal(st.glyphs.delay.known, true);
  assert.ok(st.floatingTexts.some(t => t.text.includes('TRỄ')));
  assert.equal(engine.getDebugSnapshot(st).pending.length, 0);
});

test('a delayed spell hits each target once, and castHits is then cleaned up', () => {
  const { st, room, step, cast } = setup('projectile-fire-delay');
  room.dummy = { id: 't_dummy', x: 600, y: PY, radius: 18, hitCount: 0 };
  cast();
  step(3);
  assert.equal(room.dummy.hitCount, 1);
  assert.deepEqual(Object.keys(st.castHits), []);
});

test('the glyph is decoded only when a delayed spell fires, and says so once', () => {
  const { st, step, cast } = setup();
  cast();
  step(1.9);
  assert.equal(st.glyphs.delay.known, false);
  step(0.1);
  assert.equal(st.glyphs.delay.known, true);
  assert.equal(st.floatingTexts.filter(t => t.text.includes('TRỄ')).length, 1);
  step(3);
  cast();
  step(2);
  assert.equal(st.floatingTexts.filter(t => t.text.includes('TRỄ')).length, 0);
});

test('blueprints: version 1 still works and reads as no modifier', () => {
  const { engine, st, cast } = setup();
  const old = { version: 1, form: 'beam', effect: 'fire' };
  assert.deepEqual(plain(engine.normalizeBlueprint(old)), { version: 2, form: 'beam', effect: 'fire', modifier: null });
  assert.equal(engine.normalizeBlueprint({ ...old, modifier: 'delay' }).modifier, null);
  assert.equal(engine.assignSpellSlot(st, 1, old), true);
  assert.deepEqual(plain(st.spellSlots[1]), { version: 2, form: 'beam', effect: 'fire', modifier: null });
  cast(1);
  assert.equal(st.activeBeams.length, 1);
  assert.equal(st.pending.length, 0);
  assert.equal(engine.validateBlueprint({ version: 2, form: 'beam', effect: 'fire', modifier: 'haste' }), false);
  assert.equal(engine.validateBlueprint({ version: 3, form: 'beam', effect: 'fire', modifier: null }), false);
});

test('delay cannot be assigned before the glyph is owned', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  const bp = { version: 2, form: 'beam', effect: 'fire', modifier: 'delay' };
  assert.equal(engine.assignSpellSlot(st, 0, bp), false);
  assert.equal(st.spellSlots[0], null);
  st.glyphs.delay.owned = true;
  assert.equal(engine.assignSpellSlot(st, 0, bp), true);
});

test('walking over the glyph picks it up for the rest of the run', () => {
  const { engine, st, room, step } = setup('beam-fire');
  room.glyphPickup = { id: 'delay', x: PX + 60, y: PY };
  step(0.1);
  assert.equal(st.glyphs.delay.owned, false);
  step(0.5, { moveX: 1, moveY: 0, aimX: 0, aimY: 0 });
  assert.equal(st.glyphs.delay.owned, true);
  assert.equal(st.floatingTexts.filter(t => t.text === 'NHẶT ĐƯỢC CHỮ LẠ').length, 1);
  st.glyphs.delay.known = true;
  engine.resetCurrentRoom(st);
  engine.restartGame(st, true);
  assert.deepEqual(plain(st.glyphs.delay), { owned: true, known: true });
  engine.restartGame(st, false);
  assert.deepEqual(plain(st.glyphs.delay), { owned: false, known: false });
  assert.deepEqual(plain(st.spellSlots), [null, null, null]);
});

test('the debug snapshot shows waiting spells, glyphs and the mirror', () => {
  const { engine, st, cast } = setup();
  cast();
  const snap = plain(engine.getDebugSnapshot(st));
  assert.equal(snap.pending[0].left, 2);
  assert.deepEqual(snap.glyphs, { delay: { owned: true, known: false } });
  assert.equal(snap.mirror.facing, '/');
});

test('a bent beam is drawn through the point where it enters the mirror', () => {
  const engine = loadEngine();
  const mirror = { x: 500, y: 360, width: 40, height: 40, facing: '/' };
  const path = engine.tracePath(PX, PY - 10, 1, 0, 400, [], mirror);
  assert.deepEqual(plain(engine.getPathPoints(path)), [
    { x: PX, y: PY - 10 }, { x: 500, y: PY - 10 }, { x: 520, y: PY }, { x: 520, y: PY - (400 - 280 - Math.hypot(20, 10)) }
  ]);
});

test('Q and F need clear sight of a placed mirror, and a refused pick-up says so', () => {
  const { engine, st, room } = setup('beam-fire');
  Object.assign(st.mirror, { owned: true, held: false, x: 240, y: 360, facing: '/' });
  room.walls.push(rect(235, 340, 4, 80));
  assert.equal(engine.rotateMirror(st), false);
  assert.equal(st.mirror.facing, '/');
  assert.equal(engine.useMirror(st, 300, PY), false);
  assert.equal(engine.useMirror(st, 300, PY), false);
  assert.equal(st.mirror.x, 240);
  assert.equal(st.floatingTexts.filter(t => t.text.startsWith('KHÔNG NHẶT ĐƯỢC')).length, 1);
  assert.equal(st.events.filter(e => e === 'deny').length, 2);
  room.walls = [];
  assert.equal(engine.rotateMirror(st), true);
  assert.equal(engine.useMirror(st, 300, PY), true);
  assert.equal(st.mirror.held, true);
});

test('a delayed spell fires as usual when the gate at its starting point is open', () => {
  const { st, room, step, cast } = setup('beam-fire-delay');
  room.woods.push(rect(400, 360));
  room.gates.push(rect(PX - 20, PY - 20, 40, 40, { isOpen: true }));
  cast();
  step(2);
  assert.equal(room.woods[0].destroyed, true);
  assert.ok(!st.events.includes('block'));
});
