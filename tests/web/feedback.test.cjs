// What the game says when nothing, or something unexpected, happens: a blocked push, ice lost
// underfoot, and a plate that nothing can weigh down any more.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot } = require('./harness.cjs');

const engine = loadEngine();
const rect = (id, x, y, width = 40, height = 40, extra = {}) => ({ id, x, y, width, height, ...extra });
const BLOCKED = 'ĐÁ BỊ CHẶN!';
const BLOCKED_LOG = 'Khối đá tựa vào vật cản: không đẩy được thêm về hướng này.';
const PUSHED_LOG = 'Khối đá đã bị đẩy dịch chuyển!';

// Room 1 emptied: the player at (160, 360) on open floor, one stone at (600, 340).
function arena(spells = [], setup = () => {}) {
  const bot = makeBot(engine, 0, ...spells);
  const room = bot.room();
  Object.assign(room, { walls: [], crates: [rect('stone', 600, 340)], woods: [], waters: [], plates: [], gates: [], spikes: [], dummy: null, enemy: null, exit: null, inscription: null });
  setup(room, bot.st);
  return bot;
}
const logged = (bot, text) => bot.st.reactionLogs.some(l => l.text === text);
const floating = (bot, text) => bot.st.floatingTexts.filter(t => t.text === text).length;
const push = bot => engine.applySpellEffect(bot.st, 'cast', 'push', 'crate', bot.room().crates[0], 1, 0, {});

function assertBlocked(bot) {
  assert.equal(floating(bot, BLOCKED), 1);
  assert.equal(floating(bot, 'ĐẨY!'), 0);
  assert.equal(logged(bot, BLOCKED_LOG), true);
  assert.equal(logged(bot, PUSHED_LOG), false);
}
function assertPushed(bot) {
  assert.equal(floating(bot, BLOCKED), 0);
  assert.equal(logged(bot, BLOCKED_LOG), false);
}

test('a stone against a wall says it is blocked, and still makes the push sound', () => {
  const bot = arena([], room => room.walls.push(rect('wall', 640, 340)));
  push(bot);
  assert.equal(bot.room().crates[0].x, 600);
  assert.deepEqual([...bot.st.events], ['push']);
  assertBlocked(bot);
});

test('a nudge shorter than a step counts as blocked', () => {
  const bot = arena([], room => room.walls.push(rect('wall', 650, 340)));
  push(bot);
  assert.equal(bot.room().crates[0].x, 610);
  assertBlocked(bot);
});

test('a full step is a push', () => {
  const bot = arena();
  push(bot);
  assert.equal(bot.room().crates[0].x, 640);
  assert.equal(floating(bot, 'ĐẨY!'), 1);
  assert.equal(logged(bot, PUSHED_LOG), true);
  assertPushed(bot);
});

test('sliding seven tiles of ice into a wall is a push', () => {
  const bot = arena([], room => {
    for (let i = 1; i <= 7; i++) room.waters.push(rect(`w${i}`, 600 + i * 40, 340, 40, 40, { isFrozen: true, thawLeft: 4 }));
    room.walls.push(rect('wall', 920, 340));
  });
  push(bot);
  assert.equal(bot.room().crates[0].x, 880);
  assert.equal(floating(bot, 'ĐẨY!'), 1);
  assertPushed(bot);
});

test('a stone that sinks says so, not that it is blocked', () => {
  const bot = arena([], room => room.waters.push(rect('w', 640, 340, 40, 40, { isFrozen: false })));
  push(bot);
  assert.equal(bot.room().crates.length, 0);
  assert.equal(floating(bot, 'ĐÁ CHÌM!'), 1);
  assertPushed(bot);
});

// Ice underfoot -----------------------------------------------------------

const OWN_FIRE = 'LỬA NỔ KHI BẠN CÒN ĐỨNG ĐÓ!';
const OWN_FIRE_LOG = 'Lửa làm tan băng dưới chân. Giá như lúc nó nổ, bạn ở chỗ khác.';
const THAWED = 'BĂNG TAN DƯỚI CHÂN!';
const THAWED_LOG = 'Băng hết giờ và tan ngay dưới chân bạn!';

// The player on a tile of ice at (160, 360); the spawn of room 1 is elsewhere.
const onIce = spells => {
  const bot = arena(spells, room => room.waters.push(rect('w', 140, 340, 40, 40, { isFrozen: true, thawLeft: 4 })));
  Object.assign(bot.st.player, { x: 160, y: 360 });
  return bot;
};
function assertToldAtTheSpawn(bot, text, log) {
  assert.equal(bot.st.stats.resets, 1);
  assert.equal(floating(bot, text), 1);
  const shown = bot.st.floatingTexts.find(t => t.text === text);
  assert.ok(Math.hypot(shown.x - bot.st.player.x, shown.y - bot.st.player.y) <= 60, 'by the player');
  assert.ok(shown.life >= 2, 'long enough to read');
  assert.equal(logged(bot, log), true);
}

for (const form of ['projectile', 'beam', 'area']) {
  test(`${form} fire cast from ice says why the room reset, after the reset`, () => {
    const bot = onIce([`${form}-fire`]);
    const revision = bot.st.roomRevision;
    assert.equal(bot.cast(0, 260, 360), true);
    bot.wait(0.1);
    assert.equal(bot.st.roomRevision, revision + 1);
    assertToldAtTheSpawn(bot, OWN_FIRE, OWN_FIRE_LOG);
    assert.equal(floating(bot, THAWED), 0);
  });
}

test('delayed fire that goes off on a caster who stayed says the same', () => {
  const bot = onIce(['area-fire-delay']);
  assert.equal(bot.cast(0, 260, 360), true);
  bot.wait(2);
  bot.release(0);
  bot.wait(0.1);
  assertToldAtTheSpawn(bot, OWN_FIRE, OWN_FIRE_LOG);
});

test('the fire message points at time and place, and names neither answer', () => {
  assert.doesNotMatch(OWN_FIRE + OWN_FIRE_LOG, /Trễ|[Gg]ương|chữ lạ/);
});

// The ice underfoot waits, so nothing is said about it running out.
test('ice does not run out underfoot, and nothing is said', () => {
  const bot = onIce();
  bot.wait(engine.CONFIG.ICE_DURATION + 1);
  assert.equal(bot.st.stats.resets, 0);
  assert.equal(floating(bot, THAWED), 0);
  assert.equal(floating(bot, OWN_FIRE), 0);
});

test('fire that melts ice away from the player says nothing about their feet', () => {
  const bot = arena(['beam-fire'], room => room.waters.push(rect('w', 300, 340, 40, 40, { isFrozen: true, thawLeft: 4 })));
  assert.equal(bot.cast(0, 400, 360), true);
  assert.equal(bot.st.stats.resets, 0);
  assert.equal(floating(bot, OWN_FIRE), 0);
});

// A shut plate gate with nothing left to weigh the plate down --------------

const NO_WEIGHT = 'KHÔNG CÒN GÌ GIỮ ĐƯỢC ĐĨA';
const floats = (bot, text) => bot.st.floatingTexts.filter(t => t.text === text).length;
const toldLogs = bot => bot.st.reactionLogs.filter(l => l.text.includes('giữ được đĩa')).length;
const loseStone = bot => bot.room().crates.splice(0);

test('a shut plate gate with nothing left for its plate says so once, and names R', () => {
  const bot = makeBot(engine, 1);
  bot.wait(0.1);
  assert.equal(floats(bot, NO_WEIGHT), 0);
  loseStone(bot);
  bot.wait(0.1);
  assert.equal(floats(bot, NO_WEIGHT), 1);
  assert.equal(floats(bot, 'R: làm lại phòng'), 1);
  assert.equal(toldLogs(bot), 1);
  bot.wait(10);
  assert.equal(floats(bot, NO_WEIGHT), 0);
  assert.equal(toldLogs(bot), 1, 'once a visit');
  engine.resetCurrentRoom(bot.st);
  loseStone(bot);
  bot.wait(0.1);
  assert.equal(toldLogs(bot), 1, 'a fresh room that never had a weight in play says nothing');
  engine.resetCurrentRoom(bot.st);
  bot.wait(0.1);
  loseStone(bot);
  bot.wait(0.1);
  assert.equal(toldLogs(bot), 2, 'told again on the next visit');
});

test('a living enemy still counts as a weight; its death takes the last one', () => {
  const bot = makeBot(engine, 5);
  bot.wait(0.1);
  loseStone(bot);
  bot.wait(0.1);
  assert.equal(toldLogs(bot), 0);
  bot.room().enemy.isDead = true;
  bot.wait(0.1);
  assert.equal(toldLogs(bot), 1);
});

test('where the gate also wants the enemy dead, a living one is no weight', () => {
  const bot = makeBot(engine, 3);
  bot.wait(0.1);
  assert.equal(toldLogs(bot), 0);
  loseStone(bot);
  assert.equal(bot.room().enemy.isDead, false);
  bot.wait(0.1);
  assert.equal(toldLogs(bot), 1);
});

test('standing on the plate, the player is told only once they step off and the gate shuts', () => {
  const bot = makeBot(engine, 1);
  bot.wait(0.1);
  const plate = bot.room().plates[0];
  const { x, y } = bot.st.player;
  Object.assign(bot.st.player, { x: plate.x + plate.width / 2, y: plate.y + plate.height / 2 });
  loseStone(bot);
  bot.wait(0.5);
  assert.equal(bot.room().gates[0].isOpen, true);
  assert.equal(toldLogs(bot), 0);
  Object.assign(bot.st.player, { x, y });
  bot.wait(0.1);
  assert.equal(toldLogs(bot), 1);
});

test('no plate, or no weight from the start: nothing is said', () => {
  for (const room of [8, 9, 10]) {
    const bot = makeBot(engine, room);
    bot.wait(0.1);
    loseStone(bot);
    if (bot.room().enemy) bot.room().enemy.isDead = true;
    bot.wait(0.1);
    assert.equal(toldLogs(bot), 0, `room ${room + 1}`);
  }
  const bot = makeBot(engine, 1);
  loseStone(bot);
  bot.wait(0.5);
  assert.equal(toldLogs(bot), 0);
});

test('rooms 7 and 8 say nothing while the player stands on a plate and leaves it', () => {
  for (const room of [6, 7]) {
    const bot = makeBot(engine, room);
    const { x, y } = bot.st.player;
    for (const plate of bot.room().plates) {
      Object.assign(bot.st.player, { x: plate.x + plate.width / 2, y: plate.y + plate.height / 2 });
      bot.wait(0.5);
      Object.assign(bot.st.player, { x, y });
      bot.wait(0.5);
    }
    assert.equal(toldLogs(bot), 0, `room ${room + 1}`);
  }
});
