// Room 7, fire on ice (open water: room-7-sweep.test.cjs): nothing but delayed Beam or Area fire burns the door. The whole floor to the pixel
// (every second one for bolts), with the water frozen.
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
const freeze = st => { for (const w of room(st).waters) Object.assign(w, { isFrozen: true, thawLeft: 1e9 }); };

test('room 7, ice: no immediate fire burns the door from anywhere and leaves its caster standing', () => {
  assert.deepEqual(directHits(engine, ROOM, { effect: 'fire', targets: halves, success: burnt, setup: freeze }), []);
});

// Probed as 'fire-delay', which ice does not stop: every bolt that could touch the door is cast.
test('room 7, ice: no delayed bolt burns the door', () => {
  assert.deepEqual(directHits(engine, ROOM, { effect: 'fire-delay', targets: halves, success: burnt, setup: freeze, forms: ['projectile'] }), []);
});

test('room 7: delayed Beam and Area fire do burn it from the ice, so the sweeps can see the door', () => {
  const found = directHits(engine, ROOM, { effect: 'fire-delay', targets: halves, success: burnt, setup: freeze, forms: ['beam', 'area'] });
  assert.ok(found.some(f => f.spell.startsWith('beam')) && found.some(f => f.spell.startsWith('area')));
});

