// The four prologue rooms (indices 10-13), their labels and the debug jumps into them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain, reachablePoints, lampReach } = require('./harness.cjs');

const engine = loadEngine();
const spell = id => { const [form, effect] = id.split('-'); return { version: 2, form, effect, modifier: null }; };

// A bot in prologue room `index`, with what the earlier rooms handed out and nothing more.
function enter(index) {
  const bot = makeBot(engine, 0);
  engine.startPrologue(bot.st);
  if (index > 10) assert.equal(engine.debugJumpToRoom(bot.st, index + 1), true);
  return bot;
}
// Re-crafts a slot, at a table only.
function craft(bot, slot, id) {
  assert.ok(engine.getCraftSpot(bot.st), `no table at ${bot.st.player.x},${bot.st.player.y}`);
  assert.equal(engine.assignSpellSlot(bot.st, slot, spell(id)), true);
}
const gateOpen = bot => bot.room().gates[0].isOpen;

function playP1(bot) {
  assert.equal(bot.go([420, 360], [640, 440]), true);
  assert.equal(bot.st.unlocks.casting, true);
  bot.go([640, 360]);
  bot.cast(0, 972, 360);
  bot.wait(1);
  assert.equal(bot.room().woods[0].destroyed, true);
  bot.go([1120, 360]);
  bot.wait(0.2);
}
function playP2(bot) {
  bot.go([360, 480]);
  assert.ok(bot.st.unlocks.forms.includes('beam'));
  bot.go([140, 480]);
  craft(bot, 1, 'beam-fire');
  bot.go([520, 480]);
  bot.cast(1, 520, 120);
  bot.wait(0.3);
  assert.equal(gateOpen(bot), true);
  bot.go([880, 480], [1120, 480]);
  bot.wait(0.2);
}
function playP3(bot) {
  bot.go([720, 360]);
  assert.ok(bot.st.unlocks.forms.includes('area'));
  bot.go([480, 360]);
  craft(bot, 2, 'area-fire');
  bot.cast(2, 480, 260);
  bot.wait(0.3);
  assert.equal(gateOpen(bot), true);
  bot.go([480, 480], [880, 360], [1120, 360]);
  bot.wait(0.2);
}
function playP4(bot) {
  // A debug jump arrives with the Sóng slot empty; the table is at the entry.
  if (!bot.st.spellSlots[2]) craft(bot, 2, 'area-fire');
  bot.go([250, 560], [600, 560]);
  bot.cast(0, 600, 360);
  bot.wait(1.3);
  assert.equal(bot.room().woods[0].destroyed, true);
  bot.go([600, 360]);
  bot.cast(2, 600, 300);
  bot.wait(0.3);
  assert.equal(gateOpen(bot), true);
  bot.go([600, 560], [900, 560], [900, 360], [1120, 360]);
  bot.wait(0.2);
}

test('the prologue rooms sit at indices 10-13 and lead into segment 1', () => {
  const rooms = engine.createRooms();
  assert.equal(rooms.length, 14);
  assert.deepEqual(plain(rooms.slice(10).map(r => [r.id, r.key, r.label, r.exit.targetRoom])), [
    [10, 'p1', 'Mở đầu 1', 11], [11, 'p2', 'Mở đầu 2', 12], [12, 'p3', 'Mở đầu 3', 13], [13, 'p4', 'Mở đầu 4', 0]
  ]);
  assert.equal(rooms[0].key, 'd1');
  assert.equal(rooms[9].exit.targetRoom, null);
});

test('every prologue room has lamps, unique ids, an empty goal and hints after P1', () => {
  for (const room of engine.createRooms().slice(10)) {
    const st = engine.createGameState(room.id);
    assert.ok(Array.isArray(st.rooms[room.id].lamps), room.key);
    const ids = ['walls', 'woods', 'waters', 'gates', 'lamps', 'pickups', 'craftSpots'].flatMap(k => (room[k] || []).map(o => o.id));
    assert.equal(new Set(ids).size, ids.length, room.key);
    assert.equal(room.objectiveVi, '', room.key);
    assert.ok(room.titleVi, room.key);
    assert.equal(room.hints?.length, room.key === 'p1' ? undefined : 3, room.key);
    assert.equal(room.craftSpots.length, room.key === 'p1' ? 0 : 1, room.key);
  }
});

test('the prologue starts locked in P1, and a full restart locks it again', () => {
  const bot = enter(10);
  assert.equal(bot.st.currentRoomIndex, 10);
  assert.deepEqual(plain(bot.st.unlocks), plain(engine.noUnlocks()));
  playP1(bot);
  engine.restartGame(bot.st, false);
  assert.equal(bot.st.currentRoomIndex, 10);
  assert.deepEqual(plain(bot.st.unlocks), plain(engine.noUnlocks()));
});

test('P1: walk to the wand, burn the straw, leave', () => {
  const bot = enter(10);
  playP1(bot);
  assert.equal(bot.st.currentRoomIndex, 11);
});

test('P1: the exit cannot be reached before the straw burns', () => {
  const xs = reachablePoints(engine, engine.createGameState(10), 5).map(([x]) => x);
  assert.ok(Math.max(...xs) < 960);
});

test('P2: fetch the Beam, craft it, light the lamp over the water', () => {
  const bot = enter(11);
  playP2(bot);
  assert.equal(bot.st.currentRoomIndex, 12);
});

test('P2: only a beam reaches the lamp', () => {
  const bot = makeBot(engine, 11);
  const reach = lampReach(engine, bot.st, { gateId: 'gate_p2', step: 1 });
  assert.deepEqual([reach.projectile.count, reach.area.count, reach.beam.count], [0, 0, 1]);
});

test('P3: fetch the Area, craft it, light all three at once', () => {
  const bot = enter(12);
  playP3(bot);
  assert.equal(bot.st.currentRoomIndex, 13);
});

test('P3: a bolt reaches one lamp, a beam two, an area all three', () => {
  const bot = makeBot(engine, 12);
  const r = lampReach(engine, bot.st, { gateId: 'gate_p3', step: 1 });
  assert.deepEqual([r.projectile.count, r.beam.count, r.area.count], [1, 2, 3]);
});

test('P4: burn the straw, stand there, take the Ice and go on to segment 1', () => {
  const bot = enter(13);
  playP4(bot);
  assert.equal(bot.st.currentRoomIndex, 0);
  assert.ok(bot.st.unlocks.effects.includes('ice'));
});

test('P1 to segment 1 in one run, and the log names the rooms', () => {
  const bot = enter(10);
  playP1(bot);
  playP2(bot);
  playP3(bot);
  playP4(bot);
  assert.equal(bot.st.currentRoomIndex, 0);
  const lines = engine.formatRoomLog(bot.st).split('\n').slice(1, 6);
  assert.deepEqual(plain(lines.map(l => l.split(':')[0])), ['Mở đầu 1', 'Mở đầu 2', 'Mở đầu 3', 'Mở đầu 4', 'Đoạn 1']);
});

for (const index of [11, 12, 13]) {
  test(`room index ${index} cannot be left while its pickup is untaken`, () => {
    const bot = enter(index);
    for (const gate of bot.room().gates) gate.requires = [];
    const { exit } = bot.room();
    bot.st.player.x = exit.x + 10;
    bot.st.player.y = exit.y + 40;
    bot.wait(0.2);
    assert.equal(bot.st.currentRoomIndex, index);
  });
}

test('P4: only an area cast from the straw spot reaches all three lamps', () => {
  const counts = burnt => {
    const bot = makeBot(engine, 13);
    for (const i of burnt) bot.room().woods[i].destroyed = true;
    const r = lampReach(engine, bot.st, { gateId: 'gate_p4', step: 1 });
    return [r.projectile.count, r.beam.count, r.area.count];
  };
  assert.deepEqual(counts([]), [1, 2, 2]);
  assert.deepEqual(counts([0]), [1, 2, 3]);
});

// mulberry32, so a seed always plays the same game.
const rng = s => () => {
  s = (s + 0x6D2B79F5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

test('P4: a blind beam never opens the gate', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const r = rng(seed * 7919);
    const bot = makeBot(engine, 13, 'projectile-fire', 'beam-fire');
    for (let n = 0; n < 400 && bot.st.stats.time < 180; n++) {
      bot.go([90 + r() * 800, 90 + r() * 530]);
      const lamp = bot.room().lamps[Math.floor(r() * 3)];
      bot.cast(1, lamp.x + 20, lamp.y + 20);
      bot.wait(0.5);
      assert.equal(bot.room().gates[0].isOpen, false, `seed ${seed}`);
    }
  }
});

test('a debug jump into a prologue room holds only what the earlier ones gave', () => {
  const st = engine.createGameState(7);
  st.mirror.owned = true;
  st.glyphs.delay = { owned: true, known: true };
  const want = [
    [11, [], [], 0, false],
    [12, ['projectile'], ['fire'], 1, true],
    [13, ['projectile', 'beam'], ['fire'], 2, true],
    [14, ['projectile', 'beam', 'area'], ['fire'], 3, true]
  ];
  for (const [number, forms, effects, slots, casting] of want) {
    assert.equal(engine.debugJumpToRoom(st, number), true);
    assert.deepEqual(plain(st.unlocks), { casting, forms, effects, slots }, `room ${number}`);
    assert.equal(st.rooms[number - 1].pickups.length, 1, `room ${number} keeps its own pickup`);
    assert.equal(st.mirror.owned, false);
    assert.equal(st.glyphs.delay.owned, false);
  }
  assert.equal(engine.debugJumpToRoom(st, 1), true);
  assert.deepEqual(plain(st.unlocks), plain(engine.allUnlocks()));
  assert.equal(engine.debugJumpToRoom(st, 15), false);
});
