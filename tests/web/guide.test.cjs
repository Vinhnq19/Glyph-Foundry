// Guiding spirit: lines, goals, trail, timing and room transitions.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('./harness.cjs');

const engine = loadEngine();

test('every line is one sentence of at most 18 words', () => {
  for (const [id, [text]] of Object.entries(engine.GUIDE_LINES)) {
    assert.ok(text.split(/\s+/).length <= 18, `${id}: ${text}`);
    assert.equal(text.match(/[.?!](\s|$)/g).length, 1, id);
  }
});

test('P1 starts with the wake line and movement stays free', () => {
  const st = engine.createGameState(0);
  engine.startPrologue(st);
  engine.updateGame(st, 0.1, { moveX: 1, moveY: 0, aimX: 0, aimY: 0 });
  assert.equal(st.guide.line.id, 'p1.wake');
  assert.ok(st.player.x > 200);
});

test('a line is said once, and an inscription waits for it', () => {
  const st = engine.createGameState(0);
  engine.startPrologue(st);
  for (let i = 0; i < 300; i++) {
    engine.updateGame(st, 0.1);
  }
  const count = st.guide.said.filter(id => id === 'p1.wake').length;
  assert.equal(count, 1);

  const st2 = engine.createGameState(0);
  st2.guide = engine.createGuide(true);
  const room = st2.rooms[0];
  room.key = 'd1';
  room.inscription = { x: st2.player.x, y: st2.player.y };
  st2.guide.room = 0;
  st2.guide.line = { id: 'd1.water', text: engine.GUIDE_LINES['d1.water'][0], keys: [], left: 4 };
  st2.inscriptionFade = 0.5;
  engine.updateInscription(st2, room, 0.1);
  assert.equal(st2.inscriptionFade, 0);
});

test('the slots line needs all three slots filled and no ice', () => {
  const st = engine.createGameState(0);
  st.guide = engine.createGuide(true);
  st.rooms[0].key = 'd1';
  st.player.x = 120;
  st.unlocks = { casting: true, forms: ['projectile', 'beam', 'area'], effects: ['fire', 'ice'], slots: 3 };
  st.spellSlots = [
    { version: 2, form: 'projectile', effect: 'fire', modifier: null },
    { version: 2, form: 'beam', effect: 'fire', modifier: null },
    null
  ];
  engine.updateGuide(st, st.rooms[0], 0.1, false);
  assert.equal(st.guide.line, null);

  st.spellSlots[2] = { version: 2, form: 'area', effect: 'fire', modifier: null };
  engine.updateGuide(st, st.rooms[0], 0.1, false);
  assert.equal(st.guide.line.id, 'd1.slots');
});

test('old rooms say nothing when the guide is off', () => {
  const st = engine.createGameState(0);
  engine.updateGame(st, 1);
  assert.equal(st.guide.line, null);
});

test('lineSeconds clamps to 4..6 seconds', () => {
  assert.equal(engine.lineSeconds('một hai ba'), 4);
  assert.ok(Math.abs(engine.lineSeconds('một '.repeat(14).trim()) - 4.9) < 1e-9);
  assert.equal(engine.lineSeconds('một '.repeat(25).trim()), 6);
});

test('trail hides after 4 seconds and returns after stalling 6 seconds', () => {
  const st = engine.createGameState(0);
  st.guide = engine.createGuide(true);
  const room = st.rooms[0];
  room.key = 'p1';
  room.pickups = [];
  room.woods = [];
  st.player.x = 200;
  st.player.y = 360;
  engine.updateGuide(st, room, 0.1, false);
  assert.equal(engine.isTrailVisible(st), true);

  for (let i = 0; i < 45; i++) engine.updateGuide(st, room, 0.1, false);
  assert.equal(engine.isTrailVisible(st), false);

  for (let i = 0; i < 20; i++) engine.updateGuide(st, room, 0.1, false);
  assert.equal(engine.isTrailVisible(st), true);
});

test('p4 stuck lines cycle and respect straw without entering said', () => {
  const st = engine.createGameState(0);
  st.unlocks.effects = ['fire'];
  st.guide = engine.createGuide(true);
  const room = st.rooms[0];
  room.key = 'p4';
  room.gates = [{ id: 'g', x: 1000, y: 300, width: 24, height: 120, isOpen: false }];
  room.woods = [{ id: 'straw', x: 900, y: 300, width: 40, height: 40, destroyed: false }];

  st.roomLog.at(-1).time = 45;
  engine.updateGuide(st, room, 0.1, false);
  assert.equal(st.guide.stuck, 1);
  assert.equal(st.guide.waiting.id, 'p4.stuck1');
  assert.ok(!st.guide.said.includes('p4.stuck1'));

  st.guide.line = null;
  st.guide.waiting = null;
  room.woods[0].destroyed = true;
  st.roomLog.at(-1).time = 90;
  engine.updateGuide(st, room, 0.1, false);
  assert.equal(st.guide.stuck, 2);
  assert.equal(st.guide.line.id, 'p4.stuck2');

  st.guide.line = null;
  st.roomLog.at(-1).time = 135;
  engine.updateGuide(st, room, 0.1, false);
  assert.equal(st.guide.stuck, 3);
  assert.equal(st.guide.line, null);
});

test('noteGuide records only when guide is on', () => {
  const off = engine.createGameState(0);
  engine.noteGuide(off, 'fall');
  assert.equal(off.guide.noted.fall, undefined);

  const on = engine.createGameState(0);
  on.guide = engine.createGuide(true);
  engine.noteGuide(on, 'fall');
  assert.equal(on.guide.noted.fall, true);
});

test('two steps holding at once leave waiting, goal and trail unchanged after frame 1', () => {
  const st = engine.createGameState(0);
  st.guide = engine.createGuide(true);
  const room = st.rooms[0];
  room.key = 'd1';
  room.waters = [{ id: 'w', x: 300, y: 300, width: 40, height: 40, isFrozen: true }];
  st.unlocks = { casting: true, forms: ['projectile', 'beam', 'area'], effects: ['fire', 'ice', 'push'], slots: 3 };
  st.guide.room = 0;
  st.guide.line = { id: 'd1.water', text: engine.GUIDE_LINES['d1.water'][0], keys: [], left: 5 };

  engine.updateGuide(st, room, 0.05, false);
  const firstWaiting = st.guide.waiting.id;
  const firstGoal = st.guide.goal;
  const firstTrail = JSON.stringify(st.guide.trail);
  assert.equal(firstWaiting, 'd1.push');
  assert.equal(firstGoal, 'Đưa đá lên đĩa');

  for (let i = 0; i < 60; i++) {
    engine.updateGuide(st, room, 0.05, false);
    assert.equal(st.guide.waiting.id, firstWaiting);
    assert.equal(st.guide.goal, firstGoal);
    assert.equal(JSON.stringify(st.guide.trail), firstTrail);
  }
});
