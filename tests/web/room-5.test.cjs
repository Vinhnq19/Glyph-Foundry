// Room 5: two pockets only the mirror can enter. One lies behind the stone, so that a push comes
// towards the player; the other faces a wooden door over a pool, and only someone standing on the
// ice can reach into it. The routes are played from the spawn in real time; the slow searches are
// in room-5-sweep.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, linesThroughSlit } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 4;
// The pockets' cells: one behind the stone, one before the pool.
const BEHIND = { x: 760, y: 160 };
const BEFORE = { x: 760, y: 440 };

const stone = bot => bot.room().crates[0];
const door = bot => bot.room().woods[0];
const gate = bot => bot.room().gates[0];
const frozen = (bot, name) => bot.room().waters.filter(w => w.isFrozen && w.id.startsWith(name)).length;
const floating = (bot, text) => bot.st.floatingTexts.some(t => t.text === text);
const place = (bot, cell) => {
  assert.ok(engine.useMirror(bot.st, cell.x + 20, cell.y + 20));
  assert.deepEqual([bot.st.mirror.x, bot.st.mirror.y], [cell.x, cell.y]);
};
// Down the corridor to the pedestal.
function take(bot) {
  assert.ok(bot.go([300, 500]));
  assert.ok(engine.useMirror(bot.st, 340, 500));
  assert.equal(bot.st.mirror.held, true);
}
// Up to the slit behind the stone.
const TO_SLIT = [[520, 500], [520, 300], [780, 270], [780, 230]];
const NORTH = [780, 0];
const EAST_OUT = [[780, 270], [880, 320], [980, 320], [1160, 360]];
const leaves = (bot, path) => {
  assert.ok(bot.go(...path));
  assert.equal(bot.st.currentRoomIndex, ROOM + 1);
  assert.equal(bot.st.stats.resets, 0);
  assert.equal(bot.st.mirror.held, true);
};

test('room 5: the gate answers to the plate and the door to fire, never to owning the mirror', () => {
  const [room] = [engine.createRooms()[ROOM]];
  assert.deepEqual([...room.gates[0].requires], ['plate']);
  assert.deepEqual([...room.woods.map(w => w.id)], ['wood_r5', 'roots_r5b']);
  assert.equal(room.enemy, null);
  assert.equal(room.objectiveVi, 'Chiếc gương nay là của bạn. Rễ già đang giữ khối đá của cánh cổng đầu tiên. Qua cổng, phía đông có hai lối khép kín; soi đúng chỗ, một lối sẽ mở.');
  assert.equal(room.hints.length, 3);
});

test('room 5: the first shot down the corridor is bent by the pedestal onto the dummy', () => {
  const bot = makeBot(engine, ROOM, 'beam-fire');
  assert.equal(bot.cast(0, 900, 500), true);
  assert.equal(bot.room().dummy.hitCount, 1);
});

test('room 5: pushed from the near end, the stone only goes further away, and says so', () => {
  const bot = makeBot(engine, ROOM, 'beam-push');
  assert.ok(bot.go([300, 540], [520, 540], [520, 270], [380, 270], [380, 180]));
  assert.equal(bot.cast(0, 900, 180), true);
  assert.equal(stone(bot).x, 714);
  assert.equal(floating(bot, 'ĐÁ BỊ CHẶN!'), true);
  assert.equal(floating(bot, 'ĐẨY!'), false);
});

for (const push of ['projectile-push']) {
  test(`room 5, the stone: mirror behind it, ice from the near end, walk back, ${push}`, () => {
    const bot = makeBot(engine, ROOM, 'beam-ice', push);
    take(bot);
    assert.ok(bot.go(...TO_SLIT));
    place(bot, BEHIND);
    assert.ok(bot.go([780, 270], [380, 270], [380, 180]));
    assert.equal(bot.cast(0, 900, 180), true);
    assert.equal(frozen(bot, 'canal'), 7);
    // Time to spare on the walk back: up to 0.9 s.
    bot.wait(0.8);
    assert.ok(bot.go([380, 270], [780, 270], [780, 230]));
    assert.equal(bot.cast(1, ...NORTH), true);
    bot.wait(0.8);
    assert.equal(gate(bot).isOpen, true);
    leaves(bot, EAST_OUT);
  });
}

test('room 5: with the first stone on its plate, sinking the main stone still says nothing can hold one', () => {
  const bot = makeBot(engine, ROOM, 'beam-push');
  take(bot);
  assert.ok(bot.go(...TO_SLIT));
  place(bot, BEHIND);
  assert.equal(bot.cast(0, ...NORTH), true);
  bot.wait(0.8);
  assert.ok(!bot.room().crates.some(crate => crate.id === 'stone_r5'), 'the main stone sank');
  assert.ok(bot.st.reactionLogs.some(log => log.text.includes('Không còn gì trong đoạn giữ được đĩa')));
});

test('room 5, the stone: ice and push both through the mirror', () => {
  const bot = makeBot(engine, ROOM, 'beam-ice', 'projectile-push');
  take(bot);
  assert.ok(bot.go(...TO_SLIT));
  place(bot, BEHIND);
  assert.equal(bot.cast(0, ...NORTH), true);
  assert.equal(frozen(bot, 'canal'), 7);
  bot.wait(1);
  assert.equal(bot.cast(1, ...NORTH), true);
  bot.wait(0.8);
  assert.equal(gate(bot).isOpen, true);
  leaves(bot, EAST_OUT);
});

// Freeze the pool from below and walk up onto the ice.
function ontoTheIce(bot) {
  assert.ok(bot.go([300, 540]));
  assert.ok(bot.go([520, 500], [520, 600], [820, 600]));
  assert.equal(bot.cast(0, 820, 0), true);
  assert.ok(bot.go([820, 465]));
}

test('room 5, the fire: mirror placed from the ice, fire from dry floor, ice again to cross', () => {
  const bot = makeBot(engine, ROOM, 'area-ice', 'beam-fire');
  take(bot);
  assert.equal(engine.rotateMirror(bot.st), true);
  ontoTheIce(bot);
  bot.wait(1); // a second to spare on the ice
  place(bot, BEFORE);
  assert.ok(bot.go([820, 600], [776, 600], [776, 575]));
  assert.equal(bot.cast(1, 776, 0), true);
  assert.equal(door(bot).destroyed, true);
  assert.equal(bot.st.stats.resets, 0);
  bot.wait(engine.CONFIG.ICE_DURATION);
  assert.equal(frozen(bot, 'pool'), 0);
  ontoTheIce(bot);
  assert.equal(bot.cast(0, 900, 465), true);
  bot.wait(1);
  assert.ok(bot.go([900, 460], [980, 460]));
  assert.ok(bot.st.player.x > 944, `past the door at x=${bot.st.player.x}`);
  leaves(bot, [[980, 360], [1160, 360]]);
});

test('room 5: with the wrong diagonal the fire goes into a wall', () => {
  const bot = makeBot(engine, ROOM, 'beam-fire');
  take(bot);
  Object.assign(bot.st.mirror, { held: false, ...BEFORE });
  assert.ok(bot.go([520, 500], [520, 600], [776, 600], [776, 575]));
  assert.equal(bot.cast(0, 776, 0), true);
  assert.equal(door(bot).destroyed, false);
  assert.equal(bot.st.stats.resets, 0);
});

for (const form of ['projectile', 'beam', 'area']) {
  test(`room 5: ${form} fire from the ice drops the player in, and the reason is on screen after`, () => {
    const bot = makeBot(engine, ROOM, form === 'beam' ? 'area-ice' : 'beam-ice', `${form}-fire`);
    ontoTheIce(bot);
    assert.equal(bot.cast(1, 900, 465), true);
    bot.wait(0.1);
    assert.equal(bot.st.stats.resets, 1);
    assert.equal(floating(bot, 'LỬA NỔ KHI BẠN CÒN ĐỨNG ĐÓ!'), true);
    assert.equal(door(bot).destroyed, false);
  });
}

test('room 5: a mirror left in the pocket before the pool is taken back from the ice', () => {
  const bot = makeBot(engine, ROOM, 'beam-ice');
  take(bot);
  ontoTheIce(bot);
  place(bot, BEFORE);
  assert.ok(bot.go([820, 600]));
  bot.wait(engine.CONFIG.ICE_DURATION);
  ontoTheIce(bot);
  assert.ok(engine.useMirror(bot.st, 780, 460));
  assert.equal(bot.st.mirror.held, true);
});

// Once, standing under the pool with no mirror, area and beam fire reached the door past the nub.
for (const form of ['area', 'beam']) {
  test(`room 5: ${form} fire from the dry floor under the pool does not reach the door`, () => {
    const bot = makeBot(engine, ROOM, `${form}-fire`);
    assert.ok(bot.go([300, 540], [520, 540], [520, 600], [808, 600], [808, 535]));
    assert.equal(bot.cast(0, door(bot).x + 12, door(bot).y + 20), true);
    bot.wait(1);
    assert.equal(door(bot).destroyed, false);
    assert.equal(bot.st.mirror.owned, false);
  });
}

// Nothing needs fine placement --------------------------------------------

// The x of every standing line from `from` to `to` that passes, a pixel apart.
const lines = (from, to, passes) => Array.from({ length: to - from + 1 }, (_, i) => from + i).filter(passes);
// A fresh room with the player at (x, y), or null where nobody can stand.
function standing(x, y, { spell, mirror = { held: true }, ice }) {
  const bot = makeBot(engine, ROOM, ...(spell ? [spell] : []));
  Object.assign(bot.st.mirror, { owned: true, held: false, x: null, y: null, facing: '/' }, mirror);
  for (const w of bot.room().waters) if (ice && w.id.startsWith(ice)) w.isFrozen = true;
  if (engine.getSolidObstacles(bot.st).some(o => engine.circleIntersectsRect(x, y, 14, o.x, o.y, o.width, o.height))) return null;
  Object.assign(bot.st.player, { x, y });
  return bot;
}
const canPlace = (cell, y, ice) => x => {
  const bot = standing(x, y, { ice });
  return Boolean(bot) && engine.useMirror(bot.st, cell.x + 20, cell.y + 20) && bot.st.mirror.x === cell.x && bot.st.mirror.y === cell.y;
};
// Aiming at the mirror from (x, y), does the spell do its work?
const shot = (spell, cell, facing, y, works, ice) => x => {
  const bot = standing(x, y, { spell, mirror: { ...cell, facing }, ice });
  if (!bot || !engine.castSpell(bot.st, 0, cell.x + 20, cell.y + 20)) return false;
  bot.wait(1.5);
  return works(bot);
};
const atLeast = (width, found, what) => assert.ok(found.length >= width, `${what}: ${found.length} px (${found[0]}..${found.at(-1)})`);

test('room 5: the walk up onto the pool takes a strip of 28 px or more', () => {
  const up = lines(780, 880, x => {
    const bot = standing(x, 600, { ice: 'pool' });
    if (!bot) return false;
    bot.go([x, 465]);
    return bot.st.stats.resets === 0 && bot.st.player.y <= 470 && Math.abs(bot.st.player.x - x) < 1;
  });
  atLeast(28, up, 'straight up');
});

test('room 5: placing and shooting need no fine placement', () => {
  atLeast(35, lines(720, 840, canPlace(BEHIND, 231)), 'place behind the stone');
  atLeast(28, lines(800, 880, canPlace(BEFORE, 485, 'pool')), 'place before the pool, from the ice');
  atLeast(35, lines(720, 840, shot('beam-push', BEHIND, '\\', 231, bot => gate(bot).isOpen, 'canal')), 'beam push into the slit');
  atLeast(35, lines(720, 840, shot('beam-ice', BEHIND, '\\', 231, bot => frozen(bot, 'canal') === 7)), 'beam ice into the slit');
  // A projectile has the least room, and more of it a step back.
  atLeast(24, lines(720, 840, shot('projectile-push', BEHIND, '\\', 320, bot => gate(bot).isOpen, 'canal')), 'projectile push from back');
  atLeast(28, lines(720, 840, shot('beam-fire', BEFORE, '/', 575, bot => door(bot).destroyed)), 'beam fire into the slit');
});

for (const [name, slit] of Object.entries({
  'behind the stone from below': { from: 260, dir: [0, -1], across: [755, 805], face: 216 },
  'before the pool from below': { from: 600, dir: [0, -1], across: [750, 800], face: 560 },
  'before the pool from the ice': { from: 820, dir: [-1, 0], across: [444, 500], face: 800 }
})) {
  test(`room 5: the player cannot walk into the pocket ${name}`, () => {
    const setup = st => { for (const w of st.rooms[ROOM].waters) w.isFrozen = true; };
    for (const dt of [1 / 60, 0.1]) {
      assert.deepEqual(linesThroughSlit(engine, ROOM, { ...slit, dt, setup }), [], `dt ${dt}`);
    }
  });
}
