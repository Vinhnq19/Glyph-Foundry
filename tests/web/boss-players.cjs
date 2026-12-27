// Simulated players of ordinary skill against the boss of room 9. They see the boss as it was
// 0.3 s ago, aim a few degrees off, and know nothing the screen does not show.
const { loadEngine, makeBot } = require('./harness.cjs');

const DT = 1 / 60;
const REACTION = 18; // frames
const AIM_ERROR = 5 * Math.PI / 180;
// A ring round the four pillars.
const LOOP = [[170, 130], [500, 130], [840, 130], [840, 360], [840, 590], [500, 590], [170, 590], [170, 360]];

function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function setup(engine, seed, ...spells) {
  const rnd = random(seed);
  const bot = makeBot(engine, 8, ...spells);
  const st = bot.st;
  st.mirror.owned = st.mirror.held = true;
  const boss = st.rooms[8].enemy;
  boss.x = 700 + rnd() * 200;
  boss.y = 120 + rnd() * 480;
  if ([[680, 240], [680, 480]].some(([x, y]) => Math.abs(boss.x - x) < 70 && Math.abs(boss.y - y) < 70)) boss.x = 830;
  st.player.x = 100 + rnd() * 120;
  st.player.y = 200 + rnd() * 320;
  return { bot, st, rnd };
}

// Runs `think` each frame until the boss kneels, the player is knocked out or `limit` s pass.
function play(engine, { bot, st }, think, limit) {
  const seen = [];
  const revision = st.roomRevision;
  let hearts = 0;
  let hp = st.player.hp;
  for (let frame = 0; frame < limit / DT; frame++) {
    const boss = st.rooms[8].enemy;
    seen.push({ x: boss.x, y: boss.y, stunned: boss.stunTimer > 0, frozen: boss.isFrozen, facing: boss.facing && { ...boss.facing } });
    const past = seen[Math.max(0, seen.length - 1 - REACTION)];
    const before = seen[Math.max(0, seen.length - 7 - REACTION)];
    // Where it should be by now, going on as it was seen to go.
    const lead = REACTION / 6;
    const now = { x: past.x + (past.x - before.x) * lead, y: past.y + (past.y - before.y) * lead };
    const move = think(past, now, frame) || [0, 0];
    engine.updateGame(st, DT, { moveX: move[0], moveY: move[1], aimX: st.player.x + 1, aimY: st.player.y });
    if (st.roomRevision !== revision) return { won: false, time: frame * DT, lost: 5, hp: 3 };
    if (st.player.hp < hp) hearts += hp - st.player.hp;
    hp = st.player.hp;
    if (st.rooms[8].enemy.isDefeated) return { won: true, time: frame * DT, lost: hearts, hp: 0 };
  }
  return { won: false, time: limit, lost: hearts, hp: st.rooms[8].enemy.hp };
}

// Whether a waiting spell, as it was left, would cover the boss as seen.
function inReach(engine, st, spell, boss) {
  const radius = st.rooms[8].enemy.radius;
  const dx = boss.x - spell.ox;
  const dy = boss.y - spell.oy;
  if (spell.form === 'area') return Math.hypot(dx, dy) <= engine.CONFIG.AREA_RADIUS + radius;
  const along = dx * spell.dirX + dy * spell.dirY;
  const range = spell.form === 'beam' ? engine.CONFIG.BEAM_RANGE : engine.CONFIG.PROJECTILE_RANGE;
  return along > 0 && along <= range && Math.abs(dx * spell.dirY - dy * spell.dirX) <= radius;
}

// Sets off each waiting spell once the boss, as last seen, is in its reach with the anchor
// outside its front arc.
function releaseWhenItCatches(engine, st, seen, slot = null) {
  if (!seen.facing) return;
  for (const spell of [...st.pending]) {
    if (slot !== null && spell.slot !== slot) continue;
    const dx = spell.ox - seen.x;
    const dy = spell.oy - seen.y;
    const offShield = dx * seen.facing.x + dy * seen.facing.y < Math.cos(engine.CONFIG.SHIELD_HALF_ANGLE) * Math.hypot(dx, dy);
    if (offShield && inReach(engine, st, spell, seen)) engine.castSpell(st, spell.slot);
  }
}

// The direction to walk to (x, y), round the pillars.
function toward(engine, st, x, y) {
  const goal = engine.findWay(st.player, { x, y }, st.player.radius + 1, engine.getSolidObstacles(st, true, false));
  const d = dist(st.player, goal);
  return d < 3 ? [0, 0] : [(goal.x - st.player.x) / d, (goal.y - st.player.y) / d];
}

// Runs round the ring, turning back when the boss is the nearer one to the next corner.
function runner(engine, st) {
  let way = 1;
  let next = -1;
  let turned = 0;
  return (boss, frame) => {
    const at = i => ({ x: LOOP[i][0], y: LOOP[i][1] });
    if (next < 0) {
      next = LOOP.map((_, i) => i).sort((a, b) => dist(at(a), st.player) - dist(at(b), st.player))[0];
    }
    const step = () => { next = (next + way + LOOP.length) % LOOP.length; };
    if (dist(st.player, at(next)) < 55) step();
    if (frame > turned && dist(boss, at(next)) + 20 < dist(st.player, at(next))) {
      way = -way;
      step();
      turned = frame + 60;
    }
    return toward(engine, st, ...LOOP[next]);
  };
}

const jitter = (engine, st, rnd, x, y) => {
  const a = Math.atan2(y - st.player.y, x - st.player.x) + (rnd() * 2 - 1) * AIM_ERROR;
  return [st.player.x + Math.cos(a) * 200, st.player.y + Math.sin(a) * 200];
};

// Delay only: keep running and leave a delayed wave behind when the boss is close on your heels.
function delayThink(engine, st) {
  const run = runner(engine, st);
  return (seen, now, frame) => {
    releaseWhenItCatches(engine, st, seen);
    const d = dist(now, st.player);
    if (!seen.stunned && d > 60 && d < 200) leave(engine, st, 0);
    return run(now, frame);
  };
}

function delayPlayer(engine, seed, limit = 90) {
  const game = setup(engine, seed, 'area-fire-delay');
  return play(engine, game, delayThink(engine, game.st), limit);
}

// Casts straight at the boss whenever it can, with whatever form suits, running all the while.
function directPlayer(engine, seed, limit = 90, spell = 'beam-fire') {
  const game = setup(engine, seed, spell);
  const { st, rnd } = game;
  const run = runner(engine, st);
  return play(engine, game, (seen, now, frame) => {
    engine.castSpell(st, 0, ...jitter(engine, st, rnd, now.x, now.y));
    return run(now, frame);
  }, limit);
}

// Would a beam from `from` through the standing mirror catch the boss off its shield? The boss
// faces whoever stands at `from`, so the mirror must be well to one side of them.
function bentShot(engine, st, from, boss, cell, facing, slack) {
  const mx = cell.x + 20;
  const my = cell.y + 20;
  const len = Math.hypot(mx - from.x, my - from.y);
  if (len < 20 || len > 330) return false;
  const path = engine.tracePath(from.x, from.y, (mx - from.x) / len, (my - from.y) / len,
    engine.CONFIG.BEAM_RANGE, engine.getShotBlockers(st), { ...cell, facing });
  if (path.length < 2) return false;
  const seg = path[1];
  const along = (boss.x - seg.ox) * seg.dirX + (boss.y - seg.oy) * seg.dirY;
  const off = Math.abs((boss.x - seg.ox) * seg.dirY - (boss.y - seg.oy) * seg.dirX);
  if (along < 25 || along > seg.length || off > slack) return false;
  const cos = ((mx - boss.x) * (from.x - boss.x) + (my - boss.y) * (from.y - boss.y)) /
    (Math.hypot(mx - boss.x, my - boss.y) * Math.hypot(from.x - boss.x, from.y - boss.y));
  return cos < Math.cos(65 * Math.PI / 180);
}

// How near to `p` the straight walk from a to b goes.
function passes(a, b, p) {
  const len = dist(a, b) || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len)));
  return dist(p, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
}

// Out of a tight corner: the open direction that ends farthest from the boss.
function dodge(engine, st, boss) {
  const solids = engine.getSolidObstacles(st, true, false);
  let best = [0, 0];
  let score = -Infinity;
  for (let i = 0; i < 16; i++) {
    const dir = [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)];
    const end = { x: st.player.x, y: st.player.y };
    for (let step = 0; step < 16; step++) {
      const next = { x: end.x + dir[0] * 10, y: end.y + dir[1] * 10 };
      if (solids.some(o => engine.circleIntersectsRect(next.x, next.y, 14, o.x, o.y, o.width, o.height))) break;
      Object.assign(end, next);
    }
    const value = dist(end, boss) + passes(st.player, end, boss);
    if (value > score) {
      score = value;
      best = dir;
    }
  }
  return best;
}

// Where to stand for a shot through the mirror: the boss walks at whoever stands there, so look
// for the spot from which its way soonest crosses the line that leaves the mirror.
function pickSpot(engine, st, boss, cell) {
  const solids = engine.getSolidObstacles(st, true, false);
  let goal = null;
  let best = 5;
  for (let x = 100; x <= 920; x += 40) {
    for (let y = 100; y <= 620; y += 40) {
      const spot = { x, y };
      const walk = dist(spot, st.player);
      const gap = dist(spot, boss);
      if (walk > 280 || walk / 180 >= best || gap < 150 || passes(st.player, spot, boss) < 110) continue;
      if (solids.some(o => engine.circleIntersectsRect(x, y, 15, o.x, o.y, o.width, o.height))) continue;
      for (let t = walk / 180 + 0.2; t < best; t += 0.2) {
        const come = 110 * t;
        if (come > gap - 80) break;
        const then = { x: boss.x + (x - boss.x) / gap * come, y: boss.y + (y - boss.y) / gap * come };
        if (['/', '\\'].some(f => bentShot(engine, st, spot, then, cell, f, 15))) {
          best = t;
          goal = spot;
        }
      }
    }
  }
  return goal;
}

// The mirror play: put it down, stand where the bent beam crosses the boss's way, fire `slot` as it
// walks into the line; run when it comes close, and take the mirror back after a while.
function mirrorPlay(engine, st, rnd, run) {
  let goal = null;
  let chosen = 0;
  let placedAt = 0;
  return (seen, now, frame, slot = 0) => {
    const m = st.mirror;
    const cell = engine.getMirrorCell(st);
    const near = dist(seen, st.player);
    if (!cell) {
      goal = null;
      if (near > 200) {
        const back = Math.atan2(st.player.y - now.y, st.player.x - now.x);
        for (const turn of [Math.PI / 2, -Math.PI / 2, 0, Math.PI]) {
          if (engine.useMirror(st, st.player.x + Math.cos(back + turn) * 60, st.player.y + Math.sin(back + turn) * 60)) {
            placedAt = frame;
            break;
          }
        }
      }
      return near < 110 ? dodge(engine, st, now) : run(now, frame);
    }
    for (const facing of ['/', '\\']) {
      if (slot !== null && !seen.stunned && bentShot(engine, st, st.player, now, cell, facing, 24)) {
        if (m.facing !== facing) engine.rotateMirror(st);
        if (m.facing === facing) engine.castSpell(st, slot, ...jitter(engine, st, rnd, cell.x + 20, cell.y + 20));
      }
    }
    if (near < 100 || (goal && passes(st.player, goal, now) < 70)) {
      goal = null;
      return near < 130 ? dodge(engine, st, now) : run(now, frame);
    }
    if (frame - placedAt > 9 / DT && engine.isNextToPlayer(st, cell) && engine.useMirror(st, cell.x, cell.y)) return [0, 0];
    if (frame % 12 === 0 && (!goal || frame - chosen > 3 / DT)) {
      goal = pickSpot(engine, st, now, cell);
      chosen = frame;
    }
    return goal ? toward(engine, st, goal.x, goal.y) : run(now, frame);
  };
}

function mirrorPlayer(engine, seed, limit = 300) {
  const game = setup(engine, seed, 'beam-fire');
  const { st, rnd } = game;
  const play1 = mirrorPlay(engine, st, rnd, runner(engine, st));
  return play(engine, game, (seen, now, frame) => play1(seen, now, frame), limit);
}

// Leaving a delayed spell of `slot` behind while the boss is on your heels.
const onHeels = (st, now) => {
  const d = dist(now, st.player);
  return d > 60 && d < 200;
};
// Casting a slot that still waits would set it off, so nothing is left there twice.
const leave = (engine, st, slot, x = st.player.x + 1, y = st.player.y) => !st.pending.some(p => p.slot === slot) &&
  engine.castSpell(st, slot, x, y);

// The nearest free spot behind a frozen boss, with a clear line to it.
function behind(engine, st, boss) {
  const solids = engine.getSolidObstacles(st, true, false);
  const base = Math.atan2(-boss.facing.y, -boss.facing.x);
  let best = null;
  let cost = Infinity;
  for (const r of [90, 130, 180, 250]) {
    for (const t of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const p = { x: boss.x + Math.cos(base + t) * r, y: boss.y + Math.sin(base + t) * r };
      if (p.x < 80 || p.x > 940 || p.y < 80 || p.y > 640) continue;
      if (solids.some(o => engine.circleIntersectsRect(p.x, p.y, 15, o.x, o.y, o.width, o.height))) continue;
      if (!engine.hasLineOfSight(p.x, p.y, boss.x, boss.y, engine.getShotBlockers(st))) continue;
      const c = dist(st.player, p);
      if (c < cost) {
        cost = c;
        best = p;
      }
    }
  }
  return best;
}

// Walks behind the frozen boss and shoots `slot` straight once it is outside the fixed arc.
function strikeFrozen(engine, st, rnd, run, slot, boss, now, frame) {
  const d = dist(st.player, boss);
  const cos = ((st.player.x - boss.x) * boss.facing.x + (st.player.y - boss.y) * boss.facing.y) / d;
  if (cos < Math.cos(70 * Math.PI / 180) && d < 350 &&
      engine.hasLineOfSight(st.player.x, st.player.y, boss.x, boss.y, engine.getShotBlockers(st))) {
    engine.castSpell(st, slot, ...jitter(engine, st, rnd, boss.x, boss.y));
  }
  const p = behind(engine, st, boss);
  return p ? toward(engine, st, p.x, p.y) : run(now, frame);
}

// What the player sees of the boss, 0.3 s late.
function eyes(st) {
  const history = [];
  return () => {
    const b = st.rooms[8].enemy;
    history.push({
      x: b.x, y: b.y, stunned: b.stunTimer > 0, frozen: b.isFrozen, immune: b.immuneTimer > 0,
      facing: b.facing && { ...b.facing }, last: b.lastWound
    });
    return history[Math.max(0, history.length - 1 - REACTION)];
  };
}

// The three informed players, each with one pair of methods.
function delayFreezeThink(engine, st, rnd) {
  const run = runner(engine, st);
  const look = eyes(st);
  let iced = 0; // frames the boss has been seen frozen
  return (_, now, frame) => {
    const s = look();
    iced = s.frozen ? iced + 1 : 0;
    const move = run(now, frame);
    // A waiting spell is set off only when it can still wound or freeze.
    const release = slot => releaseWhenItCatches(engine, st, s, slot);
    // A line is aimed the way the player runs, where the boss will follow.
    const layBehind = slot => {
      const [x, y] = move[0] || move[1] ? move : [1, 0];
      leave(engine, st, slot, st.player.x + x * 200, st.player.y + y * 200);
    };
    if (s.stunned) return move;
    if (s.frozen) {
      // Nothing to add after a freeze wound, or with the ice about to let go: a shot on the
      // thawed shield would put the boss on its guard.
      if (s.last === 'freeze' || iced * DT > engine.CONFIG.FREEZE_DURATION - 0.5) return move;
      release(0);
      return strikeFrozen(engine, st, rnd, () => move, 2, s, now, frame);
    }
    if (s.last !== 'delay') {
      release(0);
      if (onHeels(st, now)) layBehind(0);
    } else {
      if (!s.immune) release(1);
      if (onHeels(st, now)) layBehind(1);
    }
    return move;
  };
}
const DELAY_FREEZE = ['area-fire-delay', 'beam-ice-delay', 'projectile-fire'];

function delayFreezePlayer(engine, seed, limit = 90) {
  const game = setup(engine, seed, ...DELAY_FREEZE);
  return play(engine, game, delayFreezeThink(engine, game.st, game.rnd), limit);
}

function delayMirrorPlayer(engine, seed, limit = 300) {
  const game = setup(engine, seed, 'area-fire-delay', 'beam-fire');
  const { st, rnd } = game;
  const run = runner(engine, st);
  const viaMirror = mirrorPlay(engine, st, rnd, run);
  const look = eyes(st);
  return play(engine, game, (_, now, frame) => {
    const s = look();
    releaseWhenItCatches(engine, st, s);
    if (s.last === 'delay') return viaMirror(s, now, frame, 1);
    if (!s.stunned && onHeels(st, now)) leave(engine, st, 0);
    return run(now, frame);
  }, limit);
}

function mirrorFreezePlayer(engine, seed, limit = 300) {
  const game = setup(engine, seed, 'beam-fire', 'projectile-ice');
  const { st, rnd } = game;
  const run = runner(engine, st);
  const viaMirror = mirrorPlay(engine, st, rnd, run);
  const look = eyes(st);
  return play(engine, game, (_, now, frame) => {
    const s = look();
    if (s.frozen && s.last !== 'freeze' && !s.stunned) return strikeFrozen(engine, st, rnd, run, 0, s, now, frame);
    const slot = s.last === 'mirror' ? 1 : 0;
    return viaMirror(s, now, frame, s.frozen || (slot === 1 && s.immune) ? null : slot);
  }, limit);
}

// Puts the mirror down on a random free cell. The boss knocks it back to hand when it touches it;
// `put` sets it down there again, as a player pressing F would.
function standMirror(engine, st, rnd) {
  const solids = engine.getSolidObstacles(st, true, false);
  const boss = st.rooms[8].enemy;
  let cell = null;
  while (!cell) {
    const c = { x: 80 + 40 * Math.floor(rnd() * 21), y: 80 + 40 * Math.floor(rnd() * 14), width: 40, height: 40 };
    if (!solids.some(o => engine.checkAABB(c, o)) && dist(c, boss) > 100 && dist(c, st.player) > 60) cell = c;
  }
  const facing = rnd() < 0.5 ? '/' : '\\';
  const put = () => {
    const b = st.rooms[8].enemy;
    if (!st.mirror.held || dist({ x: cell.x + 20, y: cell.y + 20 }, b) < 80 || dist({ x: cell.x + 20, y: cell.y + 20 }, st.player) < 40) return;
    Object.assign(st.mirror, { held: false, x: cell.x, y: cell.y, facing });
  };
  put();
  return { put, cell };
}

// Casts `spells` in turn without a look at what the boss is doing, at least `gap` seconds apart
// ('random': 0 to 3 s, drawn anew after each cast). `beam` adds a third slot of beam fire shot at
// the boss: 0 whenever it is ready, else every `beam` seconds. `mirror` starts with the mirror
// standing, and `replace` sets it up again each time it has been knocked to hand; the spells are
// aimed at it (`aim: 'mirror'`) or at the boss.
function blindPlayer(engine, seed, {
  spells = ['area-fire-delay', 'projectile-ice-delay'], gap = 0, beam = null, mirror = false, replace = false, aim = 'boss', limit = 90
} = {}) {
  // One form, one element: the steady fire is a bolt when `spells` already holds the beam.
  const steady = spells.some(s => s.startsWith('beam-')) ? 'projectile-fire' : 'beam-fire';
  const game = setup(engine, seed, ...spells, ...(beam === null ? [] : [steady]));
  const { st, rnd } = game;
  const run = runner(engine, st);
  const standing = mirror ? standMirror(engine, st, rnd) : null;
  const wait = () => (gap === 'random' ? rnd() * 3 : gap);
  // A waiting spell is set off 2 s after it was left, whatever the boss is doing.
  const due = new Map();
  let next = 0;
  let pause = wait();
  let last = -1e9;
  return play(engine, game, (_, now, frame) => {
    if (standing && replace) standing.put();
    const at = standing && aim === 'mirror' ? { x: standing.cell.x + 20, y: standing.cell.y + 20 } : now;
    for (const spell of [...st.pending]) {
      if (frame >= due.get(spell.castId)) engine.castSpell(st, spell.slot);
    }
    const waits = slot => st.pending.some(p => p.slot === slot);
    if (frame - last >= pause / DT && !waits(next) && engine.castSpell(st, next, ...jitter(engine, st, rnd, at.x, at.y))) {
      next = (next + 1) % spells.length;
      last = frame;
      pause = wait();
    }
    if (beam !== null && frame % Math.max(1, Math.round(beam / DT)) === 0) {
      engine.castSpell(st, spells.length, ...jitter(engine, st, rnd, at.x, at.y));
    }
    for (const spell of st.pending) {
      if (!due.has(spell.castId)) due.set(spell.castId, frame + Math.round(2 / DT));
    }
    return run(now, frame);
  }, limit);
}

function summarize(player, seeds) {
  const engine = loadEngine();
  const runs = [];
  for (let seed = 1; seed <= seeds; seed++) runs.push(player(engine, seed));
  const won = runs.filter(r => r.won);
  const mean = (list, key) => (list.length ? list.reduce((s, r) => s + r[key], 0) / list.length : 0);
  return {
    seeds,
    wins: won.length,
    meanWinTime: Number(mean(won, 'time').toFixed(1)),
    meanHeartsLostInWins: Number(mean(won, 'lost').toFixed(2)),
    meanHeartsLostAll: Number(mean(runs, 'lost').toFixed(2))
  };
}

module.exports = {
  play, delayThink, delayPlayer, mirrorPlayer, directPlayer, blindPlayer, summarize,
  DELAY_FREEZE, delayFreezeThink, delayFreezePlayer, delayMirrorPlayer, mirrorFreezePlayer
};

// node tests/web/boss-players.cjs [seeds]
if (require.main === module) {
  const seeds = Number(process.argv[2]) || 50;
  const players = {
    delayFreezePlayer, delayMirrorPlayer, mirrorFreezePlayer, delayPlayer, mirrorPlayer, directPlayer,
    blindPlayer
  };
  for (const [name, player] of Object.entries(players)) {
    console.log(name, JSON.stringify(summarize(player, seeds)));
  }
}
