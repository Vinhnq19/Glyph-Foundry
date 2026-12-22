// Room 8 with the mirror on the floor. A mirror matters only through the segment that leaves it,
// from its cell's centre along an axis, so first find the cells and directions that move the
// stone, then shoot at those cells from everywhere.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, reachablePoints } = require('./harness.cjs');
const { openGate, assertTooFar, roomData, grid } = require('./sweep-78.cjs');

const engine = loadEngine();
const stoneX = roomData(engine, 7).stone.x;
const holdMirror = st => { st.mirror.owned = st.mirror.held = true; };
const place = (x, y, facing) => st => Object.assign(st.mirror, { owned: true, held: false, x, y, facing });

function usableCells() {
  const st = makeBot(engine, 7).st;
  holdMirror(st);
  const points = reachablePoints(engine, st, 10);
  const cells = [];
  for (let x = 40; x < 1240; x += 40) {
    for (let y = 40; y < 680; y += 40) {
      const cell = engine.cellRect(x, y);
      if (!engine.isFloorFree(st, cell)) continue;
      const usable = points.some(([px, py]) => {
        st.player.x = px;
        st.player.y = py;
        return engine.isNextToPlayer(st, cell) && engine.canSeeCell(st, cell);
      });
      if (usable) cells.push([x, y]);
    }
  }
  return cells;
}

// The cells from whose centre a beam or projectile along some axis moves the stone.
const solving = usableCells().filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dirX, dirY]) =>
  ['beam', 'projectile'].some(form => {
    const st = makeBot(engine, 7).st;
    openGate(st);
    engine.fireSpell(st, { castId: 1, form, effect: 'push', ox: x + 20, oy: y + 20, dirX, dirY, direct: false });
    if (st.projectiles.length) engine.advanceProjectile(st, st.projectiles[0], 2);
    return st.rooms[7].crates[0].x !== stoneX;
  })));

test('room 8: only cells of the lane can send a shot to the stone, the one over the slit among them', () => {
  assert.ok(solving.every(([, y]) => y === 120), JSON.stringify(solving));
  assert.ok(solving.some(cell => cell[0] === 600));
});

// Shots aimed at nine spots across the mirror's cell, from each point, with no delay.
function bounced(cell, facing, points) {
  const [cx, cy] = cell;
  const setup = place(cx, cy, facing);
  const found = [];
  for (const form of ['beam', 'projectile']) {
    for (const [x, y] of points) {
      for (let i = 1; i < 10; i++) {
        // Across the cell as seen from the point: its width from above or below, its height from the side.
        const aim = Math.abs(y - cy - 20) >= Math.abs(x - cx - 20) ? [cx + i * 4, cy + 20] : [cx + 20, cy + i * 4];
        const st = makeBot(engine, 7, `${form}-push`).st;
        setup(st);
        openGate(st);
        st.player.x = x;
        st.player.y = y;
        engine.castSpell(st, 0, ...aim);
        if (st.projectiles.length) engine.advanceProjectile(st, st.projectiles[0], 2);
        if (st.rooms[7].crates[0].x !== stoneX) found.push({ x, y, aim, spell: `${form}-push` });
      }
    }
  }
  return found;
}

const points = reachablePoints(engine, engine.createGameState(7));
const near = [...grid(590, 650, 202, 402, 5), ...grid(810, 890, 220, 300, 5)];

for (const facing of ['/', '\\']) {
  test(`room 8 with the mirror ${facing} in any cell but no delay: never in time`, () => {
    let shots = 0;
    for (const cell of solving) {
      const solid = engine.cellRect(...cell);
      const standing = [...points, ...near].filter(([x, y]) =>
        !engine.circleIntersectsRect(x, y, 14, solid.x, solid.y, solid.width, solid.height));
      const found = bounced(cell, facing, standing);
      shots += found.length;
      assertTooFar(engine, 7, found, { setup: place(...cell, facing) });
    }
    // With '\\' the slit turns shots away from the stone, so only straight ones can work.
    if (facing === '/') assert.ok(shots > 100, 'the sweep does find shots');
  });
}
