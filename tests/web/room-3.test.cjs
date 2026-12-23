// Room 3: a stone canal (bronze gate) and a wooden door behind a pool. Either way out.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, plain, makeBot, reachablePoints, maxFrozenTiles, linesThroughSlit } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 2;
const FORMS = ['projectile', 'beam', 'area'];

const stone = bot => bot.room().crates[0];
const wood = bot => bot.room().woods[0];
const gate = bot => bot.room().gates[0];
const canalIds = bot => bot.room().waters.filter(w => w.id.startsWith('canal')).map(w => w.id);
const poolIds = bot => bot.room().waters.filter(w => w.id.startsWith('pool')).map(w => w.id);

// Into the lane, up against the stone.
const toLane = bot => assert.equal(bot.go([320, 360], [320, 180], [386, 180]), true);
// Out of the lane and through the bronze gate.
const outByGate = bot => bot.go([320, 180], [320, 300], [900, 300], [900, 180], [1020, 180], [1020, 360], [1160, 360]);
// To the mouth of the pool.
const toPool = bot => assert.equal(bot.go([320, 360], [760, 360], [800, 500], [826, 500]), true);
const outByDoor = bot => bot.go([1020, 500], [1020, 360], [1160, 360]);

test('room 3: a canal of seven tiles, a pool of three, both ways shut on entry', () => {
  const bot = makeBot(engine, ROOM);
  assert.equal(canalIds(bot).length, 7);
  assert.equal(poolIds(bot).length, 3);
  assert.equal(gate(bot).isOpen, false);
  assert.equal(wood(bot).destroyed, false);
  assert.ok(maxFrozenTiles(engine, { tiles: 7 }) < canalIds(bot).length);
});

test('room 3: the exit cannot be walked to on entry', () => {
  const bot = makeBot(engine, ROOM);
  assert.ok(reachablePoints(engine, bot.st).every(([x]) => x < 960));
});

test('room 3: the stone blocks the lane, frozen canal or not', () => {
  for (const frozen of [false, true]) {
    const through = linesThroughSlit(engine, ROOM, {
      from: 340, dir: [1, 0], across: [140, 220], face: 400,
      setup: st => { if (frozen) for (const w of st.rooms[ROOM].waters) w.isFrozen = true; }
    });
    assert.deepEqual(through, []);
  }
});

test('room 3: the lane walls stand 8 px clear of stone and water', () => {
  const walls = engine.createRooms()[ROOM].walls;
  const wallIds = id => walls.find(w => w.id === id);
  assert.equal(wallIds('w2_lane_top').y + wallIds('w2_lane_top').height, 152);
  assert.equal(wallIds('w2_lane_bottom').y, 208);
});

// No pixel aiming: the ice beam may be well off the lane's axis and still freeze all 7 tiles.
test('room 3: the ice beam freezes the whole canal over an 8 degree window', () => {
  for (const [x, y] of [[386, 180], [340, 180], [300, 180]]) {
    let wide = 0;
    for (let a = -15; a <= 15; a += 0.5) {
      const bot = makeBot(engine, ROOM, 'beam-ice');
      Object.assign(bot.st.player, { x, y });
      engine.castSpell(bot.st, 0, x + 100 * Math.cos(a * Math.PI / 180), y + 100 * Math.sin(a * Math.PI / 180));
      if (bot.room().waters.filter(w => w.id.startsWith('canal') && w.isFrozen).length === 7) wide += 0.5;
    }
    assert.ok(wide >= 8, `from ${x}: ${wide} degrees`);
  }
});

// A push aimed steeply would slide the stone into the gap and leave it off its row.
test('room 3: no push moves the stone off its row', () => {
  const off = [];
  for (const form of FORMS) {
    for (const x of [340, 370, 386]) {
      for (const y of [166, 180, 194]) {
        for (let angle = -80; angle <= 80; angle += 2) {
          const bot = makeBot(engine, ROOM, `${form}-push`);
          Object.assign(bot.st.player, { x, y });
          engine.castSpell(bot.st, 0, x + 100 * Math.cos(angle * Math.PI / 180), y + 100 * Math.sin(angle * Math.PI / 180));
          bot.wait(0.3);
          if (bot.room().crates.length && stone(bot).y !== 160) off.push([form, x, y, angle, stone(bot).y]);
        }
      }
    }
  }
  assert.deepEqual(plain(off.slice(0, 3)), []);
});

// Route A: the whole canal frozen at once, one push, the stone slides onto the plate.
for (const push of FORMS) {
  test(`room 3: beam-ice then ${push}-push slides the stone onto the plate`, () => {
    const bot = makeBot(engine, ROOM, 'beam-ice', `${push}-push`);
    toLane(bot);
    bot.cast(0, 1000, 180);
    bot.cast(1, 1000, 180);
    bot.wait(0.6);
    assert.deepEqual(plain([stone(bot).x, stone(bot).y]), [720, 160]);
    assert.equal(gate(bot).isOpen, true);
    bot.wait(5); // the ice is gone; the stone is on dry floor
    assert.equal(gate(bot).isOpen, true);
    outByGate(bot);
    assert.equal(bot.st.currentRoomIndex, ROOM + 1);
  });
}

test('room 3: the push may wait 3 s after the ice, not 4', () => {
  for (const [delay, onPlate] of [[3, true], [3.8, true], [4.1, false]]) {
    const bot = makeBot(engine, ROOM, 'beam-ice', 'projectile-push');
    toLane(bot);
    bot.cast(0, 1000, 180);
    bot.wait(delay);
    bot.cast(1, 1000, 180);
    bot.wait(0.6);
    assert.equal(bot.room().plates[0].isPressed, onPlate, `after ${delay} s`);
  }
});

test('room 3: ice that thawed before the push is simply cast again', () => {
  const bot = makeBot(engine, ROOM, 'beam-ice', 'projectile-push');
  toLane(bot);
  bot.cast(0, 1000, 180);
  bot.wait(5);
  bot.cast(0, 1000, 180);
  bot.cast(1, 1000, 180);
  bot.wait(0.6);
  assert.equal(gate(bot).isOpen, true);
});

test('room 3: area-ice from behind the stone freezes too little, and the stone sinks', () => {
  const bot = makeBot(engine, ROOM, 'area-ice', 'projectile-push');
  toLane(bot);
  bot.cast(0, 1000, 180);
  assert.equal(bot.room().waters.filter(w => w.isFrozen).length, 3);
  bot.cast(1, 1000, 180);
  bot.wait(0.6);
  assert.equal(bot.room().crates.length, 0);
  assert.equal(gate(bot).isOpen, false);
});

// Route B: fire that crosses water burns the door, then ice makes the way.
for (const [fire, ice] of [['beam', 'beam'], ['beam', 'area'], ['area', 'beam'], ['area', 'area']]) {
  test(`room 3: ${fire}-fire burns the door, ${ice}-ice makes the way`, () => {
    const bot = makeBot(engine, ROOM, `${fire}-fire`, `${ice}-ice`);
    toPool(bot);
    bot.cast(0, 1000, 500);
    assert.equal(wood(bot).destroyed, true);
    bot.cast(1, 1000, 500);
    outByDoor(bot);
    assert.equal(bot.st.currentRoomIndex, ROOM + 1);
    assert.equal(bot.st.stats.resets, 0);
  });
}

test('room 3: beam-fire burns the door, projectile-ice crosses the pool a column at a time', () => {
  const bot = makeBot(engine, ROOM, 'beam-fire', 'projectile-ice');
  toPool(bot);
  bot.cast(0, 1000, 500);
  for (const x of [860, 900, 940]) {
    bot.cast(1, 2000, 500);
    bot.wait(0.1);
    assert.equal(bot.go([x, 500]), true);
  }
  outByDoor(bot);
  assert.equal(bot.st.currentRoomIndex, ROOM + 1);
  assert.equal(bot.st.stats.resets, 0);
});

test('room 3: after the ice the walk through the door may start 3 s late, not 3.6', () => {
  for (const [delay, out] of [[3, true], [3.6, false]]) {
    const bot = makeBot(engine, ROOM, 'beam-fire', 'beam-ice');
    toPool(bot);
    bot.cast(0, 1000, 500);
    bot.cast(1, 1000, 500);
    bot.wait(delay);
    outByDoor(bot);
    assert.equal(bot.st.currentRoomIndex === ROOM + 1, out, `after ${delay} s`);
  }
});

test('room 3: with the stone sunk, the door is still a way out', () => {
  const bot = makeBot(engine, ROOM, 'projectile-push', 'beam-fire', 'beam-ice');
  toLane(bot);
  bot.cast(0, 1000, 180);
  bot.wait(0.3);
  assert.equal(bot.room().crates.length, 0);
  bot.go([320, 180]);
  toPool(bot);
  bot.cast(1, 1000, 500);
  bot.cast(2, 1000, 500);
  outByDoor(bot);
  assert.equal(bot.st.currentRoomIndex, ROOM + 1);
});

// No single spell, repeated ------------------------------------------------

for (const form of ['beam', 'area']) {
  test(`room 3: ${form}-fire alone burns the door but cannot cross`, () => {
    const bot = makeBot(engine, ROOM, `${form}-fire`);
    toPool(bot);
    bot.cast(0, 1000, 500);
    assert.equal(wood(bot).destroyed, true);
    assert.ok(reachablePoints(engine, bot.st).every(([x]) => x < 960));
  });
}

// Projectile spells only: scripted tries --------------------------------------

test('room 3: with the stone sunk, projectile-ice walks the player to the plate, but the gate shuts behind them', () => {
  const bot = makeBot(engine, ROOM, 'projectile-push', 'projectile-ice');
  toLane(bot);
  bot.cast(0, 1000, 180);
  bot.wait(0.3);
  assert.equal(bot.go([460, 180]), true);
  for (const x of [500, 540, 580, 620, 660, 700]) {
    bot.cast(1, 2000, 180);
    bot.wait(0.1);
    assert.equal(bot.go([x, 180]), true);
  }
  assert.equal(bot.go([740, 180]), true);
  bot.wait(0.1);
  assert.equal(bot.st.stats.resets, 0);
  assert.equal(gate(bot).isOpen, true);
  bot.go([700, 180]);
  bot.wait(0.1);
  assert.equal(gate(bot).isOpen, false);
});

test('room 3: projectile-fire never reaches the door, from the mouth or from the ice', () => {
  const bot = makeBot(engine, ROOM, 'projectile-ice', 'projectile-fire');
  toPool(bot);
  bot.cast(1, 1000, 500); // liquid water
  bot.wait(0.5);
  for (const x of [860, 900]) {
    bot.cast(0, 2000, 500);
    bot.wait(0.1);
    assert.equal(bot.go([x, 500]), true);
  }
  bot.cast(0, 2000, 500); // the last column too
  bot.wait(0.1);
  assert.equal(wood(bot).destroyed, false);
  bot.cast(1, 1000, 500); // from the ice: the tile underfoot goes
  bot.wait(0.5);
  assert.equal(bot.st.stats.resets, 1);
  assert.equal(wood(bot).destroyed, false);
});

// Seeded, so a failure repeats.
function random(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

test('room 3: blind projectile bots do not get out', () => {
  const spots = [[386, 180], [320, 180], [826, 500], [860, 500], [900, 500], [940, 500], [500, 180], [700, 180], [740, 180], [900, 180], [140, 360]];
  const targets = [[420, 180], [1000, 180], [972, 500], [2000, 180], [2000, 500]];
  for (let seed = 1; seed <= 20; seed++) {
    const rnd = random(seed);
    const pick = list => list[Math.floor(rnd() * list.length)];
    const bot = makeBot(engine, ROOM, 'projectile-fire', 'projectile-ice', 'projectile-push');
    while (bot.t < 180 && bot.st.currentRoomIndex === ROOM) {
      const [x, y] = pick(spots);
      // Over whatever floor there is: by the open ground first, then to the spot.
      if (rnd() < 0.5) bot.go([320, bot.st.player.y], [320, 360], [760, 360], [x < 800 ? 320 : 800, y]);
      bot.go([x, y]);
      const [ax, ay] = pick(targets);
      engine.castSpell(bot.st, Math.floor(rnd() * 3), ax, ay);
      bot.wait(rnd() * 0.5 + 0.1);
    }
    assert.equal(bot.st.currentRoomIndex, ROOM, `seed ${seed}`);
  }
});

test('room 3: the hints and the objective name both ways out', () => {
  const room = engine.createRooms()[ROOM];
  assert.equal(room.objectiveVi, 'Hai cánh cửa, một dòng nước. Cổng đồng đợi sức nặng của đá, rào gỗ đợi lửa. Cửa nào mở, lối ấy là đúng.');
  assert.doesNotMatch(room.hints[0], /Băng|Hỏa|Xung Lực|Tia|Sóng|Đạn Thần/);
});

test('room 3: the third hint leaves the push to the player', () => {
  const [upper] = engine.createRooms()[ROOM].hints[2].split('Lối dưới');
  assert.doesNotMatch(upper, /đẩy|Xung Lực/);
});
