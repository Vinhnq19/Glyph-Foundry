// Room 6, the slow searches: the room cannot be won without the mirror, nor with projectile
// spells alone. They sample grids: evidence, not proof. Nothing here covers the delayed spell,
// which the player does not have on the first visit.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, directHits, maxFrozenTiles, makeBot, walkablePixels } = require('./harness.cjs');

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

// Sóng Băng without Tia Băng and with the mirror never placed: the wave is cast from the gallery
// ice, which then waits under the player.
test('room 6: with every tile frozen there is no floor past the shut gate', () => {
  const bot = makeBot(engine, ROOM, 'area-ice');
  hold(bot.st);
  for (const water of bot.room().waters) water.isFrozen = true;
  assert.deepEqual(walkablePixels(engine, bot.st).filter(([x]) => x >= 690), []);
});

// Real time, from the spawn: freeze from the plate, walk onto the ice to `hx` and cast again, let
// the guard come within `gap`, go back over the plate to `spot`, wait, and run for the gate.
// A sample of 225 runs (3 hx, 3 gaps, 5 spots, 5 waits): evidence, not proof.
function lure(hx, gap, spot, wait, setup = () => {}) {
  const bot = makeBot(engine, ROOM, 'area-ice');
  const { st } = bot;
  hold(st);
  const revision = st.roomRevision;
  const alive = () => st.roomRevision === revision;
  const guard = () => bot.room().enemy;
  bot.go([300, 470], [380, 470], [380, 380]);
  bot.cast(0, 900, 380);
  bot.go([hx, 380]);
  bot.cast(0, 900, 380);
  const iced = bot.room().waters.slice(0, 6).every(w => w.isFrozen);
  for (let i = 0; i < 900 && alive() && Math.hypot(guard().x - st.player.x, guard().y - st.player.y) > gap + 32; i++) bot.wait(1 / 60);
  bot.go([380, 380], [380, 460], spot);
  bot.wait(wait);
  setup(bot);
  const open = alive() && bot.room().gates[0].isOpen;
  if (open) bot.go([420, 500], [720, 485]);
  return { iced, open, out: alive() && st.player.x > 690 };
}

test('room 6: area ice on the gallery, no mirror placed, never gets the player out', () => {
  // The control: a guard that does stay on the plate lets the same run through.
  const stays = bot => Object.assign(bot.room().enemy, { x: 380, y: 380, isFrozen: true, freezeTimer: 5 });
  const control = lure(500, 70, [300, 470], 0, bot => {
    stays(bot);
    engine.updateGates(bot.st, bot.room());
  });
  assert.equal(control.out, true);
  const out = [];
  let iced = 0;
  let open = 0;
  for (const hx of [450, 480, 505]) {
    for (const gap of [24, 70, 160]) {
      for (const spot of [[380, 412], [380, 460], [300, 470], [230, 390], [420, 500]]) {
        for (const wait of [0, 1, 3, 5, 8]) {
          const run = lure(hx, gap, spot, wait);
          iced += run.iced;
          open += run.open;
          if (run.out) out.push({ hx, gap, spot, wait });
        }
      }
    }
  }
  assert.ok(iced > 100 && open > 20, `${iced} iced, ${open} with the gate open`);
  assert.deepEqual(out.slice(0, 5), []);
});
