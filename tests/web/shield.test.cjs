// The shield rule and the shield guard (Lính Mang Cửa).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const DT = 1 / 60;
const EX = 500;
const EY = 380;
const rect = (x, y, width = 40, height = 40, extra = {}) => ({ id: `t_${x}_${y}`, x, y, width, height, ...extra });

// Room index 0 emptied into an open floor with a shield guard at (EX, EY), the player to its left.
function setup({ spells = [], px = 400, py = EY } = {}) {
  const engine = loadEngine();
  const bot = makeBot(engine, 0, ...spells);
  const st = bot.st;
  const room = bot.room();
  Object.assign(room, { walls: [], crates: [], woods: [], waters: [], plates: [], gates: [], spikes: [], dummy: null, exit: null });
  const { hp } = engine.CONFIG.ENEMIES.shield;
  const enemy = room.enemy = { id: 't_shield', kind: 'shield', x: EX, y: EY, radius: 16, hp, maxHp: hp, isFrozen: false, freezeTimer: 0, isDead: false };
  Object.assign(st.player, { x: px, y: py });
  const step = (seconds = DT) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) engine.updateGame(st, DT, { moveX: 0, moveY: 0, aimX: 0, aimY: 0 });
  };
  const cast = (slot = 0, x = EX, y = EY) => engine.castSpell(st, slot, x, y);
  // A hit that did not come straight from the player, from (fromX, fromY).
  const hit = (effect, fromX, fromY, { direct = false, pushX = 0, pushY = 0 } = {}) =>
    engine.applySpellEffect(st, st.nextCastId++, effect, 'enemy', enemy, pushX, pushY, { fromX, fromY, direct });
  const blocks = () => st.events.filter(name => name === 'block').length;
  return { engine, st, room, enemy, step, cast, hit, blocks };
}

const untouched = enemy => assert.deepEqual(
  [enemy.hp, enemy.isDead, enemy.isFrozen], [1, false, false]);

test('the enemy numbers', () => {
  const { ENEMIES } = loadEngine().CONFIG;
  assert.deepEqual(plain(ENEMIES), {
    guard: { name: 'Lính Đá Rêu', hp: 3, speed: 90, push: 100 },
    shield: { name: 'Lính Mang Cửa', hp: 1, speed: 55, push: 100 },
    boss: { name: 'Kẻ Giữ Vết Nứt', hp: 3, speeds: [80, 90, 100], push: 40, stun: 1.0, freezeImmunity: 5.0 }
  });
});

for (const form of ['projectile', 'beam', 'area']) {
  for (const effect of ['fire', 'ice', 'push']) {
    test(`a direct ${form} of ${effect} from the front is blocked`, () => {
      const { st, enemy, step, cast, blocks } = setup({ spells: [`${form}-${effect}`] });
      assert.equal(cast(), true);
      if (form === 'projectile') {
        step(0.25);
        assert.equal(st.projectiles.length, 0, 'the shot stops at the shield');
      }
      untouched(enemy);
      assert.equal(enemy.y, EY);
      assert.ok(enemy.x <= EX, 'not pushed back');
      assert.equal(blocks(), 1);
      assert.ok(st.floatingTexts.some(t => t.text === 'KHIÊN!'));
      assert.ok(!st.events.some(name => ['hit', 'freeze', 'push'].includes(name)));
    });
  }
}

test('a blocked beam still passes on to what is behind', () => {
  const { room, enemy, cast } = setup({ spells: ['beam-fire'] });
  room.woods.push(rect(600, 360));
  cast();
  untouched(enemy);
  assert.equal(room.woods[0].destroyed, true);
});

test('one cast counts one hit, blocked or not', () => {
  const { engine, st, enemy, blocks } = setup();
  st.castHits[7] = new Set();
  const front = { fromX: 400, fromY: EY, direct: true };
  const back = { fromX: 600, fromY: EY, direct: false };
  engine.applySpellEffect(st, 7, 'fire', 'enemy', enemy, 1, 0, front);
  engine.applySpellEffect(st, 7, 'fire', 'enemy', enemy, -1, 0, back);
  untouched(enemy);
  assert.equal(blocks(), 1);
});

test('a player overlapping the enemy cannot hit its back', () => {
  for (const spell of ['area-fire', 'beam-fire', 'projectile-fire']) {
    const { enemy, step, cast, blocks } = setup({ spells: [spell], px: EX - 10 });
    step();
    // Aimed away from where the enemy is facing, from a spot on top of it.
    cast(0, EX + 300, EY);
    step();
    untouched(enemy);
    assert.equal(blocks(), 1, spell);
  }
});

test('the arc is 120 degrees, its edge included, and a hit from the centre is blocked', () => {
  const { engine, enemy, st } = setup({ px: EX + 100 });
  const blocked = (degrees, distance = 100) => engine.isShielded(enemy, st.player, {
    fromX: EX + distance * Math.cos(degrees * Math.PI / 180),
    fromY: EY + distance * Math.sin(degrees * Math.PI / 180),
    direct: false
  });
  for (const angle of [0, 59, 60, -60]) assert.equal(blocked(angle), true, `${angle}`);
  for (const angle of [61, -61, 90, 180]) assert.equal(blocked(angle), false, `${angle}`);
  assert.equal(blocked(180, 0.5), true);
  enemy.isFrozen = true;
  assert.equal(blocked(180, 0.5), true);
});

test('the guard has no shield', () => {
  const { engine, st, enemy } = setup();
  enemy.kind = 'guard';
  assert.equal(engine.isShielded(enemy, st.player, { fromX: 400, fromY: EY, direct: true }), false);
});

for (const [form, frames] of [['beam', 1], ['projectile', 60]]) {
  test(`a fire ${form} bent into its side defeats it in one hit`, () => {
    const { st, room, enemy, step, cast, blocks } = setup({ spells: [`${form}-fire`], px: 220 });
    enemy.y = 280;
    // Holds it in the column of the bent shot while the projectile is on its way.
    room.walls.push(rect(444, 240, 40, 100));
    Object.assign(st.mirror, { owned: true, held: false, x: 480, y: 360, facing: '/' });
    cast(0, 500, EY);
    step(frames * DT);
    assert.equal(enemy.isDead, true);
    assert.equal(blocks(), 0);
  });
}

test('a freeze from outside the arc opens its back but not its front', () => {
  const { engine, st, enemy, step, cast, hit, blocks } = setup({ spells: ['beam-fire', 'area-fire'], px: 300 });
  const { FREEZE_DURATION } = engine.CONFIG;
  step();
  hit('ice', enemy.x, enemy.y - 100);
  assert.equal(enemy.isFrozen, true);
  assert.equal(enemy.freezeTimer, FREEZE_DURATION);

  step(1);
  hit('ice', enemy.x, enemy.y + 100);
  assert.equal(enemy.freezeTimer, FREEZE_DURATION, 'a second freeze starts the time again');

  cast(0, enemy.x, enemy.y);
  assert.equal(enemy.isDead, false, 'front is still shielded');
  assert.equal(blocks(), 1);

  st.player.x = enemy.x + 100;
  step(0.5);
  assert.deepEqual(plain(enemy.facing), { x: -1, y: 0 }, 'a frozen shield does not turn');
  cast(1, enemy.x, enemy.y);
  assert.equal(enemy.isDead, true);
});

test('it turns to face the player again when it thaws', () => {
  const { engine, st, enemy, step, hit } = setup({ px: 300 });
  step();
  hit('ice', enemy.x, enemy.y - 100);
  Object.assign(st.player, { x: enemy.x, y: enemy.y - 200 });
  step(engine.CONFIG.FREEZE_DURATION + 0.1);
  assert.equal(enemy.isFrozen, false);
  assert.ok(enemy.facing.y < -0.99);
  assert.ok(st.reactionLogs.some(l => l.text.includes('Lính Mang Cửa')));
});

test('facing is judged where the player is now, even between two frames', () => {
  const { st, enemy, step, hit } = setup({ px: 300 });
  step();
  st.player.x = enemy.x + 100;
  hit('fire', enemy.x - 100, enemy.y);
  assert.equal(enemy.isDead, true);
});

test('facing stays a unit vector with the player on the very centre', () => {
  const { st, enemy, step } = setup({ px: EX, py: EY });
  step(0.1);
  assert.equal(Math.hypot(enemy.facing.x, enemy.facing.y), 1);
  assert.equal(enemy.x, st.player.x);
});

test('a push from outside the arc moves it 100 px', () => {
  const { enemy, step, hit } = setup({ px: 300 });
  step();
  const { x, y } = enemy;
  hit('push', x, y - 100, { pushY: 1 });
  assert.ok(Math.abs(enemy.y - y - 100) < 1e-6);
  assert.equal(enemy.x, x);
});

test('it walks at its speed and takes one heart on touch', () => {
  const { engine, st, enemy, step } = setup({ px: 200 });
  step(1);
  assert.ok(Math.abs(EX - enemy.x - engine.CONFIG.ENEMIES.shield.speed) < 1e-6);
  step(5);
  assert.equal(st.player.hp, 4);
  assert.ok(st.reactionLogs.some(l => l.text.includes('Lính Mang Cửa')));
  assert.ok(!st.reactionLogs.some(l => l.text.includes('Lính Đá Rêu')));
});

test('the standing mirror blocks its path', () => {
  const { st, enemy, step } = setup({ px: 220 });
  Object.assign(st.mirror, { owned: true, held: false, x: 360, y: 360, facing: '/' });
  step(4);
  assert.ok(enemy.x - enemy.radius >= 400, `stopped at ${enemy.x}`);
  assert.equal(st.player.hp, 5);
});

test('the locked-gate line names the enemy, and only the player or a stone brings it up', () => {
  const { st, room, enemy, step } = setup({ px: 220 });
  room.plates.push(rect(EX - 20, EY - 20, 40, 40, { linkedGateId: 'g', isPressed: false }));
  room.gates.push({ id: 'g', x: 900, y: 100, width: 24, height: 140, isOpen: false, requires: ['plate', 'enemy'] });
  const locked = () => st.reactionLogs.filter(l => l.text.includes('cổng vẫn bị Lính Mang Cửa khóa')).length;
  step();
  assert.equal(room.plates[0].isPressed, true);
  assert.equal(locked(), 0, 'the enemy on the plate says nothing');
  room.crates.push(rect(EX - 20, EY - 20));
  enemy.isFrozen = true;
  enemy.freezeTimer = 3;
  step(0.5);
  assert.equal(locked(), 1);
});

// The player just inside reach of the shield guard, one frame short of nothing: the first step
// starts the wind-up.
function touching() {
  const game = setup({ px: EX - 29 });
  const { engine, st, enemy } = game;
  return { ...game, frames: Math.round(engine.CONFIG.STRIKE_WINDUP / DT), reach: st.player.radius + enemy.radius };
}
const windups = st => st.events.filter(name => name === 'windup').length;

test('touching costs no heart before the wind-up is over, then one', () => {
  const { engine, st, enemy, step, frames } = touching();
  step();
  assert.ok(enemy.windup > 0);
  assert.equal(windups(st), 1);
  assert.equal(st.floatingTexts.filter(t => t.text === '!').length, 1);
  const at = [enemy.x, enemy.y];
  step((frames - 2) * DT);
  assert.equal(st.player.hp, 5);
  assert.deepEqual([enemy.x, enemy.y], at, 'winding up it stands');
  step();
  assert.equal(st.player.hp, 4);
  assert.equal(enemy.windup, 0);
  assert.equal(st.player.graceTimer, engine.CONFIG.PLAYER_GRACE_PERIOD);
  assert.equal(windups(st), 1);
});

test('after the strike the 1 s grace still holds, then it winds up again', () => {
  const { engine, st, enemy, step, frames } = touching();
  step(frames * DT);
  assert.equal(st.player.hp, 4);
  const { PLAYER_GRACE_PERIOD, STRIKE_WINDUP } = engine.CONFIG;
  step(PLAYER_GRACE_PERIOD - 0.1);
  assert.equal(st.player.hp, 4);
  assert.equal(enemy.windup, 0, 'no wind-up in the grace');
  step(STRIKE_WINDUP);
  assert.equal(st.player.hp, 4);
  step(0.2);
  assert.equal(st.player.hp, 3);
});

test('stepping out of reach by more than 6 px breaks the blow off; less does not', () => {
  for (const [extra, hp] of [[7, 5], [5, 4]]) {
    const { st, enemy, step, frames, reach } = touching();
    step(0.2);
    st.player.x = enemy.x - reach - extra;
    step();
    assert.equal(enemy.windup > 0, hp === 4, `${extra}`);
    step((frames - 13) * DT);
    assert.equal(st.player.hp, hp, `${extra}`);
  }
});

test('freeze and stun break the blow off', () => {
  for (const stop of [
    ({ enemy, hit }) => hit('ice', enemy.x, enemy.y - 100),
    ({ enemy }) => { enemy.stunTimer = 1; }
  ]) {
    const game = touching();
    const { st, enemy, step } = game;
    step(0.3);
    assert.ok(enemy.windup > 0);
    stop(game);
    step();
    assert.equal(enemy.windup, 0);
    step(0.5);
    assert.equal(st.player.hp, 5);
  }
});

test('a wind-up does not survive a room reset', () => {
  const engine = loadEngine();
  const bot = makeBot(engine, 5);
  const enemy = bot.room().enemy;
  Object.assign(enemy, { x: bot.st.player.x + bot.st.player.radius + enemy.radius - 1, y: bot.st.player.y });
  bot.wait(0.2);
  assert.ok(bot.room().enemy.windup > 0);
  engine.resetCurrentRoom(bot.st);
  assert.ok(!bot.room().enemy.windup);
  bot.wait(1);
  assert.equal(bot.st.player.hp, 5);
});
