const test = require('node:test');
const assert = require('node:assert');
const { loadEngine, makeBot } = require('./harness.cjs');
const engine = loadEngine();
const spell = (form, effect) => ({ version: 2, form, effect, modifier: null });

test('a new state has everything unlocked', () => {
  const st = engine.createGameState(0);
  assert.equal(st.unlocks.slots, 3);
  assert.equal(engine.canCraft(st), true);
});

test('locked forms, effects and slots are refused', () => {
  const st = engine.createGameState(0);
  st.unlocks = { casting: true, forms: ['projectile'], effects: ['fire'], slots: 1 };
  assert.equal(engine.assignSpellSlot(st, 0, spell('beam', 'fire')), false);
  assert.equal(engine.assignSpellSlot(st, 0, spell('projectile', 'ice')), false);
  assert.equal(engine.assignSpellSlot(st, 1, spell('projectile', 'fire')), false);
  assert.equal(engine.assignSpellSlot(st, 0, spell('projectile', 'fire')), true);
  assert.equal(engine.canCraft(st), false);
});

test('without the wand a click casts nothing and says nothing', () => {
  const bot = makeBot(engine, 0, 'projectile-fire');
  bot.st.unlocks = engine.noUnlocks();
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), false);
  assert.equal(bot.st.projectiles.length, 0);
  assert.equal(bot.st.floatingTexts.length, 0);
});

const give = (st, pickup) => { st.rooms[0].pickups = [pickup]; };
const wand = { id: 'wand', x: 200, y: 360, grant: { casting: true, forms: ['projectile'], effects: ['fire'], slots: 1, spells: [[0, 'projectile', 'fire']] } };

test('walking over the wand grants a ready fire bolt', () => {
  const bot = makeBot(engine, 0);
  bot.st.unlocks = engine.noUnlocks();
  give(bot.st, { ...wand });
  bot.go([200, 360]);
  assert.equal(bot.st.unlocks.casting, true);
  assert.equal(bot.st.spellSlots[0].effect, 'fire');
  assert.equal(bot.room().pickups.length, 0);
});

test('a room cannot be left while a pickup is untaken', () => {
  const bot = makeBot(engine, 9);
  bot.room().pickups = [{ id: 'x', x: 300, y: 260, grant: { effects: ['ice'] } }];
  bot.st.unlocks = { casting: true, forms: ['projectile'], effects: ['fire'], slots: 1 };
  bot.go([1183, 360]);
  bot.wait(0.5);
  assert.equal(bot.st.isCompleted, false);
});

test('resetting the room keeps unlocks', () => {
  const st = engine.createGameState(0);
  st.unlocks = { casting: true, forms: ['projectile'], effects: ['fire', 'ice'], slots: 2 };
  engine.resetCurrentRoom(st);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st.unlocks)), {
    casting: true,
    forms: ['projectile'],
    effects: ['fire', 'ice'],
    slots: 2
  });
});

test('restartGame with keepSlots goes to room 0 and keeps unlocks', () => {
  const st = engine.createGameState(3);
  st.startRoom = engine.PROLOGUE_ROOM;
  st.unlocks = { casting: true, forms: ['projectile', 'beam'], effects: ['fire'], slots: 2 };
  engine.restartGame(st, true);
  assert.equal(st.currentRoomIndex, 0);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st.unlocks)), {
    casting: true,
    forms: ['projectile', 'beam'],
    effects: ['fire'],
    slots: 2
  });
});

test('skipPrologue grants all forms, fire and ice, 3 fire slots, and enters room 0', () => {
  const st = engine.createGameState(2);
  st.unlocks = engine.noUnlocks();
  st.guide = engine.createGuide(true);
  engine.skipPrologue(st);
  assert.equal(st.currentRoomIndex, 0);
  assert.equal(st.guide.on, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(st.unlocks)), {
    casting: true,
    forms: ['projectile', 'beam', 'area'],
    effects: ['fire', 'ice'],
    slots: 3
  });
  assert.equal(st.spellSlots[0].form, 'projectile');
  assert.equal(st.spellSlots[0].effect, 'fire');
  assert.equal(st.spellSlots[1].form, 'beam');
  assert.equal(st.spellSlots[1].effect, 'fire');
  assert.equal(st.spellSlots[2].form, 'area');
  assert.equal(st.spellSlots[2].effect, 'fire');
});

test('menu open pauses updateGame and blocks castSpell', () => {
  const st = engine.createGameState(0);
  engine.assignSpellSlot(st, 0, spell('projectile', 'fire'));
  const x = st.player.x;
  const t = st.stats.time;
  engine.setMenuOpen(st, true);
  assert.equal(st.isMenuOpen, true);
  engine.updateGame(st, 0.5, { moveX: 1, moveY: 0, aimX: 0, aimY: 0 });
  assert.equal(st.player.x, x);
  assert.equal(st.stats.time, t);
  assert.equal(engine.castSpell(st, 0, x + 100, st.player.y), false);
});

test('firsts.move is recorded and logged only when guide is on', () => {
  const off = engine.createGameState(0);
  engine.updateGame(off, 2.5, { moveX: 0, moveY: 0, aimX: 0, aimY: 0 });
  engine.updateGame(off, 0.1, { moveX: 1, moveY: 0, aimX: 0, aimY: 0 });
  assert.equal(off.firsts.move, 2.6);
  assert.ok(!engine.formatRoomLog(off).includes('Lần đầu:'));

  const on = engine.createGameState(0);
  on.guide = engine.createGuide(true);
  engine.updateGame(on, 2.5, { moveX: 0, moveY: 0, aimX: 0, aimY: 0 });
  while (engine.isGuideTalking(on)) engine.continueGuide(on); // read what the spirit says
  engine.updateGame(on, 0.1, { moveX: 1, moveY: 0, aimX: 0, aimY: 0 });
  assert.equal(on.firsts.move, 2.6);
  assert.ok(engine.formatRoomLog(on).endsWith('Lần đầu: đi 2s, bắn —, khắc —'));
});
