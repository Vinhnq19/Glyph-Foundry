// The mark inside a segment (spec 2026-12-23 nhiều chướng ngại, section 4).
const test = require('node:test');
const assert = require('node:assert');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const engine = loadEngine();
const rect = (id, x, y, width = 40, height = 40, extra = {}) => ({ id, x, y, width, height, ...extra });
const water = (id, x, y) => rect(id, x, y, 40, 40, { isFrozen: false });
const ice = (id, x, y) => rect(id, x, y, 40, 40, { isFrozen: true, thawLeft: 4 });
const mark = () => ({ x: 200, y: 200, width: 8, height: 300, spawn: { x: 240, y: 360 } });

// Room 1 emptied, the player at (160, 360), the line just to the east.
function arena(setup = () => {}) {
  const bot = makeBot(engine, 0);
  Object.assign(bot.room(), { walls: [], crates: [], woods: [], waters: [], plates: [], gates: [], spikes: [], lamps: [],
    dummy: null, enemy: null, exit: null, inscription: null, checkpoint: mark() });
  setup(bot.room(), bot.st);
  return bot;
}
const frame = (bot, moveX = 0) => engine.updateGame(bot.st, 1 / 60, { moveX, moveY: 0, aimX: 0, aimY: 0 });
const cross = bot => {
  for (let i = 0; i < 60 && !bot.st.checkpoint; i++) frame(bot, 1);
  assert.ok(bot.st.checkpoint, 'the line was not recorded');
};
// Drops the player into a pool made for it.
function fall(bot) {
  const p = bot.st.player;
  bot.room().waters.push(water('pit', p.x - 20, p.y - 20));
  frame(bot);
}
const at = bot => [bot.st.player.x, bot.st.player.y];

const puzzle = room => {
  room.crates = [rect('stone', 400, 200)];
  room.woods = [rect('root', 500, 200, 40, 40, { destroyed: false })];
  room.plates = [rect('plate', 400, 440, 40, 40, { linkedGateId: 'gate', isPressed: false })];
  room.gates = [rect('gate', 600, 200, 40, 80, { isOpen: false })];
  room.lamps = [{ id: 'lamp', x: 700, y: 440, width: 40, height: 40, gateId: 'gate2', isLit: false, flareLeft: 0 }];
  room.enemy = { id: 'foe', kind: 'guard', x: 900, y: 600, radius: 16, hp: 3, maxHp: 3, isFrozen: false, freezeTimer: 0, isDead: false,
    facing: { x: -1, y: 0 }, stunTimer: 999, immuneTimer: 0 };
};

test('a fall past the line goes back to it, with the room as it was at the crossing', () => {
  const bot = arena((room, st) => { puzzle(room); st.mirror.owned = st.mirror.held = true; });
  cross(bot);
  const before = plain(bot.room());
  const mirror = plain(bot.st.mirror);
  for (let round = 0; round < 2; round++) { // the mark survives being used
    const st = bot.st, room = bot.room();
    room.crates[0].x += 80;
    room.woods[0].destroyed = true;
    room.gates[0].isOpen = true;
    room.lamps[0].isLit = true;
    room.enemy.isDead = true;
    Object.assign(st.mirror, { held: false, x: 800, y: 320, facing: '\\' });
    st.projectiles.push({}); st.pending.push({}); st.activeBeams.push({}); st.activeAreas.push({});
    st.castHits[9] = { stone: true };
    st.slotCooldowns[0].left = 3;
    st.spellCooldowns['beam-ice'] = { left: 3, total: 3 };
    st.projectiles.length = 0; st.pending.length = 0;
    st.player.hp = 1;
    const revision = st.roomRevision, resets = st.stats.resets;
    fall(bot);
    assert.deepStrictEqual(plain(bot.room()), before);
    assert.deepStrictEqual(plain(st.mirror), mirror);
    assert.deepStrictEqual(at(bot), [240, 360]);
    assert.ok(st.roomRevision > revision);
    assert.strictEqual(st.stats.resets, resets + 1);
    assert.strictEqual(st.roomLog.at(-1).resets, round + 1);
    assert.strictEqual(st.player.hp, st.player.maxHp);
    assert.deepStrictEqual(plain([st.projectiles, st.pending, st.activeBeams, st.activeAreas, st.castHits, st.spellCooldowns]), [[], [], [], [], {}, {}]);
    assert.ok(st.slotCooldowns.every(c => c.left === 0));
  }
});

test('the plate still answers to its gate after a return', () => {
  const bot = arena(puzzle);
  cross(bot);
  fall(bot);
  Object.assign(bot.room().crates[0], { x: 400, y: 440 });
  frame(bot);
  assert.strictEqual(bot.room().gates[0].isOpen, true);
});

test('a fall before the line starts the segment again', () => {
  const bot = arena(room => { room.crates = [rect('stone', 400, 200)]; });
  fall(bot);
  assert.strictEqual(bot.st.checkpoint, null);
  // The room is a fresh one: its own mark, not the arena's.
  assert.deepStrictEqual(plain(bot.room().checkpoint), plain(engine.createRooms()[0].checkpoint));
  assert.deepStrictEqual(at(bot), plain([bot.room().playerSpawn.x, bot.room().playerSpawn.y]));
});

test('ice melting underfoot goes back to the line', () => {
  const bot = arena();
  cross(bot);
  const p = bot.st.player;
  bot.room().waters.push(ice('floe', p.x - 20, p.y - 20));
  engine.meltWater(bot.st, bot.room().waters.at(-1), true); // only fire melts the ice underfoot
  assert.deepStrictEqual(at(bot), [240, 360]);
  assert.ok(bot.st.checkpoint);
});

test('spell ice comes back as water: what stood on it goes in', () => {
  const bot = arena(room => {
    room.waters = [ice('a', 400, 200), ice('b', 480, 200), rect('old', 560, 200, 40, 40, { isFrozen: true })];
    room.crates = [rect('stone', 400, 200)];
  });
  cross(bot);
  fall(bot);
  const room = bot.room();
  assert.strictEqual(room.crates.length, 0);
  assert.deepStrictEqual(plain(room.sunk.map(t => t.id)), ['a']);
  assert.deepStrictEqual(plain(room.waters.map(t => [t.id, t.isFrozen])), [['b', false], ['old', true]]);
  assert.deepStrictEqual(at(bot), [240, 360]);
});

test('a full reset, another room, a restart and a debug jump forget the line', () => {
  const forget = [
    bot => engine.resetCurrentRoom(bot.st, 'Phím R', { full: true }),
    bot => engine.initRoom(bot.st, 1),
    bot => engine.restartGame(bot.st, true),
    bot => engine.debugJumpToRoom(bot.st, 3)
  ];
  for (const leave of forget) {
    const bot = arena();
    cross(bot);
    leave(bot);
    assert.strictEqual(bot.st.checkpoint, null);
    // The line is the fresh room's own again, not the one the arena drew.
    assert.deepStrictEqual(bot.room().checkpoint?.spawn.x, engine.createRooms()[bot.st.currentRoomIndex].checkpoint?.spawn.x);
    assert.deepStrictEqual(at(bot), plain([bot.room().playerSpawn.x, bot.room().playerSpawn.y]));
  }
});

test('losing the last heart starts the segment again', () => {
  const bot = arena(puzzle);
  cross(bot);
  const enemy = bot.room().enemy;
  Object.assign(enemy, { x: bot.st.player.x + 20, y: bot.st.player.y, stunTimer: 0 });
  bot.st.player.hp = 1;
  for (let i = 0; i < 600 && bot.st.stats.resets === 0; i++) frame(bot);
  assert.strictEqual(bot.st.lastResetReason, 'Hết máu');
  assert.strictEqual(bot.st.checkpoint, null);
});

test('R and the reset button ask for a full reset', () => {
  const main = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../web/main.js'), 'utf8');
  assert.strictEqual(main.match(/resetCurrentRoom\(gameState, '[^']+', \{ full: true \}\)/g).length, 2);
});

test('every mark is well formed: line and spawn inside the room, the spawn on open floor', () => {
  const inside = (x, y) => x > 40 && x < 1240 && y > 40 && y < 680;
  const radius = engine.CONFIG.PLAYER_RADIUS;
  engine.createRooms().forEach((room, index) => {
    const line = room.checkpoint;
    if (!line) return;
    assert.ok(line.width > 0 && line.height > 0 && inside(line.x, line.y) && inside(line.x + line.width, line.y + line.height), `line of room index ${index}`);
    const { x, y } = line.spawn;
    assert.ok(inside(x, y), `spawn of room index ${index}`);
    for (const solid of [...room.walls, ...room.waters, ...room.gates, ...room.crates, ...room.woods]) {
      assert.ok(!engine.circleIntersectsRect(x, y, radius, solid.x, solid.y, solid.width, solid.height), `room index ${index}: spawn on ${solid.id}`);
    }
  });
});

test('a mirror standing where the player comes back goes to their hand', () => {
  const bot = arena((room, st) => { Object.assign(st.mirror, { owned: true, held: false, x: 240, y: 360 }); });
  cross(bot);
  fall(bot);
  assert.deepStrictEqual(plain(at(bot)), [240, 360]);
  assert.deepStrictEqual(plain([bot.st.mirror.held, bot.st.mirror.x, bot.st.mirror.y]), [true, null, null]);
});

test('a return to the line says so on screen', () => {
  const bot = arena();
  cross(bot);
  fall(bot);
  assert.ok(bot.st.floatingTexts.some(t => t.text === 'TRỞ VỀ MỐC'));
});
