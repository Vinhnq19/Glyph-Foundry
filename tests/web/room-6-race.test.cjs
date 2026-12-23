// Room 6, the race without the mirror: can the player run for the gate while the guard is still
// on the plate? A coarse grid, to keep the suite quick: evidence, not proof.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 5;

// The race. The guard can only be left where it is by geometry, so: put it anywhere it presses
// the plate, the player anywhere no further east than that, and run for the gate. It is a sample,
// not all of play: no start is further east than the guard and only three fixed paths are run.
// Some of the starts may also be out of reach in play. `iced` first tiles stay frozen for the whole run: with none
// the guard is walled in by the water, with one it has all the room the plate allows (more ice
// only lets it further off the plate).
const bot = makeBot(engine, ROOM);
const st = bot.st;
// Read afresh each time: a reset replaces the room.
const room = () => st.rooms[ROOM];
const [plate] = room().plates;

// How far east the guard can stand with `iced` tiles frozen: its box must not be in open water.
const eastmost = iced => room().waters[0].x + 40 * iced - 16;

function race(guard, player, path, iced) {
  const revision = st.roomRevision;
  const [gate] = room().gates;
  room().waters.forEach((water, i) => Object.assign(water, { isFrozen: i < iced, thawLeft: undefined }));
  Object.assign(room().enemy, { isFrozen: false, freezeTimer: 0, isDead: false }, guard);
  Object.assign(st.player, player, { hp: 5, graceTimer: 9 });
  gate.isOpen = false;
  engine.updateGates(st, room());
  let next = 0;
  for (let frame = 0; frame < 240; frame++) {
    if (engine.circleIntersectsRect(st.player.x, st.player.y, st.player.radius, gate.x, gate.y, gate.width, gate.height)) return true;
    let [dx, dy] = [path[next][0] - st.player.x, path[next][1] - st.player.y];
    let d = Math.hypot(dx, dy);
    if (d < 4 && next < path.length - 1) next++;
    d = d || 1;
    engine.updateGame(st, 1 / 60, { moveX: dx / d, moveY: dy / d, aimX: 0, aimY: 0 });
    st.floatingTexts.length = st.reactionLogs.length = st.events.length = 0;
    // A player who falls in the water loses the run.
    if (st.roomRevision !== revision || !gate.isOpen) return false;
  }
  return false;
}
// Straight at the gate, along the south edge, and between the two.
const paths = ({ x, y }) => [[[650, y], [662, 485]], [[x, 546], [650, 546], [662, 500]], [[x, 470], [500, 470], [662, 490]]];
const standable = (x, y, iced) => !engine.getSolidObstacles(st, false, false)
  .some(o => engine.circleIntersectsRect(x, y, st.player.radius, o.x, o.y, o.width, o.height)) &&
  !room().waters.slice(iced).some(w => engine.circleIntersectsRect(x, y, st.player.radius - 3, w.x, w.y, w.width, w.height));

function races(iced) {
  const won = [];
  let tried = 0;
  for (const x of [376, 380, 384, 394, 404, 415]) {
    for (const y of [376, 384, 400, 415]) {
      if (y > 384 && x > 384) continue; // below the gallery's row the way in is 8 px wide
      if (x > eastmost(iced)) continue;
      assert.ok(engine.checkAABB(plate, engine.getEnemyBox({ x, y, radius: 16 })), 'the guard presses the plate');
      for (let px = 194; px <= x + 8; px += 16) {
        for (let py = 374; py <= 546; py += 16) {
          if (!standable(px, py, iced)) continue;
          tried++;
          const path = paths({ x: px, y: py }).find(p => race({ x, y }, { x: px, y: py }, p, iced));
          if (path) won.push([x, y, px, py]);
        }
      }
    }
  }
  assert.ok(tried > 500, `${tried} states`);
  return won;
}

// A frozen guard does stay: the same run then gets through, so the race can report a win.
test('the race does report a guard that stays on the plate', () => {
  const start = { x: 300, y: 470 };
  assert.equal(race({ x: 380, y: 380 }, start, paths(start)[0], 0), false, 'a walking one does not');
  assert.equal(race({ x: 380, y: 380, isFrozen: true, freezeTimer: 3 }, start, paths(start)[0], 0), true);
});

for (const iced of [0, 1]) {
  test(`room 6 without the mirror, ${iced} tile frozen: no run for the gate beats the guard`, () => {
    assert.deepEqual(races(iced).slice(0, 10), []);
  });
}
