// Room 8: three lamps that one cast must light. The wave has to be left over the pool and someone
// has to hold the shutter's plate when it goes off: the player (way A) or the stone (way B).
// Routes are played from the spawn in real time; the sweeps are in room-8-sweep*.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 7;
const gate = (bot, id) => bot.room().gates.find(g => g.id === id);
const lamp = (bot, id) => bot.room().lamps.find(l => l.id === id);
const lit = bot => bot.room().lamps.filter(l => l.isLit && l.linkedGateId === 'gate_r8_exit').length;
const said = (bot, text) => bot.st.floatingTexts.some(t => t.text === text);
const NO_WEIGHT = 'KHÔNG CÒN GÌ GIỮ ĐƯỢC ĐĨA';

// Past the entrance: one wave over both teaching lamps.
function enter(bot) {
  assert.ok(bot.go([255, 200]));
  assert.ok(bot.cast(0, 400, 200));
  bot.wait(2);
  bot.release(0);
  bot.wait(0.1);
  assert.ok(gate(bot, 'gate_r8_in').isOpen);
  assert.ok(bot.go([290, 360], [370, 360]));
}

// The ways through. `iceLag`: waited after freezing; `lag`: waited after leaving the wave.
// Returns whether the player left the room.
const arms = name => ['area-fire-delay', WAYS[name].ice, WAYS[name].push || 'projectile-push'];
const WAYS = {
  'A, beam ice': { ice: 'beam-ice', stone: false },
  'B, beam ice': { ice: 'beam-ice', stone: true },
  'B, bolt ice': { ice: 'projectile-ice', stone: true, push: 'beam-push' }
};
function play(name, { iceLag = 0, lag = 0, bot = makeBot(engine, ROOM, ...arms(name)) } = {}) {
  const { ice, stone, shore = [520, 360] } = WAYS[name];
  enter(bot);
  if (stone) {
    bot.go([370, 470], [820, 470], [820, 360]);
    bot.cast(2, 820, 300);
    bot.wait(0.2);
    assert.ok(gate(bot, 'gate_r8_shutter').isOpen, 'the stone holds the shutter');
    bot.go([700, 470], [480, 470], [480, 360]);
  }
  bot.go(shore);
  if (ice === 'projectile-ice') {
    bot.go([520, 340]);
    bot.cast(1, 640, 340);
    bot.wait(0.4);
    bot.go([647, 342]);
  } else {
    bot.cast(1, 700, 360);
    bot.wait(iceLag);
    bot.go([660, 360]);
  }
  bot.cast(0, 900, 360);
  const left = bot.t;
  bot.wait(lag);
  if (stone) bot.go([560, 360], [500, 360]);
  else bot.go([752, 345], [775, 262], [800, 260]);
  bot.wait(Math.max(0, 2 - (bot.t - left)));
  bot.release(0);
  bot.wait(0.2);
  if (!gate(bot, 'gate_r8_exit').isOpen) return false;
  bot.go(...(stone ? [[500, 540]] : [[720, 280], [720, 540]]), [900, 540], [900, 360], [1158, 360]);
  return bot.st.currentRoomIndex === ROOM + 1;
}

test('room 8: what lies in it', () => {
  const room = engine.createRooms()[ROOM];
  assert.equal(room.titleVi, 'Đoạn 8: Sân Đèn');
  assert.equal(room.objectiveVi, 'Những ngọn đèn chung một sợi dây chỉ chịu bén lửa khi cùng nghe một lời.');
  assert.equal(room.exit.targetRoom, ROOM + 1);
  assert.equal(room.enemy, null);
  assert.equal(room.hasRack, undefined);
  assert.equal(room.inscription.text, engine.INSCRIPTIONS[8]);
  assert.equal(room.lamps.filter(l => l.linkedGateId === 'gate_r8_in').length, 2);
  assert.equal(room.lamps.filter(l => l.linkedGateId === 'gate_r8_exit').length, 3);
  assert.equal(room.crates.length, 1);
  assert.equal(room.waters.length, 4);
  assert.deepEqual(plain(room.gates.map(g => g.requires)), [['lamps'], ['plate'], ['lamps']]);
  const all = [...room.walls, ...room.gates, ...room.plates, ...room.crates, ...room.waters, ...room.lamps, room.exit];
  assert.equal(new Set(all.map(o => o.id)).size, all.length);
});

test('room 8: the hints name no spell early and leave the last step open', () => {
  const { hints, objectiveVi } = engine.createRooms()[ROOM];
  assert.equal(hints.length, 3);
  assert.doesNotMatch(objectiveVi + hints[0], /Sóng|Chấn Động|Tia|Đạn|Xung|Trễ|Băng|tỏa/);
  assert.doesNotMatch(hints[1], /Sóng|Chấn Động/);
  assert.match(hints[2], /Sóng Lửa/);
  assert.doesNotMatch(hints.join(' '), /Băng|đóng băng|hòn đá/);
});

for (const [name, stand, aim] of [['a wave between them', [170, 200], [400, 200]], ['a beam in line', [220, 360], [220, 100]]]) {
  test(`room 8: the two entrance lamps light together with ${name}`, () => {
    const bot = makeBot(engine, ROOM, name.includes('beam') ? 'beam-fire' : 'area-fire');
    assert.ok(bot.go(stand));
    assert.ok(bot.cast(0, ...aim));
    bot.wait(0.1);
    assert.ok(gate(bot, 'gate_r8_in').isOpen);
  });
}

test('room 8: a wave from the spawn reaches one entrance lamp, which dies and says so', () => {
  const bot = makeBot(engine, ROOM, 'area-fire');
  assert.ok(bot.cast(0, 400, 360));
  assert.ok(lamp(bot, 'lamp_in_b').flare > 0);
  bot.wait(1);
  assert.ok(said(bot, 'TẮT — MỚI 1/2'));
  assert.equal(gate(bot, 'gate_r8_in').isOpen, false);
});

for (const name of Object.keys(WAYS)) {
  test(`room 8 way ${name}, from the spawn`, () => {
    const bot = makeBot(engine, ROOM, ...arms(name));
    assert.ok(play(name, { bot }));
    assert.equal(bot.st.stats.resets, 0);
  });
}

test('room 8: about a second to spare after leaving the wave, two after freezing', () => {
  assert.ok(play('A, beam ice', { lag: 0.95 }));
  assert.ok(play('A, beam ice', { iceLag: 2 }));
  assert.ok(play('B, beam ice', { lag: 1.5 }));
  assert.ok(play('B, beam ice', { iceLag: 2 }));
});

// In front of the open entrance, with the pool frozen.
function atPool(...spells) {
  const bot = makeBot(engine, ROOM, ...spells);
  Object.assign(gate(bot, 'gate_r8_in'), { requires: [], isOpen: true });
  for (const w of bot.room().waters) Object.assign(w, { isFrozen: true, thawLeft: 1e9 });
  Object.assign(bot.st.player, { x: 660, y: 360 });
  return bot;
}

test('room 8: a wave cast and not left takes the ice from underfoot', () => {
  const bot = atPool('area-fire');
  bot.cast(0, 900, 360);
  assert.equal(bot.st.stats.resets, 1);
  assert.equal(lit(bot), 0);
  // The first failure points at the step: be elsewhere when it goes off.
  assert.ok(said(bot, 'LỬA NỔ KHI BẠN CÒN ĐỨNG ĐÓ!'));
});

test('room 8: with nobody on the plate the waiting wave reaches two lamps of three', () => {
  const bot = atPool('area-fire-delay');
  bot.cast(0, 900, 360);
  bot.go([560, 360], [500, 360]);
  bot.wait(2);
  bot.release(0);
  bot.wait(1);
  assert.ok(said(bot, 'TẮT — MỚI 2/3'));
  assert.equal(lit(bot), 0);
});

test('room 8: two waiting beams that go off together are still two casts', () => {
  const bot = atPool('beam-fire-delay', 'projectile-fire-delay');
  Object.assign(bot.room().gates[1], { requires: [], isOpen: true });
  // From the north end of the pool, one beam south-west and one south-east, then a third north.
  Object.assign(bot.st.player, { x: 660, y: 300 });
  bot.cast(0, 540, 420);
  bot.cast(1, 780, 420);
  bot.go([500, 300]);
  bot.wait(2);
  bot.release(0);
  bot.release(1);
  bot.wait(1);
  assert.equal(lit(bot), 0);
});

test('room 8: bolts quick on each other never light the three', () => {
  const bot = atPool('projectile-fire');
  Object.assign(bot.room().gates[1], { requires: [], isOpen: true });
  bot.room().waters = []; // fire bolts would take the ice from underfoot
  Object.assign(bot.st.player, { x: 660, y: 340 });
  for (const aim of [[660, 220], [540, 420], [780, 420]]) {
    for (let tries = 0; !bot.cast(0, ...aim); tries++) {
      assert.ok(tries < 100);
      bot.wait(0.1);
    }
  }
  bot.wait(1.5);
  assert.equal(lit(bot), 0);
  assert.ok(said(bot, 'TẮT — MỚI 1/3'));
});

test('room 8: the stone in the pool is not called a dead end, and the player can still hold the plate', () => {
  const bot = makeBot(engine, ROOM, 'area-fire-delay', 'beam-ice');
  bot.wait(0.1); // a frame with the stone there, so that the room knows it had a weight
  const stone = bot.room().crates[0];
  engine.pushCrate(bot.st, stone, 0, 1);
  for (let i = 0; i < 3; i++) engine.pushCrate(bot.st, stone, -1, 0);
  assert.equal(bot.room().crates.length, 0, 'the stone went in');
  bot.wait(0.5);
  assert.equal(said(bot, NO_WEIGHT), false);
  assert.ok(play('A, beam ice', { bot }));
});
