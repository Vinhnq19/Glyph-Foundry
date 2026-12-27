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

test('the texts are the ones in the story design, at most 22 words each', () => {
  assert.deepStrictEqual(plain(INSCRIPTIONS), {
    1: 'Gửi người đến sau: Chớ chỉ ghi nhớ lời tiền nhân. Hãy tự mình vấn thế, lắng nghe vạn vật hồi âm.',
    2: 'Thủy giữ được đá, nhưng chẳng thể giữ nổi ánh sáng.',
    3: 'Vạn dòng phân nhánh, chung một cội nguồn.',
    4: 'Đá vốn vô tri, nay lại đứng canh lối về.',
    5: 'Gương không sinh quang, chỉ dẫn quang sang lối khác.',
    6: 'Cửa mở khi có người ở lại. Bạn ta đã chọn ở lại nơi này.',
    7: 'Gieo lời nơi đây, đơm hoa nơi khác.',
    8: 'Đơn đăng rồi tắt, quần đăng nhớ nhau.',
    9: 'Nó không giữ báu vật, mà canh giữ vết thương của thế gian.',
    10: 'Hỏa, Băng, Lực, vốn đồng nhất thể. Vậy những mảnh còn lại đang ở phương nào?'
  });
  for (const text of Object.values(plain(INSCRIPTIONS))) {
    // 22: the cap the story design gives for the owner's own lines.
    assert.ok(text.split(/\s+/).length <= 22, text);
  }
});

test('every room carries its own inscription', () => {
  const rooms = engine.createRooms();
  for (let n = 1; n <= 10; n++) assert.equal(rooms[n - 1].inscription.text, INSCRIPTIONS[n]);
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
  assert.match(delay().meaning, /Bắn lại ô đó/);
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
  assert.equal(engine.castSpell(st, 0), false, 'no release while the notebook is open');
  assert.equal(st.pending.length, 1);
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
    assert.equal(st.pending.length, 1);
    assert.equal(engine.castSpell(st, 0), true);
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
  assert.equal(engine.castSpell(bot.st, 0), true);
  assert.ok(bot.st.floatingTexts.some(t => t.text === 'BỊ CHẶN'));
});
