// Room 7: be in two places at once. Way A leaves a push before the alcove and takes the plate; way
// B leaves fire on the ice and goes ashore. The routes are played from the spawn in real time; the
// slow searches are in room-7-sweep.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 6;
const DT = 1 / 60;

const stone = bot => bot.room().crates.find(c => c.id === 'crate_r7');
const wedged = bot => bot.room().crates.find(c => c.id === 'crate_r7_wedged');
const door = bot => bot.room().woods[0];
const gate = (bot, id = 'gate_r7') => bot.room().gates.find(g => g.id === id);
const plate = (bot, id = 'plate_r7') => bot.room().plates.find(p => p.id === id);
const frozen = bot => bot.room().waters.filter(w => w.isFrozen).length;
const floating = (bot, text) => bot.st.floatingTexts.some(t => t.text === text);
const NOTHING_LEFT = 'KHÔNG CÒN GÌ GIỮ ĐƯỢC ĐĨA';
// Past the glyph and out of the entrance corridor.
const OUT = [[220, 360], [300, 360]];
// Walks towards a point until `done`, and returns the seconds it took.
function until(bot, [x, y], done) {
  const start = bot.t;
  while (!done()) {
    const dx = x - bot.st.player.x;
    const dy = y - bot.st.player.y;
    const d = Math.hypot(dx, dy);
    assert.ok(d > 1, 'arrived without getting there');
    engine.updateGame(bot.st, DT, { moveX: dx / d, moveY: dy / d, aimX: x, aimY: y });
    bot.t += DT;
  }
  return bot.t - start;
}
const onPlate = bot => until(bot, [424, 364], () => plate(bot).isPressed);
const leaves = (bot, ...path) => {
  assert.ok(bot.go(...path));
  assert.equal(bot.st.currentRoomIndex, ROOM + 1);
  assert.equal(bot.st.stats.resets, 0);
};

test('room 7: what lies in it, and what it says', () => {
  const room = engine.createRooms()[ROOM];
  assert.equal(room.titleVi, 'Đoạn 7: Hồ Cụt');
  assert.equal(room.hasRack, true);
  assert.equal(room.glyphPickup.id, 'delay');
  assert.equal(room.inscription.text, engine.INSCRIPTIONS[7]);
  assert.equal(room.exit.targetRoom, ROOM + 1);
  assert.equal(room.enemy, null);
  assert.deepEqual(plain(room.gates.map(g => g.requires)), [['plate'], ['plate']]);
  assert.equal(room.crates.length, 2);
  assert.equal(room.woods.length, 1);
  assert.equal(room.waters.length, 6);
  const all = [...room.walls, ...room.gates, ...room.plates, ...room.crates, ...room.woods, ...room.waters, room.exit];
  assert.equal(new Set(all.map(o => o.id)).size, all.length);
  // Four jaws on the corners of the first stone, each pointing into it.
  const held = room.crates.find(c => c.id === 'crate_r7_wedged');
  const jaws = room.walls.filter(w => w.grip);
  assert.equal(jaws.length, 4);
  for (const jaw of jaws) {
    const x = jaw.x + jaw.width / 2 + jaw.grip[0] * 4;
    const y = jaw.y + jaw.height / 2 + jaw.grip[1] * 2;
    assert.ok(x > held.x && x < held.x + held.width && y > held.y && y < held.y + held.height, jaw.id);
  }
});

test('room 7: the banner leaves the alcove in sight', () => {
  const room = engine.createRooms()[ROOM];
  // drawInscriptionBanner: 64 px high, centred 103 px from the top.
  assert.ok(Math.min(...room.walls.filter(w => w.id.startsWith('w6_alcove')).map(w => w.y)) >= 103 + 32 + 20);
});

test('room 7: the hints never name the glyph, and the last one leaves a step open', () => {
  const room = engine.createRooms()[ROOM];
  assert.equal(room.objectiveVi, 'Hai lối sang đông: một cổng đồng, một cửa gỗ cuối hồ cụt. Gương phải ở lại trên giá; ở đây, bạn chỉ có lời của mình.');
  assert.equal(room.hints.length, 3);
  for (const text of [room.objectiveVi, ...room.hints]) assert.doesNotMatch(text, /Trễ/);
  // Neither way is closed before the last tier: both are in each of the first hints.
  assert.match(room.hints[0], /đĩa.*bờ/);
  assert.match(room.hints[1], /Lửa.*lúc nó nổ.*Đạn.*Tia/); // the fall into the pool, then the clamps
  assert.match(room.hints[2], /Xung Lực.*hoặc Lửa/);
});

test('room 7: the glyph cannot be walked past, and there is no delay before it', () => {
  const bot = makeBot(engine, ROOM);
  assert.equal(engine.assignSpellSlot(bot.st, 0, { version: 2, form: 'beam', effect: 'push', modifier: 'delay' }), false);
  // Along either wall of the entrance corridor.
  for (const y of [345, 375]) {
    bot.st.glyphs.delay.owned = false;
    Object.assign(bot.st.player, { x: 120, y });
    assert.ok(bot.go([256, y]));
    assert.ok(bot.st.glyphs.delay.owned, `y ${y}`);
  }
});

test('room 7: the plate holds the small gate, and nobody is both on it and in the frame', () => {
  const room = engine.createRooms()[ROOM];
  const [p, g] = [room.plates[0], room.gates[0]];
  const radius = engine.createGameState(ROOM).player.radius;
  assert.ok(g.x - (p.x + p.width) > 2 * radius);
  const bot = makeBot(engine, ROOM);
  assert.ok(bot.go(...OUT, [424, 364]));
  assert.equal(gate(bot).isOpen, true);
  assert.ok(bot.go([500, 220]));
  assert.equal(gate(bot).isOpen, false);
});

// Where the first delayed spell is likely to be tried: where the glyph lies, just past it, on the
// plate, before the alcove and at the pool.
const FIRST_SPOTS = [[220, 360], [300, 360], [424, 364], [360, 220], [800, 400]];
test('room 7: the first delayed spell goes off behind a player who has walked on, from any first spot', () => {
  for (const [x, y] of FIRST_SPOTS) {
    for (const form of ['beam', 'area', 'projectile']) {
      const bot = makeBot(engine, ROOM, `${form}-push-delay`);
      Object.assign(bot.st.player, { x, y });
      assert.equal(bot.cast(0, x + 100, y), true);
      assert.ok(bot.go([x + 40, y]));
      bot.release(0);
      const where = `${form} at ${x},${y}`;
      assert.equal(bot.st.pending.length, 0, where);
      assert.equal(bot.st.glyphs.delay.known, true, where);
      assert.ok(floating(bot, 'GIẢI MÃ CHỮ LẠ: TRỄ'), where);
      const out = { beam: bot.st.activeBeams, area: bot.st.activeAreas, projectile: bot.st.projectiles }[form];
      assert.ok(out.length > 0, where);
      assert.equal(floating(bot, NOTHING_LEFT), false, where);
    }
  }
});

test('room 7: an immediate push from before the alcove meets a shut gate, a bolt past an open one stops at the held stone', () => {
  const bot = makeBot(engine, ROOM, 'beam-push');
  assert.ok(bot.go(...OUT, [300, 220]));
  assert.equal(bot.cast(0, 900, 220), true);
  assert.equal(stone(bot).x, 592);
  const bolt = makeBot(engine, ROOM, 'projectile-push-delay');
  assert.ok(bolt.go(...OUT, [300, 220]));
  assert.equal(bolt.cast(0, 900, 220), true);
  onPlate(bolt);
  bolt.wait(2);
  bolt.release(0);
  bolt.wait(1);
  assert.equal(floating(bolt, 'ĐÁ BỊ CHẶN!'), true);
  assert.deepEqual([wedged(bolt).x, stone(bolt).x], [548, 592]);
});

// Way A. The anchors: free anywhere on this line before the alcove, and the area spell close by.
for (const [push, x, y] of [
  ['beam-push-delay', 260, 220], ['beam-push-delay', 300, 220], ['beam-push-delay', 460, 220],
  ['beam-push-delay', 500, 220], ['area-push-delay', 465, 220], ['area-push-delay', 500, 220]
]) {
  test(`room 7, way A: ${push} left at ${x}, then the plate, with a second to spare`, () => {
    const bot = makeBot(engine, ROOM, push);
    assert.ok(bot.go(...OUT, [x, y]));
    assert.equal(bot.cast(0, 900, y), true);
    assert.ok(onPlate(bot) <= 1);
    bot.wait(2);
    bot.release(0);
    bot.wait(0.2);
    assert.equal(stone(bot).x, 632);
    assert.equal(plate(bot, 'plate_r7_stone').isPressed, true);
    assert.equal(wedged(bot).x, 548);
    assert.equal(gate(bot, 'gate_r7_exit').isOpen, true);
    assert.equal(floating(bot, NOTHING_LEFT), false);
    leaves(bot, [880, 360], [1158, 360]);
    assert.ok(bot.t < 12, `${bot.t}`);
  });
}

test('room 7: a delayed push that fires too soon wastes nothing', () => {
  const bot = makeBot(engine, ROOM, 'beam-push-delay');
  assert.ok(bot.go(...OUT, [300, 220]));
  assert.equal(bot.cast(0, 900, 220), true);
  bot.wait(2);
  bot.release(0);
  bot.wait(0.5);
  assert.equal(stone(bot).x, 592);
  assert.equal(bot.cast(0, 900, 220), true);
  onPlate(bot);
  bot.wait(2);
  bot.release(0);
  bot.wait(0.5);
  assert.equal(stone(bot).x, 632);
});

// Way B. From the shore the ice reaches the four tiles of the neck; the fire is left on them and
// the shore is one step north. The tiles beyond are frozen from the ice, afterwards, to walk out.
const SHORE = [800, 400];
function overThePool(bot, ice) {
  assert.ok(bot.go(...OUT, SHORE));
  if (ice === 'projectile-ice') { // a bolt freezes one tile: the eastern two, one after the other
    assert.ok(bot.go([820, 400]));
    assert.equal(bot.cast(0, 820, 600), true);
    bot.wait(0.3);
    assert.ok(bot.go([820, 480]));
    assert.equal(bot.cast(0, 820, 600), true);
  } else {
    assert.equal(bot.cast(0, 800, 600), true);
  }
  bot.wait(0.3);
  assert.ok(frozen(bot) >= 2, `${frozen(bot)} frozen`);
}
for (const [ice, fire, x] of [
  ['area-ice', 'beam-fire-delay', 780], ['area-ice', 'beam-fire-delay', 825],
  ['beam-ice', 'area-fire-delay', 800], ['projectile-ice', 'beam-fire-delay', 820]
]) {
  test(`room 7, way B: ${ice}, ${fire} left on the ice at ${x}, then ashore with a second to spare`, () => {
    const bot = makeBot(engine, ROOM, ice, fire);
    overThePool(bot, ice);
    const lane = ice === 'projectile-ice' ? 820 : 800;
    assert.ok(bot.go([lane, 510], [x, 510]));
    assert.equal(bot.cast(1, 932, 510), true);
    const cast = bot.t;
    assert.ok(bot.go([lane, 510], [lane, 440]));
    assert.ok(bot.t - cast <= 1, `${bot.t - cast}`);
    bot.wait(2);
    bot.release(1);
    assert.equal(door(bot).destroyed, true);
    assert.equal(bot.st.stats.resets, 0);
    assert.equal(floating(bot, NOTHING_LEFT), false);
    if (ice !== 'area-ice') return;
    // Over the ice again: the neck from the shore, the last two tiles from the ice.
    bot.wait(engine.CONFIG.ICE_DURATION);
    assert.ok(bot.go(SHORE));
    assert.equal(bot.cast(0, 800, 600), true);
    bot.wait(0.3);
    assert.ok(bot.go([800, 510]));
    assert.equal(bot.cast(0, 900, 510), true);
    bot.wait(0.3);
    leaves(bot, [845, 520], [980, 520], [1158, 360]);
    assert.ok(bot.t < 25, `${bot.t}`);
  });
}

test('room 7: immediate fire from on the ice drowns its caster, and says why', () => {
  for (const form of ['beam', 'area', 'projectile']) {
    const ice = form === 'area' ? 'beam-ice' : 'area-ice';
    const bot = makeBot(engine, ROOM, ice, `${form}-fire`);
    overThePool(bot, ice);
    assert.ok(bot.go([800, 510], [820, 510]));
    bot.cast(1, 932, 510);
    bot.wait(0.1);
    assert.equal(bot.st.stats.resets, 1, form);
    assert.equal(floating(bot, 'LỬA NỔ KHI BẠN CÒN ĐỨNG ĐÓ!'), true, form);
    assert.equal(door(bot).destroyed, false, form);
  }
});

test('room 7: a delayed bolt never burns the door, on ice or on open water', () => {
  for (const ice of [true, false]) {
    const bot = makeBot(engine, ROOM, 'area-ice', 'projectile-fire-delay');
    if (ice) {
      overThePool(bot, 'area-ice');
      assert.ok(bot.go([800, 510], [820, 510]));
    } else {
      assert.ok(bot.go(...OUT, SHORE));
    }
    assert.equal(bot.cast(1, 932, 510), true);
    // On open water there is nowhere to walk: stepping in would reset the room and drop the spell.
    if (ice) assert.ok(bot.go([800, 510], SHORE));
    bot.wait(2);
    bot.release(1);
    bot.wait(2);
    assert.equal(bot.st.stats.resets, 0);
    assert.equal(door(bot).destroyed, false);
  }
});
