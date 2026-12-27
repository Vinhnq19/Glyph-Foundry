// Crafting tables in the game engine (Task A3).
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine, reachablePoints } = require('./harness.cjs');

const engine = loadEngine();
const HINT = 'Lại bàn khắc để khắc lại';

test('every room has crafting tables at its spawns with unique ids', () => {
  const rooms = engine.createRooms();
  assert.equal(rooms.length, 10);
  const ids = new Set();
  for (const room of rooms) {
    assert.ok(Array.isArray(room.craftSpots), `room ${room.id + 1} missing craftSpots`);
    assert.ok(
      room.craftSpots.some(s => s.x === room.playerSpawn.x && s.y === room.playerSpawn.y),
      `room ${room.id + 1} missing table at playerSpawn`
    );
    if (room.checkpoint) {
      assert.ok(
        room.craftSpots.some(s => s.x === room.checkpoint.spawn.x && s.y === room.checkpoint.spawn.y),
        `room ${room.id + 1} missing table at checkpoint spawn`
      );
    }
    for (const s of room.craftSpots) {
      assert.ok(!ids.has(s.id), `duplicate craftSpot id: ${s.id}`);
      ids.add(s.id);
    }
  }
});

test('no crafting table centre lies inside a solid or water rectangle', () => {
  const rooms = engine.createRooms();
  const inside = (s, r) => s.x >= r.x && s.x <= r.x + r.width && s.y >= r.y && s.y <= r.y + r.height;
  for (const room of rooms) {
    const rects = [
      ...(room.walls || []),
      ...(room.crates || []),
      ...(room.waters || []),
      ...(room.woods || []),
      ...(room.gates || [])
    ];
    for (const s of room.craftSpots) {
      for (const r of rects) {
        assert.ok(!inside(s, r), `room ${room.id + 1}: ${s.id} lies inside ${r.id}`);
      }
    }
  }
});

test('every room entry table is within reach of a reachable point', () => {
  for (let i = 0; i < 10; i++) {
    const st = engine.createGameState(i);
    const room = st.rooms[st.currentRoomIndex];
    const entry = room.craftSpots.find(s => s.x === room.playerSpawn.x && s.y === room.playerSpawn.y);
    assert.ok(entry, `room ${i + 1} missing entry table`);
    const points = reachablePoints(engine, st, 20);
    assert.ok(
      points.some(([x, y]) => Math.hypot(entry.x - x, entry.y - y) <= engine.CONFIG.CRAFT_RANGE),
      `room ${i + 1}: entry table ${entry.id} is not within CRAFT_RANGE of any reachable point`
    );
  }
});

test('openCrafting opens at a table and hints once when out of reach', () => {
  const st = engine.createGameState(0);
  assert.equal(engine.openCrafting(st), true);
  assert.equal(st.isCraftingOpen, true);

  st.isCraftingOpen = false;
  st.player.x += 200;
  assert.equal(engine.openCrafting(st), false);
  assert.equal(st.isCraftingOpen, false);
  assert.equal(st.floatingTexts.filter(t => t.text === HINT).length, 1);

  assert.equal(engine.openCrafting(st), false);
  assert.equal(st.isCraftingOpen, false);
  assert.equal(st.floatingTexts.filter(t => t.text === HINT).length, 1);
});

test('openCrafting returns false while the notebook is open at a table', () => {
  const st = engine.createGameState(0);
  st.isNotebookOpen = true;
  assert.equal(engine.openCrafting(st), false);
  assert.equal(st.isCraftingOpen, false);
});
