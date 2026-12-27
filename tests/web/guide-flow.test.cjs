// Lines that stop the game, the room intro, and the way to the crafting table with its arrow.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, plain } = require('./harness.cjs');

const engine = loadEngine();
const spell = (form, effect, modifier = null) => ({ version: 2, form, effect, modifier });
const idle = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 };
const east = { moveX: 1, moveY: 0, aimX: 0, aimY: 0 };

// The prologue started, its intro-less opening line up.
function prologue() {
  const st = engine.createGameState(0);
  engine.startPrologue(st);
  return st;
}
// A guided state in room `index` with all three forms holding Fire.
function guided(index, effects = ['fire']) {
  const st = engine.createGameState(0);
  st.guide = engine.createGuide(true);
  engine.initRoom(st, index);
  engine.skipIntro(st);
  st.unlocks = { casting: true, forms: ['projectile', 'beam', 'area'], effects: [...effects], slots: 3 };
  ['projectile', 'beam', 'area'].forEach((form, i) => engine.assignSpellSlot(st, i, spell(form, 'fire')));
  return st;
}
// Stands at the first table of the room and opens it.
function openTable(st) {
  const [table] = st.rooms[st.currentRoomIndex].craftSpots;
  Object.assign(st.player, { x: table.x, y: table.y });
  assert.equal(engine.openCrafting(st), true);
}

test('a line holds time, player, enemies, cooldowns and casting until it is continued', () => {
  const st = engine.createGameState(8); // room 9 has the boss
  st.guide = engine.createGuide(true);
  engine.assignSpellSlot(st, 0, spell('projectile', 'fire'));
  engine.updateGame(st, 0.1, idle);
  assert.equal(st.guide.line.id, 's9.enter');
  st.slotCooldowns[0] = { left: 1, total: 1 };
  const before = plain([st.player.x, st.stats.time, st.rooms[8].enemy, st.slotCooldowns[0].left]);
  for (let i = 0; i < 600; i++) engine.updateGame(st, 1 / 60, east);
  assert.deepEqual(plain([st.player.x, st.stats.time, st.rooms[8].enemy, st.slotCooldowns[0].left]), before);
  assert.equal(st.guide.line.id, 's9.enter');
  st.slotCooldowns[0].left = 0;
  assert.equal(engine.castSpell(st, 0, 900, 360), false);
  engine.setCraftingOpen(st, true);
  engine.setNotebookOpen(st, true);
  assert.deepEqual([st.isCraftingOpen, st.isNotebookOpen], [false, false]);
  engine.setMenuOpen(st, true);
  assert.equal(st.isMenuOpen, true);
  engine.setMenuOpen(st, false);

  engine.continueGuide(st);
  assert.equal(st.guide.line, null);
  assert.equal(engine.castSpell(st, 0, 900, 360), true);
  engine.updateGame(st, 0.1, east);
  assert.ok(st.player.x > before[0]);
});

test('P1 opens as one conversation and the keys stay 5 s after it', () => {
  const st = prologue();
  engine.updateGame(st, 0.1, idle);
  const ids = [];
  while (engine.isGuideTalking(st)) {
    ids.push(st.guide.line.id);
    engine.continueGuide(st);
  }
  assert.deepEqual(ids, ['p1.wake', 'p1.name', 'p1.follow']);
  assert.deepEqual(plain(st.guide.keys), ['WASD']);
  for (let i = 0; i < 49; i++) engine.updateGame(st, 0.1, idle);
  assert.deepEqual(plain(st.guide.keys), ['WASD']);
  for (let i = 0; i < 2; i++) engine.updateGame(st, 0.1, idle);
  assert.deepEqual(plain(st.guide.keys), []);
});

test('a line does not survive a reset or a room change', () => {
  for (const leave of [st => engine.resetCurrentRoom(st), st => engine.initRoom(st, 11)]) {
    const st = prologue();
    engine.updateGame(st, 0.1, idle);
    st.guide.waiting = { id: 'p1.fire', index: 6 };
    assert.ok(st.guide.line);
    leave(st);
    assert.deepEqual(plain([st.guide.line, st.guide.waiting, st.guide.keys]), [null, null, []]);
  }
});

test('a main room shows its inscription once on entry, and it ends by itself or by skipIntro', () => {
  const st = engine.createGameState(0);
  st.guide = engine.createGuide(true);
  engine.initRoom(st, 0);
  const room = st.rooms[0];
  const { total } = st.intro;
  assert.deepEqual(plain([st.intro.title, st.intro.text]), plain([room.titleVi, room.inscription.text]));
  assert.ok(total >= 3.5 && total <= 6);
  assert.deepEqual(plain(st.readInscriptions), [1]);
  assert.equal(engine.castSpell(st, 0, 900, 360), false);
  const x = st.player.x;
  engine.updateGame(st, 1, east);
  assert.deepEqual([st.player.x, st.stats.time, st.intro.left], [x, 0, total - 1]);
  engine.updateGame(st, total, east);
  assert.equal(st.intro, null);
  assert.equal(st.player.x, x);

  engine.resetCurrentRoom(st);
  assert.equal(st.intro, null);
  engine.initRoom(st, 1);
  assert.ok(st.intro);
  engine.skipIntro(st);
  assert.equal(st.intro, null);
  engine.restartGame(st, true);
  assert.ok(st.intro, 'a new run shows room 1 again');
});

test('no intro in the prologue or with the guide off; skipping the prologue shows room 1', () => {
  const st = prologue();
  for (const index of [10, 11, 12, 13]) {
    engine.initRoom(st, index);
    assert.equal(st.intro, null);
  }
  engine.skipPrologue(st);
  assert.equal(st.intro.title, st.rooms[0].titleVi);
  const off = engine.createGameState(0);
  engine.initRoom(off, 1);
  assert.equal(off.intro, null);
});

test('the trail does not lead across liquid water to a nearer table', () => {
  const st = guided(0, ['fire', 'ice']);
  st.guide.toTry = ['ice'];
  Object.assign(st.player, { x: 380, y: 360 });
  assert.equal(engine.getCraftTask(st).spot.x, 140);
  for (const w of st.rooms[0].waters) w.isFrozen = true;
  assert.equal(engine.getCraftTask(st).spot.x, 520);
});

test('each glyph gained leads to the nearest table until a slot holds it', () => {
  const names = { beam: 'Tia', area: 'Sóng', ice: 'Băng', push: 'Đẩy', delay: 'lạ' };
  const cases = [
    ['beam', 11, spell('beam', 'fire')], ['area', 12, spell('area', 'fire')], ['ice', 0, spell('beam', 'ice')],
    ['push', 0, spell('beam', 'push')], ['delay', 6, spell('beam', 'fire', 'delay')]
  ];
  for (const [id, index, carries] of cases) {
    const st = guided(index, ['fire', 'ice', 'push']);
    st.glyphs.delay.owned = true;
    st.spellSlots = [spell('projectile', 'fire'), null, null];
    st.guide.toTry = [id];
    const [table] = st.rooms[index].craftSpots;
    Object.assign(st.player, { x: table.x + 200, y: table.y });
    const task = engine.getCraftTask(st);
    assert.equal(task.id, id);
    const { x, y } = task.spot;
    assert.deepEqual(plain(engine.getGuideTrail(st)), [[st.player.x, st.player.y], [x, y]]);
    assert.deepEqual(plain(engine.getGuideGoal(st)), { text: `Lại bàn khắc thử chữ ${names[id]}`, sticky: true });
    Object.assign(st.player, { x, y });
    assert.equal(engine.getGuideTrail(st), null);
    assert.equal(engine.assignSpellSlot(st, 1, carries), true);
    assert.equal(engine.getCraftTask(st), null);
    assert.equal(engine.getGuideGoal(st).sticky, false);
  }
});

test('the wand asks for no table, later glyphs do, and they are kept across rooms', () => {
  const st = prologue();
  engine.applyGrant(st, { casting: true, forms: ['projectile'], effects: ['fire'], slots: 1 });
  assert.deepEqual(plain(st.guide.toTry), []);
  engine.applyGrant(st, { forms: ['beam'], slots: 2 });
  engine.initRoom(st, 13);
  engine.applyGrant(st, { effects: ['ice'] });
  assert.deepEqual(plain(st.guide.toTry), ['beam', 'ice']);
  engine.resetCurrentRoom(st);
  assert.deepEqual(plain(st.guide.toTry), ['beam', 'ice']);
  assert.equal(engine.getCraftTask(st), null, 'P4 sends nobody back');
  engine.initRoom(st, 0);
  assert.equal(engine.getCraftTask(st).id, 'beam');

  const skipped = prologue();
  engine.skipPrologue(skipped);
  assert.deepEqual(plain(skipped.guide.toTry), ['ice']);
  assert.equal(engine.getCraftTask(skipped).id, 'ice');

  const delay = guided(6);
  delay.player.x = delay.rooms[6].glyphPickup.x;
  delay.player.y = delay.rooms[6].glyphPickup.y;
  engine.pickUpGlyph(delay, delay.rooms[6]);
  assert.deepEqual(plain(delay.guide.toTry), ['delay']);
});

test('the step trail waits while a glyph is to be tried', () => {
  const st = guided(0, ['fire', 'ice']);
  st.guide.toTry = ['ice'];
  st.guide.room = 0; // not newly entered, so the trail is not cleared
  st.guide.trail = [[0, 0], [900, 360]];
  st.guide.trailLeft = 4;
  for (let i = 0; i < 100; i++) engine.updateGuide(st, st.rooms[0], 0.1, false);
  assert.deepEqual([st.guide.trailLeft, st.guide.stall], [4, 0]);
});

test('the arrow points at Ice, then Push, then close, keeping Fire for the exit', () => {
  const st = guided(0, ['fire', 'ice', 'push']);
  st.guide.toTry = ['ice', 'push'];
  assert.equal(engine.getCraftArrow(st), null);
  openTable(st);
  assert.deepEqual(plain(engine.getCraftArrow(st)), { form: 'beam', pick: 'ice' });
  engine.assignSpellSlot(st, 1, spell('beam', 'ice'));
  assert.deepEqual(plain(engine.getCraftArrow(st)), { form: 'projectile', pick: 'push' });
  engine.assignSpellSlot(st, 0, spell('projectile', 'push'));
  assert.deepEqual(plain(st.spellSlots.map(s => s.effect)), ['push', 'ice', 'fire']);
  assert.deepEqual(plain(engine.getCraftArrow(st)), { form: null, pick: 'close' });
  engine.setCraftingOpen(st, false);
  assert.equal(engine.getCraftArrow(st), null);
  openTable(st);
  assert.equal(engine.getCraftArrow(st), null);
});

test('the arrow for a new form, an element with no doubled form, and the delay', () => {
  const st = guided(0, ['fire', 'ice']);
  openTable(st);
  for (const form of ['beam', 'area']) {
    st.guide.toTry = [form];
    assert.deepEqual(plain(engine.getCraftArrow(st)), { form, pick: 'fire' });
  }

  st.guide.toTry = ['ice'];
  st.spellSlots = [spell('projectile', 'fire'), null, null];
  assert.deepEqual(plain(engine.getCraftArrow(st)), { form: 'beam', pick: 'ice' });
  st.spellSlots = [spell('projectile', 'fire'), spell('beam', 'push'), spell('area', 'delay')];
  assert.deepEqual(plain(engine.getCraftArrow(st)), { form: 'area', pick: 'ice' });

  st.guide.toTry = ['delay'];
  st.spellSlots = [spell('projectile', 'fire'), spell('beam', 'fire'), null];
  st.selectedSlot = 1;
  assert.deepEqual(plain(engine.getCraftArrow(st)), { form: 'beam', pick: 'delay' });
  st.selectedSlot = 2;
  assert.deepEqual(plain(engine.getCraftArrow(st)), { form: 'projectile', pick: 'delay' });
  st.spellSlots = [null, null, null];
  assert.equal(engine.getCraftArrow(st), null);
});

test('each craft line follows its glyph only while no slot holds it', () => {
  for (const [id, index, after, effects] of [
    ['p3.craft', 12, 'p3.area', ['fire']], ['p4.craft', 13, 'p4.ice', ['fire', 'ice']],
    ['d1.craft', 0, 'd1.push', ['fire', 'push']], ['s7.craft', 6, 's7.delay', ['fire']]
  ]) {
    const held = { 'p3.craft': spell('area', 'fire'), 'p4.craft': spell('beam', 'ice'), 'd1.craft': spell('beam', 'push'), 's7.craft': spell('beam', 'fire', 'delay') }[id];
    const step = engine.GUIDE_STEPS.find(s => s.id === id);
    const st = guided(index, effects);
    st.glyphs.delay.owned = true;
    st.spellSlots = [spell('projectile', 'fire'), null, null];
    st.guide.said = [after];
    const room = st.rooms[index];
    assert.equal(step.when(st, room, st.guide), true, id);
    st.spellSlots[1] = held;
    assert.equal(step.when(st, room, st.guide), false, id);
  }
});
