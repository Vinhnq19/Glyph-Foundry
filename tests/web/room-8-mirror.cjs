// The mirror sweep of room 8, one facing to a file so that the two run side by side.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, lampReach } = require('./harness.cjs');

module.exports = facing => {
  const engine = loadEngine();
  test(`room 8 with the mirror ${facing} in any cell: no Beam lights all three`, () => {
    const st = engine.createGameState(7);
    const room = st.rooms[7];
    for (const gate of room.gates) Object.assign(gate, { requires: [], isOpen: true });
    Object.assign(room, { waters: [], crates: [] });
    Object.assign(st.mirror, { owned: true, held: true });
    const options = { gateId: 'gate_r8_exit', forms: ['beam'], mirror: true, facings: [facing], step: 3 };
    assert.equal(lampReach(engine, st, { ...options, need: 3 }).beam.count, 2); // none lights three
    // Bent casts that light two are there to be found, so the sweep does look.
    assert.ok(lampReach(engine, st, { ...options, need: 2 }).beam.witness.mirror);
  });
};
