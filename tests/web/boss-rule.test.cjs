// The boss takes a different method for each wound: by the delay, by the mirror, or by striking
// it while it is frozen.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot } = require('./harness.cjs');

const engine = loadEngine();
const DT = 1 / 60;

// Room 9 with the boss at (500, 360), looking at a player who stands to its west.
function arena({ spells = [], px = 420, py = 360 } = {}) {
  const bot = makeBot(engine, 8, ...spells);
  const st = bot.st;
  const boss = bot.room().enemy;
  Object.assign(boss, { x: 500, y: 360 });
  Object.assign(st.player, { x: px, y: py });
  engine.faceTarget(boss, st.player);
  const hit = (effect, origin = {}) => engine.applySpellEffect(st, st.nextCastId++, effect, 'enemy', boss, 0, 0,
    { fromX: 600, fromY: 360, direct: false, delayed: false, bent: false, ...origin });
  // Lets time pass with the boss held where it is and the player unharmed.
  const hold = seconds => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      Object.assign(boss, { x: 500, y: 360 });
      st.player.graceTimer = 1;
      bot.wait(DT);
    }
  };
  const stand = (x, y) => Object.assign(st.player, { x, y });
  return { bot, st, boss, hit, hold, stand };
}

// A mirror west of the boss, which sends a shot fired north from (420, 580) into its flank.
function withMirror(a) {
  Object.assign(a.st.mirror, { owned: true, held: false, x: 400, y: 340, facing: '/' });
  return a;
}

const floats = st => st.floatingTexts.map(t => t.text);

test('boss rule: the method of a wound is the way the spell reaches it', () => {
  for (const [origin, frozen, method] of [
    [{ bent: true }, false, 'mirror'],
    [{ delayed: true }, false, 'delay'],
    [{ delayed: true, bent: true }, false, 'mirror'],
    [{ delayed: true }, true, 'freeze'],
    [{ delayed: true, bent: true }, true, 'mirror'],
    [{ direct: true }, true, 'freeze']
  ]) {
    const { boss, hit } = arena();
    if (frozen) hit('ice');
    hit('fire', origin);
    assert.deepEqual([boss.hp, boss.lastWound], [2, method], JSON.stringify(origin));
  }
});

test('boss rule: a delayed spell and a bent shot carry their method', () => {
  for (const spell of ['beam-fire-delay', 'projectile-fire-delay', 'area-fire-delay']) {
    const { st, boss, hold, stand } = arena({ spells: [spell], px: 600 });
    assert.ok(engine.castSpell(st, 0, 500, 360));
    stand(380, 360);
    hold(2);
    assert.deepEqual([boss.hp, st.pending.length], [3, 1], spell);
    assert.ok(engine.castSpell(st, 0));
    hold(0.8);
    assert.deepEqual([boss.hp, boss.lastWound], [2, 'delay'], spell);
  }
  for (const spell of ['beam-fire', 'projectile-fire', 'beam-fire-delay', 'projectile-fire-delay']) {
    const { st, boss, hold } = withMirror(arena({ spells: [spell], px: 420, py: 580 }));
    assert.ok(engine.castSpell(st, 0, 420, 360));
    if (spell.endsWith('-delay')) {
      hold(2);
      assert.ok(engine.castSpell(st, 0));
    }
    hold(0.8);
    assert.deepEqual([boss.hp, boss.lastWound], [2, 'mirror'], spell);
  }
});

test('boss rule: a repeated method changes nothing and says what to change', () => {
  const { st, boss, hit } = arena();
  hit('fire', { delayed: true });
  boss.stunTimer = 0;
  st.events = [];
  st.floatingTexts = [];
  hit('fire', { delayed: true });
  assert.deepEqual([boss.hp, boss.stunTimer, boss.lastWound], [2, 0, 'delay']);
  assert.ok(st.events.includes('repeat'));
  assert.ok(!st.events.includes('hit'));
  assert.ok(floats(st).includes('NÓ ĐÃ QUEN ĐÒN NÀY'));
  assert.ok(floats(st).includes('Cho lửa tới bằng lối khác'));
  assert.match(st.reactionLogs.map(l => l.text).join(' '), /đã quen đòn này \(phép chờ Trễ\)/);
});

test('boss rule: a repeat does not end the freeze', () => {
  const { boss, hit } = arena();
  boss.lastWound = 'freeze';
  hit('ice');
  hit('fire', { direct: true });
  assert.deepEqual([boss.hp, boss.isFrozen, boss.freezeTimer, boss.immuneTimer, boss.stunTimer], [3, true, engine.CONFIG.FREEZE_DURATION, 0, 0]);
});

test('boss rule: stunned it says so, repeat or not', () => {
  const { st, boss, hit } = arena();
  hit('fire', { delayed: true });
  st.events = [];
  st.floatingTexts = [];
  hit('fire', { delayed: true });
  assert.deepEqual(floats(st), ['ĐANG CHOÁNG']);
  assert.ok(!st.events.includes('repeat'));
  assert.equal(boss.hp, 2);
});

test('boss rule: a blocked direct cast makes it wary of ice for 5 s', () => {
  for (const spell of ['beam-fire', 'area-ice', 'projectile-fire', 'beam-push']) {
    const { st, boss, hold } = arena({ spells: [spell] });
    assert.ok(engine.castSpell(st, 0, 500, 360));
    hold(0.3);
    assert.ok(boss.immuneTimer > 4.6, `${spell}: ${boss.immuneTimer}`);
    assert.match(st.reactionLogs.map(l => l.text).join(' '), /Đánh thẳng vào khiên: Kẻ Giữ Vết Nứt miễn băng 5 giây\./);
  }
  const { st, boss, hit } = arena();
  hit('fire', { direct: true, fromX: 420 });
  assert.equal(boss.immuneTimer, 5);
  assert.ok(floats(st).includes('NÓ CẢNH GIÁC BĂNG'));
});

test('boss rule: a blocked delayed cast does not', () => {
  const { st, boss, hold } = arena({ spells: ['area-fire-delay'] });
  assert.ok(engine.castSpell(st, 0, 500, 360));
  hold(2);
  assert.ok(engine.castSpell(st, 0));
  hold(0.2);
  assert.ok(floats(st).includes('KHIÊN!') || st.events.includes('block'));
  assert.deepEqual([boss.hp, boss.immuneTimer], [3, 0]);
});

test('boss rule: a guard is not made wary', () => {
  const st = makeBot(engine, 5).st;
  const guard = st.rooms[5].enemy;
  assert.equal(guard.kind, 'shield');
  guard.immuneTimer = 0;
  engine.applySpellEffect(st, st.nextCastId++, 'fire', 'enemy', guard, 0, 0, { fromX: guard.x - 50, fromY: guard.y, direct: true });
  assert.ok(st.events.includes('block'));
  assert.equal(guard.immuneTimer, 0);
  assert.ok(!floats(st).includes('NÓ CẢNH GIÁC BĂNG'));
});

test('boss rule: blocked while frozen, the log says the wait starts after the thaw', () => {
  const { st, boss, hit, bot } = arena();
  hit('ice');
  st.reactionLogs.length = 0;
  hit('fire', { direct: true, fromX: 420 });
  assert.match(st.reactionLogs.map(l => l.text).join(' '), /miễn băng 5 giây sau khi tan băng\./);
  // The rule is as before: the 5 s run from the thaw.
  st.player.graceTimer = 100;
  bot.wait(engine.CONFIG.FREEZE_DURATION + 0.1);
  assert.equal(boss.isFrozen, false);
  assert.ok(boss.immuneTimer > 4.8, `${boss.immuneTimer}`);
});

test('boss rule: a reset forgets the last method', () => {
  const { bot, st, hit } = arena();
  hit('fire', { delayed: true });
  engine.resetCurrentRoom(st);
  assert.equal(bot.room().enemy.lastWound, null);
});

// A delayed beam left behind the frozen boss and released on it.
function releaseOnFrozen(lastWound) {
  const a = arena({ spells: ['beam-fire-delay'] });
  a.boss.lastWound = lastWound;
  a.hit('ice');
  a.stand(620, 360);
  assert.ok(engine.castSpell(a.st, 0, 500, 360));
  a.stand(380, 360);
  assert.ok(engine.castSpell(a.st, 0));
  a.hold(0.1);
  return a;
}

test('boss rule: a waiting spell released on the frozen boss counts as freeze, not delay', () => {
  const fresh = releaseOnFrozen('delay');
  assert.deepEqual([fresh.boss.hp, fresh.boss.lastWound, fresh.boss.isFrozen], [2, 'freeze', false]);
  const again = releaseOnFrozen('freeze');
  assert.deepEqual([again.boss.hp, again.boss.lastWound, again.boss.isFrozen], [3, 'freeze', true]);
  assert.ok(again.st.events.includes('repeat'));
});

// Each pair of methods, with real casts from arranged places.

const delayedWound = (a, slot, flight = 0) => {
  a.stand(600, 360);
  assert.ok(engine.castSpell(a.st, slot, 500, 360));
  a.stand(380, 360);
  a.hold(2);
  assert.ok(a.st.pending.some(p => p.slot === slot), 'still waiting');
  assert.ok(engine.castSpell(a.st, slot));
  a.hold(0.1 + flight);
};
const bentWound = (a, slot, flight = 0.3) => {
  a.stand(420, 580);
  withMirror(a);
  assert.ok(engine.castSpell(a.st, slot, 420, 360));
  a.hold(flight);
  Object.assign(a.st.mirror, { held: true, x: null, y: null });
};
// Freezes it by `freeze`, then walks behind the fixed shield and fires straight.
const frozenWound = (a, slot, freeze) => {
  freeze();
  assert.ok(a.boss.isFrozen, 'frozen');
  a.stand(620, 360);
  assert.ok(engine.castSpell(a.st, slot, 500, 360));
  a.hold(0.1);
};

test('boss rule: delay and freeze win', () => {
  const a = arena({ spells: ['area-fire-delay', 'projectile-ice-delay', 'beam-fire'] });
  delayedWound(a, 0);
  a.hold(1.2);
  frozenWound(a, 2, () => delayedWound(a, 1, 0.3)); // the bolt flies
  a.hold(4);
  delayedWound(a, 0);
  assert.deepEqual([a.boss.hp, a.boss.isDefeated, a.boss.lastWound], [0, true, 'delay']);
});

test('boss rule: delay and the mirror win', () => {
  const a = arena({ spells: ['area-fire-delay', 'beam-fire'] });
  delayedWound(a, 0);
  a.hold(1.2);
  bentWound(a, 1);
  a.hold(4);
  delayedWound(a, 0);
  assert.deepEqual([a.boss.hp, a.boss.isDefeated, a.boss.lastWound], [0, true, 'delay']);
});

test('boss rule: the mirror and freeze win', () => {
  const a = arena({ spells: ['beam-fire', 'projectile-ice'] });
  bentWound(a, 0);
  a.hold(4);
  frozenWound(a, 0, () => bentWound(a, 1, 0.8)); // the bolt flies
  a.hold(4);
  bentWound(a, 0);
  assert.deepEqual([a.boss.hp, a.boss.isDefeated, a.boss.lastWound], [0, true, 'mirror']);
});
