const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain, reachablePoints } = require('./harness.cjs');

const engine = loadEngine();
const gate = (bot, id) => bot.room().gates.find(g => g.id === id);

test('the rooms run 4 to 8 and the last one ends the run', () => {
  const rooms = engine.createRooms();
  assert.deepEqual(plain(rooms.slice(3, 10).map(r => r.exit.targetRoom)), [4, 5, 6, 7, 8, 9, null]);
  assert.equal(rooms[4].titleVi, 'Đoạn 5: Hang Gương');
  assert.equal(rooms[5].titleVi, 'Đoạn 6: Lối Canh');
  assert.equal(rooms[4].inscription.text, engine.INSCRIPTIONS[5]);
  assert.equal(rooms[5].inscription.text, engine.INSCRIPTIONS[6]);
  assert.equal(rooms[5].spikes.length, 0);
});

test('room 5 cannot be left without the mirror', () => {
  const bot = makeBot(engine, 4, 'area-fire');
  bot.cast(0, 900, 500);
  bot.wait(0.5);
  assert.equal(bot.st.mirror.owned, false);
  assert.equal(bot.room().woods[0].destroyed, false);
  assert.equal(gate(bot, 'gate_r5').isOpen, false);
  const points = reachablePoints(engine, bot.st);
  assert.ok(points.every(([x]) => x < 920), 'nothing past the partition is reachable');
});
