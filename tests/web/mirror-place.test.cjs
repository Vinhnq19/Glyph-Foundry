// Carrying, placing, picking up and rotating the bronze mirror.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

// The player stands in the middle of cell (400, 360); EAST is the next cell to the right.
const START = [420, 380];
const EAST = { x: 440, y: 360 };
const AIM_EAST = [600, 380];
const rect = (x, y, width = 40, height = 40, extra = {}) => ({ id: `t_${x}_${y}`, x, y, width, height, ...extra });
const guard = (x, y) => ({ id: 't_guard', x, y, radius: 16, hp: 3, maxHp: 3, isFrozen: true, freezeTimer: 99, isDead: false });

// Room index 0 emptied into an open floor, with the mirror already in hand.
function setup({ owned = true } = {}) {
  const engine = loadEngine();
  const bot = makeBot(engine, 0);
  const st = bot.st;
  const room = bot.room();
  Object.assign(room, { walls: [], crates: [], woods: [], waters: [], plates: [], gates: [], spikes: [], dummy: null, enemy: null, exit: null });
  Object.assign(st.mirror, { owned, held: owned });
  [st.player.x, st.player.y] = START;
  return {
    engine, bot, st, room,
    use: (aim = AIM_EAST) => engine.useMirror(st, ...aim),
    cell: (aim = AIM_EAST) => plain(engine.getPlacementCell(st, ...aim)),
    where: () => [st.mirror.held, st.mirror.x, st.mirror.y]
  };
}

test('a new game has no mirror and F and Q do nothing', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  assert.deepStrictEqual(plain(st.mirror), { owned: false, held: false, x: null, y: null, facing: '/', identified: false });
  assert.equal(engine.useMirror(st, 900, 360), false);
  assert.equal(engine.rotateMirror(st), false);
  assert.equal(st.mirror.facing, '/');
});

test('the aim picks one of the eight neighbouring cells', () => {
  const { cell } = setup();
  const offsets = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (const [dx, dy] of offsets) {
    // Slightly off the exact direction: still inside the same 45 degree sector.
    const aim = [START[0] + dx * 100 + 8, START[1] + dy * 100 + 8];
    assert.deepStrictEqual(cell(aim), { x: 400 + dx * 40, y: 360 + dy * 40, valid: true }, `${dx},${dy}`);
  }
});

test('place then pick up, whatever the aim', () => {
  const { use, where, st } = setup();
  assert.equal(use(), true);
  assert.deepStrictEqual(where(), [false, EAST.x, EAST.y]);
  assert.equal(use([0, 380]), true);
  assert.deepStrictEqual(where(), [true, null, null]);
  assert.equal(st.mirror.owned, true);
});

test('a mirror two cells away cannot be picked up', () => {
  const { use, where, st } = setup();
  use();
  st.player.x -= 40;
  assert.equal(use(), false);
  assert.deepStrictEqual(where(), [false, EAST.x, EAST.y]);
});

const forbidden = {
  wall: room => room.walls.push(rect(470, 360, 24, 40)),
  'closed gate': room => room.gates.push(rect(460, 340, 24, 80, { isOpen: false })),
  'open gate frame': room => room.gates.push(rect(460, 340, 24, 80, { isOpen: true })),
  water: room => room.waters.push(rect(460, 380, 40, 40, { isFrozen: false })),
  ice: room => room.waters.push(rect(460, 380, 40, 40, { isFrozen: true })),
  plate: room => room.plates.push(rect(440, 360, 40, 40, { linkedGateId: 'none' })),
  spikes: room => room.spikes.push(rect(440, 360)),
  wood: room => room.woods.push(rect(440, 360, 44, 50, { destroyed: false })),
  crate: room => room.crates.push(rect(470, 390)),
  exit: room => { room.exit = rect(470, 340, 36, 80); },
  enemy: room => { room.enemy = guard(490, 380); },
  dummy: room => { room.dummy = { id: 't_dummy', x: 460, y: 410, radius: 18 }; }
};

for (const [name, add] of Object.entries(forbidden)) {
  test(`placing is refused on ${name}`, () => {
    const { room, use, cell, where } = setup();
    add(room);
    assert.equal(cell().valid, false);
    assert.equal(use(), false);
    assert.deepStrictEqual(where(), [true, null, null]);
  });
}

test('burnt wood and a dead enemy leave the floor free', () => {
  const { room, cell } = setup();
  room.woods.push(rect(440, 360, 40, 40, { destroyed: true }));
  room.enemy = { ...guard(460, 380), isDead: true };
  assert.equal(cell().valid, true);
});

test('placing is refused when the cell overlaps the player', () => {
  const { st, use, cell, where } = setup();
  st.player.x = 430; // circle reaches 444, inside the east cell
  assert.equal(cell().valid, false);
  assert.equal(use(), false);
  assert.deepStrictEqual(where(), [true, null, null]);
});

test('placing is refused outside the outer walls', () => {
  const { st, cell } = setup();
  st.player.x = 1202; // against the east wall; the next column lies behind it
  assert.equal(cell([1270, 380]).valid, false);
  st.player.x = 78;
  assert.equal(cell([0, 380]).valid, false);
});

test('a mirror goes into a niche with a 24 px opening', () => {
  const { room, st, use, where } = setup();
  // Niche around the cell (400, 360), open to the west through a 24 px gap.
  room.walls.push(rect(376, 336, 88, 24), rect(376, 400, 88, 24), rect(440, 360, 24, 40),
    rect(376, 360, 24, 8), rect(376, 392, 24, 8));
  st.player.x = 361;
  assert.equal(use(), true);
  assert.deepStrictEqual(where(), [false, 400, 360]);
});

test('a placed mirror blocks the player', () => {
  const { bot, use } = setup();
  use();
  assert.equal(bot.go([600, 380]), false);
  assert.ok(bot.st.player.x <= EAST.x - 14);
});

test('a placed mirror blocks a pushed crate', () => {
  const { bot, room, st, use } = setup();
  use();
  room.crates.push(rect(484, 360));
  st.player.x = 560;
  assert.equal(st.mirror.x, EAST.x);
  bot.st.spellSlots[0] = { version: 1, form: 'beam', effect: 'push' };
  bot.cast(0, 400, 380);
  assert.ok(room.crates[0].x >= EAST.x + 40 && room.crates[0].x < 484);
});

test('a placed mirror blocks a walking and a pushed enemy', () => {
  const { engine, bot, room, st, use } = setup();
  use();
  room.enemy = { ...guard(520, 380), isFrozen: false };
  bot.wait(1);
  assert.ok(room.enemy.x >= EAST.x + 40 + 16);
  st.castHits[99] = new (engine.run('Set'))();
  engine.applySpellEffect(st, 99, 'push', 'enemy', room.enemy, -1, 0);
  assert.ok(room.enemy.x >= EAST.x + 40 + 16);
});

test('the mirror does not block beams or Area', () => {
  for (const form of ['beam', 'area']) {
    const { bot, room, st, use } = setup();
    use();
    room.woods.push(rect(500, 360, 40, 40, { destroyed: false }));
    st.spellSlots[0] = { version: 1, form, effect: 'fire' };
    bot.cast(0, ...AIM_EAST);
    assert.equal(room.woods[0].destroyed, true, form);
  }
});

test('rotating works in hand and next to the mirror, not from afar', () => {
  const { engine, st, use } = setup();
  assert.equal(engine.rotateMirror(st), true);
  assert.equal(st.mirror.facing, '\\');
  use();
  assert.equal(engine.rotateMirror(st), true);
  assert.equal(st.mirror.facing, '/');
  st.player.x -= 40;
  assert.equal(engine.rotateMirror(st), false);
  assert.equal(st.mirror.facing, '/');
});

test('F and Q are ignored while the crafting panel is open', () => {
  const { engine, st, use } = setup();
  st.isCraftingOpen = true;
  assert.equal(use(), false);
  assert.equal(engine.rotateMirror(st), false);
});

test('a reset returns the mirror to hand with the facing it had on entry', () => {
  const { engine, st, use, where } = setup();
  engine.rotateMirror(st);
  use();
  engine.resetCurrentRoom(st);
  assert.deepStrictEqual(where(), [true, null, null]);
  assert.equal(st.mirror.facing, '/');
});

test('walking into the next room returns the mirror to hand and keeps its facing', () => {
  const { engine, bot, room, st, use, where } = setup();
  engine.rotateMirror(st);
  use();
  room.exit = { id: 't_exit', x: 280, y: 340, width: 36, height: 80, targetRoom: 1 };
  bot.go([300, 380]);
  assert.equal(st.currentRoomIndex, 1);
  assert.deepStrictEqual(where(), [true, null, null]);
  engine.resetCurrentRoom(st);
  assert.equal(st.mirror.facing, '\\');
});

test('a rack room keeps the mirror until the next room', () => {
  const { engine, st, where } = setup();
  engine.run('const base = createRooms; createRooms = () => base().map((r, i) => (i === 1 ? { ...r, hasRack: true } : r));');
  engine.initRoom(st, 1);
  assert.deepStrictEqual(where(), [false, null, null]);
  assert.equal(st.mirror.owned, true);
  assert.equal(engine.useMirror(st, 900, 360), false);
  assert.equal(engine.rotateMirror(st), false);
  engine.initRoom(st, 2);
  assert.deepStrictEqual(where(), [true, null, null]);
});

test('the pedestal mirror is solid, is taken from next to it and stays taken', () => {
  const { engine, bot, room, st, use, where } = setup({ owned: false });
  const pedestal = { ...EAST, facing: '\\' };
  room.mirrorPedestal = pedestal;
  assert.equal(engine.rotateMirror(st), false);
  assert.equal(bot.go([600, 380]), false);
  assert.ok(st.player.x <= EAST.x - 14);

  st.player.x = 340;
  assert.equal(use(), false);
  st.player.x = START[0];
  assert.equal(use([0, 0]), true);
  assert.deepStrictEqual(where(), [true, null, null]);
  assert.equal(st.mirror.owned, true);
  assert.equal(st.mirror.facing, '\\');

  engine.resetCurrentRoom(st);
  assert.deepStrictEqual(where(), [true, null, null]);
  assert.equal(st.mirror.facing, '\\');
  // The fresh room has its pedestal again, but it is empty.
  const fresh = bot.room();
  fresh.mirrorPedestal = pedestal;
  assert.equal(engine.getMirrorCell(st), null);
});

test('the tool gate condition means owned, not held', () => {
  const { engine, bot, room, use } = setup();
  room.gates.push(rect(800, 340, 24, 80, { isOpen: false, requires: ['tool'] }));
  use();
  bot.wait(1 / 60);
  assert.equal(room.gates[0].isOpen, true);
});

test('only a full restart loses the mirror', () => {
  const { engine, st, use } = setup();
  use();
  engine.restartGame(st, true);
  assert.deepStrictEqual([st.mirror.owned, st.mirror.held, st.mirror.x], [true, true, null]);
  engine.restartGame(st, false);
  assert.deepStrictEqual([st.mirror.owned, st.mirror.held], [false, false]);
});
