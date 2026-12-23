// Gate conditions and heavy bodies on plates.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const engine = loadEngine();

// Room index 1 has one plate and one plain gate; index 3 also has the guard.
const PLATE = { 1: [724, 360], 3: [420, 340] };
const DOORWAY = [972, 360];
const AWAY = [200, 150];

function setup(roomIndex) {
  const bot = makeBot(engine, roomIndex);
  const room = bot.room();
  const tick = () => bot.wait(1 / 60);
  const moveTo = (body, [x, y]) => {
    body.x = x;
    body.y = y;
  };
  const stand = point => {
    moveTo(bot.st.player, point);
    tick();
  };
  return { bot, room, plate: room.plates[0], gate: room.gates[0], tick, stand, moveTo };
}

// A frozen guard stays where it is put.
const frozenGuard = ([x, y]) => ({ x, y, radius: 16, hp: 3, maxHp: 3, kind: 'guard', isFrozen: true, freezeTimer: 99, isDead: false });

const lockedLogs = bot => bot.st.reactionLogs.filter(l => l.text.includes('Lính Đá Rêu khóa')).length;

test('the player on a plate opens the gate and leaving closes it', () => {
  const { bot, plate, gate, stand } = setup(1);
  stand(PLATE[1]);
  assert.equal(plate.isPressed, true);
  assert.equal(gate.isOpen, true);
  assert.deepStrictEqual(plain(engine.getDebugSnapshot(bot.st).gates), [{ id: 'gate_r1', isOpen: true }]);
  stand(AWAY);
  assert.equal(plate.isPressed, false);
  assert.equal(gate.isOpen, false);
});

test('a living enemy on a plate counts, a dead one does not', () => {
  const { room, plate, gate, tick } = setup(1);
  room.enemy = frozenGuard(PLATE[1]);
  tick();
  assert.equal(plate.isPressed, true);
  assert.equal(gate.isOpen, true);
  room.enemy.isDead = true;
  tick();
  assert.equal(plate.isPressed, false);
  assert.equal(gate.isOpen, false);
});

for (const body of ['player', 'enemy', 'crate']) {
  test(`a gate does not close on a ${body} in its frame, then closes after they leave`, () => {
    const { bot, room, gate, tick, stand, moveTo } = setup(1);
    stand(PLATE[1]);
    stand(AWAY);
    stand(PLATE[1]);
    assert.equal(gate.isOpen, true);
    if (body === 'enemy') room.enemy = frozenGuard(DOORWAY);
    if (body === 'crate') moveTo(room.crates[0], [950, 340]);
    stand(body === 'player' ? DOORWAY : AWAY);
    assert.equal(gate.isOpen, true);
    if (body === 'player') moveTo(bot.st.player, AWAY);
    if (body === 'enemy') moveTo(room.enemy, [600, 150]);
    if (body === 'crate') moveTo(room.crates[0], [600, 100]);
    tick();
    assert.equal(gate.isOpen, false);
  });
}

test('room 4: the gate stays shut with the player on the plate and the guard alive', () => {
  const { bot, room, plate, gate, tick, stand, moveTo } = setup(3);
  assert.equal(room.enemy.kind, 'guard');
  room.enemy.isFrozen = true;
  room.enemy.freezeTimer = 99;
  moveTo(room.enemy, [400, 500]);
  stand(PLATE[3]);
  tick();
  assert.equal(plate.isPressed, true);
  assert.equal(gate.isOpen, false);
  assert.equal(lockedLogs(bot), 1);
  stand(AWAY);
  stand(PLATE[3]);
  assert.equal(lockedLogs(bot), 2);
  room.enemy.isDead = true;
  tick();
  assert.equal(gate.isOpen, true);
});

test('every listed condition must hold', () => {
  const { bot, gate, tick, stand } = setup(1);
  gate.requires = ['plate', 'tool'];
  stand(PLATE[1]);
  assert.equal(gate.isOpen, false);
  bot.st.mirror = { owned: true };
  tick();
  assert.equal(gate.isOpen, true);
});

test('a gate without requires opens from its plate alone', () => {
  const { gate, stand } = setup(1);
  delete gate.requires;
  stand(PLATE[1]);
  assert.equal(gate.isOpen, true);
});

test('a gate with no linked plate and no requires is left alone', () => {
  const { plate, gate, tick } = setup(1);
  delete gate.requires;
  plate.linkedGateId = null;
  gate.isOpen = true;
  tick();
  assert.equal(gate.isOpen, true);
});
