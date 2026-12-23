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

test('room 8: Area lights all three from the pool, Beam from nowhere', () => {
  const reach = lampReach(engine, opened(), { gateId, forms: ['area'] });
  assert.equal(reach.area.count, 3);
  const { x, y } = reach.area.witness;
  assert.equal(dry([x, y]), false, `${x},${y}`);
  assert.equal(lampReach(engine, opened(), { gateId, forms: ['beam'], need: 3 }).beam.count, 2);
});

// lampReach takes it that a bolt lights one lamp at most, so here bolts are really fired: at each
// lamp's centre from a grid of the floor, flown until they stop.
test('room 8: a bolt lights one lamp and no more', () => {
  const st = opened();
  const lamps = st.rooms[ROOM].lamps.filter(l => l.linkedGateId === gateId);
  const points = walkablePixels(engine, st).filter(([x, y]) => x % 40 === 0 && y % 40 === 0);
  let castId = 0;
  let most = 0;
  for (const [x, y] of points) {
    for (const lamp of lamps) {
      const dx = lamp.x + lamp.width / 2 - x;
      const dy = lamp.y + lamp.height / 2 - y;
      const d = Math.hypot(dx, dy);
      for (const l of lamps) Object.assign(l, { isLit: false, flare: 0, litBy: 0 });
      st.projectiles = [];
      engine.fireSpell(st, { castId: ++castId, form: 'projectile', effect: 'fire', ox: x, oy: y, dirX: dx / d, dirY: dy / d, direct: false });
      while (engine.advanceProjectile(st, st.projectiles[0], 1 / 60));
      most = Math.max(most, lamps.filter(l => l.litBy === castId).length);
    }
  }
  assert.ok(castId > 500, `${castId} bolts`);
  assert.equal(most, 1);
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
