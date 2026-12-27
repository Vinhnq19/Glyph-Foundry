// Segment 1 (index 0): freeze the stream, take Push, shove the stone onto the plate, burn the fence.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain, reachablePoints, sweepShots, directHits, searchPushes } = require('./harness.cjs');

const engine = loadEngine();
const FORMS = ['projectile', 'beam', 'area'];
const spells = effect => FORMS.map(form => `${form}-${effect}`);
const stone = st => st.rooms[0].crates[0];
const stoneMoved = st => !stone(st) || stone(st).x !== 780 || stone(st).y !== 480;
const fenceBurnt = st => st.rooms[0].woods[0].destroyed;
const freeze = st => { for (const w of st.rooms[0].waters) w.isFrozen = true; };

// As the prologue leaves a player: Fire in all three forms, Ice known, Push not yet.
function arrive() {
  const bot = makeBot(engine, 0);
  engine.startPrologue(bot.st);
  engine.debugJumpToRoom(bot.st, 14);
  engine.applyGrant(bot.st, { effects: ['ice'] });
  FORMS.forEach((form, slot) => engine.assignSpellSlot(bot.st, slot, { version: 2, form, effect: 'fire', modifier: null }));
  engine.initRoom(bot.st, 0);
  return bot;
}
function craft(bot, slot, effect) {
  assert.ok(engine.getCraftSpot(bot.st), `no table at ${bot.st.player.x},${bot.st.player.y}`);
  assert.equal(engine.assignSpellSlot(bot.st, slot, { version: 2, form: FORMS[slot], effect, modifier: null }), true);
}
const liquid = bot => bot.room().waters.some(w => !w.isFrozen);
function cross(bot, ice) {
  craft(bot, ice, 'ice');
  bot.go([380, 360]);
  for (let i = 0; i < 3 && liquid(bot); i++) {
    bot.cast(ice, 600, 360);
    bot.wait(1.1);
  }
  assert.equal(liquid(bot), false, 'the stream is frozen');
  bot.go([520, 360]);
  assert.equal(bot.st.checkpoint?.roomIndex, 0);
}
function takePush(bot) {
  bot.go([600, 300]);
  assert.ok(bot.st.unlocks.effects.includes('push'));
  bot.go([520, 360]);
}

for (const ice of [0, 1, 2]) {
  for (const push of [0, 1, 2].filter(n => n !== ice)) {
    const fire = 3 - ice - push;
    test(`segment 1: ice on ${FORMS[ice]}, push on ${FORMS[push]}, fire left on ${FORMS[fire]}`, () => {
      const bot = arrive();
      cross(bot, ice);
      takePush(bot);
      craft(bot, push, 'push');
      bot.go([660, 500], [FORMS[push] === 'area' ? 710 : 660, 500]);
      for (let i = 0; i < 4 && !bot.room().plates[0].isPressed; i++) {
        bot.cast(push, 900, 500);
        bot.wait(0.8);
      }
      assert.deepEqual(plain([bot.room().crates[0].x, bot.room().crates[0].y]), [860, 480]);
      bot.go([660, 360], [980, 360]);
      assert.equal(bot.room().gates[0].isOpen, true);
      bot.cast(fire, 1052, 360);
      bot.wait(0.8);
      assert.equal(fenceBurnt(bot.st), true);
      bot.go([1160, 360]);
      assert.equal(bot.st.currentRoomIndex, 1);
      assert.equal(bot.st.stats.resets, 0);
    });
  }
}

test('segment 1: nothing crosses without Ice, and no Fire or Push shot does anything from the west', () => {
  const xs = reachablePoints(engine, engine.createGameState(0), 5).map(([x]) => x);
  assert.ok(Math.max(...xs) < 400, `walked to x=${Math.max(...xs)}`);
  const hits = sweepShots(engine, 0, {
    spells: [...spells('fire'), ...spells('push')],
    success: st => stoneMoved(st) || fenceBurnt(st)
  });
  assert.deepEqual(hits.slice(0, 5), []);
});

test('segment 1: without Push the stone and the gate stay', () => {
  const east = st => { st.player.x = 520; };
  const from = engine.createGameState(0);
  east(from);
  const points = reachablePoints(engine, from);
  assert.ok(Math.max(...points.map(([x]) => x)) <= 920);
  const hits = sweepShots(engine, 0, {
    spells: [...spells('fire'), ...spells('ice')], setup: east, points,
    success: st => stoneMoved(st) || st.rooms[0].gates[0].isOpen, answerGates: true
  });
  assert.deepEqual(hits.slice(0, 5), []);
});

test('segment 1: from the west bank or the ice, nothing moves the stone or burns the fence', () => {
  const from = engine.createGameState(0);
  freeze(from);
  // Every spot on the west bank or on the ice, short of the mark.
  const points = reachablePoints(engine, from, 10).filter(([x]) => x < 488 - engine.CONFIG.PLAYER_RADIUS);
  const hits = sweepShots(engine, 0, {
    spells: [...spells('fire'), ...spells('push')], setup: freeze, points,
    success: st => stoneMoved(st) || fenceBurnt(st)
  });
  assert.deepEqual(hits.slice(0, 5), []);
  // The grid can miss a thin line of fire down the lane: every pixel, aimed at the stone.
  const pixel = directHits(engine, 0, {
    effect: 'push', targets: [from.rooms[0].crates[0]], setup: freeze, success: stoneMoved,
    where: x => x < 488 - engine.CONFIG.PLAYER_RADIUS
  });
  assert.deepEqual(pixel.slice(0, 5), []);
});

test('segment 1: no push sinks the stone or gets it out of its lane', () => {
  const found = searchPushes(engine, 0, {
    spells: spells('push'), maxFrozen: 2,
    success: st => !stone(st) || stone(st).x < 716 || stone(st).y !== 480 || stone(st).x > 860
  });
  assert.equal(found, null, JSON.stringify(found));
});

test('segment 1: a fall before the mark starts the segment over and keeps what was learned', () => {
  const bot = arrive();
  craft(bot, 0, 'ice');
  const unlocks = plain(bot.st.unlocks);
  bot.go([460, 360]);
  assert.equal(bot.st.stats.resets, 1);
  assert.deepEqual(plain([bot.st.player.x, bot.st.player.y]), [140, 360]);
  assert.deepEqual(plain(bot.st.unlocks), unlocks);
  assert.equal(bot.st.spellSlots[0].effect, 'ice');
});

test('segment 1: a fall after the mark returns there, with Push still taken', () => {
  const bot = arrive();
  cross(bot, 1);
  takePush(bot);
  craft(bot, 0, 'push');
  bot.wait(engine.CONFIG.ICE_DURATION + 1);
  bot.go([420, 360]);
  assert.equal(bot.st.stats.resets, 1);
  assert.deepEqual(plain([bot.st.player.x, bot.st.player.y]), [520, 360]);
  assert.equal(bot.room().pickups.length, 0);
  assert.ok(bot.st.unlocks.effects.includes('push'));
  assert.equal(bot.st.spellSlots[0].effect, 'push');
});
