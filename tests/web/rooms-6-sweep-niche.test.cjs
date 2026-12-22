// Room 6 with the mirror left in the niche: no shot from there may defeat, freeze or push the
// shield guard. It only counts once the fence is burnt and the inner gate is open.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, reachablePoints } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 5;
const NICHE = { x: 600, y: 360 };
const CENTRE = { x: 620, y: 380 };
const FACINGS = ['/', '\\'];
const ALL = ['beam', 'projectile', 'area'].flatMap(form => ['fire', 'ice', 'push'].map(effect => `${form}-${effect}`));

// One state, put back to the same moment before every cast.
const st = engine.createGameState(ROOM);
const room = st.rooms[ROOM];
const guard = room.enemy;
const spawn = { ...guard };
room.woods[0].destroyed = true;
room.gates[1].isOpen = true;
Object.assign(st.mirror, { owned: true, held: false, ...NICHE });

function reset(spell, facing, px, py, gx, gy) {
  Object.assign(guard, spawn, { x: gx, y: gy, facing: undefined });
  const [form, effect] = spell.split('-');
  st.spellSlots[0] = { version: 2, form, effect, modifier: null };
  st.slotCooldowns[0].left = 0;
  st.projectiles = [];
  st.activeBeams = [];
  st.activeAreas = [];
  st.floatingTexts = [];
  st.castHits = {};
  st.mirror.facing = facing;
  st.player.x = px;
  st.player.y = py;
}

// A cheap first look, so only shots whose line crosses the niche cell are traced.
function crossesNiche(x, y, dx, dy) {
  const tx = [(NICHE.x - x) / dx, (NICHE.x + 40 - x) / dx].sort((a, b) => a - b);
  const ty = [(NICHE.y - y) / dy, (NICHE.y + 40 - y) / dy].sort((a, b) => a - b);
  return Math.max(tx[0], ty[0], 0) <= Math.min(tx[1], ty[1]) + 1e-6;
}

// The ways a shot can leave the mirror: every spot by 10 px and, before the west slit, by 1 px,
// every degree.
function directionsOut(facing) {
  reset('beam-fire', facing, 140, 380, spawn.x, spawn.y);
  const walls = engine.getShotBlockers(st);
  const mirror = engine.getMirrorCell(st);
  const points = reachablePoints(engine, st, 10);
  const solids = engine.getSolidObstacles(st, true, false);
  for (let x = 440; x <= 590; x += 2) {
    for (let y = 340; y <= 420; y += 2) {
      if (!solids.some(o => engine.circleIntersectsRect(x, y, st.player.radius, o.x, o.y, o.width, o.height))) points.push([x, y]);
    }
  }
  const range = engine.CONFIG.PROJECTILE_RANGE;
  const out = new Set();
  for (const [x, y] of points) {
    for (let angle = 0; angle < 360; angle++) {
      const rad = angle * Math.PI / 180;
      if (!crossesNiche(x, y, Math.cos(rad), Math.sin(rad))) continue;
      const path = engine.tracePath(x, y, Math.cos(rad), Math.sin(rad), range, walls, mirror);
      if (path.length > 1) out.add(`${path[1].dirX},${path[1].dirY}`);
    }
  }
  return [...out].map(d => d.split(',').map(Number));
}

const DIRECTIONS = FACINGS.map(directionsOut);

// Whether any segment leaving the mirror can touch a guard standing here, shielded or not.
function touchable(gx, gy) {
  return ['beam', 'projectile'].some(form => DIRECTIONS.flat().some(([dirX, dirY]) => {
    reset(`${form}-ice`, '/', 140, 380, gx, gy);
    // The segment already left the mirror: taking it away stops it bending a second time.
    st.mirror.held = true;
    engine.fireSpell(st, { castId: 1, form, effect: 'ice', ox: CENTRE.x, oy: CENTRE.y, dirX, dirY, direct: false });
    if (st.projectiles.length) engine.advanceProjectile(st, st.projectiles[0], 2);
    st.mirror.held = false;
    return st.castHits[1].has(guard.id);
  }));
}

// Every spot the guard's 32 px box can walk to from its pen, on a 4 px grid.
function guardPositions() {
  const solids = engine.getSolidObstacles(st, true, true).filter(o => !(o.x === NICHE.x && o.y === NICHE.y && o.facing));
  const r = spawn.radius;
  const free = (x, y) => !solids.some(o => engine.checkAABB({ x: x - r, y: y - r, width: r * 2, height: r * 2 }, o));
  const start = [Math.round(spawn.x / 4) * 4, Math.round(spawn.y / 4) * 4];
  assert.ok(free(...start));
  const seen = new Set([start.join()]);
  const points = [start];
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) {
      const key = `${x + dx},${y + dy}`;
      if (seen.has(key) || !free(x + dx, y + dy)) continue;
      seen.add(key);
      points.push([x + dx, y + dy]);
    }
  }
  return points;
}

// Every spot and angle from which a shot reaches the mirror: a 10 px grid, every 2 degrees.
function firingShots(facing) {
  st.mirror.facing = facing;
  const walls = engine.getShotBlockers(st);
  const mirror = engine.getMirrorCell(st);
  const shots = [];
  for (const [x, y] of reachablePoints(engine, st, 10)) {
    for (let angle = 0; angle < 360; angle += 2) {
      const rad = angle * Math.PI / 180;
      if (!crossesNiche(x, y, Math.cos(rad), Math.sin(rad))) continue;
      const path = engine.tracePath(x, y, Math.cos(rad), Math.sin(rad), engine.CONFIG.PROJECTILE_RANGE, walls, mirror);
      if (path.length > 1) {
        shots.push({ x, y, angle });
        break; // the shield only looks at where the player stands
      }
    }
  }
  return shots;
}

function castsThatAffectTheGuard(positions) {
  const found = [];
  for (const facing of FACINGS) {
    reset('beam-fire', facing, 140, 380, spawn.x, spawn.y);
    const shots = firingShots(facing);
    assert.ok(shots.length > 50, `firing positions seen for ${facing}`);
    for (const spell of ALL) {
      for (const [gx, gy] of positions) {
        for (const { x, y, angle } of shots) {
          if (Math.hypot(gx - x, gy - y) < 30) continue; // the two would be touching
          reset(spell, facing, x, y, gx, gy);
          const rad = angle * Math.PI / 180;
          assert.ok(engine.castSpell(st, 0, x + Math.cos(rad) * 100, y + Math.sin(rad) * 100));
          if (st.projectiles.length) engine.advanceProjectile(st, st.projectiles[0], 2);
          if (guard.isDead || guard.isFrozen || guard.x !== gx || guard.y !== gy) {
            found.push({ spell, facing, from: [x, y, angle], guard: [gx, gy] });
            if (found.length === 5) return found; // enough to show the hole
            break; // one shot is enough for this spot
          }
        }
      }
    }
  }
  return found;
}

test('room 6: a shot through the niche only ever leaves it up the shaft or into its floor', () => {
  assert.deepEqual(DIRECTIONS, [[[0, -1]], [[0, 1]]]);
});

test('the niche sweep sees a guard that stands above the niche', () => {
  reset('beam-fire', '/', 520, 380, 620, 200);
  assert.ok(touchable(620, 390) || touchable(620, 300) || touchable(620, 200));
});

test('room 6: no shot through the niche reaches the guard, wherever it stands', () => {
  const positions = guardPositions();
  assert.ok(positions.length > 20000, 'pen, passage and the floor outside');
  assert.ok(positions.some(([x, y]) => y < 256) && positions.some(([x]) => x > 764) && positions.some(([x]) => x < 100));
  const reachable = positions.filter(([x, y]) => touchable(x, y));
  // Real casts wherever a bent shot can get to: none of them may do anything.
  const thinned = reachable.filter(([x, y]) => x % 8 === 0 && y % 8 === 0);
  const found = thinned.length ? castsThatAffectTheGuard(thinned) : [];
  assert.deepEqual(found, []);
  assert.equal(reachable.length, 0, `a segment from the mirror touches the guard at ${reachable.slice(0, 5).join(' ')}`);
});
