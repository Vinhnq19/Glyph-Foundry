// Room 7, fire: nothing but delayed Beam or Area fire burns the door. The whole floor to the pixel
// (every second one for bolts), with the water open; room-7-ice-sweep.test.cjs has it frozen.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, directHits } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 6;
const data = engine.createRooms()[ROOM];
const [door] = data.woods;
// Each half of the tall door is looked for on its own, so that sight of its middle is not all.
const halves = [door.y, door.y + door.height / 2].map(y => ({ ...door, y, height: door.height / 2 }));

const room = st => st.rooms[ROOM];
const burnt = st => room(st).woods[0].destroyed;

test('room 7, open water: no immediate fire burns the door from anywhere and leaves its caster standing', () => {
  assert.deepEqual(directHits(engine, ROOM, { effect: 'fire', targets: halves, success: burnt, setup: () => {} }), []);
});

// Probed as 'fire-delay', which ice does not stop: every bolt that could touch the door is cast.
test('room 7, open water: no delayed bolt burns the door', () => {
  assert.deepEqual(directHits(engine, ROOM, { effect: 'fire-delay', targets: halves, success: burnt, setup: () => {}, forms: ['projectile'] }), []);
});
