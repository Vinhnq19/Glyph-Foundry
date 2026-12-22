// Hints and the playtest log.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, plain } = require('./harness.cjs');

const engine = loadEngine();
const run = (st, seconds) => {
  for (let i = 0; i < seconds; i++) engine.updateGame(st, 1);
};

test('rooms 1-9 have exactly three hints, room 10 has none', () => {
  const rooms = engine.createRooms();
  for (const room of rooms.slice(0, 9)) {
    assert.equal(room.hints.length, 3, room.titleVi);
    assert.ok(room.hints.every(h => typeof h === 'string' && h.trim()), room.titleVi);
  }
  assert.equal(rooms[9].hints, undefined);
});

test('hints wait for 180 s in the room, and time stops behind a panel', () => {
  const st = engine.createGameState(0);
  run(st, 179);
  engine.setCraftingOpen(st, true);
  run(st, 60);
  engine.setCraftingOpen(st, false);
  assert.equal(engine.isHintAvailable(st), false);
  assert.equal(engine.nextHint(st), null);
  assert.equal(st.stats.hints, 0);
  run(st, 1);
  assert.equal(engine.isHintAvailable(st), true);
});

test('hints come after 4 resets, one at a time, three of them', () => {
  const st = engine.createGameState(0);
  for (let i = 0; i < 3; i++) engine.resetCurrentRoom(st);
  assert.equal(engine.isHintAvailable(st), false);
  engine.resetCurrentRoom(st);
  assert.equal(engine.isHintAvailable(st), true);
  const hints = st.rooms[0].hints;
  for (let i = 0; i < 3; i++) assert.equal(engine.nextHint(st), hints[i]);
  assert.equal(engine.nextHint(st), null);
  assert.equal(st.stats.hints, 3);
});

test('the log has one entry per room, survives resets, restarts counters in the next room', () => {
  const st = engine.createGameState(0);
  run(st, 200);
  for (let i = 0; i < 4; i++) engine.resetCurrentRoom(st);
  engine.nextHint(st);
  engine.assignSpellSlot(st, 0, { version: 2, form: 'beam', effect: 'fire', modifier: null });
  engine.castSpell(st, 0, 900, 360);
  assert.deepEqual(plain(st.roomLog), [{ room: 1, time: 200, resets: 4, hints: 1, casts: 1 }]);
  engine.initRoom(st, 1);
  assert.equal(engine.isHintAvailable(st), false);
  assert.deepEqual(plain(st.roomLog[1]), { room: 2, time: 0, resets: 0, hints: 0, casts: 0 });
  assert.equal(engine.formatRoomLog(st).split('\n')[1], 'Phòng 1: 3:20, đặt lại 4, gợi ý 1, thi triển 1');
  engine.restartGame(st, false);
  assert.deepEqual(plain(st.roomLog), [{ room: 1, time: 0, resets: 0, hints: 0, casts: 0 }]);
});

test('room 10 offers no hint however long it takes', () => {
  const st = engine.createGameState(9);
  run(st, 300);
  assert.equal(engine.isHintAvailable(st), false);
});
