// Room 7, Beam and Area push: nothing wins without the delay, and nothing leaves a stone where it
// cannot be used; then the walks no sweep covers. Every second floor pixel.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, directHits, walkablePixels, makeBot } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 6;
const data = engine.createRooms()[ROOM];
const [plate, stonePlate] = data.plates;
const room = st => st.rooms[ROOM];
const crate = (st, id) => room(st).crates.find(c => c.id === id);
const moved = was => st => crate(st, was.id).x !== was.x || crate(st, was.id).y !== was.y;
const forceGate = st => Object.assign(room(st).gates[0], { requires: [], isOpen: true });
const [wedged, stone] = data.crates;
const freeze = st => { for (const w of room(st).waters) Object.assign(w, { isFrozen: true, thawLeft: 1e9 }); };
// The player's circle reaches the plate.
const onPlate = (x, y) => Math.hypot(Math.max(plate.x - x, x - plate.x - plate.width, 0),
  Math.max(plate.y - y, y - plate.y - plate.height, 0)) < 14;
const everySecond = (x, y) => x % 2 === 0 && y % 2 === 0;
const forms = ['area', 'beam'];

// The gate shuts the moment its plate is left, so an immediate Beam or Area push counts only if it
// is cast from the plate itself.
test('room 7: from the plate, no immediate push moves a stone', () => {
  assert.deepEqual(directHits(engine, ROOM, {
    effect: 'push', targets: [wedged, stone], setup: forceGate, where: onPlate, forms,
    success: st => moved(wedged)(st) || moved(stone)(st)
  }), []);
});

test('room 7: a delayed Beam or Area push does move the stone', () => {
  const found = directHits(engine, ROOM, { effect: 'push-delay', targets: [stone], setup: forceGate, forms, success: moved(stone) });
  assert.ok(found.some(f => f.spell.startsWith('beam')) && found.some(f => f.spell.startsWith('area')));
});

test('room 7: the held stone never moves, and the other never leaves its plate again', () => {
  assert.deepEqual(directHits(engine, ROOM, { effect: 'push-delay', targets: [wedged], setup: forceGate, forms, where: everySecond, success: moved(wedged) }), []);
  const done = { ...stone, x: 632 };
  const settle = st => { forceGate(st); crate(st, stone.id).x = done.x; };
  assert.deepEqual(directHits(engine, ROOM, {
    effect: 'push-delay', targets: [wedged, done], setup: settle, forms, where: everySecond,
    success: st => moved(wedged)(st) || moved(done)(st)
  }), []);
});

test('room 7: no one walks onto the stone plate or past the partition while the door stands', () => {
  const bot = makeBot(engine, ROOM);
  forceGate(bot.st);
  freeze(bot.st);
  for (const [x, y] of walkablePixels(engine, bot.st)) {
    assert.ok(x < 920, `${x},${y}`);
    assert.ok(!(x > stonePlate.x - 14 && x < stonePlate.x + 54 && y > stonePlate.y - 14 && y < stonePlate.y + 54), `${x},${y}`);
  }
});
