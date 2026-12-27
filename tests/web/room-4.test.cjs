// Room 4: one canal carries the stone and is the guard's only bridge. The routes are played from
// the spawn in real time; the slow searches are in room-4-sweep.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 3;
const WEST = [100, 340];
// The stone's nook: up from under the breakwater, then west to behind the stone.
const TO_NOOK = [[140, 520], [830, 520], [830, 340]];
const guard = bot => bot.room().enemy;
const frozen = bot => bot.room().waters.filter(w => w.isFrozen).length;
const onPlate = bot => bot.room().crates.some(c => engine.checkAABB(c, bot.room().plates[0]));

function atNook(...spells) {
  const bot = makeBot(engine, ROOM, ...spells);
  assert.equal(bot.go(...TO_NOOK), true);
  return bot;
}
const freeze = (bot, slot = 0) => assert.equal(bot.cast(slot, ...WEST), true);
function until(bot, condition, seconds = 8) {
  for (let i = 0; i < seconds * 60 && !condition(); i++) bot.wait(1 / 60);
  assert.ok(condition(), 'waited too long');
}
// Casts at the guard as soon as the slot is ready, aiming where it is then.
function castAtGuard(bot, slot) {
  until(bot, () => bot.st.slotCooldowns[slot].left === 0);
  assert.equal(bot.cast(slot, guard(bot).x, guard(bot).y), true);
}
function leave(bot) {
  assert.equal(onPlate(bot), true, 'the stone is on the plate');
  assert.equal(guard(bot).isDead, true, 'the guard is down');
  bot.wait(0.1);
  assert.equal(bot.room().gates[0].isOpen, true);
  bot.go([bot.st.player.x, 520], [930, 520], [940, 390], [1160, 360]);
  assert.equal(bot.st.currentRoomIndex, ROOM + 1);
  assert.equal(bot.st.stats.resets, 0);
}

// Routes ----------------------------------------------------------------

for (const push of ['area-push', 'projectile-push']) {
  test(`room 4, one bridge for both: freeze, ${push}, then stand behind the breakwater`, () => {
    const bot = atNook('beam-ice', push);
    freeze(bot);
    bot.wait(0.8);
    assert.equal(bot.cast(1, ...WEST), true);
    bot.wait(0.8);
    assert.equal(onPlate(bot), true);
    bot.go([780, 430], [600, 460]);
    until(bot, () => guard(bot).isDead);
    leave(bot);
  });
}

test('room 4, two bridges: the stone holds the guard on the ice, the second ice carries the stone', () => {
  const bot = atNook('beam-ice', 'projectile-push');
  freeze(bot);
  bot.wait(engine.CONFIG.ICE_DURATION + 1);
  assert.equal(guard(bot).isDead, true);
  freeze(bot);
  bot.wait(0.6);
  assert.equal(bot.cast(1, ...WEST), true);
  bot.wait(0.8); // the bolt flies
  leave(bot);
});

test('room 4, burn the bridge: fire melts the ice under the guard', () => {
  const bot = atNook('beam-ice', 'area-fire', 'projectile-push');
  freeze(bot);
  bot.wait(1);
  assert.equal(bot.cast(1, ...WEST), true);
  assert.equal(guard(bot).isDead, true);
  assert.equal(guard(bot).hp, 3, 'drowned, not burned');
  bot.wait(0.5);
  freeze(bot);
  bot.wait(0.5);
  assert.equal(bot.cast(2, ...WEST), true);
  bot.wait(0.8); // the bolt flies
  leave(bot);
});

test('room 4, shoved back: pushing it each time it nears the end of the ice drowns it', () => {
  const bot = atNook('beam-ice', 'projectile-push', 'area-push');
  freeze(bot);
  bot.wait(0.4);
  let slot = 1;
  assert.equal(bot.cast(slot, ...WEST), true);
  for (let i = 0; i < (engine.CONFIG.ICE_DURATION + 1) * 60 && !guard(bot).isDead; i++) {
    if (guard(bot).x > 690 && engine.castSpell(bot.st, 3 - slot, guard(bot).x, guard(bot).y)) slot = 3 - slot;
    bot.wait(1 / 60);
  }
  leave(bot);
});

test('room 4, spikes: let it cross, then shove it back onto them', () => {
  const bot = atNook('beam-ice', 'projectile-push', 'area-push');
  freeze(bot);
  bot.wait(0.6);
  assert.equal(bot.cast(1, ...WEST), true);
  bot.go([850, 340], [850, 520], [950, 590]);
  until(bot, () => Math.hypot(guard(bot).x - bot.st.player.x, guard(bot).y - bot.st.player.y) <= 110);
  castAtGuard(bot, 2);
  assert.equal(guard(bot).isDead, true);
  leave(bot);
});

test('room 4, fire: let it cross, then burn it', () => {
  const bot = atNook('beam-ice', 'area-push', 'projectile-fire');
  freeze(bot);
  bot.wait(0.6);
  assert.equal(bot.cast(1, ...WEST), true);
  bot.go([830, 520], [900, 520]);
  until(bot, () => guard(bot).x > 800 || guard(bot).y > 390);
  while (!guard(bot).isDead) castAtGuard(bot, 2);
  leave(bot);
});

// The gate --------------------------------------------------------------

test('room 4: the stone on the plate is not enough while the guard lives', () => {
  const bot = atNook('beam-ice', 'projectile-push');
  freeze(bot);
  bot.wait(0.5);
  assert.equal(bot.cast(1, ...WEST), true);
  bot.wait(0.8); // the bolt flies
  assert.equal(bot.room().plates[0].isPressed, true);
  assert.equal(guard(bot).isDead, false);
  assert.equal(bot.room().gates[0].isOpen, false);
});

test('room 4: a dead guard is not enough while the plate is empty', () => {
  const bot = atNook('beam-ice');
  freeze(bot);
  bot.wait(engine.CONFIG.ICE_DURATION + 1);
  assert.equal(guard(bot).isDead, true);
  assert.equal(bot.room().plates[0].isPressed, false);
  assert.equal(bot.room().gates[0].isOpen, false);
});

// The naive solve -------------------------------------------------------

// Freeze, push once, then do one of the things a player might. The stone always arrives; the guard
// may drown only now and then: it is alive in 27 of these 32 fixed runs.
test('room 4: freeze and one push leaves the guard alive in at least 75% of 32 runs', () => {
  const after = {
    stay: () => {},
    gate: bot => bot.go([830, 520], [940, 390]),
    south: bot => bot.go([830, 520]),
    west: bot => bot.go([830, 520], [500, 520])
  };
  let runs = 0;
  let alive = 0;
  for (const push of ['area-push', 'projectile-push']) {
    for (const delay of [0.3, 1, 1.5, 2]) {
      for (const [name, move] of Object.entries(after)) {
        const bot = atNook('beam-ice', push);
        freeze(bot);
        bot.wait(delay);
        assert.equal(bot.cast(1, ...WEST), true);
        bot.wait(0.3);
        assert.equal(onPlate(bot), true, `${push} ${delay} ${name}`);
        const revision = bot.st.roomRevision;
        move(bot);
        bot.wait(engine.CONFIG.ICE_DURATION + 1);
        runs++;
        // A reset means the guard got the player, so it was alive.
        if (bot.st.roomRevision !== revision || !guard(bot).isDead) alive++;
      }
    }
  }
  assert.ok(alive >= runs * 0.75, `${alive} of ${runs}`);
});

// The nook's floor, the ceiling included: a player walking north stops against it.
for (const [x, y] of [[815, 300], [830, 346], [860, 300], [860, 346]]) {
  test(`room 4: after the naive solve the guard leaves the canal for a player walking to (${x}, ${y})`, () => {
    const bot = atNook('beam-ice', 'projectile-push');
    bot.go([x, y]);
    freeze(bot);
    bot.wait(0.5);
    assert.equal(bot.cast(1, ...WEST), true);
    bot.wait(3.6);
    assert.equal(guard(bot).isDead, false);
    assert.ok(guard(bot).x - guard(bot).radius >= 720, `still over the canal at x=${guard(bot).x}`);
    // Whatever corner it may rest against, a step south brings it on.
    const hp = bot.st.player.hp;
    bot.go([830, 420]);
    until(bot, () => bot.st.player.hp < hp || bot.st.stats.resets > 0);
  });
}

// What the player can see and reach --------------------------------------

test('room 4: before any ice, the guard moves along its edge of the canal after the player', () => {
  const bot = makeBot(engine, ROOM);
  bot.wait(2);
  const west = guard(bot).x;
  bot.go([140, 520], [940, 520]);
  bot.wait(2);
  assert.ok(guard(bot).x > west + 100, `${west} to ${guard(bot).x}`);
  assert.ok(guard(bot).y < 320, 'it cannot cross the water');
  assert.equal(frozen(bot), 0);
});

test('room 4: from anywhere in the nook one beam of ice freezes the whole canal', () => {
  for (let x = 815; x <= 940; x += 5) {
    const bot = atNook('beam-ice');
    bot.go([x, 340]);
    assert.ok(bot.st.player.x <= 861, `the nook ends before x=${bot.st.player.x}`);
    freeze(bot);
    assert.equal(frozen(bot), 7, `from x=${bot.st.player.x}`);
  }
});
