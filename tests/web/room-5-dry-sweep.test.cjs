// Room 5 without the mirror, from every pixel of floor: the door and the stone must be out of
// reach of every form. The sweeps of the whole room's other questions are in room-5-sweep.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, directHits } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 4;
const room = st => st.rooms[ROOM];
const { crates: [STONE], woods: [DOOR] } = engine.createRooms()[ROOM];
// All the water is frozen: that gives the most floor to stand on, and changes no shot from dry
// floor (beams and areas pass over water, and ice stops a fire bolt as water does; a push bolt
// flies over ice and not over water). So this covers the liquid canal and pool too.
const hold = nudged => st => {
  Object.assign(st.mirror, { owned: true, held: true });
  for (const w of room(st).waters) w.isFrozen = true;
  if (nudged) room(st).crates[0].x = 714;
};

test('room 5: no pixel of floor burns the door without the mirror', () => {
  const success = st => room(st).woods[0].destroyed;
  assert.deepEqual(directHits(engine, ROOM, { effect: 'fire', targets: [DOOR], success, setup: hold(false) }), []);
});

for (const [name, nudged] of [['', false], [', the stone nudged', true]]) {
  test(`room 5${name}: no pixel of floor pushes the stone west without the mirror`, () => {
    const success = st => !room(st).crates.length || room(st).crates[0].x < STONE.x;
    const targets = [nudged ? { ...STONE, x: 714 } : STONE];
    assert.deepEqual(directHits(engine, ROOM, { effect: 'push', targets, success, setup: hold(nudged) }), []);
  });
}

// The search can find the leak it is meant to rule out: the nub as it once was.
test('room 5: with the short nub under the pool, the search finds the door from dry floor', () => {
  const setup = st => {
    hold(false)(st);
    Object.assign(room(st).walls.find(w => w.id === 'w4_fire_nub'), { y: 508, height: 12 });
  };
  const success = st => room(st).woods[0].destroyed;
  const found = directHits(engine, ROOM, { effect: 'fire', targets: [DOOR], success, setup, forms: ['area'] });
  assert.ok(found.length > 0);
});
