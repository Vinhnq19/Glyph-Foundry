const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, makeBot, plain, reachablePoints, linesThroughSlit, walkToPlate } = require('./harness.cjs');

const engine = loadEngine();
const FORMS = ['beam', 'projectile'];
const gate = (bot, id) => bot.room().gates.find(g => g.id === id);
const plate = (bot, id) => bot.room().plates.find(p => p.id === id);
const holdMirror = st => { st.mirror.owned = st.mirror.held = true; };
const at = (bot, x, y) => Math.hypot(bot.st.player.x - x, bot.st.player.y - y) < 6;

test('rooms 7 and 8: titles, the way between them, and what lies in them', () => {
  const [seven, eight] = engine.createRooms().slice(6);
  assert.equal(seven.titleVi, 'Khu 7: Chữ Lạ');
  assert.equal(eight.titleVi, 'Khu 8: Đồng Hồ Câm');
  assert.equal(seven.exit.targetRoom, 7);
  assert.equal(seven.hasRack, true);
  assert.equal(seven.glyphPickup.id, 'delay');
  assert.equal(seven.inscription.text, engine.INSCRIPTIONS[7]);
  assert.equal(eight.inscription, undefined);
  assert.deepEqual(plain([...seven.gates, ...eight.gates].map(g => g.requires)), [['plate'], ['plate'], ['plate'], ['plate']]);
  for (const room of [seven, eight]) {
    assert.equal(room.waters.length, 0);
    assert.equal(room.enemy, null);
    const all = [...room.walls, ...room.gates, ...room.plates, ...room.crates, room.exit];
    assert.equal(new Set(all.map(o => o.id)).size, all.length);
  }
});

test('room 7: the glyph cannot be walked past', () => {
  const bot = makeBot(engine, 6);
  // Along either wall of the entrance corridor.
  for (const y of [345, 375]) {
    bot.st.glyphs.delay.owned = false;
    bot.st.player.x = 120;
    bot.st.player.y = y;
    assert.ok(bot.go([256, y]));
    assert.ok(bot.st.glyphs.delay.owned, `y ${y}`);
  }
});

test('room 7: standing on the plate opens the gate, stepping off it towards the gate shuts it', () => {
  const bot = makeBot(engine, 6);
  assert.ok(bot.go([256, 360], [575, 420], [575, 500], [444, 524]));
  assert.ok(gate(bot, 'gate_r7').isOpen);
  assert.ok(bot.go([575, 500], [575, 420], [620, 360]));
  assert.equal(gate(bot, 'gate_r7').isOpen, false);
});

for (const form of FORMS) {
  test(`room 7 solution with ${form}: find the glyph, leave the push waiting, stand on the plate`, () => {
    const bot = makeBot(engine, 6);
    bot.st.mirror.owned = bot.st.mirror.held = true;
    engine.initRoom(bot.st, 6);
    assert.equal(bot.st.mirror.held, false, 'the mirror stays on the rack');
    assert.ok(bot.go([220, 360], [260, 360], [480, 360]));
    assert.ok(bot.st.glyphs.delay.owned);
    assert.ok(engine.assignSpellSlot(bot.st, 0, { version: 2, form, effect: 'push', modifier: 'delay' }));

    // Too slow the first time: the spell hits the shut gate, and the room still allows another try.
    assert.ok(bot.cast(0, 700, 360));
    bot.wait(2.5);
    assert.equal(bot.room().crates[0].x, 680);

    assert.ok(bot.cast(0, 700, 360));
    bot.wait(0.3); // no need to start running at once
    assert.ok(bot.go([575, 428], [575, 480], [476, 505]));
    bot.wait(1.5);
    assert.equal(bot.room().crates[0].x, 720);
    assert.ok(plate(bot, 'plate_r7_stone').isPressed);
    assert.ok(gate(bot, 'gate_r7_exit').isOpen);
    assert.ok(bot.st.glyphs.delay.known);
    bot.go([575, 500], [900, 500], [900, 360], [1160, 360]);
    assert.equal(bot.st.currentRoomIndex, 7);
    assert.ok(bot.st.mirror.held, 'the rack hands the mirror back at the next door');
  });
}

// The cell over the slit is the easy one: these two solutions fire at it from well apart under
// the slit. The cells on either side work too (tested below), entered through their side face.
const MIRROR = [600, 120];
const SOLUTIONS = [
  { name: 'close under the slit', fire: [620, 230] },
  { name: 'far back from the slit', fire: [620, 370] }
];

for (const { name, fire } of SOLUTIONS) {
  for (const form of FORMS) {
    test(`room 8 solution with ${form} from ${name}`, () => {
      const bot = makeBot(engine, 7, `${form}-push-delay`);
      bot.st.mirror.owned = bot.st.mirror.held = true;
      assert.ok(bot.go([150, 380], [150, 140], [580, 140]));
      assert.ok(engine.useMirror(bot.st, 620, bot.st.player.y));
      assert.deepEqual([bot.st.mirror.x, bot.st.mirror.y], MIRROR);
      assert.ok(bot.go([150, 140], [150, 260], fire));
      assert.ok(at(bot, ...fire));
      assert.ok(bot.cast(0, fire[0], 140));
      bot.wait(0.7); // slack for someone who has understood it
      assert.ok(bot.go([850, 260]));
      bot.wait(1.5);
      assert.equal(bot.room().crates[0].x, 788);
      assert.ok(gate(bot, 'gate_r8_exit').isOpen);

      // The mirror can be taken back.
      assert.ok(bot.go([150, 260], [150, 140], [580, 140]));
      assert.ok(engine.useMirror(bot.st, 620, 140));
      assert.ok(bot.st.mirror.held);
      assert.ok(bot.go([150, 140], [150, 500], [900, 500], [900, 360], [1160, 360]));
      assert.equal(bot.st.currentRoomIndex, 8);
    });
  }
}

for (const { cell, stand, fire, aim } of [
  { cell: [560, 120], stand: [540, 140], fire: [630, 220], aim: [598, 122] },
  { cell: [640, 120], stand: [620, 140], fire: [590, 245], aim: [650, 122] }
]) {
  test(`room 8 solution with the mirror beside the slit, at ${cell}`, () => {
    const bot = makeBot(engine, 7, 'beam-push-delay');
    holdMirror(bot.st);
    assert.ok(bot.go([150, 380], [150, 140], stand));
    assert.ok(engine.useMirror(bot.st, cell[0] + 20, bot.st.player.y));
    assert.deepEqual([bot.st.mirror.x, bot.st.mirror.y], cell);
    assert.ok(bot.go([150, 140], [150, 260], fire));
    assert.ok(bot.cast(0, ...aim));
    bot.wait(0.3);
    assert.ok(bot.go([850, 260]));
    bot.wait(2.5);
    assert.equal(bot.room().crates[0].x, 788);
    assert.ok(gate(bot, 'gate_r8_exit').isOpen);
  });
}

test('room 8: nobody below the lane can reach through the slit to set the mirror in it', () => {
  const st = makeBot(engine, 7).st;
  holdMirror(st);
  const points = reachablePoints(engine, st, 10);
  // Every px of the slit's mouth, where the player can bulge into it.
  for (let x = 590; x <= 650; x++) for (let y = 200; y <= 215; y += 0.5) points.push([x, y]);
  const solids = engine.getSolidObstacles(st, true, false);
  for (const [x, y] of points) {
    if (y < 190 || x < 240 || x > 800 || solids.some(o => engine.circleIntersectsRect(x, y, 14, o.x, o.y, o.width, o.height))) continue;
    for (let angle = 0; angle < 360; angle += 45) {
      const rad = angle * Math.PI / 180;
      Object.assign(st.player, { x, y });
      const cell = engine.getPlacementCell(st, x + Math.cos(rad) * 60, y + Math.sin(rad) * 60);
      // Points near either end of the lane's south wall are left out: there the lane is open.
      assert.ok(!cell.valid || cell.y >= 200, `from ${x},${y} into ${cell.x},${cell.y}`);
    }
  }
});

test('room 8: waiting on the mirror spot and running to the plate is too slow', () => {
  for (const form of FORMS) {
    const bot = makeBot(engine, 7, `${form}-push-delay`);
    assert.ok(bot.go([150, 380], [150, 140], [620, 140]));
    assert.ok(bot.cast(0, 740, 140));
    assert.ok(bot.go([150, 140], [150, 260], [850, 260]));
    bot.wait(3);
    assert.equal(bot.room().crates[0].x, 748, form);
  }
});

test('room 8: more than 11 cells from the mirror spot to the plate, 5 to 7 from the firing spots', () => {
  const walk = walkToPlate(engine, 7, 'plate_r8');
  assert.ok(walk(MIRROR[0] + 20, MIRROR[1] + 20) > 11 * 40);
  const p = engine.createRooms()[7].plates[0];
  for (const { fire } of SOLUTIONS) {
    const cells = Math.hypot(p.x + p.width / 2 - fire[0], p.y + p.height / 2 - fire[1]) / 40;
    assert.ok(cells >= 5 && cells <= 7, `${cells}`);
  }
});

test('rooms 7 and 8: from the plate there is no line to the gate or a mirror spot', () => {
  for (const [index, targets] of [[6, [[652, 341], [652, 360], [652, 379]]], [7, [[732, 117], [732, 140], [732, 163], [620, 140]]]]) {
    const st = engine.createGameState(index);
    const room = st.rooms[index];
    room.gates[0].isOpen = true;
    const p = room.plates[0];
    const walls = engine.getShotBlockers(st);
    for (const [x, y] of reachablePoints(engine, st, 2)) {
      if (!engine.circleIntersectsRect(x, y, 14, p.x, p.y, p.width, p.height)) continue;
      for (const [tx, ty] of targets) assert.ok(!engine.hasLineOfSight(x, y, tx, ty, walls), `${index}: ${x},${y} sees ${tx},${ty}`);
    }
  }
});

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

const SLITS = {
  'the slit from below': { from: 230, dir: [0, -1], across: [603, 637], face: 200 },
  'the slit from the lane': { from: 140, dir: [0, 1], across: [603, 637], face: 164 }
};

for (const [name, slit] of Object.entries(SLITS)) {
  test(`room 8: the player cannot walk into ${name}`, () => {
    for (const dt of [1 / 60, 0.1]) {
      assert.deepEqual(linesThroughSlit(engine, 7, { ...slit, dt }), [], `dt ${dt}`);
    }
  });
}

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
