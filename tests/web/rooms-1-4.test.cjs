// Behaviour of rooms 1-4 (indices 0-3), played through the engine.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const engine = loadEngine();
const play = (roomIndex, ...spells) => makeBot(engine, roomIndex, ...spells);
const crate = bot => bot.room().crates[0];
const FORMS = ['projectile', 'beam', 'area'];

// Room 1 ----------------------------------------------------------------

test('room 1 cannot be left without crafting', () => {
  const bot = play(0);
  const cast = engine.castSpell(bot.st, 0, 900, 360);
  assert.equal(bot.go([1000, 360]), true);
  bot.go([1160, 360]);
  assert.equal(cast, false);
  assert.equal(bot.st.currentRoomIndex, 0);
});

for (const form of FORMS) {
  test(`room 1: ${form}-fire opens the way`, () => {
    const bot = play(0, `${form}-fire`);
    bot.go([1000, 360]);
    bot.cast(0, 1060, 360);
    bot.wait(0.5);
    bot.go([1160, 360]);
    assert.equal(bot.st.currentRoomIndex, 1);
  });
}

for (const effect of ['ice', 'push']) {
  test(`room 1: beam-${effect} does not open the way`, () => {
    const bot = play(0, `beam-${effect}`);
    assert.equal(bot.go([1000, 360]), true);
    assert.equal(bot.cast(0, 1060, 360), true);
    bot.wait(0.5);
    bot.go([1160, 360]);
    assert.equal(bot.st.currentRoomIndex, 0);
  });
}

test('room 1: the sandbox stone sinks into the sandbox water, and a reset brings both back', () => {
  const bot = play(0, 'beam-push');
  bot.go([400, 360], [400, 500]);
  for (let i = 0; i < 6; i++) {
    assert.equal(bot.go([crate(bot).x - 40, 500]), true);
    bot.cast(0, 1200, 500);
  }
  assert.equal(bot.room().crates.length, 0);
  assert.deepEqual(plain(bot.room().sunk.map(t => t.id)), ['water_s1']);
  assert.deepEqual(plain(bot.room().waters.map(t => t.id)), ['water_s2']);
  engine.resetCurrentRoom(bot.st);
  assert.deepEqual(plain([crate(bot).x, crate(bot).y]), [480, 480]);
  assert.deepEqual(plain(bot.room().waters.map(t => [t.id, t.isFrozen])), [['water_s1', false], ['water_s2', false]]);
  assert.equal(bot.room().sunk.length, 0);
});

// Room 2 ----------------------------------------------------------------

const room2Exit = [[930, 360], [1150, 360]];
const room2Around = [[340, 360], [340, 560], [880, 560], [880, 360]];

test('room 2: beam-push solves it', () => {
  const bot = play(1, 'beam-push');
  bot.go([370, 360]);
  for (let i = 0; i < 6; i++) {
    bot.cast(0, 900, 360);
    bot.wait(0.2);
  }
  bot.go(...room2Around, ...room2Exit);
  assert.equal(bot.st.currentRoomIndex, 2);
});

test('room 2: freeze the water, cross, area-push solves it', () => {
  const bot = play(1, 'area-ice', 'area-push');
  bot.go([370, 360]);
  bot.cast(0, 900, 360);
  bot.wait(0.2);
  for (let i = 0; i < 7; i++) {
    bot.go([crate(bot).x - 40, 360]);
    bot.cast(1, 900, 360);
    bot.wait(0.1);
  }
  // The ice has thawed since: freeze it again before walking back across.
  bot.go([500, 360]);
  bot.cast(0, 900, 360);
  bot.go(...room2Around, ...room2Exit);
  assert.equal(bot.st.currentRoomIndex, 2);
});

test('room 2: freeze the water, then projectile-push solves it', () => {
  const bot = play(1, 'projectile-ice', 'projectile-push');
  bot.go([370, 360]);
  bot.cast(0, 900, 360);
  bot.wait(0.5);
  for (let i = 0; i < 6; i++) {
    bot.cast(1, 900, 360);
    bot.wait(0.6);
  }
  bot.go(...room2Around, ...room2Exit);
  assert.equal(bot.st.currentRoomIndex, 2);
});

test('room 2: one ice bolt lasts for three push bolts', () => {
  const bot = play(1, 'projectile-ice', 'projectile-push');
  bot.go([370, 360]);
  const start = bot.t;
  bot.cast(0, 900, 360);
  bot.wait(0.2);
  for (let i = 0; i < 3; i++) {
    bot.cast(1, 900, 360);
    bot.wait(0.6);
  }
  assert.ok(bot.t - start < 4, `took ${bot.t - start} s`);
  assert.equal(bot.room().waters[0].isFrozen, true);
  assert.equal(crate(bot).x, 680);
  assert.equal(bot.room().gates[0].isOpen, true);
});

for (const form of FORMS) {
  test(`room 2: ${form}-ice lets out a player the thaw shut into the cell`, () => {
    const bot = play(1, `${form}-ice`);
    bot.go([370, 360]);
    bot.cast(0, 900, 360);
    bot.wait(0.2);
    assert.equal(bot.go([500, 360]), true);
    bot.wait(4);
    assert.ok(bot.st.player.x > 490, 'the player must be inside the cell');
    assert.equal(bot.room().waters[0].isFrozen, false);
    const revision = bot.st.roomRevision;
    bot.cast(0, 100, 360);
    bot.wait(0.2);
    assert.equal(bot.go([370, 360]), true);
    assert.equal(bot.st.roomRevision, revision);
    assert.ok(bot.st.player.x < 380, `still at x=${bot.st.player.x}`);
  });
}

test('room 2: the second hint says that ice melts', () => {
  assert.equal(play(1).room().hints[1],
    'Nước chặn Đạn Thần, còn Tia Năng Lượng lướt qua được. Băng Hàn làm nước đóng thành lối đi, nhưng băng sẽ tan.');
});

for (const spell of ['projectile-push', 'area-push']) {
  for (const y of [318, 360, 402]) {
    const where = y === 360 ? '' : ` (from y=${y})`;
    test(`room 2: ${spell} alone never moves the stone${where}`, () => {
      const bot = play(1, spell);
      assert.equal(bot.go([385, y]), true);
      for (let i = 0; i < 6; i++) {
        assert.equal(bot.cast(0, 900, 360), true);
        bot.wait(0.6);
      }
      assert.equal(crate(bot).x, 560);
      assert.equal(bot.st.currentRoomIndex, 1);
    });
  }
}

test('room 2: gate is shut at the start', () => {
  const bot = play(1);
  assert.equal(bot.go(...room2Around, room2Exit[0]), true);
  assert.ok(Math.abs(bot.st.player.x - room2Exit[0][0]) < 4, 'the player must reach the gate');
  assert.equal(bot.go(room2Exit[1]), false);
  assert.equal(bot.st.currentRoomIndex, 1);
});

// Room 3 ----------------------------------------------------------------

for (const form of FORMS) {
  test(`room 3: ${form}-ice takes the top route`, () => {
    const bot = play(2, `${form}-ice`);
    bot.go([200, 250], [540, 250]);
    bot.cast(0, 900, 250);
    bot.wait(0.5);
    bot.go([1080, 250], [1080, 360], [1160, 360]);
    assert.equal(bot.st.currentRoomIndex, 3);
  });
}

for (const form of FORMS) {
  test(`room 3: fire then ${form}-push takes the bottom route`, () => {
    const bot = play(2, 'beam-fire', `${form}-push`);
    bot.go([200, 470], [580, 470]);
    bot.cast(0, 900, 470);
    bot.wait(0.3);
    bot.go([800, 470]);
    assert.ok(bot.st.player.x < 700, 'the stone must block the corridor before the push');
    for (let i = 0; i < 7 && crate(bot).x < 840; i++) {
      bot.go([Math.max(580, crate(bot).x - (form === 'area' ? 40 : 60)), 470]);
      bot.cast(1, 2000, 470);
      bot.wait(0.5);
    }
    bot.go([800, 470], [800, 410], [1080, 410], [1080, 360], [1160, 360]);
    assert.equal(bot.st.currentRoomIndex, 3);
  });
}

// Room 4 ----------------------------------------------------------------

function pushStoneOntoPlate(bot) {
  for (let i = 0; i < 9; i++) {
    const stone = crate(bot);
    if (stone.x > 724) break;
    if (!bot.go([stone.x - 60, 240])) break;
    assert.equal(bot.cast(0, 2000, 240), true);
    bot.wait(0.15);
  }
}

test('room 4: gate stays shut while the guard lives', () => {
  const bot = play(3, 'beam-push');
  pushStoneOntoPlate(bot);
  assert.equal(bot.room().plates[0].isPressed, true);
  assert.equal(bot.room().enemy.isDead, false);
  assert.equal(bot.room().gates[0].isOpen, false);
});

test('room 4: killing the guard with fire and placing the stone wins', () => {
  const bot = play(3, 'beam-push', 'projectile-fire');
  for (let shot = 0; shot < 8 && !bot.room().enemy.isDead; shot++) {
    const guard = bot.room().enemy;
    bot.cast(1, guard.x, guard.y);
    bot.wait(0.4);
  }
  pushStoneOntoPlate(bot);
  bot.wait(0.1);
  bot.go([640, 150], [900, 150], [930, 360], [1160, 360]);
  assert.equal(bot.st.currentRoomIndex, 4);
});

for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  test(`room 4: pushing the guard into spikes kills it (push ${dx},${dy})`, () => {
    const bot = play(3, 'beam-push');
    const guard = bot.room().enemy;
    const spikes = bot.room().spikes[0];
    const cx = spikes.x + spikes.width / 2;
    const cy = spikes.y + spikes.height / 2;
    const off = (dx ? spikes.width : spikes.height) / 2 + 20;
    guard.x = cx - dx * off;
    guard.y = cy - dy * off;
    bot.st.player.x = cx - dx * (off + 38);
    bot.st.player.y = cy - dy * (off + 38);
    bot.cast(0, cx, cy);
    assert.equal(guard.isDead, true);
  });
}

test('room 4: an idle player is threatened', () => {
  const bot = play(3, 'beam-ice');
  bot.wait(12);
  assert.ok(bot.st.stats.resets > 0 || bot.st.player.hp < 5);
});
