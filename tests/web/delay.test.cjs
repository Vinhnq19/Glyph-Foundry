// The "Trễ" modifier: a spell that waits where it was cast until its slot is cast again, and the
// glyph for it.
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
const shots = st => [st.projectiles.length, st.activeBeams.length, st.activeAreas.length];

test('a delayed spell never fires by itself; casting the slot again releases it from the old spot and aim', () => {
  const { st, room, step, cast } = setup('beam-fire-delay');
  room.woods.push(rect(400, 360));
  assert.equal(cast(), true);
  assert.equal(st.stats.casts, 1);
  Object.assign(st.player, { x: 100, y: 100 });
  step(60);
  assert.deepEqual(shots(st), [0, 0, 0]);
  assert.equal(st.pending.length, 1);
  assert.equal(st.pending[0].left, undefined);
  assert.equal(room.woods[0].destroyed, undefined);
  // The aim of the second press changes nothing.
  assert.equal(cast(0, 100, 700), true);
  assert.equal(st.pending.length, 0);
  assert.equal(room.woods[0].destroyed, true);
  assert.deepEqual(plain(st.activeBeams[0].path.map(s => [s.ox, s.oy, s.dirX, s.dirY])), [[PX, PY, 1, 0]]);
  assert.equal(st.stats.casts, 1);
});

test('a delayed projectile and area leave from the old spot, not marked direct', () => {
  const { st, cast } = setup('projectile-fire-delay', 'area-ice-delay');
  cast(0);
  cast(1);
  st.player.y = 100;
  cast(0);
  cast(1);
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
  walled.cast();
  assert.equal(walled.st.activeBeams.length, 1);
  assert.equal(walled.room.woods[0].destroyed, undefined);

  const mirrored = setup('beam-fire-delay');
  mirrored.room.woods.push(rect(500, 300));
  mirrored.cast();
  Object.assign(mirrored.st.mirror, { owned: true, held: false, x: 500, y: 360, facing: '/' });
  mirrored.cast();
  assert.equal(mirrored.room.woods[0].destroyed, true);
});

test('a release starts the slot cooldown for every element, so a third cast in the same frame does nothing', () => {
  for (const spell of ['projectile-push-delay', 'beam-fire-delay', 'area-ice-delay']) {
    const { engine, st, step, cast } = setup(spell);
    const total = engine.CONFIG.SPELL_COOLDOWNS[spell.replace('-delay', '')];
    cast();
    assert.equal(st.slotCooldowns[0].left, total, spell);
    step(total + 1);
    assert.equal(st.slotCooldowns[0].left, 0, spell);
    assert.equal(cast(), true, spell);
    assert.equal(st.slotCooldowns[0].left, total, spell);
    assert.equal(st.slotCooldowns[0].total, total, spell);
    const fired = shots(st);
    assert.equal(cast(), false, spell);
    assert.equal(st.pending.length, 0, spell);
    assert.deepEqual(shots(st), fired, spell);
    assert.equal(st.stats.casts, 1, spell);
  }
});

test('a waiting spell can be released while the slot still cools down', () => {
  const { st, cast } = setup('projectile-fire-delay');
  cast();
  assert.ok(st.slotCooldowns[0].left > 0);
  assert.equal(cast(), true);
  assert.equal(st.projectiles.length, 1);
});

test('an emptied or re-crafted slot still releases the waiting spell as it was cast', () => {
  for (const change of [
    (e, st) => e.assignSpellSlot(st, 0, { version: 2, form: 'area', effect: 'fire', modifier: null }),
    (e, st) => e.clearSpellSlot(st, 0)
  ]) {
    const { engine, st, cast } = setup('beam-ice-delay');
    cast();
    change(engine, st);
    assert.equal(cast(), true);
    assert.equal(st.pending.length, 0);
    assert.equal(st.activeBeams[0].effect, 'ice');
    assert.equal(st.activeAreas.length, 0);
    // The new spell in the slot is not made to wait; the ice spell it released still is.
    assert.equal(st.spellCooldowns['beam-ice'].left, engine.CONFIG.SPELL_COOLDOWNS['beam-ice']);
  }
});

test('an open panel blocks the release', () => {
  for (const open of ['setCraftingOpen', 'setNotebookOpen']) {
    const { engine, st, step, cast } = setup();
    cast();
    engine[open](st, true);
    assert.equal(cast(), false, open);
    step(5);
    assert.equal(st.pending.length, 1, open);
    assert.equal(st.projectiles.length, 0, open);
    engine[open](st, false);
    assert.equal(cast(), true, open);
    assert.equal(st.pending.length, 0, open);
  }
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

test('a release that resets the room leaves it clean, and the other waiting spells never fire', () => {
  const { engine, st, room, step, cast } = setup('area-fire-delay', 'beam-fire-delay');
  room.waters.push(rect(200, 360, 40, 40, { isFrozen: true }));
  cast(0);
  cast(1);
  const revision = st.roomRevision;
  assert.equal(cast(0), true);
  assert.equal(st.roomRevision, revision + 1);
  assert.equal(st.pending.length, 0);
  assert.deepEqual(shots(st), [0, 0, 0]);
  assert.deepEqual(plain(st.castHits), {});
  assert.equal(st.stats.resets, 1);
  step(1);
  assert.equal(st.roomRevision, revision + 1);
  assert.deepEqual(shots(st), [0, 0, 0]);
  // It did fire, so the glyph is decoded and the notice shows in the fresh room.
  assert.equal(st.glyphs.delay.known, true);
  assert.ok(st.floatingTexts.some(t => t.text.includes('TRỄ')));
  assert.equal(engine.getDebugSnapshot(st).pending.length, 0);
});

test('a delayed spell hits each target once, and castHits is then cleaned up', () => {
  const { st, room, step, cast } = setup('projectile-fire-delay');
  room.dummy = { id: 't_dummy', x: 600, y: PY, radius: 18, hitCount: 0 };
  cast();
  cast();
  step(3);
  assert.equal(room.dummy.hitCount, 1);
  assert.deepEqual(Object.keys(st.castHits), []);
});

test('the glyph is decoded only when a delayed spell is released, and says so once', () => {
  const { st, step, cast } = setup();
  cast();
  step(5);
  assert.equal(st.glyphs.delay.known, false);
  cast();
  assert.equal(st.glyphs.delay.known, true);
  assert.equal(st.floatingTexts.filter(t => t.text.includes('TRỄ')).length, 1);
  step(5);
  cast();
  cast();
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
  assert.equal(snap.pending.length, 1);
  assert.deepEqual([snap.pending[0].slot, snap.pending[0].ox, snap.pending[0].oy], [0, PX, PY]);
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
  const { st, room, cast } = setup('beam-fire-delay');
  room.woods.push(rect(400, 360));
  room.gates.push(rect(PX - 20, PY - 20, 40, 40, { isOpen: true }));
  cast();
  cast();
  assert.equal(room.woods[0].destroyed, true);
  assert.ok(!st.events.includes('block'));
});

test('a gate shut over the anchor makes the released spell fizzle', () => {
  const { st, room, cast } = setup('beam-fire-delay');
  room.woods.push(rect(400, 360));
  cast();
  Object.assign(st.player, { x: 100 });
  room.gates.push(rect(PX - 20, PY - 20, 40, 40, { isOpen: false }));
  assert.equal(cast(), true);
  assert.equal(st.pending.length, 0);
  assert.equal(st.activeBeams.length, 0);
  assert.equal(room.woods[0].destroyed, undefined);
  assert.ok(st.events.includes('block'));
  assert.ok(st.floatingTexts.some(t => t.text === 'BỊ CHẶN'));
});
