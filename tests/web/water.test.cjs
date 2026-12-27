// Water rules W1-W6 (spec 2026-12-23, section 2), played through the engine.
const test = require('node:test');
const assert = require('node:assert');
const { loadEngine, makeBot, plain, maxFrozenTiles } = require('./harness.cjs');

const engine = loadEngine();
const rect = (id, x, y, width = 40, height = 40, extra = {}) => ({ id, x, y, width, height, ...extra });
const ice = (id, x, y, width, height) => rect(id, x, y, width, height, { isFrozen: true, thawLeft: 4 });
const water = (id, x, y, width, height) => rect(id, x, y, width, height, { isFrozen: false });
const stone = (x, y, id = 'stone') => rect(id, x, y);
const guard = (x, y, kind) => ({ id: 't_enemy', kind, x, y, radius: 16, hp: 3, maxHp: 3, isFrozen: false, freezeTimer: 0, isDead: false,
  facing: { x: -1, y: 0 }, stunTimer: 0, immuneTimer: 0 });

// Room 1 emptied: the player at (160, 360) on open floor.
function arena(spells = [], setup = () => {}) {
  const bot = makeBot(engine, 0, ...spells);
  const room = bot.room();
  Object.assign(bot.st.player, { x: 160, y: 360 });
  Object.assign(room, { walls: [], crates: [], woods: [], waters: [], plates: [], gates: [], spikes: [], dummy: null, enemy: null, exit: null, inscription: null, checkpoint: null, pickups: [] });
  setup(room, bot.st);
  return bot;
}
const run = (bot, frames) => {
  for (let i = 0; i < frames; i++) engine.updateGame(bot.st, 1 / 60);
};
const logged = (bot, part) => bot.st.reactionLogs.some(l => l.text.includes(part));
const floating = (bot, part) => bot.st.floatingTexts.filter(t => t.text.includes(part)).length;
// Pushes the room's first stone from the west of it, unless another direction is given.
const push = (bot, dirX = 1, dirY = 0) => engine.pushCrate(bot.st, bot.room().crates[0], dirX, dirY);
const xy = box => [box.x, box.y];

// W1 --------------------------------------------------------------------

const ICE_FRAMES = engine.CONFIG.ICE_DURATION * 60;

test('ice is solid 0.1 s before ICE_DURATION, 7 s, and liquid at it', () => {
  assert.equal(engine.CONFIG.ICE_DURATION, 7);
  const bot = arena([], room => room.waters.push(water('w', 600, 340)));
  const tile = bot.room().waters[0];
  engine.freezeWater(bot.st, tile);
  run(bot, ICE_FRAMES - 6);
  assert.equal(tile.isFrozen, true);
  run(bot, 6);
  assert.equal(tile.isFrozen, false);
});

test('ice hit by ice again keeps its old thaw time', () => {
  const bot = arena(['area-ice'], room => room.waters.push(water('w', 200, 340)));
  assert.equal(bot.cast(0, 300, 360), true);
  run(bot, 180);
  assert.equal(bot.cast(0, 300, 360), true);
  const left = engine.CONFIG.ICE_DURATION - 3;
  assert.ok(Math.abs(bot.room().waters[0].thawLeft - left) < 1e-6, `thaw left ${bot.room().waters[0].thawLeft}`);
  run(bot, left * 60);
  assert.equal(bot.room().waters[0].isFrozen, false);
});

// Time no longer melts the ice underfoot, so fire is what drops the player in.
test('a thaw under the player resets the room, unless invulnerable', () => {
  for (const invulnerable of [false, true]) {
    const bot = arena([], (room, st) => {
      room.waters.push(ice('w', 140, 340));
      if (invulnerable) st.debug = { invulnerable };
    });
    const revision = bot.st.roomRevision;
    run(bot, ICE_FRAMES);
    assert.equal(bot.st.roomRevision, revision);
    engine.meltWater(bot.st, bot.room().waters[0], true);
    assert.equal(bot.st.roomRevision === revision, invulnerable);
    if (!invulnerable) assert.equal(bot.st.lastResetReason, 'Rơi xuống nước tan chảy');
  }
});

test('time stops for the ice behind a panel', () => {
  const bot = arena([], room => room.waters.push(ice('w', 600, 340)));
  engine.setNotebookOpen(bot.st, true);
  run(bot, 600);
  engine.setNotebookOpen(bot.st, false);
  engine.setCraftingOpen(bot.st, true);
  run(bot, 600);
  assert.equal(bot.room().waters[0].thawLeft, 4);
});

test('ice about to give way is announced once, 1.5 s before', () => {
  const bot = arena([], room => room.waters.push(ice('a', 600, 340), ice('b', 640, 340)));
  run(bot, 149);
  assert.equal(floating(bot, 'BĂNG SẮP TAN'), 0);
  bot.st.events = [];
  run(bot, 2);
  assert.equal(floating(bot, 'BĂNG SẮP TAN'), 1);
  assert.deepStrictEqual(plain(bot.st.events), ['creak']);
  assert.ok(logged(bot, 'Băng sắp tan'));
});

test('a second batch of ice warns too while the first label is still up', () => {
  const bot = arena([], room => room.waters.push(
    ice('a', 600, 340), ice('b', 640, 340),
    rect('c', 600, 500, 40, 40, { isFrozen: true, thawLeft: 3.6 }),
    rect('d', 640, 500, 40, 40, { isFrozen: true, thawLeft: 3.6 })));
  const creaks = () => bot.st.events.filter(e => e === 'creak').length;
  const lines = () => bot.st.reactionLogs.filter(l => l.text.includes('Băng sắp tan')).length;
  bot.st.events = [];
  run(bot, 128); // the second batch (3.6 s) has 1.5 s left
  assert.deepStrictEqual([floating(bot, 'BĂNG SẮP TAN'), creaks(), lines()], [1, 1, 1]);
  run(bot, 24); // so has the first, while that label is still up
  assert.deepStrictEqual([floating(bot, 'BĂNG SẮP TAN'), creaks(), lines()], [2, 2, 2]);
});

// Ice underfoot waits -----------------------------------------------------

// The player stands on (140, 340). Each tile is [x, y, castId].
function frozen(tiles, spells = [], setup = () => {}) {
  const bot = arena(spells, (room, st) => {
    tiles.forEach(([x, y], i) => room.waters.push(water(`w${i}`, x, y)));
    setup(room, st);
  });
  tiles.forEach(([, , castId], i) => engine.freezeWater(bot.st, bot.room().waters[i], castId));
  return bot;
}
const states = bot => plain(bot.room().waters.map(t => t.isFrozen));

test('spell ice under the player stays frozen for 20 s, without a warning', () => {
  const bot = frozen([[140, 340, 1]]);
  const revision = bot.st.roomRevision;
  bot.st.events = [];
  run(bot, 1200);
  assert.deepStrictEqual(states(bot), [true]);
  assert.equal(bot.st.roomRevision, revision);
  assert.equal(bot.st.events.includes('creak'), false);
  assert.equal(floating(bot, 'BĂNG SẮP TAN'), 0);
});

test('every tile of the cast underfoot waits with it', () => {
  const bot = frozen([[140, 340, 1], [600, 340, 1]]);
  run(bot, 1200);
  assert.deepStrictEqual(states(bot), [true, true]);
  assert.equal(bot.room().waters[1].thawLeft, engine.CONFIG.ICE_DURATION);
});

test('a tile of another cast keeps counting, unless the player stands on it too', () => {
  const apart = frozen([[140, 340, 1], [600, 340, 2]]);
  run(apart, ICE_FRAMES);
  assert.deepStrictEqual(states(apart), [true, false]);
  const astride = frozen([[120, 340, 1], [160, 340, 2]]);
  run(astride, 1200);
  assert.deepStrictEqual(states(astride), [true, true]);
});

test('after the player steps off, the ice lasts its 7 s', () => {
  const bot = frozen([[140, 340, 1], [600, 340, 1]]);
  run(bot, 600);
  bot.st.player.x = 300;
  run(bot, ICE_FRAMES - 6);
  assert.deepStrictEqual(states(bot), [true, true]);
  run(bot, 6);
  assert.deepStrictEqual(states(bot), [false, false]);
});

test('a stone and a guard on unheld ice hold nothing: they sink and drown', () => {
  const bot = frozen([[140, 340, 1], [600, 340, 2], [600, 500, 3]], [], room => {
    room.crates.push(stone(600, 340));
    room.enemy = guard(620, 520, 'guard');
    Object.assign(room.enemy, { isFrozen: true, freezeTimer: 99 });
  });
  run(bot, ICE_FRAMES);
  assert.equal(bot.room().crates.length, 0);
  assert.equal(bot.room().enemy.isDead, true);
  assert.equal(bot.room().waters.find(t => t.id === 'w0').isFrozen, true);
});

test('fire still melts held ice and drops the player in', () => {
  const bot = frozen([[140, 340, 1]], ['area-fire']);
  run(bot, 600);
  const revision = bot.st.roomRevision;
  assert.equal(bot.cast(0, 300, 360), true);
  assert.notEqual(bot.st.roomRevision, revision);
  assert.equal(bot.st.lastResetReason, 'Rơi xuống nước tan chảy');
});

// W2, W3 and the four-direction push ------------------------------------

test('a push slides a stone over 7 frozen tiles to the first dry cell', () => {
  const bot = arena([], room => {
    for (let i = 0; i < 7; i++) room.waters.push(ice(`w${i}`, 440 + i * 40, 340));
    room.crates.push(stone(400, 340));
  });
  push(bot);
  assert.deepStrictEqual(xy(bot.room().crates[0]), [720, 340]);
});

test('a stone pushed into liquid water sinks and leaves floor the player walks on', () => {
  const bot = arena([], room => {
    room.waters.push(water('w', 200, 340));
    room.crates.push(stone(240, 340));
  });
  push(bot, -1);
  assert.equal(bot.room().crates.length, 0);
  assert.equal(bot.room().waters.length, 0);
  assert.deepStrictEqual(plain(bot.room().sunk.map(t => [t.x, t.y, t.width, t.height])), [[200, 340, 40, 40]]);
  assert.equal(floating(bot, 'ĐÁ CHÌM'), 1);
  assert.ok(logged(bot, 'chìm'));
  const revision = bot.st.roomRevision;
  assert.equal(bot.go([220, 360], [300, 360]), true);
  assert.equal(bot.st.roomRevision, revision);
});

test('a stone that slides off the ice into water sinks there', () => {
  const bot = arena([], room => {
    room.waters.push(ice('a', 440, 340), water('b', 480, 340), water('c', 520, 340));
    room.crates.push(stone(400, 340));
  });
  push(bot);
  assert.equal(bot.room().crates.length, 0);
  assert.deepStrictEqual(plain(bot.room().waters.map(w => w.id)), ['a', 'c']);
});

test('a stone standing on ice at the thaw sinks', () => {
  const bot = arena([], room => {
    room.waters.push(ice('w', 600, 340));
    room.crates.push(stone(600, 340));
  });
  run(bot, 240);
  assert.equal(bot.room().crates.length, 0);
  assert.equal(bot.room().waters.length, 0);
  assert.equal(bot.room().sunk.length, 1);
});

test('a filled tile is fresh water again after a reset', () => {
  const bot = arena([], room => {
    room.waters.push(ice('w', 600, 340));
    room.crates.push(stone(600, 340));
  });
  run(bot, 240);
  engine.resetCurrentRoom(bot.st);
  assert.deepStrictEqual(plain(bot.room().sunk), []);
});

const blockers = {
  wall: (room) => room.walls.push(rect('wall', 560, 340)),
  'closed gate': room => room.gates.push(rect('gate', 560, 340, 24, 40, { isOpen: false })),
  'second stone': room => room.crates.push(stone(560, 340, 'other')),
  mirror: (room, st) => Object.assign(st.mirror, { owned: true, held: false, x: 560, y: 340 })
};
for (const [name, place] of Object.entries(blockers)) {
  test(`a ${name} stops a sliding stone`, () => {
    const bot = arena([], (room, st) => {
      for (let i = 0; i < 5; i++) room.waters.push(ice(`w${i}`, 440 + i * 40, 340));
      room.crates.push(stone(400, 340));
      place(room, st);
    });
    push(bot);
    assert.deepStrictEqual(xy(bot.room().crates[0]), [520, 340]);
  });
}

test('a stone moves along the dominant axis of the push, a tie counting as horizontal', () => {
  const moved = angle => {
    const bot = arena([], room => room.crates.push(stone(600, 340)));
    push(bot, Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180));
    return xy(bot.room().crates[0]);
  };
  assert.deepStrictEqual(moved(30), [640, 340]);
  assert.deepStrictEqual(moved(60), [600, 380]);
  assert.deepStrictEqual(moved(45), [640, 340]);
  assert.deepStrictEqual(moved(135), [560, 340]);
  assert.deepStrictEqual(moved(225), [560, 340]);
  assert.deepStrictEqual(moved(285), [600, 300]);
});

test('a spell push goes through the same rule', () => {
  const bot = arena(['area-push'], room => room.crates.push(stone(220, 380)));
  bot.cast(0, 900, 360);
  assert.deepStrictEqual(xy(bot.room().crates[0]), [260, 380]);
});

// W4 --------------------------------------------------------------------

function melts(how, kind, x = 620) {
  const bot = arena(['area-fire'], room => {
    room.waters.push(ice('w', 600, 340));
    room.enemy = guard(x, 360, kind);
  });
  if (how === 'thaw') engine.updateWater(bot.st, 4);
  else engine.meltWater(bot.st, bot.room().waters[0]);
  return bot;
}

for (const how of ['thaw', 'fire']) {
  test(`a guard on ice that melts by ${how} drowns and counts as defeated`, () => {
    const bot = melts(how);
    assert.equal(bot.room().enemy.isDead, true);
    assert.equal(engine.isRoomCleared(bot.room()), true);
    assert.equal(floating(bot, 'CHẾT ĐUỐI'), 1);
    assert.ok(logged(bot, 'chìm mất'));
  });
}

test('an enemy that reaches into the melting tile cannot stay standing in water', () => {
  assert.equal(melts('thaw', undefined, 590).room().enemy.isDead, true);
  assert.equal(melts('thaw', undefined, 584).room().enemy.isDead, false);
});

test('a boss does not drown', () => {
  assert.equal(melts('thaw', 'boss').room().enemy.isDead, false);
});

// Loops over things a melt or a push can remove ---------------------------

test('area fire melts every tile even when the first one fills with a stone', () => {
  const bot = arena(['area-fire'], room => {
    room.waters.push(ice('a', 200, 340), ice('b', 240, 340), ice('c', 200, 260));
    room.crates.push(stone(200, 340));
  });
  bot.cast(0, 900, 360);
  assert.deepStrictEqual(plain(bot.room().waters.map(w => [w.id, w.isFrozen])), [['b', false], ['c', false]]);
});

test('beam push still moves the second stone when the first one sinks', () => {
  const bot = arena(['beam-push'], room => {
    room.waters.push(water('w', 300, 340));
    room.crates.push(stone(260, 340, 'first'), stone(380, 340, 'second'));
  });
  bot.cast(0, 900, 360);
  assert.deepStrictEqual(plain(bot.room().crates.map(c => [c.id, c.x])), [['second', 420]]);
});

test('a melt that resets the room ends the loop that caused it', () => {
  const bot = arena(['area-fire'], room => room.waters.push(ice('a', 140, 340), ice('b', 240, 340)));
  const revision = bot.st.roomRevision;
  bot.cast(0, 900, 360);
  assert.equal(bot.st.roomRevision, revision + 1);
});

// W5 --------------------------------------------------------------------

test('re-crafting an ice spell into another slot does not skip its cooldown', () => {
  const bot = arena(['projectile-ice']);
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
  engine.assignSpellSlot(bot.st, 1, { version: 2, form: 'projectile', effect: 'ice', modifier: null });
  run(bot, 30);
  assert.equal(engine.castSpell(bot.st, 1, 900, 360), false);
  assert.equal(floating(bot, 'BĂNG CHƯA HỒI'), 1);
  assert.ok(logged(bot, 'dùng chung'));
  assert.equal(engine.castSpell(bot.st, 1, 900, 360), false);
  assert.equal(floating(bot, 'BĂNG CHƯA HỒI'), 1, 'said once, not stacked');
  run(bot, Math.round(engine.CONFIG.SPELL_COOLDOWNS['projectile-ice'] * 60) - 29);
  assert.equal(engine.castSpell(bot.st, 1, 900, 360), true);
});

test('only the same ice spell shares a cooldown', () => {
  const bot = arena(['projectile-ice', 'beam-ice', 'area-fire']);
  for (const slot of [0, 1, 2]) assert.equal(engine.castSpell(bot.st, slot, 900, 360), true);
  for (const effect of ['fire', 'push']) {
    const other = arena([`projectile-${effect}`]);
    assert.equal(engine.castSpell(other.st, 0, 900, 360), true);
    // Moved to another slot, it does not wait.
    engine.assignSpellSlot(other.st, 1, { version: 2, form: 'projectile', effect, modifier: null });
    assert.equal(engine.castSpell(other.st, 1, 900, 360), true);
  }
});

test('delayed and immediate casts of one ice spell fire at least a cooldown apart', () => {
  const bot = arena(['projectile-ice-delay']);
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
  // The same bolt, now immediate, at another slot.
  engine.assignSpellSlot(bot.st, 1, { version: 2, form: 'projectile', effect: 'ice', modifier: null });
  assert.equal(engine.castSpell(bot.st, 1, 900, 360), false, 'locked while the delayed one waits');
  // The waiting bolt holds no clock of its own: the ice stays locked until it is released.
  run(bot, 180);
  assert.equal(engine.castSpell(bot.st, 1, 900, 360), false, 'still locked while it waits');
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
  assert.equal(bot.st.pending.length, 0);
  engine.assignSpellSlot(bot.st, 0, { version: 2, form: 'projectile', effect: 'ice', modifier: 'delay' });
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), false, 'its slot counts from the shot');
  engine.assignSpellSlot(bot.st, 1, { version: 2, form: 'projectile', effect: 'ice', modifier: null });
  let wait = 0;
  while (!engine.castSpell(bot.st, 1, 900, 360)) {
    run(bot, 1);
    wait++;
  }
  const frames60 = Math.round(engine.CONFIG.SPELL_COOLDOWNS['projectile-ice'] * 60);
  assert.ok(wait >= frames60 && wait <= frames60 + 1, `waited ${wait} frames`);
});

test('the slot shade shows the longest of the timers that lock the slot', () => {
  const bot = arena(['projectile-ice']);
  assert.deepStrictEqual(plain(engine.getSlotCooldown(bot.st, 0)), { left: 0, total: 0 });
  engine.castSpell(bot.st, 0, 900, 360);
  engine.assignSpellSlot(bot.st, 1, { version: 2, form: 'projectile', effect: 'ice', modifier: null });
  assert.deepStrictEqual(plain(engine.getSlotCooldown(bot.st, 1)), { left: 1.8, total: 1.8 });
  const delayed = arena(['projectile-ice-delay']);
  engine.castSpell(delayed.st, 0, 900, 360);
  assert.deepStrictEqual(plain(engine.getSlotCooldown(delayed.st, 0)), { left: 1.8, total: 1.8 });
  engine.assignSpellSlot(delayed.st, 1, { version: 2, form: 'projectile', effect: 'ice', modifier: null });
  assert.deepStrictEqual(plain(engine.getSlotCooldown(delayed.st, 1)), { left: 1.8, total: 1.8 });
});

test('a new room or a reset clears the shared ice cooldown', () => {
  const bot = arena(['projectile-ice']);
  engine.castSpell(bot.st, 0, 900, 360);
  engine.resetCurrentRoom(bot.st);
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
});

// W6 --------------------------------------------------------------------

// The player in the far half of the tile: its centre is behind them, facing east.
for (const modifier of ['', '-delay']) {
  test(`beam${modifier}-fire from the far half of an ice tile melts it underfoot`, () => {
    const bot = arena([`beam-fire${modifier}`], room => room.waters.push(ice('w', 130, 340)));
    const revision = bot.st.roomRevision;
    bot.cast(0, 900, 360);
    run(bot, 130);
    if (modifier) bot.release(0);
    assert.equal(bot.st.roomRevision, revision + 1);
  });
}

for (const form of ['projectile', 'area']) {
  for (const modifier of ['', '-delay']) {
    test(`${form}${modifier}-fire from on an ice tile melts it underfoot`, () => {
      const bot = arena([`${form}-fire${modifier}`], room => room.waters.push(ice('w', 130, 340)));
      const revision = bot.st.roomRevision;
      bot.cast(0, 900, 360);
      run(bot, 130);
      if (modifier) {
        bot.release(0);
        run(bot, 30);
      }
      assert.equal(bot.st.roomRevision, revision + 1);
    });
  }
}

test('beam ice and push from on ice leave the tile alone', () => {
  for (const effect of ['ice', 'push']) {
    const bot = arena([`beam-${effect}`], room => room.waters.push(ice('w', 130, 340)));
    const revision = bot.st.roomRevision;
    bot.cast(0, 900, 360);
    assert.equal(bot.st.roomRevision, revision);
    assert.equal(bot.room().waters[0].isFrozen, true);
  }
});

test('projectile-fire from ice melts underfoot even with a body on the muzzle', () => {
  for (const invulnerable of [false, true]) {
    const bot = arena(['projectile-fire'], (room, st) => {
      room.waters.push(ice('w', 130, 340));
      st.player.x = 168;
      room.enemy = { ...guard(190, 360, 'guard'), isFrozen: true, freezeTimer: 3 };
      if (invulnerable) st.debug = { invulnerable };
    });
    const revision = bot.st.roomRevision;
    bot.cast(0, 900, 360);
    run(bot, 1);
    assert.equal(bot.st.roomRevision === revision, invulnerable);
    if (!invulnerable) continue;
    assert.equal(bot.room().waters[0].isFrozen, false);
    assert.equal(bot.room().enemy.hp, 3, 'the bolt is spent on the tile');
    assert.equal(bot.st.projectiles.length, 0);
  }
});

test('a delayed ice spell does not time a slot that was re-crafted', () => {
  const bot = arena(['projectile-ice-delay']);
  const fire = { version: 2, form: 'projectile', effect: 'fire', modifier: null };
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
  engine.assignSpellSlot(bot.st, 0, fire);
  run(bot, 121);
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
  assert.equal(bot.st.pending.length, 0);
  engine.assignSpellSlot(bot.st, 1, { version: 2, form: 'projectile', effect: 'ice', modifier: null });
  assert.equal(engine.castSpell(bot.st, 1, 900, 360), false, 'the ice itself still cools down');
  engine.assignSpellSlot(bot.st, 0, fire);
  assert.equal(engine.castSpell(bot.st, 0, 900, 360), true);
});

// The canal that projectiles cannot fill ---------------------------------

test('projectile ice never holds more than 5 tiles at once', () => {
  assert.strictEqual(maxFrozenTiles(loadEngine(), { tiles: 8 }), 5);
});

// Labels -----------------------------------------------------------------

test('one cast that freezes several tiles shows one label, and the next cast its own', () => {
  const bot = arena(['area-ice', 'beam-ice'], room => room.waters.push(water('a', 200, 340), water('b', 240, 340), water('c', 200, 380)));
  bot.cast(0, 300, 360);
  assert.equal(bot.room().waters.filter(w => w.isFrozen).length, 3);
  assert.equal(floating(bot, 'ĐÓNG BĂNG'), 1);
  bot.room().waters.push(water('d', 320, 340));
  bot.cast(1, 900, 360);
  assert.equal(floating(bot, 'ĐÓNG BĂNG'), 2);
});

test('one cast that melts several tiles shows one label', () => {
  const bot = arena(['beam-fire'], room => room.waters.push(ice('a', 300, 340), ice('b', 340, 340), ice('c', 380, 340)));
  bot.cast(0, 900, 360);
  assert.equal(bot.room().waters.filter(w => !w.isFrozen).length, 3);
  assert.equal(floating(bot, 'TAN CHẢY'), 1);
});
