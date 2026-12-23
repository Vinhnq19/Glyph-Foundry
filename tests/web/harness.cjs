// Loads the game engine (no DOM) in Node, plus a bot that plays it.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');
const UI_SCRIPTS = ['web/render.js', 'web/main.js', 'web/debug-ui.js'];
const DT = 1 / 60;

// Every call gets its own vm context, with one script per file in index.html order. So a
// load-order mistake or a stray Node global fails as it would in the browser, and changes to
// CONFIG do not leak between tests. Returns every top-level function and constant, plus
// run(code) to evaluate inside that context.
function loadEngine() {
  const context = vm.createContext({});
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const names = [];
  for (const [, file] of html.matchAll(/<script\s+src="([^"]+)"/g)) {
    if (UI_SCRIPTS.includes(file)) continue;
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const m of source.matchAll(/^(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) names.push(m[1]);
    vm.runInContext(source, context, { filename: file });
  }
  const engine = vm.runInContext(`({ ${names.join(', ')} })`, context);
  engine.run = code => vm.runInContext(code, context);
  return engine;
}

// Engine objects come from another realm; copy them before assert.deepStrictEqual.
const plain = value => JSON.parse(JSON.stringify(value));

// A spell is "form-effect" or "form-effect-modifier".
function giveSpell(engine, st, slot, spell) {
  const [form, effect, modifier] = spell.split('-');
  const blueprint = { version: 2, form, effect, modifier: modifier || null };
  if (modifier && st.glyphs[modifier]) st.glyphs[modifier].owned = true;
  if (!engine.assignSpellSlot(st, slot, blueprint)) throw new Error(`bad spell: ${spell}`);
}

// Spells fill slots 0, 1, 2 in order.
function makeBot(engine, roomIndex, ...spells) {
  const st = engine.createGameState(roomIndex);
  spells.forEach((spell, slot) => giveSpell(engine, st, slot, spell));

  const step = (moveX = 0, moveY = 0) => {
    engine.updateGame(st, DT, { moveX, moveY, aimX: st.player.x + 99, aimY: st.player.y });
    bot.t += DT;
  };

  const bot = {
    st,
    t: 0,
    room: () => st.rooms[st.currentRoomIndex],
    wait(seconds) {
      for (let i = 0; i < seconds * 60; i++) step();
    },
    // Walks straight to each point. False when stuck; true early if the room changes, resets or is won.
    go(...points) {
      for (const [x, y] of points) {
        const roomIndex = st.currentRoomIndex;
        const revision = st.roomRevision;
        let last = Infinity;
        let stuck = 0;
        for (let i = 0; i < 900; i++) {
          const dx = x - st.player.x;
          const dy = y - st.player.y;
          const d = Math.hypot(dx, dy);
          if (d < 4) break;
          if (st.currentRoomIndex !== roomIndex || st.isCompleted || st.roomRevision !== revision) return true;
          if (d > last - 0.2) {
            if (++stuck > 40) return false;
          } else {
            stuck = 0;
          }
          last = d;
          step(dx / d, dy / d);
        }
      }
      return true;
    },
    cast(slot, x, y) {
      for (let n = 0; n < 200; n++) {
        if (engine.castSpell(st, slot, x, y)) return true;
        step();
      }
      return false;
    }
  };
  return bot;
}

// The most tiles of a straight canal that projectile ice keeps frozen at once. In an emptied
// room 1 the first bolt flies from 440 px west of the canal, the player walks to its edge and
// casts whenever allowed. Tried with one immediate slot, and with a delayed and an immediate one.
function maxFrozenTiles(engine, { tiles }) {
  const canal = 600;
  let most = 0;
  for (const spells of [['projectile-ice'], ['projectile-ice-delay', 'projectile-ice']]) {
    const bot = makeBot(engine, 0, ...spells);
    Object.assign(bot.room(), {
      walls: [], crates: [], woods: [], plates: [], gates: [], spikes: [], dummy: null, enemy: null, exit: null,
      waters: Array.from({ length: tiles }, (_, i) => ({ id: `canal_${i}`, x: canal + i * 40, y: 340, width: 40, height: 40, isFrozen: false }))
    });
    bot.st.player.x = canal - 440;
    for (let frame = 0; frame < 15 * 60; frame++) {
      spells.forEach((_, slot) => engine.castSpell(bot.st, slot, 2000, 360));
      engine.updateGame(bot.st, DT, { moveX: bot.st.player.x < canal - 16 ? 1 : 0, moveY: 0, aimX: 0, aimY: 0 });
      most = Math.max(most, bot.room().waters.filter(w => w.isFrozen).length);
    }
  }
  return most;
}

// Every floor point a player can walk to from where they stand (the spawn, in a fresh room),
// on a grid of `step` px. With `anyStart` the start may be blocked, as when a stone has just
// been pushed onto the player.
function reachablePoints(engine, st, step = 20, anyStart = false) {
  const room = st.rooms[st.currentRoomIndex];
  const radius = st.player.radius;
  const solids = engine.getSolidObstacles(st, true, false);
  // The box test first only saves time: a call into the engine's vm context is slow.
  const touches = (x, y, r, o) => x + r >= o.x && x - r <= o.x + o.width && y + r >= o.y && y - r <= o.y + o.height &&
    engine.circleIntersectsRect(x, y, r, o.x, o.y, o.width, o.height);
  const free = (x, y) =>
    !solids.some(ob => touches(x, y, radius, ob)) &&
    !room.waters.some(w => !w.isFrozen && touches(x, y, radius - 3, w));
  const start = [Math.round(st.player.x / step) * step, Math.round(st.player.y / step) * step];
  if (!anyStart && !free(...start)) throw new Error('sweep: the spawn is not on the grid');
  const seen = new Set([start.join()]);
  const points = [start];
  for (let i = 0; i < points.length; i++) {
    const [x, y] = points[i];
    for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const key = `${x + dx},${y + dy}`;
      if (seen.has(key) || !free(x + dx / 2, y + dy / 2) || !free(x + dx, y + dy)) continue;
      seen.add(key);
      points.push([x + dx, y + dy]);
    }
  }
  return points;
}

// Casts slot 0 from where the player stands, `angle` degrees clockwise from east, and plays the
// shot out at once: a delayed spell fires with the player still there, and a projectile flies to
// its end. With `answerGates`, gates first answer to where the player stands.
function castAndPlayOut(engine, st, angle, answerGates) {
  const rad = angle * Math.PI / 180;
  if (answerGates) engine.updateGates(st, st.rooms[st.currentRoomIndex]);
  if (!engine.castSpell(st, 0, st.player.x + Math.cos(rad) * 100, st.player.y + Math.sin(rad) * 100)) throw new Error('sweep: cast refused');
  // A delayed spell that melts the ice under the cast point drowns nobody: the caster has had
  // CONFIG.DELAY_TIME to step off.
  const pending = st.pending.length > 0;
  const cheats = st.debug;
  if (pending) {
    st.debug = { ...cheats, invulnerable: true };
    engine.updatePending(st, engine.CONFIG.DELAY_TIME);
  }
  if (st.projectiles.length) engine.advanceProjectile(st, st.projectiles[0], 2);
  if (pending) st.debug = cheats;
}

// From every reachable floor point (or the given `points`) and every 5 degrees, casts once in a
// fresh copy of the room and returns the shots after which success(state) holds. Area has no
// direction, so it is cast once per point. A projectile is flown to its end in one sweep, so
// nothing else in the room moves meanwhile. Gates stay as `setup` left them unless `answerGates`,
// so a sweep can force one open. `aim(x, y)` leaves only the angles worth casting from a point.
function sweepShots(engine, roomIndex, { spells, setup = () => {}, success, points, answerGates = false, aim }) {
  const fresh = spell => {
    const bot = makeBot(engine, roomIndex, spell);
    setup(bot.st);
    return bot.st;
  };
  const from = points || reachablePoints(engine, fresh(spells[0]));
  const found = [];
  for (const spell of spells) {
    const step = spell.startsWith('area-') ? 360 : 5;
    for (const [x, y] of from) {
      for (let angle = 0; angle < 360; angle += step) {
        if (aim && !aim(x, y, angle)) continue;
        const st = fresh(spell);
        st.player.x = x;
        st.player.y = y;
        castAndPlayOut(engine, st, angle, answerGates);
        if (success(st)) found.push({ x, y, angle, spell });
      }
    }
  }
  return found;
}

// Every whole pixel a player can walk to from the spawn, as [x, y], by the same test as
// reachablePoints. Plain arithmetic: hundreds of thousands of calls into the engine would be slow.
function walkablePixels(engine, st) {
  const room = st.rooms[st.currentRoomIndex];
  const radius = st.player.radius;
  const boxes = list => list.map(({ x, y, width, height }) => ({ x, y, width, height }));
  const solids = boxes(engine.getSolidObstacles(st, true, false));
  const liquid = boxes(room.waters.filter(w => !w.isFrozen));
  const { CANVAS_WIDTH: columns, CANVAS_HEIGHT: rows } = engine.CONFIG;
  const blocked = new Uint8Array(columns * rows);
  // Marks every pixel whose circle of radius r touches the box.
  const stamp = (o, r) => {
    for (let y = Math.max(0, Math.ceil(o.y - r)); y <= Math.min(rows - 1, Math.floor(o.y + o.height + r)); y++) {
      const dy = Math.max(o.y - y, 0, y - o.y - o.height);
      const dx = Math.sqrt(r * r - dy * dy);
      for (let x = Math.max(0, Math.ceil(o.x - dx)); x <= Math.min(columns - 1, Math.floor(o.x + o.width + dx)); x++) blocked[y * columns + x] = 1;
    }
  };
  solids.forEach(o => stamp(o, radius));
  liquid.forEach(o => stamp(o, radius - 3));
  const start = Math.round(st.player.y) * columns + Math.round(st.player.x);
  if (blocked[start]) throw new Error('sweep: the spawn is blocked');
  const queue = [start];
  blocked[start] = 1; // from here on: blocked or already queued
  for (let i = 0; i < queue.length; i++) {
    for (const next of [queue[i] + 1, queue[i] - 1, queue[i] + columns, queue[i] - columns]) {
      if (next >= 0 && next < blocked.length && !blocked[next]) {
        blocked[next] = 1;
        queue.push(next);
      }
    }
  }
  return queue.map(i => [i % columns, Math.floor(i / columns)]);
}

// Every dry spot from which a spell of `effect` reaches one of the `targets` (boxes) without a
// mirror: the whole floor (or the part `where(x, y)` keeps) to the pixel (every second one for projectiles), so that a slit, nub or
// corner nobody thought of is covered too, after any layout change. A spot is tried only if the
// engine's own rule could let the shot through (range and sight of the target's centre; for a
// projectile, its own sweep), and then cast for real: `success(state)` decides. Area and beam are
// aimed at the target's centre and to both sides of it, a projectile every degree across it.
// Returns up to 10 hits per spell as { x, y, angle, spell }. `setup` must leave the mirror in hand.
function directHits(engine, roomIndex, { effect, targets, success, setup = () => {}, forms = ['area', 'beam', 'projectile'], where = () => true }) {
  const fresh = spell => {
    const bot = makeBot(engine, roomIndex, spell);
    setup(bot.st);
    return bot.st;
  };
  const st = fresh(`beam-${effect}`);
  const pixels = walkablePixels(engine, st).filter(([x, y]) => where(x, y));
  const walls = engine.getShotBlockers(st);
  const { AREA_RADIUS, BEAM_RANGE, BEAM_WIDTH, PROJECTILE_RANGE, PROJECTILE_RADIUS } = engine.CONFIG;
  const found = [];
  for (const form of forms) {
    const spell = `${form}-${effect}`;
    let hits = 0;
    const attempt = (x, y, angle) => {
      const shot = fresh(spell);
      Object.assign(shot.player, { x, y });
      const revision = shot.roomRevision;
      castAndPlayOut(engine, shot, angle, true);
      if (shot.roomRevision === revision && success(shot)) {
        found.push({ x, y, angle: Math.round(angle * 10) / 10, spell });
        hits++;
      }
    };
    for (const box of targets) {
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      const half = Math.max(box.width, box.height) / 2;
      // The sine of the widest angle off the centre that can still touch the target.
      const wide = form === 'beam' ? BEAM_WIDTH / 2 + half : Math.hypot(box.width, box.height) / 2 + PROJECTILE_RADIUS;
      const range = { area: AREA_RADIUS + half, beam: BEAM_RANGE, projectile: PROJECTILE_RANGE + wide }[form];
      for (const [x, y] of pixels) {
        if (hits >= 10) break;
        if (form === 'projectile' && (x % 2 || y % 2)) continue;
        const d = Math.hypot(cx - x, cy - y);
        if (d > range || (form !== 'projectile' && !engine.hasLineOfSight(x, y, cx, cy, walls))) continue;
        const middle = Math.atan2(cy - y, cx - x) * 180 / Math.PI;
        const spread = d <= wide ? 180 : Math.asin(wide / d) * 180 / Math.PI;
        if (form === 'area') {
          attempt(x, y, 0);
        } else if (form === 'beam') {
          for (const part of [0, -0.95, -0.5, 0.5, 0.95]) attempt(x, y, middle + part * spread);
        } else {
          for (let angle = middle - spread; angle <= middle + spread; angle++) {
            const rad = angle * Math.PI / 180;
            const probe = { x, y, dirX: Math.cos(rad), dirY: Math.sin(rad), effect, radius: PROJECTILE_RADIUS };
            const hit = engine.sweepProjectile(st, probe, PROJECTILE_RANGE);
            if (hit && hit.target.id === box.id) attempt(x, y, angle);
          }
        }
      }
    }
  }
  return found;
}

// Shots from anywhere in the room that burn the wood without resetting the room.
function dryWoodShots(engine, roomIndex, woodId, spells, setup) {
  const success = st => st.stats.resets === 0 && st.rooms[roomIndex].woods.find(w => w.id === woodId).destroyed;
  return sweepShots(engine, roomIndex, { spells, setup, success, answerGates: true });
}

// Enemy positions closer than this count as the same when searchPushes compares states. Stones,
// which move on straight axes only, are compared exactly.
const PUSH_CELL = 5;

// The shots from (x, y) worth casting, as [angle, ids] with the ids of what each might change.
// Both are supersets, from the angle each thing is seen under, so only shots sure to miss are
// left out. The ids are null for "anything": Area has no direction, and a shot that meets the
// mirror can go anywhere. Plain arithmetic, because this runs for every point and calls into the
// engine's vm context are slow.
function shotCandidates(engine, st, form, effect, x, y) {
  if (form === 'area') return [[0, null]];
  const { CONFIG } = engine;
  const room = st.rooms[st.currentRoomIndex];
  // Fire on ice and ice on water change tiles too, and fire also melts the tile it starts on:
  // such shots are all cast, and none is taken to repeat another.
  const changesWater = (effect === 'fire' && room.waters.some(w => w.isFrozen)) ||
    (effect === 'ice' && room.waters.some(w => !w.isFrozen));
  if (changesWater || engine.getMirrorCell(st)) return Array.from({ length: 72 }, (_, i) => [i * 5, null]);
  const beam = form === 'beam';
  const range = beam ? CONFIG.BEAM_RANGE : CONFIG.PROJECTILE_RANGE;
  const byAngle = new Map();
  const see = (id, cx, cy, halfWidth, halfHeight) => {
    const reach = beam
      ? CONFIG.BEAM_WIDTH / 2 + Math.max(halfWidth, halfHeight)
      : Math.hypot(halfWidth + CONFIG.PROJECTILE_RADIUS, halfHeight + CONFIG.PROJECTILE_RADIUS);
    const d = Math.hypot(cx - x, cy - y);
    if (d - reach > range) return;
    const middle = Math.atan2(cy - y, cx - x) * 180 / Math.PI;
    const half = d <= reach ? 180 : Math.asin(reach / d) * 180 / Math.PI + 1e-4;
    for (let i = Math.ceil((middle - half) / 5); i * 5 <= middle + half; i++) {
      const angle = ((i % 72) + 72) % 72 * 5;
      const ids = byAngle.get(angle);
      if (!ids) byAngle.set(angle, [id]);
      else if (!ids.includes(id)) ids.push(id);
    }
  };
  const seeBox = b => see(b.id, b.x + b.width / 2, b.y + b.height / 2, b.width / 2, b.height / 2);
  room.crates.forEach(seeBox);
  if (effect === 'fire') room.woods.filter(w => !w.destroyed).forEach(seeBox);
  const e = room.enemy;
  if (e && !engine.isOut(e)) see(e.id, e.x, e.y, e.radius, e.radius);
  return [...byAngle];
}

// The ids among `candidates` that a projectile or beam from (x, y) really hits, '' for none, found
// without casting it. Two shots at the same angle that hit the same things leave the same room
// behind, wherever each was cast from. Null when that does not hold: Area pushes away from the
// caster, a mirror changes the direction, and an enemy's shield looks at where the shot came from.
function shotTargets(engine, st, form, effect, x, y, angle, candidates) {
  const room = st.rooms[st.currentRoomIndex];
  if (!candidates || (room.enemy && !engine.isOut(room.enemy))) return null;
  const { CONFIG } = engine;
  const rad = angle * Math.PI / 180;
  const dirX = Math.cos(rad);
  const dirY = Math.sin(rad);
  if (form === 'projectile') {
    const hit = engine.sweepProjectile(st, { x, y, dirX, dirY, effect, radius: CONFIG.PROJECTILE_RADIUS }, CONFIG.PROJECTILE_RANGE);
    return hit && candidates.includes(hit.target.id) ? hit.target.id : '';
  }
  const walls = engine.getShotBlockers(st);
  return [...room.woods, ...room.crates]
    .filter(t => candidates.includes(t.id) && engine.isTargetHitByBeam(x, y, dirX, dirY, CONFIG.BEAM_RANGE, CONFIG.BEAM_WIDTH, t, walls))
    .map(t => t.id).join();
}

// The room as text. Leaves out what changes without changing what can be done next: among
// that, the facing of an unfrozen enemy, which turns to the player before every hit, and the
// time ice has left, since the search lets none pass. With `cell`, the enemy's position is
// rounded to it, and a frozen enemy's facing to 5 degrees.
function roomKey(room, cell) {
  return JSON.stringify(room, function (key, value) {
    if (key === 'hitCount' || key === 'isHeld' || key === 'thawLeft') return undefined;
    if (key === 'facing') {
      // As one string, so that the rounding of positions below leaves it alone.
      if (!this.isFrozen || !value) return undefined;
      return cell ? String(Math.round(Math.atan2(value.y, value.x) * 36 / Math.PI)) : `${value.x} ${value.y}`;
    }
    return cell && this === room.enemy && (key === 'x' || key === 'y') ? Math.round(value / cell) : value;
  });
}

// Every way to pick `count` of the items.
function combinations(items, count) {
  if (count === 0) return [[]];
  return items.flatMap((item, i) => combinations(items.slice(i + 1), count - 1).map(rest => [item, ...rest]));
}

// Everything reachablePoints reads with a 20 px step: rooms with the same key have the same
// walkable regions. A stone counts only by the grid points and half steps it blocks, so the many
// places a diagonal push leaves it in share their regions.
function walkKey(engine, st) {
  const room = st.rooms[st.currentRoomIndex];
  const r = st.player.radius;
  const stones = room.crates.map(c => {
    const blocked = [];
    for (let x = Math.floor((c.x - r) / 10) * 10; x <= c.x + c.width + r; x += 10) {
      for (let y = Math.floor((c.y - r) / 10) * 10; y <= c.y + c.height + r; y += 10) {
        if (engine.circleIntersectsRect(x, y, r, c.x, c.y, c.width, c.height)) blocked.push(x, y);
      }
    }
    return blocked;
  });
  return JSON.stringify([engine.getSolidObstacles(st, false, false), room.waters, stones]);
}

// The floor walkable from (x, y), as { points, cells, id, under }. The id is the region's first
// point. (x, y) may be under a stone pushed onto the player. Stepping off from there can reach
// floor that is otherwise apart, so such a region is marked `under` and gets its own id.
function regionFrom(engine, st, x, y) {
  st.player.x = x;
  st.player.y = y;
  const points = reachablePoints(engine, st, 20, true);
  const cells = new Set(points.map(p => p.join()));
  const under = st.rooms[st.currentRoomIndex].crates.some(c => engine.circleIntersectsRect(x, y, st.player.radius, c.x, c.y, c.width, c.height))
    ? `${x},${y}` : null;
  const first = points.reduce((low, p) => (p.join() < low ? p.join() : low), points[0].join());
  return { points, cells, under, id: under ? `${first} under ${under}` : first };
}

// Looks for a way to reach success(state) by pushing things around. For every set of at most
// `maxFrozen` of the room's water tiles, frozen from the start and kept frozen, it searches
// breadth-first: a move casts one of `spells` from a walkable point, every 5 degrees (once for
// Area), through the engine's own rules. success(state) is asked after every move that changes
// the room, with the player back where the shot was cast and the gates as they stand without
// them. Returns the moves [{ x, y, angle, spell }], with the ids of the frozen tiles as
// `.frozen`, or null. `setup` must leave the mirror where it is to stay: no move moves it.
//
// The chosen tiles never thaw, and no time passes for any other ice. A stone sunk by a move
// stays sunk and its tile filled.
//
// null is evidence, not proof. The search does not cover: ice running out (W1), walking while a
// tile thaws included; walking while a shot is in the air or a delayed spell waits
// (to stand on a plate, say); an enemy that moves on its own; casts off the 20 px grid or
// between the 5 degree steps; more than `maxPushes` moves; and two states whose enemy positions
// round to the same PUSH_CELL, of which only the first is explored.
function searchPushes(engine, roomIndex, { spells, maxFrozen, success, setup = () => {}, maxPushes = 10 }) {
  const tiles = engine.createGameState(roomIndex).rooms[roomIndex].waters.map(w => w.id);
  // Fewer frozen tiles too: liquid water stops a stone that ice would let through.
  for (let count = Math.min(maxFrozen, tiles.length); count >= 0; count--) {
    for (const frozen of combinations(tiles, count)) {
      const path = searchFrozen(engine, roomIndex, frozen, { spells, success, setup, maxPushes });
      if (path) return Object.assign(path, { frozen });
    }
  }
  return null;
}

function searchFrozen(engine, roomIndex, frozen, { spells, success, setup, maxPushes }) {
  const st = engine.createGameState(roomIndex);
  setup(st);
  const mirror = { ...st.mirror };
  const room = () => st.rooms[roomIndex];
  const radius = st.player.radius;
  const keepFrozen = () => {
    for (const water of room().waters) if (frozen.includes(water.id)) water.isFrozen = true;
  };
  // Leaves the gates as they are once the player has stepped away from any plate or gate.
  const settle = () => {
    const { x, y } = st.player;
    st.player.x = st.player.y = -1000;
    engine.updateGates(st, room());
    st.player.x = x;
    st.player.y = y;
  };
  // Where the player can walk from (x, y).
  const regions = new Map(); // walkKey -> the regions found so far
  const regionAt = (x, y) => {
    const walk = walkKey(engine, st);
    if (!regions.has(walk)) regions.set(walk, []);
    // A region grown from under a stone answers only for that spot.
    const cell = `${x},${y}`;
    let region = regions.get(walk).find(r => (r.under ? r.under === cell : r.cells.has(cell)));
    if (!region) {
      region = regionFrom(engine, st, x, y);
      regions.get(walk).push(region);
    }
    return region;
  };
  const stateKey = region => `${roomKey(room(), PUSH_CELL)}|${region.id}`;

  keepFrozen();
  settle();
  if (success(st)) return [];
  const start = regionAt(Math.round(st.player.x / 20) * 20, Math.round(st.player.y / 20) * 20);
  const seen = new Set([stateKey(start)]);
  const queue = [{ room: room(), region: start, path: [] }];

  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    queue[head] = null;
    const restore = () => { st.rooms[roomIndex] = structuredClone(node.room); };
    const before = roomKey(node.room);
    const tried = new Map(); // exact room after a move -> regions it was cast from
    const byShot = new Map(); // spell, angle and targets -> those regions, none for a shot that changes nothing
    restore();
    for (const spell of spells) {
      giveSpell(engine, st, 0, spell);
      const [form, effect] = spell.split('-');
      for (const [x, y] of node.region.points) {
        const onSwitch = [...node.room.plates, ...node.room.gates].some(r =>
          engine.circleIntersectsRect(x, y, radius, r.x, r.y, r.width, r.height));
        for (const [angle, candidates] of shotCandidates(engine, st, form, effect, x, y)) {
          // A shot that is bound to repeat one already cast is skipped. Standing on a plate or in a
          // gate changes the room itself, so those casts are never skipped.
          const keyFor = targets => onSwitch || targets === null ? null : `${spell} ${angle} ${targets}`;
          const covered = key => {
            const done = byShot.get(key);
            if (!done) return false;
            for (const region of done) if (region.cells.has(`${x},${y}`)) return true;
            return !done.size;
          };
          // With one thing in reach the shot either repeats that one or does nothing.
          if (candidates?.length === 1 && covered(keyFor(candidates[0]))) continue;
          const targets = onSwitch ? null : shotTargets(engine, st, form, effect, x, y, angle, candidates);
          if (targets === '') continue;
          const shot = keyFor(targets);
          if (covered(shot)) continue;
          st.player.x = x;
          st.player.y = y;
          st.slotCooldowns[0].left = 0;
          st.spellCooldowns = {};
          st.pending = [];
          st.projectiles = [];
          st.activeBeams = [];
          st.activeAreas = [];
          st.floatingTexts = [];
          const revision = st.roomRevision;
          castAndPlayOut(engine, st, angle, true);

          // A shot that resets the room undoes everything, so it is no move.
          if (st.roomRevision !== revision) {
            Object.assign(st.mirror, mirror);
            restore();
            continue;
          }
          // Compared after every cast: a change need not come with an event.
          keepFrozen();
          settle();
          const after = roomKey(room());
          if (after === before) {
            if (shot) byShot.set(shot, new Set());
          } else {
            st.player.x = x;
            st.player.y = y;
            const region = regionAt(x, y);
            if (!tried.has(after)) tried.set(after, new Set());
            if (shot) byShot.set(shot, tried.get(after));
            // The same room, cast from the same region, has been looked at.
            if (!tried.get(after).has(region)) {
              tried.get(after).add(region);
              const path = [...node.path, { x, y, angle, spell }];
              if (success(st)) return path;
              const key = stateKey(region);
              if (path.length < maxPushes && !seen.has(key)) {
                seen.add(key);
                queue.push({ room: structuredClone(room()), region, path });
              }
            }
          }
          restore();
        }
      }
    }
  }
  return null;
}

// Tries to walk into a slit from every line across it, half a pixel apart, and returns the lines
// on which the player's centre got past `face`, the near side of the slit's wall. A slit that
// keeps the player out returns []. `from` is where the walk starts and `dir` is one of the four
// straight directions; `across` is the [low, high] range of the other coordinate, best a few px
// wider than the opening.
function linesThroughSlit(engine, roomIndex, { from, dir, across, face, dt = DT, setup = () => {} }) {
  const axis = dir[0] ? 'x' : 'y';
  const side = dir[0] ? 'y' : 'x';
  const sign = dir[0] || dir[1];
  const through = [];
  for (let line = across[0]; line <= across[1]; line += 0.5) {
    const st = engine.createGameState(roomIndex);
    setup(st);
    st.player[axis] = from;
    st.player[side] = line;
    for (let t = 0; t < 1; t += dt) {
      engine.updateGame(st, dt, { moveX: dir[0], moveY: dir[1], aimX: 0, aimY: 0 });
    }
    if ((st.player[axis] - face) * sign > 0) through.push(line);
  }
  return through;
}

// A lower bound on the walk from any point to standing on `plate`: shortest paths on a grid
// with the 8 neighbours, every gate open and a body 1 px thin, then shortened by the 8 % such a
// grid can overshoot and by one grid step.
function walkToPlate(engine, roomIndex, plateId, step = 5) {
  const st = engine.createGameState(roomIndex);
  const room = st.rooms[roomIndex];
  for (const gate of room.gates) gate.isOpen = true;
  const radius = st.player.radius - 1;
  const solids = engine.getSolidObstacles(st, true, false);
  const plate = room.plates.find(p => p.id === plateId);
  const columns = Math.floor(engine.CONFIG.CANVAS_WIDTH / step) + 1;
  const rows = Math.floor(engine.CONFIG.CANVAS_HEIGHT / step) + 1;
  const free = new Uint8Array(columns * rows);
  const dist = new Float64Array(columns * rows).fill(Infinity);
  const queue = []; // a binary heap of [distance, index]
  const push = item => {
    let i = queue.push(item) - 1;
    for (; i > 0 && queue[(i - 1) >> 1][0] > item[0]; i = (i - 1) >> 1) queue[i] = queue[(i - 1) >> 1];
    queue[i] = item;
  };
  const pop = () => {
    const top = queue[0];
    const last = queue.pop();
    if (queue.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= queue.length) break;
        if (c + 1 < queue.length && queue[c + 1][0] < queue[c][0]) c++;
        if (queue[c][0] >= last[0]) break;
        queue[i] = queue[c];
        i = c;
      }
      queue[i] = last;
    }
    return top;
  };
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < columns; cx++) {
      const x = cx * step;
      const y = cy * step;
      if (x < 40 || y < 40 || x > 1240 || y > 680) continue;
      if (solids.some(o => engine.circleIntersectsRect(x, y, radius, o.x, o.y, o.width, o.height))) continue;
      const i = cy * columns + cx;
      free[i] = 1;
      if (engine.circleIntersectsRect(x, y, st.player.radius, plate.x, plate.y, plate.width, plate.height)) {
        dist[i] = 0;
        push([0, i]);
      }
    }
  }
  while (queue.length) {
    const [d, i] = pop();
    if (d > dist[i]) continue;
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        const j = i + dy * columns + dx;
        const next = d + step * Math.hypot(dx, dy);
        if (free[j] && next < dist[j]) {
          dist[j] = next;
          push([next, j]);
        }
      }
    }
  }
  return (x, y) => {
    if (engine.circleIntersectsRect(x, y, st.player.radius, plate.x, plate.y, plate.width, plate.height)) return 0;
    let best = Infinity;
    for (const gx of [Math.floor(x / step), Math.ceil(x / step)]) {
      for (const gy of [Math.floor(y / step), Math.ceil(y / step)]) {
        best = Math.min(best, dist[gy * columns + gx] - Math.hypot(gx * step - x, gy * step - y));
      }
    }
    return Math.max(0, best / 1.09 - step);
  };
}

// The most lamps of one gate's group that a single cast can light, for each form, from every
// walkable pixel (every `step`th one, or the given `points`), in the room as `st` has it: gates
// and water stay as they are, so open or freeze them first to ask about that case. With `mirror`,
// only shots that bend count, off the mirror in any of `cells` (by default every cell that takes
// one; leave it in hand); Area ignores it. Returns { count, witness: { x, y, angle, mirror } }
// per form, the angle in radians. Area and the range and sight of each lamp are exact. The beam's
// angles are sampled between the edges at which a lamp, the mirror or its axis comes or goes, and a
// projectile (which stops at the first lamp) is aimed at centres only: evidence, not proof.
function lampReach(engine, st, { gateId, forms = ['area', 'beam', 'projectile'], step = 1, mirror = false, cells, points }) {
  const { CONFIG } = engine;
  const { AREA_RADIUS, BEAM_RANGE, BEAM_WIDTH, PROJECTILE_RANGE, PROJECTILE_RADIUS, PLAYER_RADIUS } = CONFIG;
  const room = st.rooms[st.currentRoomIndex];
  const lamps = room.lamps.filter(l => l.linkedGateId === gateId);
  const centres = lamps.map(l => ({ x: l.x + l.width / 2, y: l.y + l.height / 2, half: Math.max(l.width, l.height) / 2 }));
  const walls = engine.getShotBlockers(st);
  const pixels = points || walkablePixels(engine, st).filter(([x, y]) => x % step === 0 && y % step === 0);
  const size = mask => mask.toString(2).split('1').length - 1;
  const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
  const allCells = () => {
    const found = [];
    for (let y = 40; y < CONFIG.CANVAS_HEIGHT - 40; y += 40) {
      for (let x = 40; x < CONFIG.CANVAS_WIDTH - 40; x += 40) {
        if (engine.isFloorFree(st, { x, y, width: 40, height: 40 })) found.push({ x, y });
      }
    }
    return found;
  };
  const mirrors = mirror ? (cells || allCells()).flatMap(c => ['/', '\\'].map(facing => ({ x: c.x, y: c.y, width: 40, height: 40, facing }))) : [null];
  const litBy = (path, mask = 0) => {
    for (const seg of path) {
      lamps.forEach((lamp, i) => {
        if (engine.isTargetHitByBeam(seg.ox, seg.oy, seg.dirX, seg.dirY, seg.length, BEAM_WIDTH, lamp, walls)) mask |= 1 << i;
      });
    }
    return mask;
  };
  // The angles from (x, y) at which each lamp can be touched by a beam, as { bit, middle, half }.
  const arcsFrom = (x, y) => centres.flatMap((c, i) => {
    const wide = BEAM_WIDTH / 2 + c.half;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d > Math.hypot(BEAM_RANGE, wide) || !engine.hasLineOfSight(x, y, c.x, c.y, walls)) return [];
    return [{ bit: 1 << i, middle: Math.atan2(c.y - y, c.x - x), half: d <= wide ? Math.PI / 2 : Math.asin(wide / d) }];
  });
  // The mirror does not change them, so each pixel is worked out once.
  const seen = new Map();
  const cachedArcs = (x, y) => {
    const key = y * CONFIG.CANVAS_WIDTH + x;
    if (!seen.has(key)) seen.set(key, arcsFrom(x, y));
    return seen.get(key);
  };
  // Angles to try inside { middle, half }: a few in each stretch between the edges that lie in it.
  const anglesIn = ({ middle, half }, edges) => {
    const inside = edges.map(e => turn(e - middle)).filter(e => Math.abs(e) < half);
    const marks = [-half, ...inside.sort((a, b) => a - b), half];
    return marks.slice(1).flatMap((end, i) => [0.001, 0.25, 0.5, 0.75, 0.999].map(part => middle + marks[i] + part * (end - marks[i])));
  };

  const result = {};
  for (const form of forms) {
    const best = { count: 0, witness: null };
    const offer = (mask, witness) => {
      if (size(mask) > best.count) Object.assign(best, { count: size(mask), witness });
    };
    const most = form === 'projectile' ? Math.min(1, lamps.length) : lamps.length;
    for (const m of form === 'area' ? [null] : mirrors) {
      if (best.count >= most) break;
      const mx = m && m.x + 20;
      const my = m && m.y + 20;
      // What a shot can still meet once it has left the mirror, along any of the four axes.
      const afterBend = m ? [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([dirX, dirY]) => {
        const length = engine.getBeamMaxRange(mx, my, dirX, dirY, BEAM_RANGE, walls);
        return lamps.flatMap((lamp, i) => (engine.isTargetHitByBeam(mx, my, dirX, dirY, length, BEAM_WIDTH, lamp, walls)
          ? [{ bit: 1 << i, dirX, dirY, along: (centres[i].x - mx) * dirX + (centres[i].y - my) * dirY }] : []));
      }) : [];
      if (m && form === 'beam' && !afterBend.length) continue;
      for (const [x, y] of pixels) {
        if (best.count >= most) break;
        if (m && engine.circleIntersectsRect(x, y, PLAYER_RADIUS, m.x, m.y, m.width, m.height)) continue;
        const shot = angle => ({ x, y, angle, mirror: m && { x: m.x, y: m.y, facing: m.facing } });
        if (form === 'area') {
          let mask = 0;
          centres.forEach((c, i) => {
            if (Math.hypot(c.x - x, c.y - y) <= AREA_RADIUS + c.half && engine.hasLineOfSight(x, y, c.x, c.y, walls)) mask |= 1 << i;
          });
          offer(mask, shot(0));
        } else if (form === 'projectile') {
          for (const c of m ? [{ x: mx, y: my }] : centres) {
            const d = Math.hypot(c.x - x, c.y - y);
            if (d > PROJECTILE_RANGE + 40) continue;
            const probe = { x, y, dirX: (c.x - x) / d, dirY: (c.y - y) / d, effect: 'fire', radius: PROJECTILE_RADIUS };
            let reach = PROJECTILE_RANGE;
            let from = probe;
            if (m) {
              const entry = engine.findMirrorEntry(x, y, probe.dirX, probe.dirY, reach, m);
              if (!entry || engine.sweepProjectile(st, probe, entry.t)) continue;
              const out = engine.reflect(probe.dirX, probe.dirY, m.facing);
              from = { ...probe, x: mx, y: my, dirX: out.x, dirY: out.y };
              reach -= entry.used;
            }
            const hit = engine.sweepProjectile(st, from, reach);
            if (hit && lamps.includes(hit.target)) offer(1, shot(Math.atan2(probe.dirY, probe.dirX)));
          }
        } else {
          const arcs = cachedArcs(x, y);
          let bound = arcs.reduce((mask, a) => mask | a.bit, 0);
          if (m) {
            // The way to the mirror is at least the straight line to its centre, so a lamp further
            // from it than what is left of the range cannot be reached after the bend.
            const d = Math.hypot(mx - x, my - y);
            if (d > BEAM_RANGE + 29) continue;
            for (const b of afterBend) if (b.along <= BEAM_RANGE - d) bound |= b.bit;
          }
          if (size(bound) <= best.count) continue;
          const edges = arcs.flatMap(a => [a.middle - a.half, a.middle + a.half]);
          let spans = arcs;
          if (m) {
            const middle = Math.atan2(my - y, mx - x);
            const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => Math.atan2(m.y + j * 40 - y, m.x + i * 40 - x));
            edges.push(...corners, ...[-3, -1, 1, 3].map(k => k * Math.PI / 4));
            spans = [{ middle, half: Math.max(...corners.map(c => Math.abs(turn(c - middle)))) }];
          }
          for (const span of spans) {
            for (const angle of anglesIn(span, edges)) {
              const path = engine.tracePath(x, y, Math.cos(angle), Math.sin(angle), BEAM_RANGE, walls, m);
              if (!m || path.length > 1) offer(litBy(path), shot(angle));
            }
          }
        }
      }
    }
    result[form] = best;
  }
  return result;
}

module.exports = { directHits, walkablePixels, loadEngine, makeBot, plain, reachablePoints, regionFrom, roomKey, sweepShots, searchPushes, dryWoodShots, linesThroughSlit, walkToPlate, maxFrozenTiles, lampReach };
