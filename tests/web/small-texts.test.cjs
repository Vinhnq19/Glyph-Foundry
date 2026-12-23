const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

test('a skip or jump gives the mirror facing as the pedestal set it', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  for (const number of [6, 7, 8, 9, 10]) {
    engine.debugJumpToRoom(st, 1);
    engine.debugJumpToRoom(st, number);
    assert.deepStrictEqual(plain([st.mirror.facing, st.mirrorEntryFacing]), ['\\', '\\'], `room ${number}`);
  }
});

test('a skip keeps the way the player turned the mirror, as walking on does', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  engine.debugJumpToRoom(st, 8);
  engine.rotateMirror(st);
  engine.debugJumpToRoom(st, 9);
  assert.deepStrictEqual(plain([st.mirror.facing, st.mirrorEntryFacing]), ['/', '/']);
});

test('the debug panel tick gives the same mirror', () => {
  const engine = loadEngine();
  const st = engine.createGameState(7);
  engine.debugSetMirror(st, true);
  assert.equal(st.mirror.facing, '\\');
});

test('a push that moves enemies says how far it moves the boss', () => {
  const engine = loadEngine();
  assert.equal(engine.CONFIG.ENEMIES.boss.push, 40);
  for (const form of ['projectile', 'beam', 'area']) {
    assert.match(engine.getSpellDescription(form, 'push'), /kẻ địch( lùi)? 2,5 ô \(trùm 1 ô\)\.$/);
  }
});

test('the log names spells in Vietnamese, never by id', () => {
  const engine = loadEngine();
  const lines = [];
  for (const form of ['projectile', 'beam', 'area']) {
    const { st } = makeBot(engine, 0, `${form}-fire`);
    engine.castSpell(st, 0, 600, 360);
    lines.push(...st.reactionLogs.map(l => l.text));
  }
  const text = lines.join('\n');
  assert.equal(/\b(projectile|beam|area|fire|ice|push)\b/.test(text), false, text);
  for (const part of ['[Đạn Thần - Hỏa Viêm]', 'Thi triển Đạn Thần (Hỏa Viêm)', 'Phóng Tia Năng Lượng (Hỏa Viêm)', 'Bộc phát Sóng Chấn Động (Hỏa Viêm)']) {
    assert.ok(text.includes(part), part);
  }
});

test('the copied log ends with what the player wrote, one line each, and nothing for empty fields', () => {
  const engine = loadEngine();
  const st = engine.createGameState(0);
  const bare = engine.formatRoomLog(st);
  assert.equal(engine.formatRoomLog(st, { favourite: '  ', rating: '' }), bare);
  assert.equal(engine.formatRoomLog(st, { favourite: ' Tia +\tBăng\nHàn ', rating: '4' }),
    `${bare}\nKết hợp thích nhất: Tia + Băng Hàn\nĐánh giá thử thách: 4/5`);
});
