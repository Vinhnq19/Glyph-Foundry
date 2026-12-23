const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain } = require('./harness.cjs');

const engine = loadEngine();
const holdMirror = st => { st.mirror.owned = st.mirror.held = true; };

test('rooms 7 and 8: titles, the way between them, and what lies in them', () => {
  const [seven, eight] = engine.createRooms().slice(6);
  assert.equal(seven.titleVi, 'Đoạn 7: Hồ Cụt');
  assert.equal(eight.titleVi, 'Đoạn 8: Sân Đèn');
  assert.equal(seven.exit.targetRoom, 7);
  assert.equal(seven.hasRack, true);
  assert.equal(seven.glyphPickup.id, 'delay');
  assert.equal(seven.inscription.text, engine.INSCRIPTIONS[7]);
  assert.equal(eight.inscription.text, engine.INSCRIPTIONS[8]);
  assert.deepEqual(plain([...seven.gates, ...eight.gates].map(g => g.requires)), [['plate'], ['plate'], ['lamps'], ['plate'], ['lamps']]);
  for (const room of [seven, eight]) {
    assert.equal(room.enemy, null);
    const all = [...room.walls, ...room.gates, ...room.plates, ...room.crates, ...room.waters, ...room.woods, ...(room.lamps || []), room.exit];
    assert.equal(new Set(all.map(o => o.id)).size, all.length);
  }
});

// The cell over the slit is the easy one: these two solutions fire at it from well apart under
// the slit. The cells on either side work too (tested below), entered through their side face.
const MIRROR = [600, 120];
const SOLUTIONS = [
  { name: 'close under the slit', fire: [620, 230] },
  { name: 'far back from the slit', fire: [620, 370] }
];

test('rooms 7 and 8: nobody can be both on the plate and in the gate frame it holds open', () => {
  for (const index of [6, 7]) {
    const room = engine.createRooms()[index];
    const [p, g] = [room.plates[0], room.gates[0]];
    // Apart by more than the player is wide plus a frame's step.
    const gapX = Math.max(p.x - (g.x + g.width), g.x - (p.x + p.width));
    const gapY = Math.max(p.y - (g.y + g.height), g.y - (p.y + p.height));
    assert.ok(Math.max(gapX, gapY) > 2 * engine.CONFIG.PLAYER_RADIUS + 3, `room index ${index}`);
  }
});

test('the mirror prompt shows by a mirror within reach, and by the rack', () => {
  const room5 = makeBot(engine, 4);
  assert.equal(engine.getMirrorPrompt(room5.st), null);
  Object.assign(room5.st.player, { x: 300, y: 500 });
  assert.equal(engine.getMirrorPrompt(room5.st).text, 'F: lấy gương');

  const placed = makeBot(engine, 7);
  holdMirror(placed.st);
  assert.equal(engine.getMirrorPrompt(placed.st), null);
  Object.assign(placed.st.mirror, { held: false, x: 120, y: 360 });
  assert.equal(engine.getMirrorPrompt(placed.st).text, 'F: lấy gương');

  const rack = makeBot(engine, 6);
  assert.equal(engine.getMirrorPrompt(rack.st), null, 'an empty rack says nothing');
  rack.st.mirror.owned = true;
  assert.equal(engine.getMirrorPrompt(rack.st).text, 'Gương ở lại trên giá');
  rack.st.player.x = 440;
  assert.equal(engine.getMirrorPrompt(rack.st), null);
});
