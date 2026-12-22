const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain, reachablePoints, linesThroughSlit } = require('./harness.cjs');

const engine = loadEngine();
const FORMS = ['beam', 'projectile'];
const enemyOf = bot => bot.room().enemy;
const gate = (bot, id) => bot.room().gates.find(g => g.id === id);

test('the rooms run 4 to 8 and the last one ends the run', () => {
  const rooms = engine.createRooms();
  assert.deepEqual(plain(rooms.slice(3).map(r => r.exit.targetRoom)), [4, 5, 6, 7, 8, 9, null]);
  assert.equal(rooms[4].titleVi, 'Khu 5: Chiếc Gương');
  assert.equal(rooms[5].titleVi, 'Khu 6: Góc Khuất');
  assert.equal(rooms[4].inscription.text, engine.INSCRIPTIONS[5]);
  assert.equal(rooms[5].inscription, undefined);
  assert.equal(rooms[5].spikes.length, 0);
});

for (const form of FORMS) {
  test(`room 5 solution with ${form}: the shot finds the dummy, the mirror opens the way`, () => {
    const bot = makeBot(engine, 4, `${form}-fire`);
    bot.cast(0, 900, 380);
    bot.wait(1.5);
    assert.equal(bot.room().dummy.hitCount, 1);
    assert.equal(bot.room().woods[0].destroyed, false);

    assert.ok(bot.go([450, 380]));
    assert.ok(engine.useMirror(bot.st, 480, 380));
    assert.ok(bot.st.mirror.owned);
    bot.wait(2);
    assert.ok(gate(bot, 'gate_r5').isOpen);
    bot.cast(0, 900, 380);
    bot.wait(1.5);
    assert.ok(bot.room().woods[0].destroyed);
    bot.go([640, 380], [960, 380], [1160, 380]);
    assert.equal(bot.st.currentRoomIndex, 5);
    assert.ok(bot.st.mirror.held);
  });

  test(`room 6 solution with ${form}: niche, lure, hold the guard at the wall, side hit, stone`, () => {
    const bot = makeBot(engine, 5, `${form}-fire`, 'beam-push');
    bot.st.mirror.owned = bot.st.mirror.held = true;

    // Mirror into the niche through the west slit, then fire into it.
    assert.ok(bot.go([570, 380]));
    assert.ok(engine.useMirror(bot.st, 620, 380));
    assert.deepEqual([bot.st.mirror.x, bot.st.mirror.y], [600, 360]);
    bot.cast(0, 620, 380);
    bot.wait(1.2);
    assert.ok(bot.room().woods[0].destroyed);
    assert.equal(enemyOf(bot).isDead, false);
    assert.ok(engine.useMirror(bot.st, 620, 380));
    assert.ok(bot.st.mirror.held);

    // Lure: the guard walks onto the passage plate and lets itself out, to the east.
    bot.go([500, 380], [500, 520], [740, 520], [740, 380], [900, 380], [900, 600]);
    bot.wait(1);
    assert.ok(enemyOf(bot).x - enemyOf(bot).radius > 800, 'the guard is east of the wall');

    // Back over the top: chasing west, the guard is held against the wall's east face.
    bot.go([940, 600], [940, 380], [720, 380], [720, 500]);
    bot.wait(1);
    assert.equal(Math.round(enemyOf(bot).x), 816);

    // Mirror beside the wall, below its end, then a shot along its row from the west.
    bot.go([740, 580], [780, 580]);
    assert.ok(engine.useMirror(bot.st, 820, 580));
    assert.deepEqual([bot.st.mirror.x, bot.st.mirror.y], [800, 560]);
    assert.ok(bot.go([640, 580]));

    // The slack: how long, without a break, casting now would beat it.
    let run = 0;
    let slack = 0;
    for (let frame = 0; frame < 180; frame++) {
      const copy = structuredClone(bot.st);
      engine.castSpell(copy, 0, 820, 580);
      for (let i = 0; i < 60 && !copy.rooms[5].enemy.isDead; i++) engine.updateGame(copy, 1 / 60);
      run = copy.rooms[5].enemy.isDead ? run + 1 : 0;
      slack = Math.max(slack, run);
      bot.wait(1 / 60);
    }
    assert.ok(slack / 60 >= 0.7, `slack ${(slack / 60).toFixed(2)} s`);
    assert.equal(run, 180, 'and it is still open at the end');

    bot.cast(0, 820, 580);
    bot.wait(1.5);
    assert.ok(enemyOf(bot).isDead);
    assert.equal(bot.st.stats.resets, 0);
    assert.equal(bot.st.player.hp, engine.CONFIG.PLAYER_MAX_HP);
    assert.equal(gate(bot, 'gate_r6').isOpen, false);

    // The stone, pushed from behind the slit at the west end of its channel.
    assert.ok(bot.go([640, 480], [170, 480], [170, 628]));
    for (let i = 0; i < 4; i++) {
      bot.cast(1, 900, 628);
      bot.wait(1.3);
    }
    assert.equal(Math.round(bot.room().crates[0].x), 420);
    assert.ok(gate(bot, 'gate_r6').isOpen);
    bot.go([170, 440], [700, 440], [700, 380], [900, 380], [900, 360], [1160, 360]);
    assert.equal(bot.st.currentRoomIndex, 6);
  });
}

test('room 5 cannot be left without the mirror', () => {
  const bot = makeBot(engine, 4, 'area-fire');
  assert.ok(bot.go([450, 344], [560, 344], [640, 380]));
  bot.cast(0, 700, 380);
  bot.wait(0.5);
  assert.ok(bot.room().woods[0].destroyed, 'Area may burn the fence');
  assert.equal(bot.st.mirror.owned, false);
  assert.equal(gate(bot, 'gate_r5').isOpen, false);
  assert.equal(bot.go([1160, 380]), false);
  assert.equal(bot.st.currentRoomIndex, 4);
  const points = reachablePoints(engine, bot.st);
  assert.ok(points.every(([x]) => x < 900), 'nothing past the gate is reachable');
});

test('room 6: the guard cannot leave its pen while the fence stands', () => {
  const bot = makeBot(engine, 5, 'beam-push');
  for (const target of [[540, 380], [540, 80], [800, 80], [900, 380], [800, 500], [140, 80]]) {
    bot.st.player.x = target[0];
    bot.st.player.y = target[1];
    bot.wait(4);
    assert.ok(enemyOf(bot).y + enemyOf(bot).radius <= 256, `guard stayed above the fence (${target})`);
  }
});

test('room 6: luring the shield guard onto the plate does not open the gate', () => {
  const bot = makeBot(engine, 5);
  bot.room().woods[0].destroyed = true;
  // At the open end of the channel, with the player just past the plate to draw it down.
  Object.assign(enemyOf(bot), { x: 443, y: 540 });
  bot.st.player.x = 396;
  bot.st.player.y = 628;
  const plate = bot.room().plates.find(p => p.id === 'plate_r6');
  bot.wait(2);
  assert.ok(plate.isPressed);
  assert.equal(bot.room().crates[0].x, 260, 'the stone is elsewhere');
  assert.ok(bot.st.player.x + 14 < plate.x, 'and so is the player');
  assert.equal(gate(bot, 'gate_r6').isOpen, false);
});

test('room 6: a stone pushed the wrong way stops at the slit and comes back', () => {
  const bot = makeBot(engine, 5, 'beam-push');
  // From the channel's open end the first push goes west.
  bot.st.player.x = 380;
  bot.st.player.y = 628;
  for (let i = 0; i < 3; i++) {
    bot.cast(0, 100, 628);
    bot.wait(1.3);
  }
  assert.equal(Math.round(bot.room().crates[0].x), 225);
  bot.st.player.x = 170;
  bot.cast(0, 900, 628);
  bot.wait(1.3);
  assert.equal(Math.round(bot.room().crates[0].x), 265);
});

test('room 6: the mirror comes back with R wherever it was left', () => {
  const bot = makeBot(engine, 5);
  bot.st.mirror.owned = bot.st.mirror.held = true;
  bot.go([570, 380]);
  assert.ok(engine.useMirror(bot.st, 620, 380));
  engine.resetCurrentRoom(bot.st);
  assert.ok(bot.st.mirror.held);
});

test('room 6: a real delayed shot from behind gets past the shield', () => {
  const bot = makeBot(engine, 5, 'beam-fire-delay');
  bot.room().woods[0].destroyed = true;
  const guard = enemyOf(bot);
  // Cast from above the guard's back, then stand on its other side: it turns away.
  guard.x = 500;
  guard.y = 500;
  bot.st.player.x = 500;
  bot.st.player.y = 440;
  bot.cast(0, 500, 500);
  bot.st.player.y = 620;
  bot.wait(engine.CONFIG.DELAY_TIME - 0.1);
  assert.equal(guard.isDead, false);
  guard.x = 500;
  guard.y = 500;
  bot.wait(0.2);
  assert.ok(guard.isDead);
});

// Room 6's narrow openings: two slits and the slot the fence sits in. Room 5 has none: its alcove is open to the player.
// The guard is taken out and the stone moved, so only the walls can stop the walk.
const clearFloor = st => {
  const room = st.rooms[5];
  room.woods[0].destroyed = true;
  room.enemy.isDead = true;
  room.crates[0].x = 340;
};
const SLITS = {
  'the niche from the west': { from: 560, dir: [1, 0], across: [362, 398], face: 590 },
  'the slot over the fence from the passage': { from: 680, dir: [-1, 0], across: [248, 288], face: 640 },
  'the stone channel from the west': { from: 180, dir: [1, 0], across: [610, 646], face: 200 },
  'the stone channel from inside': { from: 250, dir: [-1, 0], across: [610, 646], face: 224 }
};

for (const [name, slit] of Object.entries(SLITS)) {
  test(`room 6: the player cannot walk into ${name}`, () => {
    for (const dt of [1 / 60, 0.1]) {
      assert.deepEqual(linesThroughSlit(engine, 5, { ...slit, dt, setup: clearFloor }), [], `dt ${dt}`);
    }
  });
}
