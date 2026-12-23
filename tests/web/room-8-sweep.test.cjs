// Room 8: only Area fire lights the three lamps, and it cannot be cast and stayed with. The room
// is swept at its most open (every gate open, no stone, no water), which takes in every state play
// can reach, since lamps are only hidden by walls and shut gates: whenever a cast goes off (delayed
// ones too), wherever its caster or its mirror were. The mirror is in room-8-sweep-mirror-*.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, walkablePixels, lampReach } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 7;
const gateId = 'gate_r8_exit';
function opened() {
  const st = engine.createGameState(ROOM);
  const room = st.rooms[ROOM];
  for (const gate of room.gates) Object.assign(gate, { requires: [], isOpen: true });
  Object.assign(room, { waters: [], crates: [] });
  return st;
}
const tiles = engine.createRooms()[ROOM].waters;
// How far into a tile the player's circle must reach to go under: liquid water takes radius - 3,
// thawing ice radius - 2. A spot is dry if it stays clear of the wider of the two.
const dry = ([x, y]) => !tiles.some(t => engine.circleIntersectsRect(x, y, 14 - 3, t.x, t.y, t.width, t.height));

test('room 8: Area lights all three from the pool, Beam and Projectile from nowhere', () => {
  const reach = lampReach(engine, opened(), { gateId, forms: ['area'] });
  assert.equal(reach.area.count, 3);
  const { x, y } = reach.area.witness;
  assert.equal(dry([x, y]), false, `${x},${y}`);
  const rest = lampReach(engine, opened(), { gateId, forms: ['beam', 'projectile'], need: 3 });
  assert.equal(rest.beam.count, 2);
  assert.equal(rest.projectile.count, 2); // a bolt stops at the first lamp, so this is the floor of `need`
});

test('room 8: Beam reaches two lamps, so the sweep does find casts', () => {
  assert.equal(lampReach(engine, opened(), { gateId, forms: ['beam'], step: 8 }).beam.count, 2);
});

test('room 8: no dry pixel lights all three with a wave, so it has to be left there', () => {
  const st = opened();
  const points = walkablePixels(engine, st).filter(dry);
  assert.ok(points.length > 100000);
  assert.equal(lampReach(engine, st, { gateId, forms: ['area'], points }).area.count, 2);
});
