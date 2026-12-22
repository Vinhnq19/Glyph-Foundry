// Room 6 again: the slits looked at closely, the stone moved first, and the mirror used only
// where the player can walk or reach from open floor.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, reachablePoints, sweepShots } = require('./harness.cjs');

const engine = loadEngine();
const holdMirror = st => { st.mirror.owned = st.mirror.held = true; };
const burnt = st => st.rooms[5].woods[0].destroyed || st.rooms[5].enemy.isDead;
const FIRE = ['beam-fire', 'projectile-fire', 'area-fire'];

test('room 6 without the mirror: a 2 px grid in front of the west slit finds nothing', () => {
  const points = [];
  for (let x = 450; x <= 574; x += 2) for (let y = 368; y <= 392; y += 2) points.push([x, y]);
  assert.deepEqual(sweepShots(engine, 5, { spells: ['beam-fire', 'projectile-fire'], setup: holdMirror, success: burnt, points }), []);
});

// The stone only ever stops projectiles; these are the places it can be pushed to in its channel.
for (const stoneX of [224, 420]) {
  test(`room 6 without the mirror, stone first pushed to x=${stoneX}: nothing reaches the fence`, () => {
    const setup = st => {
      holdMirror(st);
      st.rooms[5].crates[0].x = stoneX;
    };
    assert.deepEqual(sweepShots(engine, 5, { spells: FIRE, setup, success: burnt }), []);
  });
}

// A mirror can only matter through the segment that leaves it, from its centre along an axis.
// So fire that segment from every cell the mirror can be put on.
test('room 6: the niche is the only mirror cell that reaches the fence', () => {
  const bot = makeBot(engine, 5);
  holdMirror(bot.st);
  const st = bot.st;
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
  assert.ok(cells.length > 200);

  const solving = cells.filter(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dirX, dirY]) =>
    ['beam', 'projectile'].some(form => {
      const fresh = makeBot(engine, 5).st;
      engine.fireSpell(fresh, { castId: 1, form, effect: 'fire', ox: x + 20, oy: y + 20, dirX, dirY, direct: false });
      if (fresh.projectiles.length) engine.advanceProjectile(fresh, fresh.projectiles[0], 2);
      return burnt(fresh);
    })));
  assert.deepEqual(solving, [[600, 360]]);
});
