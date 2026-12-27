// Room 9, the boss, and the end of the run in room 10.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain, reachablePoints } = require('./harness.cjs');
const {
  play, delayPlayer, mirrorPlayer, directPlayer, DELAY_FREEZE, delayFreezeThink, delayFreezePlayer
} = require('./boss-players.cjs');

const engine = loadEngine();
const DT = 1 / 60;

// The hall of room 9 with the boss at (500, 360), looking at a player who stands to its west.
function arena({ spells = [], px = 420, py = 360 } = {}) {
  const bot = makeBot(engine, 8, ...spells);
  const st = bot.st;
  const room = bot.room();
  const boss = room.enemy;
  Object.assign(boss, { x: 500, y: 360 });
  Object.assign(st.player, { x: px, y: py });
  engine.faceTarget(boss, st.player);
  // A hit that does not come straight from the player, from (fromX, fromY); behind by default.
  const hit = (effect, fromX = 600, fromY = 360, pushX = 0, way = {}) =>
    engine.applySpellEffect(st, st.nextCastId++, effect, 'enemy', boss, pushX, 0, { fromX, fromY, direct: false, ...way });
  // Steps the boss alone, so that the player cannot be in the way of anything else.
  const step = seconds => {
    for (let i = 0; i < Math.round(seconds / DT); i++) engine.updateGame(st, DT);
  };
  return { bot, st, room, boss, hit, step };
}

test('rooms 9 and 10: what lies in them', () => {
  const [nine, ten] = engine.createRooms().slice(8);
  assert.equal(nine.titleVi, 'Đoạn 9: Vết Nứt');
  assert.equal(ten.titleVi, 'Đoạn 10: Điều Được Giấu');
  assert.equal(nine.inscription.text, engine.INSCRIPTIONS[9]);
  assert.equal(ten.inscription.text, engine.INSCRIPTIONS[10]);
  assert.equal(nine.enemy.kind, 'boss');
  assert.ok(nine.enemy.radius <= 22);
  assert.deepEqual(plain(nine.gates.map(g => g.requires)), [['enemy']]);
  assert.deepEqual([nine.spikes.length, nine.waters.length, nine.crates.length], [0, 0, 0]);
  assert.deepEqual([ten.enemy, ten.spikes.length, ten.waters.length, ten.gates.length], [null, 0, 0, 0]);
  assert.equal(ten.exit.targetRoom, null);
  assert.equal(ten.exit.isDoor, true);
  for (const room of [nine, ten]) {
    const all = [...room.walls, ...room.gates, room.exit, ...(room.enemy ? [room.enemy] : [])];
    assert.equal(new Set(all.map(o => o.id)).size, all.length);
  }
});

test('boss: a hit stuns it for a second, and it takes no other then', () => {
  const { st, boss, hit, step } = arena();
  hit('fire');
  hit('fire');
  hit('fire');
  assert.deepEqual([boss.hp, boss.stunTimer], [2, 1]);
  const at = [boss.x, boss.y];
  Object.assign(st.player, { x: 500, y: 390 });
  step(0.9);
  assert.deepEqual([boss.x, boss.y], at, 'it stands');
  assert.deepEqual(plain(boss.facing), { x: 0, y: 1 }, 'but turns');
  assert.equal(st.player.hp, 5, 'and does no harm');
  step(0.2);
  assert.equal(st.player.hp, 5, 'then it warns before it strikes');
  step(engine.CONFIG.STRIKE_WINDUP);
  assert.equal(st.player.hp, 4);
  // The second wound has to come another way.
  hit('fire', 500, 260, 0, { bent: true });
  assert.equal(boss.hp, 1);
});

test('boss: three delayed waves landing together count once', () => {
  const { bot, st, boss } = arena({ spells: ['area-fire-delay', 'beam-fire-delay', 'projectile-fire-delay'], px: 570 });
  for (const slot of [0, 1, 2]) assert.ok(engine.castSpell(st, slot, 500, 360));
  st.player.x = 380;
  boss.stunTimer = 0;
  for (let i = 0; i < 140; i++) { // the bolt flies
    if (i === 120) {
      for (const slot of [0, 1, 2]) assert.ok(engine.castSpell(st, slot));
    }
    // Held still, so that the three surely reach it.
    Object.assign(boss, { x: 500, y: 360 });
    bot.wait(DT);
  }
  assert.equal(st.pending.length, 0);
  assert.equal(boss.hp, 2);
});

test('boss: faster with each hit taken', () => {
  for (const [hits, speed] of engine.CONFIG.ENEMIES.boss.speeds.entries()) {
    const { boss, hit, step } = arena({ px: 120 });
    for (let i = 0; i < hits; i++) {
      boss.stunTimer = 0;
      hit('fire', 600, 360, 0, { bent: i % 2 === 1 });
    }
    boss.stunTimer = 0;
    const x = boss.x;
    step(0.5);
    assert.ok(Math.abs(x - boss.x - speed / 2) < 2, `${hits} hits: ${x - boss.x}`);
  }
});

test('boss: ice from outside the arc holds it for the freeze time, then it is immune for 5 s', () => {
  const { st, boss, hit, step } = arena({ px: 120 });
  hit('ice', 420, 360);
  assert.equal(boss.isFrozen, false, 'the shield stops ice from the front');
  hit('ice');
  assert.equal(boss.isFrozen, true);
  step(engine.CONFIG.FREEZE_DURATION - 0.5);
  hit('ice');
  assert.ok(boss.freezeTimer < 0.6, 'no second ice while frozen');
  step(0.6);
  assert.equal(boss.isFrozen, false);
  step(4.8);
  Object.assign(boss, { x: 500, y: 360 });
  hit('ice');
  assert.equal(boss.isFrozen, false);
  assert.ok(st.floatingTexts.some(t => t.text === 'MIỄN BĂNG'));
  step(0.3);
  Object.assign(boss, { x: 500, y: 360 });
  hit('ice');
  assert.equal(boss.isFrozen, true);
});

test('boss: a hit ends the freeze, and the immunity starts', () => {
  const { boss, hit } = arena();
  hit('ice');
  hit('fire');
  assert.deepEqual([boss.hp, boss.isFrozen, boss.immuneTimer, boss.stunTimer], [2, false, 5, 1]);
});

test('boss: push from outside the arc moves it one cell', () => {
  const { boss, hit } = arena();
  hit('push', 420, 360, 1);
  assert.equal(boss.x, 500, 'the shield stops a push from the front');
  hit('push', 600, 360, -1);
  assert.equal(Math.round(boss.x), 460);
});

test('boss: the mirror goes back to hand when it touches it', () => {
  const { st, boss, step } = arena({ px: 120 });
  Object.assign(st.mirror, { owned: true, held: false, x: 400, y: 340 });
  step(1.5);
  assert.deepEqual([st.mirror.held, st.mirror.x], [true, null]);
  assert.ok(st.events.includes('knock'));
  assert.ok(st.floatingTexts.some(t => t.text === 'GƯƠNG BỊ HẤT VỀ TAY!'));
  assert.ok(boss.x < 420, `it walked on: ${boss.x}`);
});

test('boss: on its knees it is out of the fight, and the gate opens', () => {
  const { bot, st, room, boss, hit, step } = arena({ px: 560 });
  for (let i = 0; i < 3; i++) {
    boss.stunTimer = 0;
    hit('fire', 500, 260, 0, { bent: i % 2 === 1 });
  }
  assert.deepEqual([boss.hp, boss.isDefeated, boss.isDead], [0, true, false]);
  const texts = [...st.reactionLogs, ...st.floatingTexts].map(t => t.text).join(' ');
  assert.ok(texts.includes('Kẻ Giữ Vết Nứt quỳ xuống'));
  assert.ok(!/chết|tiêu diệt/i.test(texts));
  Object.assign(st.player, { x: boss.x + 10, y: boss.y });
  const at = [boss.x, boss.y];
  step(2);
  assert.deepEqual([boss.x, boss.y], at);
  assert.equal(st.player.hp, 5);
  assert.ok(room.gates[0].isOpen);
  assert.equal(engine.isRectOccupied(st, room, { x: boss.x - 40, y: boss.y - 10, width: 20, height: 20 }), false, 'weighs on nothing');
  // Shots fly over it.
  st.floatingTexts = [];
  hit('ice');
  assert.equal(boss.isFrozen, false);
  engine.assignSpellSlot(st, 0, { version: 2, form: 'projectile', effect: 'fire', modifier: null });
  Object.assign(st.player, { x: 420, y: 360 });
  engine.castSpell(st, 0, 600, 360);
  bot.wait(0.3);
  assert.equal(st.projectiles.length, 1);
});

test('boss: entering or resetting the room restores it', () => {
  const { bot, st, boss, hit } = arena();
  hit('fire');
  engine.resetCurrentRoom(st);
  assert.notEqual(bot.room().enemy, boss);
  assert.deepEqual([bot.room().enemy.hp, bot.room().enemy.x, bot.room().enemy.isDefeated], [3, 780, false]);
});

// A chaser that walked straight at the player would stop against a pillar square to its way.
test('boss: there is no floor where standing still keeps it off', () => {
  const st = makeBot(engine, 8).st;
  const points = reachablePoints(engine, st, 40);
  assert.ok(points.length > 250, `${points.length}`);
  const starts = [[780, 360], [500, 100], [120, 610], [900, 610]];
  const held = [];
  for (const [i, [x, y]] of points.entries()) {
    // Each point from one start in turn, and from the one straight across a pillar.
    for (const [bx, by] of [starts[i % starts.length], [x < 500 ? 900 : 100, y]]) {
      const boss = st.rooms[8].enemy;
      if (engine.getSolidObstacles(st).some(o => engine.checkAABB({ x: bx - 22, y: by - 22, width: 44, height: 44 }, o))) continue;
      Object.assign(boss, { x: bx, y: by });
      Object.assign(st.player, { x, y, graceTimer: 0, hp: 5 });
      // Far enough for the longest way at 100 px/s, round a pillar or two.
      for (let t = 0; t < 14 && st.player.hp === 5; t += 0.05) engine.updateEnemy(st, 0.05);
      if (st.player.hp === 5) held.push({ x, y, bx, by, at: [Math.round(boss.x), Math.round(boss.y)] });
    }
  }
  assert.deepEqual(held.slice(0, 5), [], `${held.length} held`);
});

// The boss once dropped a pillar corner while still inside its margin and jittered there for good.
test('boss: it never sticks at a pillar corner', () => {
  for (const [px, py] of [[302, 538], [346, 538], [350, 538], [274, 186]]) {
    for (const [dt, step] of [[1 / 60, 40], [0.1, 40], [1 / 60, 0]]) {
      const st = makeBot(engine, 8).st;
      const boss = st.rooms[8].enemy;
      const starts = [[383, 540]];
      if (step) for (let x = 100; x < 920; x += step) for (let y = 100; y < 640; y += step) starts.push([x, y]);
      for (const [bx, by] of starts) {
        if (engine.getSolidObstacles(st).some(o => engine.checkAABB({ x: bx - 22, y: by - 22, width: 44, height: 44 }, o))) continue;
        Object.assign(boss, { x: bx, y: by });
        Object.assign(st.player, { x: px, y: py, graceTimer: 0, hp: 5 });
        for (let t = 0; t < 14 && st.player.hp === 5; t += dt) engine.updateEnemy(st, dt);
        assert.ok(st.player.hp < 5, `player ${px},${py}, boss from ${bx},${by}, dt ${dt}`);
      }
    }
  }
});

test('boss: straight casts never hurt it, not in 60 s', () => {
  // Standing still in front of it, hit or be hit.
  const { bot, st, boss } = arena({ spells: ['beam-fire', 'projectile-fire', 'area-ice'], px: 300 });
  let casts = 0;
  for (let frame = 0; frame < 60 / DT; frame++) {
    for (const slot of [0, 1, 2]) casts += engine.castSpell(st, slot, boss.x, boss.y) ? 1 : 0;
    st.player.hp = 5;
    bot.wait(DT);
    assert.equal(boss.hp, 3);
    assert.equal(boss.isFrozen, false);
  }
  assert.ok(casts > 90, `${casts}`);
  // Running round the hall and casting at it.
  for (const spell of ['beam-fire', 'projectile-fire', 'area-fire']) {
    assert.equal(directPlayer(engine, 1, 60, spell).won, false, spell);
  }
});

// Simulated players who see 0.3 s late; `node tests/web/boss-players.cjs` runs many more. One
// method alone lands a single wound; any two of the three win.
test('boss: the delay alone wounds it once', () => {
  for (const seed of [1, 2]) {
    const run = delayPlayer(engine, seed, 45);
    assert.deepEqual([run.won, run.hp], [false, 2], `seed ${seed}`);
  }
});

test('boss: the mirror alone wounds it once', () => {
  for (const seed of [1, 2]) {
    const run = mirrorPlayer(engine, seed, 60);
    assert.deepEqual([run.won, run.hp], [false, 2], `seed ${seed}`);
  }
});

// The plan asks 16 of 20. Measured here: 18 of 20 at full speed, 17 at 80%, none when the boss is
// seen 0.8 s late (this player then misjudges how near it is). The mirror players, 15 and 10 of
// 20 asked, are in boss-informed-*.test.cjs: each takes minutes.
test('boss: delay with freeze wins', () => {
  let wins = 0;
  for (let seed = 1; seed <= 20; seed++) wins += delayFreezePlayer(engine, seed).won ? 1 : 0;
  assert.ok(wins >= 16, `${wins} of 20`);
});

test('one run from room 1 to the summary', () => {
  const bot = makeBot(engine, 0);
  const st = bot.st;
  const arm = (...spells) => spells.forEach((spell, slot) => {
    const [form, effect, modifier] = spell.split('-');
    assert.ok(engine.assignSpellSlot(st, slot, { version: 2, form, effect, modifier: modifier || null }), spell);
  });
  const inRoom = number => assert.equal(st.currentRoomIndex, number - 1, `room ${number}`);
  const shoot = (slot, x, y, wait) => {
    assert.ok(bot.cast(slot, x, y));
    bot.wait(wait);
  };
  const mirror = (x, y) => assert.ok(engine.useMirror(st, x, y));

  arm('projectile-ice', 'beam-fire');
  bot.go([380, 360]);
  shoot(0, 600, 360, 1.1);
  shoot(0, 600, 360, 1.1);
  // At the table by the mark the bolt takes Push instead.
  bot.go([520, 360]);
  arm('projectile-push');
  bot.go([660, 500]);
  shoot(0, 900, 500, 0.8);
  shoot(0, 900, 500, 0.8);
  bot.go([660, 360], [980, 360]);
  shoot(1, 1052, 360, 0.8);
  bot.go([1160, 360]);

  inRoom(2);
  arm('beam-push', 'area-ice');
  bot.go([370, 360]);
  for (let i = 0; i < 6; i++) shoot(0, 900, 360, 0.2);
  bot.go([340, 360], [340, 560], [880, 560], [880, 360], [930, 360]);
  shoot(1, 1100, 360, 0.8);
  bot.go([1150, 360]);

  inRoom(3);
  arm('beam-ice', 'projectile-push');
  bot.go([320, 360], [320, 180], [386, 180]);
  shoot(0, 1000, 180, 0);
  shoot(1, 1000, 180, 0.6);
  bot.go([320, 180], [320, 300], [900, 300], [900, 180], [1020, 180], [1020, 360], [1160, 360]);

  inRoom(4);
  arm('beam-ice', 'projectile-push');
  bot.go([140, 520], [830, 520], [830, 340]);
  shoot(0, 100, 340, 0.8);
  shoot(1, 100, 340, 0.8);
  bot.go([780, 430], [600, 460]);
  bot.wait(engine.CONFIG.ICE_DURATION - 1);
  assert.equal(bot.room().enemy.isDead, true);
  bot.go([600, 520], [930, 520], [940, 390], [1160, 360]);

  inRoom(5);
  arm('projectile-fire', 'beam-push');
  bot.go([300, 500]);
  mirror(340, 500);
  // The first gate: the mirror in the pocket turns fire onto the roots, then the stone is pushed home.
  bot.go([92, 512], [92, 340], [338, 340]);
  mirror(380, 340);
  shoot(0, 380, 340, 0.2);
  bot.go([92, 340], [92, 420], [146, 420]);
  for (let i = 0; i < 3; i++) shoot(1, 900, 420, 1.2);
  bot.go([92, 420], [92, 340], [338, 340]);
  mirror(380, 340);
  assert.equal(bot.room().gates.find(gate => gate.id === 'gate_r5b').isOpen, true);
  bot.go([92, 340], [92, 512], [520, 512]);
  arm('beam-ice', 'projectile-push'); // back at the checkpoint
  bot.go([520, 500], [520, 300], [780, 270], [780, 230]);
  mirror(780, 180);
  shoot(0, 780, 0, 0.3);
  shoot(1, 780, 0, 0.8);
  bot.go([780, 270], [880, 320], [980, 320], [1160, 360]);

  inRoom(6);
  // Room 5's pedestal hands the mirror over as '\\'; the boss player takes it as '/'.
  assert.ok(engine.rotateMirror(st));
  // The mirror in the gallery's only way out holds the guard on the plate.
  arm('beam-ice');
  bot.go([300, 470], [380, 470], [380, 380]);
  shoot(0, 900, 380, 0.1);
  bot.go([380, 460]);
  mirror(380, 420);
  bot.go([320, 470], [250, 450]);
  bot.wait(engine.CONFIG.ICE_DURATION - 0.8); // the ice behind the guard is gone, and holds it in
  bot.go([330, 500], [420, 500], [720, 485]);
  // The dock: sink the stone, stand on it, burn the root, ice the way north.
  arm('beam-push');
  bot.go([730, 500]);
  shoot(0, 1000, 500, 0.5);
  bot.go([770, 500]);
  shoot(0, 1000, 500, 2);
  arm('beam-fire');
  bot.go([860, 500]);
  shoot(0, 860, 250, 0.5);
  bot.wait(2);
  bot.go([770, 500], [724, 580]); // back to the checkpoint
  arm('beam-ice');
  bot.go([770, 500], [860, 500]);
  shoot(0, 860, 300, 0.8);
  bot.go([860, 260], [920, 150]);

  // Way A: leave the push before the alcove, then take the plate.
  inRoom(7);
  bot.go([220, 360], [300, 360], [300, 220]);
  arm('beam-push-delay');
  shoot(0, 900, 220, 0);
  bot.go([424, 364]);
  bot.wait(2);
  bot.release(0);
  bot.wait(0.2);
  bot.go([880, 360], [1160, 360]);

  // The wave lights the two entrance lamps, then is left over the pool while the plate is held.
  inRoom(8);
  arm('area-fire-delay', 'beam-ice');
  bot.go([255, 200]);
  shoot(0, 400, 200, 2);
  bot.release(0);
  bot.wait(0.1);
  bot.go([290, 360], [370, 360], [520, 360]);
  shoot(1, 700, 360, 0);
  bot.go([660, 360]);
  shoot(0, 900, 360, 0);
  bot.go([752, 345], [775, 262], [800, 260]);
  bot.wait(1.3);
  bot.release(0);
  bot.wait(0.2);
  bot.go([720, 280], [720, 540], [900, 540], [900, 360], [1160, 360]);

  inRoom(9);
  // Delayed fire, delayed ice, a straight shot into its back, delayed fire again.
  arm(...DELAY_FREEZE);
  // The simulated player is not sure to make it; this stretch of luck is one that does.
  let seed = 0;
  const rnd = () => ((seed = (seed * 16807 + 1) % 2147483647) / 2147483647);
  const fight = play(engine, { bot, st }, delayFreezeThink(engine, st, rnd), 150);
  assert.ok(fight.won, JSON.stringify(fight));
  bot.wait(0.1);
  bot.go([900, 130], [900, 360], [1160, 360]);

  inRoom(10);
  assert.equal(st.isCompleted, false);
  bot.go([640, 360]);
  bot.wait(0.1);
  assert.ok(st.readInscriptions.includes(10));
  bot.go([1180, 360]);
  assert.equal(st.isCompleted, true);
  assert.equal(st.stats.hints, 0);
  assert.ok(st.stats.time > 60 && st.stats.casts > 15, JSON.stringify(st.stats));
});
