// Room 6, the slow searches: the room cannot be won without the mirror, nor with projectile
// spells alone. They sample grids: evidence, not proof. Nothing here covers the delayed spell,
// which the player does not have on the first visit.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, directHits, maxFrozenTiles } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 5;

// No spell cast without the mirror gets past the shield of a guard that is not frozen, at the
// plate, in the way in, half way along the gallery or where it starts. Fire may still melt the
// ice under it: that drowns it, which loses the only weight and opens nothing.
const hold = st => Object.assign(st.mirror, { owned: true, held: true, x: null, y: null });
for (const [x, y] of [[376, 380], [380, 412], [540, 380], [656, 380]]) {
  for (const effect of ['fire', 'ice', 'push']) {
    test(`room 6 without the mirror: no ${effect} freezes or moves the guard at ${x},${y}`, () => {
      const box = { x: x - 16, y: y - 16, width: 32, height: 32 };
      const setup = st => {
        hold(st);
        for (const water of st.rooms[ROOM].waters) water.isFrozen = true;
        Object.assign(st.rooms[ROOM].enemy, { x, y });
      };
      const success = st => {
        const e = st.rooms[ROOM].enemy;
        return e.isFrozen || Math.hypot(e.x - x, e.y - y) > 1;
      };
      assert.deepEqual(directHits(engine, ROOM, { effect, targets: [box], success, setup }), []);
    });
  }
}

// The guard has to cross six tiles of water, and projectiles cannot hold six at once, mirror or
// no mirror: a bolt freezes the first open water it meets, and only comes from the west.
test('room 6: projectile ice never holds the whole gallery frozen', () => {
  assert.equal(engine.createRooms()[ROOM].waters.filter(w => w.y === 360 && w.x < 640).length, 6);
  const most = maxFrozenTiles(engine, { tiles: 6 });
  assert.ok(most >= 2 && most < 6, `${most} tiles`);
});
