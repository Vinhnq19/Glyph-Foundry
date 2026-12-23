// Room 7, bolts: the gate held open, from anywhere, no push bolt moves a stone, before or after the
// other one reaches its plate. A bolt flies the same from the same spot, delayed or not.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, directHits } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 6;
const data = engine.createRooms()[ROOM];
const room = st => st.rooms[ROOM];
const crate = (st, id) => room(st).crates.find(c => c.id === id);
const moved = was => st => crate(st, was.id).x !== was.x || crate(st, was.id).y !== was.y;
const forceGate = st => Object.assign(room(st).gates[0], { requires: [], isOpen: true });
const [wedged, stone] = data.crates;

// A bolt takes time, in which its caster could reach the plate: so here the gate is held open for
// it, from anywhere, and it still stops at the held stone.
test('room 7, once the far stone is on its plate: no bolt moves a stone, gate open', () => {
  const far = { ...stone, x: 632 };
  const setup = st => { forceGate(st); crate(st, stone.id).x = far.x; };
  assert.deepEqual(directHits(engine, ROOM, {
    effect: 'push-delay', targets: [wedged, far], setup, forms: ['projectile'],
    success: st => moved(wedged)(st) || moved(far)(st)
  }), []);
});
