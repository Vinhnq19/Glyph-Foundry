// Wall inscriptions, the notebook, and the delayed spell that starts inside a closed gate.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const engine = loadEngine();
const INSCRIPTIONS = engine.run('INSCRIPTIONS');
const still = { moveX: 0, moveY: 0, aimX: 900, aimY: 360 };
const tick = (st, seconds = 1 / 60) => {
  for (let i = 0; i < Math.max(1, Math.round(seconds * 60)); i++) engine.updateGame(st, 1 / 60, still);
};
const standAt = (st, x, y) => { st.player.x = x; st.player.y = y; };
const inscriptionOf = st => st.rooms[st.currentRoomIndex].inscription;
const readTexts = st => plain(engine.getNotebook(st).inscriptions.map(i => i.text));

test('the texts are the ones in spec section 5, at most 22 words each', () => {
  assert.deepStrictEqual(plain(INSCRIPTIONS), {
    1: 'Gửi người đến sau: Chớ chỉ học thuộc lời xưa. Hãy cất lời hỏi, rồi lắng nghe vạn vật hồi đáp.',
    3: 'Trăm con suối nói trăm giọng, vẫn tìm về một biển. Đừng tin rằng chỉ một lời là đúng.',
    4: 'Xin đừng oán kẻ đứng canh. Chính tôi đã đặt họ nơi ấy, và dặn họ chớ để ai qua.',
    5: 'Ánh sáng gặp gương thì cúi đầu đổi hướng. Riêng tôi, soi cả đời, vẫn không chịu nghe.',
    7: 'Có những lời nói ra chưa vang ngay. Hãy gieo xuống, bước đi, rồi chúng sẽ nở sau lưng bạn.',
    9: 'Nếu bạn vượt được người này, ấy là tôi đã dạy quá khéo. Tha lỗi cho tôi.',
    10: 'Thứ tiếng này không hề thất lạc. Chính tay tôi đã bẻ gãy nó, từng chữ một.'
  });
  for (const text of Object.values(plain(INSCRIPTIONS))) {
    // 22, not 20: inscription 1 is the owner's own wording and has 21 words.
    assert.ok(text.split(/\s+/).length <= 22, text);
  }
});

test('rooms 1, 3 and 4 carry their inscription and room 2 has none', () => {
  const rooms = engine.createRooms();
  for (const n of [1, 3, 4]) assert.equal(rooms[n - 1].inscription.text, INSCRIPTIONS[n]);
  assert.ok(!rooms[1].inscription);
});

test('coming within 80 px records an inscription once; farther does not', () => {
  const st = engine.createGameState(2);
  const { x, y } = inscriptionOf(st);
  standAt(st, x + 81, y);
  tick(st);
  assert.deepStrictEqual(readTexts(st), []);
  assert.equal(st.inscriptionFade, 0);
  standAt(st, x + 80, y);
  tick(st, 1);
  assert.deepStrictEqual(readTexts(st), [INSCRIPTIONS[3]]);
  assert.equal(st.inscriptionFade, 1);
  standAt(st, x + 200, y);
  tick(st);
  assert.ok(st.inscriptionFade > 0 && st.inscriptionFade < 1, 'fades, does not vanish');
  tick(st, 1);
  assert.equal(st.inscriptionFade, 0);
  standAt(st, x + 40, y);
  tick(st, 1);
  assert.equal(engine.getNotebook(st).inscriptions.length, 1);
});

test('read inscriptions keep their order, survive resets and the workshop, not a full restart', () => {
  const st = engine.createGameState(3);
  const read = roomIndex => {
    engine.initRoom(st, roomIndex);
    standAt(st, inscriptionOf(st).x + 40, inscriptionOf(st).y);
    tick(st);
  };
  read(3);
  read(0);
  const expected = [INSCRIPTIONS[4], INSCRIPTIONS[1]];
  assert.deepStrictEqual(readTexts(st), expected);
  engine.resetCurrentRoom(st);
  assert.deepStrictEqual(readTexts(st), expected);
  engine.restartGame(st, true);
  assert.deepStrictEqual(readTexts(st), expected);
  engine.restartGame(st, false);
  assert.deepStrictEqual(readTexts(st), []);
});

test('the notebook lists the six basic glyphs with a name and a meaning', () => {
  const { glyphs, tools } = engine.getNotebook(engine.createGameState(0));
  assert.deepStrictEqual(plain(glyphs.map(g => g.id)), ['projectile', 'beam', 'area', 'fire', 'ice', 'push']);
  for (const g of glyphs) assert.ok(g.name && g.meaning && g.icon, g.id);
  assert.equal(tools.length, 0);
});

test('the delay glyph is absent, then ??? with its symbol, then named', () => {
  const st = engine.createGameState(0);
  const delay = () => engine.getNotebook(st).glyphs.find(g => g.id === 'delay');
  assert.equal(delay(), undefined);
  st.glyphs.delay.owned = true;
  assert.equal(delay().name, '???');
  assert.equal(delay().meaning, '???');
  assert.equal(delay().icon, '⧖');
  engine.decodeGlyph(st, 'delay');
  assert.equal(delay().name, 'Trễ');
  assert.match(delay().meaning, /2 giây/);
});

test('the mirror has a name once owned and a description only once identified', () => {
  const st = engine.createGameState(0);
  st.mirror.owned = true;
  let [mirror] = engine.getNotebook(st).tools;
  assert.equal(mirror.name, 'Gương đồng');
  assert.equal(mirror.description, '???');
  st.mirror.identified = true;
  [mirror] = engine.getNotebook(st).tools;
  assert.match(mirror.description, /Bẻ/);
});

test('time, cooldowns and waiting spells stop while the notebook is open', () => {
  const bot = makeBot(engine, 0, 'projectile-fire-delay');
  const st = bot.st;
  st.mirror.owned = st.mirror.held = true;
  assert.equal(engine.castSpell(st, 0, 900, 360), true);
  tick(st, 0.5);
  engine.setNotebookOpen(st, true);
  assert.equal(st.isNotebookOpen, true);
  const before = plain(engine.getDebugSnapshot(st));
  tick(st, 5);
  assert.deepStrictEqual(plain(engine.getDebugSnapshot(st)), before);
  st.slotCooldowns[0].left = 0;
  st.pending = [];
  assert.equal(engine.castSpell(st, 0, 900, 360), false);
  assert.equal(engine.useMirror(st, st.player.x + 40, st.player.y), false);
  assert.equal(engine.rotateMirror(st), false);
  engine.setNotebookOpen(st, false);
  assert.equal(engine.castSpell(st, 0, 900, 360), true);
});

test('only one panel opens at a time', () => {
  const st = engine.createGameState(0);
  engine.setCraftingOpen(st, true);
  engine.setNotebookOpen(st, true);
  assert.equal(st.isNotebookOpen, false);
  engine.setCraftingOpen(st, false);
  engine.setNotebookOpen(st, true);
  engine.setCraftingOpen(st, true);
  assert.equal(st.isCraftingOpen, false);
});

for (const form of ['projectile', 'beam', 'area']) {
  test(`a delayed ${form} starting inside a closed gate fizzles but still decodes`, () => {
    const bot = makeBot(engine, 1, `${form}-push-delay`);
    const st = bot.st;
    const gate = bot.room().gates[0];
    gate.isOpen = true;
    standAt(st, gate.x + gate.width / 2, gate.y + gate.height / 2);
    assert.equal(engine.castSpell(st, 0, 1200, 360), true);
    standAt(st, 140, 360);
    // Something right in front of the gate, which the spell would reach if it fired.
    const crate = bot.room().crates[0];
    crate.x = gate.x + gate.width + 20;
    crate.y = 340;
    st.events.length = 0;
    tick(st, 2.5);
    assert.equal(gate.isOpen, false);
    assert.equal(st.pending.length, 0);
    assert.ok(st.events.includes('block'));
    assert.equal(st.projectiles.length + st.activeBeams.length + st.activeAreas.length, 0);
    assert.equal(crate.x, gate.x + gate.width + 20);
    assert.equal(st.glyphs.delay.known, true);
    assert.ok(st.reactionLogs.length);
  });
}

test('the fizzle shows BỊ CHẶN', () => {
  const bot = makeBot(engine, 1, 'area-push-delay');
  const gate = bot.room().gates[0];
  standAt(bot.st, gate.x + 12, gate.y + 60);
  gate.isOpen = true;
  engine.castSpell(bot.st, 0, 1200, 360);
  standAt(bot.st, 140, 360);
  tick(bot.st, 2.1);
  assert.ok(bot.st.floatingTexts.some(t => t.text === 'BỊ CHẶN'));
});
