// Room 6: the shield guard is the only thing that can stay on the plate. It does not have to be
// beaten, it has to stand in the right place. The routes are played from the spawn in real time;
// the slow searches are in room-6-sweep.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const engine = loadEngine();
const ROOM = 5;
const guard = bot => bot.room().enemy;
const gate = bot => bot.room().gates[0];
const floating = (bot, text) => bot.st.floatingTexts.some(t => t.text === text);
const logs = (bot, part) => bot.st.reactionLogs.filter(l => l.text.includes(part)).length;
// The gallery's six; the pond's tiles come after them.
const frozen = bot => bot.room().waters.slice(0, 6).filter(w => w.isFrozen).length;

function entered(...spells) {
  const bot = makeBot(engine, ROOM, ...spells);
  Object.assign(bot.st.mirror, { owned: true, held: true });
  return bot;
}
// Up through the only way into the gallery, onto the plate.
const TO_PLATE = [[300, 470], [380, 470], [380, 380]];
// Ice from the plate, the whole gallery at once.
function freezeGallery(bot) {
  assert.ok(bot.go(...TO_PLATE));
  assert.equal(bot.cast(0, 900, 380), true);
  assert.equal(frozen(bot), 6);
}
// The walking waits were measured with the shield guard at 80 px/s.
const SLOWER = 80 / engine.CONFIG.ENEMIES.shield.speed;
// Past the gate and into the way out.
const OUT = [[330, 500], [420, 500], [720, 485]];
function leaves(bot, ...path) {
  assert.equal(gate(bot).isOpen, true, 'the guard is on the plate');
  assert.ok(bot.go(...path, ...OUT));
  // Through the gate; the rest of the segment is in second-obstacles.test.cjs.
  assert.ok(bot.st.player.x > 700);
  assert.equal(bot.st.stats.resets, 0);
}
// The mirror on the cell aimed at, from where the bot stands.
function place(bot, aim, cell) {
  assert.ok(engine.useMirror(bot.st, ...aim));
  assert.deepEqual([bot.st.mirror.x, bot.st.mirror.y], cell);
}
const turnTo = (bot, facing) => {
  if (bot.st.mirror.facing !== facing) assert.ok(engine.rotateMirror(bot.st));
};

test('room 6: the gate wants only the plate, and only the guard can stay on it', () => {
  const room = engine.createRooms()[ROOM];
  assert.equal(room.titleVi, 'Đoạn 6: Lối Canh');
  assert.equal(room.objectiveVi, 'Cổng đồng không tin lời hứa: nó chỉ mở chừng nào trên đĩa trong hành lang còn có sức nặng. Qua cổng, rễ già chắn lối ra bên kia hồ.');
  assert.equal(room.gates.length, 1);
  assert.deepEqual(plain(room.gates[0].requires), ['plate']);
  assert.deepEqual(plain([room.plates.length, room.crates.map(c => c.id), room.woods.map(w => w.id), room.enemy.kind, room.exit.targetRoom]),
    [1, ['stone_r6'], ['root_r6'], 'shield', 6]);
  assert.equal(room.hints.length, 3);
  // Nothing before the last hint puts the guard together with the plate or the gate.
  for (const hint of room.hints.slice(0, 2)) assert.ok(!(/lính/i.test(hint) && /đĩa|cổng|đè/i.test(hint)), hint);
});

for (const effect of ['fire', 'ice', 'push']) {
  test(`room 6: the first ${effect} beam down the gallery meets the shield`, () => {
    const bot = entered(`beam-${effect}`);
    assert.ok(bot.go(...TO_PLATE));
    // Ice freezes the water on its way and is stopped all the same.
    assert.equal(bot.cast(0, 900, 380), true);
    bot.wait(0.3);
    assert.ok(floating(bot, 'KHIÊN!'));
    assert.deepEqual([guard(bot).isDead, guard(bot).isFrozen], [false, false]);
  });
}

for (const [facing, stand] of [['\\', [250, 450]], ['/', [200, 390]]]) {
  test(`room 6, route A with the mirror as ${facing}: it is the missing wall`, () => {
    const bot = entered('beam-ice');
    bot.st.mirror.facing = facing;
    freezeGallery(bot);
    assert.ok(bot.go([380, 460]));
    place(bot, [380, 420], [360, 400]);
    assert.ok(bot.go([320, 470], stand));
    bot.wait(3.2 * SLOWER);
    assert.equal(gate(bot).isOpen, true);
    bot.wait(3);
    assert.equal(frozen(bot), 0, 'the ice behind it is gone, and now holds it in');
    leaves(bot);
    assert.equal(logs(bot, 'giữ được đĩa'), 0);
  });
}

// The mirror under the way in, turned so that a shot from the west goes up into the guard's side.
function mirrorBelow(bot, facing) {
  bot.st.mirror.facing = facing;
  freezeGallery(bot);
  assert.ok(bot.go([380, 460], [340, 460]));
  turnTo(bot, '/');
  place(bot, [380, 460], [360, 440]);
}

for (const ice of ['beam-ice', 'projectile-ice']) {
  for (const facing of ['\\', '/']) {
    test(`room 6, route B with ${ice}, the mirror arriving as ${facing}: ice into its side`, () => {
      // The same beam again, or a bolt from a second slot.
      const bot = entered(...new Set(['beam-ice', ice]));
      const second = ice === 'beam-ice' ? 0 : 1;
      mirrorBelow(bot, facing);
      assert.ok(bot.go([300, 450], [230, 390]));
      bot.wait(3.4 * SLOWER);
      assert.equal(gate(bot).isOpen, true);
      assert.equal(bot.cast(second, 380, 460), true);
      for (let i = 0; i < 60 && !guard(bot).isFrozen; i++) bot.wait(1 / 60);
      assert.equal(guard(bot).isFrozen, true);
      bot.wait(0.7);
      leaves(bot);
    });
  }
}

test('room 6, route B: at least a second to spare from the western stands', () => {
  for (const stand of [[195, 376], [195, 400], [260, 390]]) {
    const bot = entered('beam-ice');
    mirrorBelow(bot, '\\');
    assert.ok(bot.go([300, 450], stand));
    bot.wait(3.5 * SLOWER);
    assert.equal(bot.cast(0, 380, 460), true);
    assert.equal(guard(bot).isFrozen, true);
    bot.wait(1);
    leaves(bot);
  }
});

test('room 6: standing on the plate yourself, the gate shuts long before you reach it', () => {
  const bot = entered();
  assert.ok(bot.go(...TO_PLATE));
  bot.wait(0.1);
  assert.equal(gate(bot).isOpen, true);
  assert.ok(bot.go([380, 500], [720, 485], [1158, 500]) === false);
  assert.equal(gate(bot).isOpen, false);
  assert.equal(bot.st.currentRoomIndex, ROOM);
});

test('room 6: a drowned guard is said aloud, the gate stays shut, and R is named', () => {
  const bot = entered('beam-ice');
  freezeGallery(bot);
  // Straight below, so that the guard crawls and the ice gives way under it.
  assert.ok(bot.go([380, 480], [600, 520]));
  let said = false;
  let warned = false;
  for (let i = 0; i < (engine.CONFIG.ICE_DURATION + 1) * 60 && !guard(bot).isDead; i++) {
    bot.wait(1 / 60);
    warned = warned || floating(bot, 'BĂNG SẮP TAN!');
    said = floating(bot, 'CHẾT ĐUỐI!');
  }
  assert.ok(guard(bot).isDead && warned && said);
  bot.wait(0.1);
  assert.equal(gate(bot).isOpen, false);
  assert.ok(floating(bot, 'KHÔNG CÒN GÌ GIỮ ĐƯỢC ĐĨA') && floating(bot, 'R: làm lại phòng'));
  assert.equal(logs(bot, 'giữ được đĩa'), 1);
  engine.resetCurrentRoom(bot.st);
  assert.deepEqual([guard(bot).isDead, frozen(bot), bot.st.mirror.held], [false, 0, true]);
});

test('room 6: the mirror in the way out can be taken back from inside the gallery', () => {
  const bot = entered('beam-ice');
  freezeGallery(bot);
  place(bot, [380, 420], [360, 400]);
  assert.ok(engine.useMirror(bot.st, 380, 420));
  assert.equal(bot.st.mirror.held, true);
});

test('room 6: the only way here without the mirror is the debug panel, and the player is told', () => {
  const bot = makeBot(engine, ROOM);
  bot.wait(0.5);
  assert.equal(logs(bot, 'cần Gương đồng'), 1);
  assert.ok(floating(bot, 'BẠN CHƯA CÓ GƯƠNG ĐỒNG'));
  const held = entered();
  held.wait(0.5);
  assert.equal(logs(held, 'cần Gương đồng'), 0);
});

test('room 6: fire into its side kills the guard, and with it the only weight', () => {
  const bot = entered('beam-ice', 'projectile-fire');
  mirrorBelow(bot, '\\');
  assert.ok(bot.go([300, 450], [230, 390]));
  bot.wait(3.5);
  assert.equal(bot.cast(1, 380, 460), true);
  bot.wait(0.5);
  assert.equal(guard(bot).isDead, true);
  assert.equal(gate(bot).isOpen, false);
  assert.equal(logs(bot, 'giữ được đĩa'), 1);
});
