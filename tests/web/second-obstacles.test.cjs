// The second obstacle of a segment (spec 2026-12-23 nhiều chướng ngại).
const test = require('node:test');
const assert = require('node:assert');
const { loadEngine, makeBot, reachablePoints, sweepShots, plain } = require('./harness.cjs');

const engine = loadEngine();
const FORMS = ['beam', 'projectile', 'area'];
const isStream = w => w.id.startsWith('water_stream');

// Segment 2 (Khe Suối): the stream across the eastern hall ----------------

const around = [[340, 360], [340, 560], [880, 560], [880, 360]];

// The stone puzzle with beam-push, ending in the western hall by the gate. A beam of ice takes the
// place of the beam of push, armed back at the checkpoint.
function solved(ice) {
  const rearm = ice === 'beam-ice';
  const bot = makeBot(engine, 1, 'beam-push', ...(rearm ? [] : [ice]));
  bot.go([370, 360]);
  for (let i = 0; i < 6; i++) {
    bot.cast(0, 900, 360);
    bot.wait(0.2);
  }
  bot.go(...around);
  if (rearm) {
    const { x, y } = bot.room().checkpoint.spawn;
    assert.ok(bot.go([x, y]));
    arm(bot, 1, ice);
  }
  return bot;
}

// One bolt freezes one column, so the stream takes two.
function freeze(bot, form, y = bot.st.player.y, wait = 0) {
  for (let i = 0; i < (form === 'projectile' ? 2 : 1); i++) {
    assert.ok(bot.cast(1, bot.st.player.x + 99, y));
    if (wait) bot.wait(wait);
  }
}

const stone = bot => [bot.room().crates[0].x, bot.room().crates[0].y];

for (const form of FORMS) {
  test(`segment 2: from the spawn to the exit, ${form}-ice over the stream`, () => {
    const bot = solved(`${form}-ice`);
    bot.go([960, 360]);
    freeze(bot, form);
    bot.wait(0.8);
    bot.go([1150, 360]);
    assert.equal(bot.st.currentRoomIndex, 2);
    assert.equal(bot.st.stats.resets, 0);
  });

  test(`segment 2: ${form}-ice, a player who does not hurry gets across at least 18 times of 20`, () => {
    let seed = 1;
    const between = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
    let across = 0;
    for (let n = 0; n < 20; n++) {
      const bot = solved(`${form}-ice`);
      const y = between(316, 404);
      bot.go([930, y], [between(form === 'area' ? 940 : 884, 1005), y]);
      freeze(bot, form, y);
      bot.wait(between(0.5, 1.5));
      bot.go([1150, y]);
      if (bot.st.currentRoomIndex === 2 && bot.st.stats.resets === 0) across++;
    }
    assert.ok(across >= 18, `${across}/20`);
  });

  test(`segment 2: ${form}-ice, a fall into the stream returns to the bank with the gate open`, () => {
    const bot = solved(`${form}-ice`);
    bot.go([960, 360]);
    const before = stone(bot);
    const revision = bot.st.roomRevision;
    bot.go([1150, 360]);
    assert.ok(bot.st.roomRevision > revision, 'did not fall');
    bot.wait(0.2);
    const room = bot.room();
    assert.deepStrictEqual(plain([bot.st.player.x, bot.st.player.y]), plain([room.checkpoint.spawn.x, room.checkpoint.spawn.y]));
    assert.deepStrictEqual(stone(bot), before);
    assert.equal(room.plates[0].isPressed, true);
    assert.equal(room.gates[0].isOpen, true);
    freeze(bot, form);
    bot.wait(0.8);
    bot.go([1150, 360]);
    assert.equal(bot.st.currentRoomIndex, 2);
  });
}

// The ice underfoot waits, so it is the walk started too late that falls.
test('segment 2: ice thawed before the way is walked returns to the bank too', () => {
  const bot = solved('beam-ice');
  bot.go([960, 360]);
  freeze(bot, 'beam');
  bot.wait(engine.CONFIG.ICE_DURATION + 0.5);
  bot.go([1050, 360]);
  bot.wait(0.2);
  assert.deepStrictEqual(plain([bot.st.player.x, bot.st.player.y]), plain([bot.room().checkpoint.spawn.x, bot.room().checkpoint.spawn.y]));
  assert.equal(bot.room().gates[0].isOpen, true);
  assert.ok(bot.room().waters.filter(isStream).every(w => !w.isFrozen));
});

// No line along the stream where a beam freezes one piece and the feet are on the next.
test('segment 2: a beam straight ahead freezes everything under the feet, wherever one stands', () => {
  for (let y = 80; y <= 640; y += 1) {
    const bot = makeBot(engine, 1, 'beam-ice');
    bot.room().gates[0].requires = [];
    bot.room().gates[0].isOpen = true;
    bot.room().checkpoint = undefined;
    bot.room().exit = null; // it would end the walk early near the middle
    Object.assign(bot.st.player, { x: 1000, y });
    bot.cast(0, 1099, y);
    const revision = bot.st.roomRevision;
    bot.go([1150, y]);
    assert.ok(bot.st.roomRevision === revision && bot.st.player.x > 1140, `fell at y=${y}`);
  }
});

test('segment 2: there is no way to the exit without ice', () => {
  const bot = makeBot(engine, 1);
  bot.room().gates[0].isOpen = true;
  bot.room().crates = [];
  const east = Math.max(...reachablePoints(engine, bot.st, 4).map(p => p[0]));
  assert.ok(east < 1032, `walked to x=${east}`);
  for (const spell of ['fire', 'push'].flatMap(effect => FORMS.map(form => `${form}-${effect}`))) {
    for (const y of [100, 240, 360, 480, 600]) {
      const shot = makeBot(engine, 1, spell);
      Object.assign(shot.st.player, { x: 1000, y });
      shot.cast(0, 1099, y);
      shot.wait(1);
      const stream = shot.room().waters.filter(isStream);
      assert.ok(stream.length && stream.every(w => !w.isFrozen), `${spell} at y=${y}`);
    }
  }
});

test('segment 2: the line and its spawn lie past the gate, with no way round it', () => {
  const bot = makeBot(engine, 1);
  const room = bot.room();
  const { checkpoint: line, gates: [gate] } = room;
  assert.ok(line.x >= gate.x + gate.width);
  assert.deepStrictEqual(plain([line.y, line.height]), [64, 592]);
  assert.ok(line.spawn.x - engine.CONFIG.PLAYER_RADIUS >= gate.x + gate.width);
  room.crates = []; // the widest floor there can be with the gate shut
  const east = Math.max(...reachablePoints(engine, bot.st, 4).map(p => p[0]));
  assert.ok(east + engine.CONFIG.PLAYER_RADIUS <= gate.x + 1, `walked to x=${east} past a shut gate`);
});

test('segment 2: the objective and the hints speak of the stream', () => {
  const room = engine.createRooms()[1];
  assert.match(room.objectiveVi, /suối/);
  for (const hint of room.hints) assert.match(hint, /suối/i);
  assert.doesNotMatch(room.hints[0], /Băng|Hỏa|Xung Lực|Tia|Sóng|Đạn Thần/);
});

// Segment 6 (Lối Canh): the dock beyond the gate --------------------------

const DOCK = 5;
const floating = (bot, text) => bot.st.floatingTexts.some(t => t.text === text);
const burnt = bot => bot.room().woods[0].destroyed;

function arm(bot, slot, spell) {
  const [form, effect] = spell.split('-');
  assert.ok(engine.assignSpellSlot(bot.st, slot, { version: 2, form, effect, modifier: null }));
}

// The first puzzle, the mirror left in the gallery's way out (A) or carried off (B), then into the hall.
function throughGate(mirrorCarried) {
  const bot = makeBot(engine, DOCK, 'beam-ice', 'projectile-ice');
  Object.assign(bot.st.mirror, { owned: true, held: true });
  assert.ok(bot.go([300, 470], [380, 470], [380, 380]));
  assert.ok(bot.cast(0, 900, 380));
  if (!mirrorCarried) {
    assert.ok(bot.go([380, 460]));
    assert.ok(engine.useMirror(bot.st, 380, 420));
    assert.ok(bot.go([320, 470], [250, 450]));
    bot.wait(6.2);
  } else {
    assert.ok(bot.go([380, 460], [340, 460]));
    if (bot.st.mirror.facing !== '/') engine.rotateMirror(bot.st);
    assert.ok(engine.useMirror(bot.st, 380, 460));
    assert.ok(bot.go([300, 450], [230, 390]));
    bot.wait(3.4);
    assert.ok(bot.cast(1, 380, 460));
    for (let i = 0; i < 60 && !bot.room().enemy.isFrozen; i++) bot.wait(1 / 60);
    bot.wait(0.7);
    assert.ok(bot.go([300, 460], [340, 460]));
    assert.ok(engine.useMirror(bot.st, 380, 460));
    assert.ok(bot.st.mirror.held);
  }
  assert.equal(bot.room().gates[0].isOpen, true);
  assert.ok(bot.go([330, 500], [420, 500], [720, 485]));
  return bot;
}

// Back to the checkpoint past the gate, where the spells are changed, and out again.
function rearm(bot, slot, spell, back = []) {
  const { x, y } = bot.room().checkpoint.spawn;
  assert.ok(bot.go(...[...back].reverse(), [x, y]));
  arm(bot, slot, spell);
  if (back.length) assert.ok(bot.go(...back));
}

// Two pushes down the slot, from the bank.
function sinkStone(bot) {
  rearm(bot, 0, 'beam-push');
  assert.ok(bot.go([730, 500]));
  assert.ok(bot.cast(0, 1000, 500));
  bot.wait(0.5);
  assert.ok(bot.go([770, 500]));
  assert.ok(bot.cast(0, 1000, 500));
  bot.wait(2);
  assert.equal(bot.room().crates.length, 0, 'the stone is sunk');
  rearm(bot, 2, 'beam-fire');
}

function finishNorth(bot) {
  assert.ok(burnt(bot), 'the root burns');
  rearm(bot, 1, 'beam-ice', [[770, 500], [860, 500]]);
  assert.ok(bot.cast(1, 860, 300));
  bot.wait(0.8);
  assert.ok(bot.go([860, 260], [920, 150]));
  assert.equal(bot.st.currentRoomIndex, DOCK + 1);
  assert.equal(bot.st.stats.resets, 0);
}

for (const carried of [false, true]) {
  test(`segment 6: from the spawn to the exit, fire from the sunken stone, mirror ${carried ? 'carried' : 'left behind'}`, () => {
    const bot = throughGate(carried);
    sinkStone(bot);
    assert.ok(bot.go([860, 500]));
    assert.ok(bot.cast(2, 860, 250));
    bot.wait(0.5);
    finishNorth(bot);
  });
}

test('segment 6: from the spawn to the exit, the mirror on the sunken stone and a shot from the bank', () => {
  const bot = throughGate(true);
  sinkStone(bot);
  assert.ok(bot.go([822, 500]));
  if (bot.st.mirror.facing !== '/') engine.rotateMirror(bot.st);
  assert.ok(engine.useMirror(bot.st, 860, 500));
  assert.ok(bot.go([730, 500]));
  assert.ok(bot.cast(2, 860, 500));
  bot.wait(0.5);
  assert.ok(burnt(bot));
  assert.ok(bot.go([822, 500]));
  assert.ok(engine.useMirror(bot.st, 860, 500));
  assert.ok(bot.st.mirror.held);
  assert.ok(bot.go([860, 500]));
  finishNorth(bot);
});

test('segment 6: with the stone still dry no fire reaches the root', () => {
  const open = st => { st.rooms[DOCK].gates = []; st.rooms[DOCK].enemy.isDead = true; };
  const success = st => st.rooms[DOCK].woods[0].destroyed;
  const probe = makeBot(engine, DOCK);
  open(probe.st);
  const every = reachablePoints(engine, probe.st, 20);
  const coarse = (step, test) => every.filter(([x, y]) => test(x) && x % step === 0 && y % step === 0);
  const hall = coarse(40, x => x >= 690);
  const west = coarse(100, x => x < 690);
  assert.ok(hall.length > 5 && west.length > 5, `${hall.length} ${west.length}`);
  const sweep = (spells, points, setup = open, aim) => sweepShots(engine, DOCK, { spells, points, setup, success, aim });
  assert.deepEqual(sweep(['beam-fire', 'projectile-fire'], [...hall, ...west]), []);
  assert.deepEqual(sweep(['area-fire'], every), []);
  // The mirror on the bank, shot at from the hall.
  for (const [x, y] of [[720, 440], [720, 480], [720, 520], [720, 600]]) {
    for (const facing of ['/', '\\']) {
      const setup = st => { open(st); Object.assign(st.mirror, { owned: true, held: false, x, y, facing }); };
      const aim = (px, py, angle) => Math.abs((angle - Math.atan2(y + 20 - py, x + 20 - px) * 180 / Math.PI + 540) % 360 - 180) <= 15;
      assert.deepEqual(sweep(['beam-fire', 'projectile-fire'], hall, setup, aim), []);
    }
  }
});

test('segment 6: the dock stone does not hide that nothing can hold the plate', () => {
  const bot = makeBot(engine, DOCK);
  bot.wait(0.1);
  bot.room().enemy.isDead = true;
  bot.wait(0.1);
  assert.equal(bot.room().crates.length, 1);
  assert.ok(floating(bot, 'KHÔNG CÒN GÌ GIỮ ĐƯỢC ĐĨA'));
});

test('segment 6: a fall into the pond returns past the gate with the stone as it was', () => {
  const bot = throughGate(false);
  const spawn = bot.room().checkpoint.spawn;
  const gateFrame = bot.room().gates[0];
  assert.ok(spawn.x - bot.st.player.radius > gateFrame.x + gateFrame.width);
  sinkStone(bot);
  const revision = bot.st.roomRevision;
  bot.go([860, 420]);
  assert.ok(bot.st.roomRevision > revision, 'did not fall');
  bot.wait(0.2);
  assert.deepStrictEqual(plain([bot.st.player.x, bot.st.player.y]), plain([spawn.x, spawn.y]));
  assert.deepStrictEqual(stone(bot), [760, 480]);
  assert.equal(bot.st.mirror.held, false);
  // The gate shut behind, the mirror on the far side of it: still winnable.
  bot.room().enemy.isDead = true;
  bot.wait(0.2);
  assert.equal(bot.room().gates[0].isOpen, false);
  bot.wait(3);
  sinkStone(bot);
  assert.ok(bot.go([860, 500]));
  assert.ok(bot.cast(2, 860, 250));
  bot.wait(0.5);
  assert.ok(burnt(bot));
  bot.wait(2);
  rearm(bot, 1, 'beam-ice', [[770, 500], [860, 500]]);
  assert.ok(bot.cast(1, 860, 300));
  bot.wait(0.8);
  assert.ok(bot.go([860, 260], [920, 150]));
  assert.equal(bot.st.currentRoomIndex, DOCK + 1);
});

test('segment 6: a stone pushed back to the first room is weight again', () => {
  const bot = makeBot(engine, DOCK);
  bot.wait(0.1);
  Object.assign(bot.room().crates[0], { x: 440, y: 480 });
  bot.room().enemy.isDead = true;
  bot.wait(0.1);
  assert.ok(!floating(bot, 'KHÔNG CÒN GÌ GIỮ ĐƯỢC ĐĨA'));
});
