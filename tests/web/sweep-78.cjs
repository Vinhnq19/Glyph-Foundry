// Shared by the sweeps of rooms 7 and 8. A shot "could matter" when it moves the stone with the
// inner gate forced open; for each one the player must still be too far from the plate to have
// it open by then.
const assert = require('node:assert/strict');
const { sweepShots, walkToPlate } = require('./harness.cjs');

const DT = 1 / 60;
const PUSH = ['beam-push', 'projectile-push', 'area-push']; // only a push moves a stone

const roomData = (engine, roomIndex) => {
  const room = engine.createRooms()[roomIndex];
  return { plate: room.plates[0], gate: room.gates[0], stone: room.crates[0] };
};

function openGate(st) {
  st.rooms[st.currentRoomIndex].gates[0].isOpen = true;
}

const moved = stoneX => st => st.rooms[st.currentRoomIndex].crates[0].x !== stoneX;

// Seconds a shot takes to move the stone, flown again frame by frame. `setup` as in the sweep.
function flightTime(engine, roomIndex, shot, setup, aim) {
  if (!shot.spell.startsWith('projectile')) return 0;
  const st = engine.createGameState(roomIndex);
  setup(st);
  openGate(st);
  engine.assignSpellSlot(st, 0, { version: 2, form: 'projectile', effect: 'push', modifier: null });
  st.player.x = shot.x;
  st.player.y = shot.y;
  engine.castSpell(st, 0, ...aim);
  const stoneX = st.rooms[roomIndex].crates[0].x;
  for (let frames = 1; frames < 120; frames++) {
    engine.advanceProjectile(st, st.projectiles[0], DT);
    if (st.rooms[roomIndex].crates[0].x !== stoneX) return frames * DT;
  }
  throw new Error('the shot did not arrive again');
}

const aimOf = shot => {
  const rad = shot.angle * Math.PI / 180;
  return [shot.x + Math.cos(rad) * 100, shot.y + Math.sin(rad) * 100];
};

// Fails if any of the shots could be met on the plate `delay` seconds later than it needs.
function assertTooFar(engine, roomIndex, shots, { delay = 0, setup = () => {} } = {}) {
  const walk = walkToPlate(engine, roomIndex, roomData(engine, roomIndex).plate.id);
  let margin = Infinity;
  const flights = new Map(); // one flight per spot and direction is enough
  const inTime = shots.filter(shot => {
    const aim = shot.aim || aimOf(shot);
    const key = [shot.spell, shot.x, shot.y, aim].join();
    if (!flights.has(key)) flights.set(key, flightTime(engine, roomIndex, shot, setup, aim));
    const spare = walk(shot.x, shot.y) - engine.CONFIG.PLAYER_SPEED * (delay + flights.get(key));
    margin = Math.min(margin, spare);
    return spare <= 0;
  });
  if (process.env.SWEEP_MARGIN) console.log(`room index ${roomIndex}: ${shots.length} shots, least spare walk ${Math.round(margin)} px`);
  assert.deepEqual(inTime.slice(0, 5), [], `${inTime.length} shots can be met on the plate`);
}

// Every push, undelayed geometry, from the given points, with the gate forced open.
function candidates(engine, roomIndex, { points, setup = () => {}, spells = PUSH }) {
  const stoneX = roomData(engine, roomIndex).stone.x;
  return sweepShots(engine, roomIndex, {
    spells,
    points,
    setup: st => {
      setup(st);
      openGate(st);
    },
    success: moved(stoneX)
  });
}

const grid = (x0, x1, y0, y1, step) => {
  const points = [];
  for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) points.push([x, y]);
  return points;
};

module.exports = { PUSH, roomData, openGate, moved, candidates, assertTooFar, grid };
