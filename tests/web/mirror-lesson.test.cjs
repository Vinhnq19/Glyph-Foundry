// Room 5's first gate: a stone in a closed lane, held by roots that only fire turned by the mirror
// in the pocket above them can burn. Every test here starts from the real spawn. The sweeps sample
// shots and spots, so they are evidence, not proof.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, directHits, dryWoodShots, reachablePoints, walkablePixels, plain, startOptions } = require('./harness.cjs');

startOptions.mirrorLessonSolved = false;
const engine = loadEngine();
const ROOM = 4;
const GATE_X = 456;

const stone = st => st.rooms[ROOM].crates.find(c => c.id === 'stone_r5b');
const roots = st => st.rooms[ROOM].woods.find(w => w.id === 'roots_r5b');
const gate = st => st.rooms[ROOM].gates.find(g => g.id === 'gate_r5b');
const DATA = engine.createRooms()[ROOM];
const ROOTS = DATA.woods.find(w => w.id === 'roots_r5b');
const hold = st => Object.assign(st.mirror, { owned: true, held: true, x: null, y: null });

// Arms spells at the given slots, as the player does at a table.
const arm = (bot, slots) => Object.entries(slots).forEach(([slot, spell]) => {
  const [form, effect] = spell.split('-');
  assert.ok(engine.assignSpellSlot(bot.st, Number(slot), { version: 2, form, effect, modifier: null }), spell);
});
const go = (bot, ...points) => assert.ok(bot.go(...points), `stuck near ${bot.st.player.x.toFixed(0)},${bot.st.player.y.toFixed(0)}`);
const useAt = (bot, x, y) => assert.ok(engine.useMirror(bot.st, x, y), `mirror at ${x},${y}`);
const pocket = bot => {
  go(bot, [92, 340], [338, 340]);
  useAt(bot, 380, 340);
};

// From the spawn: the mirror from its pedestal, fire through the pocket onto the roots, the stone
// pushed onto the plate, and out past the gate.
function lesson(bot, fire, push, { takeBack = true } = {}) {
  go(bot, [300, 500]);
  useAt(bot, 340, 500);
  go(bot, [92, 512]);
  pocket(bot);
  assert.deepEqual([bot.st.mirror.x, bot.st.mirror.y], [360, 320]);
  assert.equal(bot.cast(fire, 380, 340), true);
  bot.wait(2.6);
  assert.equal(roots(bot.st).destroyed, true, 'the roots burn');
  go(bot, [92, 340], [92, 420], [146, 420]);
  for (let i = 0; i < 3; i++) {
    assert.equal(bot.cast(push, 900, 420), true);
    bot.wait(1.2);
  }
  assert.equal(stone(bot.st).x, 400);
  assert.equal(gate(bot.st).isOpen, true);
  go(bot, [92, 420]);
  if (takeBack) {
    pocket(bot);
    go(bot, [92, 340]);
  }
  go(bot, [92, 512], [520, 512]);
  assert.equal(bot.st.mirror.held, takeBack);
}

function done(bot) {
  assert.equal(bot.st.currentRoomIndex, ROOM + 1, 'left the room');
  assert.equal(bot.st.stats.resets, 0);
  assert.equal(bot.st.mirror.held, true);
}

test('mirror lesson: beam fire on the roots, then out through the wooden door behind the pool', () => {
  const bot = makeBot(engine, ROOM, 'beam-fire', 'projectile-push');
  lesson(bot, 0, 1);
  arm(bot, { 0: 'area-ice', 1: 'beam-fire' }); // back at the checkpoint
  if (bot.st.mirror.facing !== '/') assert.equal(engine.rotateMirror(bot.st), true);
  const onto = () => {
    go(bot, [520, 600], [820, 600]);
    assert.equal(bot.cast(0, 820, 0), true);
    go(bot, [820, 465]);
  };
  onto();
  bot.wait(1);
  useAt(bot, 780, 460);
  go(bot, [820, 600], [776, 600], [776, 575]);
  assert.equal(bot.cast(1, 776, 0), true);
  assert.equal(bot.room().woods.find(w => w.id === 'wood_r5').destroyed, true);
  bot.wait(engine.CONFIG.ICE_DURATION);
  go(bot, [776, 600]);
  onto();
  assert.equal(bot.cast(0, 900, 465), true);
  bot.wait(1);
  go(bot, [900, 460], [980, 460], [980, 360], [1160, 360]);
  done(bot);
});

test('mirror lesson: projectile fire on the roots, then the main stone and the bronze gate', () => {
  const bot = makeBot(engine, ROOM, 'projectile-fire', 'beam-push');
  lesson(bot, 0, 1);
  arm(bot, { 0: 'beam-ice', 2: 'projectile-push' }); // back at the checkpoint
  go(bot, [520, 500], [520, 300], [780, 270], [780, 230]);
  useAt(bot, 780, 180);
  assert.equal(bot.cast(0, 780, 0), true);
  bot.wait(1);
  assert.equal(bot.cast(2, 780, 0), true);
  bot.wait(0.8);
  go(bot, [780, 270], [880, 320], [980, 320], [1160, 360]);
  done(bot);
});

test('mirror lesson: playing it leaves what the harness shortcut sets up', () => {
  const played = makeBot(engine, ROOM, 'beam-fire', 'projectile-push');
  lesson(played, 0, 1);
  startOptions.mirrorLessonSolved = true;
  const short = makeBot(engine, ROOM);
  startOptions.mirrorLessonSolved = false;
  const state = bot => plain({ stone: stone(bot.st), roots: roots(bot.st).destroyed, open: gate(bot.st).isOpen });
  assert.deepEqual(state(played), state(short));
});

test('mirror lesson: with the gate shut no floor past it can be walked to', () => {
  const bot = makeBot(engine, ROOM);
  const pixels = walkablePixels(engine, bot.st);
  assert.ok(pixels.every(([x]) => x < GATE_X));
});

test('mirror lesson: no fire burns the roots without the mirror', () => {
  const burnt = st => roots(st).destroyed;
  const search = setup => directHits(engine, ROOM, { effect: 'fire', targets: [ROOTS], success: burnt, setup });
  assert.deepEqual(search(hold), []);
  // Control: the same search finds the roots when the wall beside their shaft is missing.
  const leak = st => {
    hold(st);
    const walls = st.rooms[ROOM].walls;
    walls.splice(walls.findIndex(w => w.id === 'w4b_mass'), 1);
  };
  assert.ok(search(leak).length > 0);
  // Delayed spells: from a 20 px grid, every 5 degrees.
  const delayed = ['beam-fire-delay', 'projectile-fire-delay', 'area-fire-delay'];
  assert.deepEqual(dryWoodShots(engine, ROOM, 'roots_r5b', delayed, hold), []);
});

// Every push from the floor before the gate, aimed around the stone and the mirror, again from each
// place the stone gets to. Returns those places (x). Spots are 20 px apart, 4 px by the slit and the
// pocket's window.
function pushStone(burnt) {
  const bot = makeBot(engine, ROOM);
  const st = bot.st;
  hold(st);
  const points = reachablePoints(engine, st, 20);
  const solids = engine.getSolidObstacles(st);
  for (const [x0, x1, y0, y1] of [[126, 146, 414, 426], [322, 342, 326, 346]]) {
    for (let x = x0; x <= x1; x += 4) {
      for (let y = y0; y <= y1; y += 4) {
        if (!solids.some(o => engine.circleIntersectsRect(x, y, 14, o.x, o.y, o.width, o.height))) points.push([x, y]);
      }
    }
  }
  roots(st).destroyed = burnt;
  const start = { x: stone(st).x, y: stone(st).y };
  const places = [start.x];
  let castId = 9000;
  for (let i = 0; i < places.length; i++) {
    for (const facing of [null, '/', '\\']) {
      Object.assign(st.mirror, facing ? { held: false, x: 360, y: 320, facing } : { held: true, x: null, y: null });
      for (const [px, py] of points) {
        Object.assign(st.player, { x: px, y: py });
        const around = (tx, ty, step) => {
          const middle = Math.atan2(ty - py, tx - px) * 180 / Math.PI;
          return Array.from({ length: 48 / step + 1 }, (_, n) => middle - 24 + n * step);
        };
        const angles = around(places[i] + 20, start.y + 20, 3).concat(facing ? around(380, 340, 4) : []);
        for (const form of ['area', 'beam', 'projectile']) {
          for (const degrees of form === 'area' ? [0] : angles) {
            Object.assign(stone(st), { x: places[i], y: start.y });
            Object.assign(st, { projectiles: [], activeBeams: [], activeAreas: [], floatingTexts: [], castHits: {} });
            st.events.length = 0;
            const rad = degrees * Math.PI / 180;
            engine.fireSpell(st, { castId: castId++, form, effect: 'push', ox: px, oy: py, dirX: Math.cos(rad), dirY: Math.sin(rad), direct: true });
            if (st.projectiles.length) engine.advanceProjectile(st, st.projectiles[0], 2);
            const { x, y } = stone(st);
            assert.equal(y, start.y);
            if (!places.includes(x)) places.push(x);
          }
        }
      }
    }
  }
  return places.sort((a, b) => a - b);
}

test('mirror lesson: while the roots stand no push takes the stone past them', () => {
  assert.deepEqual(pushStone(false), [280, 320]);
  // Control: with the roots gone the same pushes bring it onto the plate.
  assert.ok(pushStone(true).includes(400));
});

test('mirror lesson: a mirror left in the pocket is fetched after passing the gate', () => {
  const bot = makeBot(engine, ROOM, 'beam-fire', 'projectile-push');
  lesson(bot, 0, 1, { takeBack: false });
  assert.ok(bot.st.checkpoint);
  go(bot, [92, 512]);
  pocket(bot);
  assert.equal(bot.st.mirror.held, true);
});

test('mirror lesson: a fall keeps it solved, a full reset puts it back', () => {
  const bot = makeBot(engine, ROOM, 'beam-fire', 'projectile-push');
  lesson(bot, 0, 1);
  go(bot, [520, 600], [700, 600], [760, 600], [860, 615]);
  go(bot, [840, 500]);
  assert.equal(bot.st.stats.resets, 1, 'fell into the pool');
  assert.ok(bot.st.player.x > GATE_X + 24, 'back past the gate');
  assert.equal(stone(bot.st).x, 400);
  assert.equal(roots(bot.st).destroyed, true);
  assert.equal(gate(bot.st).isOpen, true);

  engine.resetCurrentRoom(bot.st, 'R', { full: true });
  assert.equal(stone(bot.st).x, 280);
  assert.equal(roots(bot.st).destroyed, false);
  assert.equal(gate(bot.st).isOpen, false);
  assert.equal(bot.st.checkpoint, null);
  assert.equal(bot.st.mirror.held, true);
});

test('mirror lesson: the objective speaks of the roots, the first hint names no spell or element', () => {
  assert.ok(DATA.objectiveVi.includes('Rễ'));
  assert.equal(DATA.hints.length, 3);
  const words = text => text.toLowerCase().split(/[^\p{L}]+/u);
  const none = (text, banned) => assert.deepEqual(words(text).filter(word => banned.includes(word)), []);
  none(DATA.hints[0], ['lửa', 'băng', 'tia', 'đạn', 'sóng']);
  // The second sentence, about the stone past the gate, does speak of pushing it.
  none(DATA.hints[0].split('?')[0], ['đẩy']);
});
