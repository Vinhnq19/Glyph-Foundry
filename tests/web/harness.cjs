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

// A spell is "form-effect" or "form-effect-modifier"; spells fill slots 0, 1, 2 in order.
function makeBot(engine, roomIndex, ...spells) {
  const st = engine.createGameState(roomIndex);
  spells.forEach((spell, slot) => {
    const [form, effect, modifier] = spell.split('-');
    const blueprint = { version: 2, form, effect, modifier: modifier || null };
    if (modifier && st.glyphs[modifier]) st.glyphs[modifier].owned = true;
    if (!engine.assignSpellSlot(st, slot, blueprint)) throw new Error(`bad spell: ${spell}`);
  });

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

// Every floor point a player can walk to from the spawn, on a grid of `step` px.
function reachablePoints(engine, st, step = 20) {
  const room = st.rooms[st.currentRoomIndex];
  const radius = st.player.radius;
  const solids = engine.getSolidObstacles(st, true, false);
  const free = (x, y) =>
    !solids.some(ob => engine.circleIntersectsRect(x, y, radius, ob.x, ob.y, ob.width, ob.height)) &&
    !room.waters.some(w => !w.isFrozen && engine.circleIntersectsRect(x, y, radius - 3, w.x, w.y, w.width, w.height));
  const start = [Math.round(st.player.x / step) * step, Math.round(st.player.y / step) * step];
  if (!free(...start)) throw new Error('sweep: the spawn is not on the grid');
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

// From every reachable floor point (or the given `points`) and every 5 degrees, casts once in a
// fresh copy of the room and returns the shots after which success(state) holds. Area has no
// direction, so it is cast once per point. A projectile is flown to its end in one sweep, so
// nothing else in the room moves meanwhile.
function sweepShots(engine, roomIndex, { spells, setup = () => {}, success, points }) {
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
        const st = fresh(spell);
        st.player.x = x;
        st.player.y = y;
        const rad = angle * Math.PI / 180;
        if (!engine.castSpell(st, 0, x + Math.cos(rad) * 100, y + Math.sin(rad) * 100)) throw new Error('sweep: cast refused');
        if (st.projectiles.length) engine.advanceProjectile(st, st.projectiles[0], 2);
        if (success(st)) found.push({ x, y, angle, spell });
      }
    }
  }
  return found;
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

module.exports = { loadEngine, makeBot, plain, reachablePoints, sweepShots, linesThroughSlit, walkToPlate };
