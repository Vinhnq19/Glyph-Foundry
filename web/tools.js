"use strict";
// tools.js: the bronze mirror. It occupies one cell of the floor grid, whose origin is (0, 0).

const CELL_SIZE = 40;

function createMirror() {
  return { owned: false, held: false, x: null, y: null, facing: '/', identified: false };
}

const cellRect = (x, y) => ({ x, y, width: CELL_SIZE, height: CELL_SIZE });

// The solid mirror standing in the current room (placed, or still on its pedestal), or null.
function getMirrorCell(state) {
  const room = state.rooms[state.currentRoomIndex];
  const m = state.mirror;
  if (!m.owned) {
    const p = room.mirrorPedestal;
    return p ? { ...cellRect(p.x, p.y), facing: p.facing } : null;
  }
  return !m.held && m.x !== null ? { ...cellRect(m.x, m.y), facing: m.facing } : null;
}

// True when the cell is one of the 8 around the player's cell.
function isNextToPlayer(state, cell) {
  return Math.abs(cell.x / CELL_SIZE - Math.floor(state.player.x / CELL_SIZE)) <= 1 &&
         Math.abs(cell.y / CELL_SIZE - Math.floor(state.player.y / CELL_SIZE)) <= 1;
}

// The player cannot handle a mirror through a wall or a closed gate.
function canSeeCell(state, cell) {
  const p = state.player;
  return hasLineOfSight(p.x, p.y, cell.x + CELL_SIZE / 2, cell.y + CELL_SIZE / 2, getShotBlockers(state));
}

// Nothing but the player in the way of a mirror on this cell.
function isFloorFree(state, cell) {
  const room = state.rooms[state.currentRoomIndex];
  // Inside the outer walls, so the mirror cannot end up behind them.
  if (cell.x < CELL_SIZE || cell.y < CELL_SIZE ||
      cell.x + CELL_SIZE > CONFIG.CANVAS_WIDTH - CELL_SIZE ||
      cell.y + CELL_SIZE > CONFIG.CANVAS_HEIGHT - CELL_SIZE) return false;
  const blocks = [
    ...getSolidObstacles(state, true, false), // walls, closed gates, wood, crates
    ...room.gates, // open gate frames too
    ...room.waters,
    ...room.plates,
    ...room.spikes
  ];
  if (room.exit) blocks.push(room.exit);
  const e = room.enemy;
  if (e && !isOut(e)) blocks.push({ x: e.x - e.radius, y: e.y - e.radius, width: e.radius * 2, height: e.radius * 2 });
  if (blocks.some(block => checkAABB(cell, block))) return false;
  const d = room.dummy;
  return !(d && circleIntersectsRect(d.x, d.y, d.radius, cell.x, cell.y, cell.width, cell.height));
}

// Where the player must stand for a mirror to go on the neighbouring cell (ox, oy cells away):
// where they are, or the shortest step straight back out of it. Null when that step is blocked.
// Never moves the player.
function findStandingSpot(state, cell, ox, oy) {
  const p = state.player;
  if (!circleIntersectsRect(p.x, p.y, p.radius, cell.x, cell.y, cell.width, cell.height)) return { x: p.x, y: p.y };
  const nearX = Math.max(cell.x, Math.min(p.x, cell.x + cell.width));
  const nearY = Math.max(cell.y, Math.min(p.y, cell.y + cell.height));
  let awayX = p.x - nearX;
  let awayY = p.y - nearY;
  // Standing exactly on the cell's edge or corner: back away from the side the cell is on.
  if (Math.hypot(awayX, awayY) < 1e-6) {
    awayX = -ox;
    awayY = -oy;
  }
  const scale = (p.radius + 0.01) / Math.hypot(awayX, awayY); // just past touching
  const spot = { x: nearX + awayX * scale, y: nearY + awayY * scale };
  const exit = state.rooms[state.currentRoomIndex].exit;
  const blocked = [...getSolidObstacles(state, true, true), ...(exit ? [exit] : [])]
    .some(ob => circleIntersectsRect(spot.x, spot.y, p.radius, ob.x, ob.y, ob.width, ob.height));
  return blocked ? null : spot;
}

// The neighbouring cell nearest to the aim direction, in 45 degree sectors, and the standing spot.
function planPlacement(state, aimX, aimY) {
  const p = state.player;
  const angle = Math.round(Math.atan2(aimY - p.y, aimX - p.x) / (Math.PI / 4)) * (Math.PI / 4);
  const ox = Math.round(Math.cos(angle));
  const oy = Math.round(Math.sin(angle));
  const x = (Math.floor(p.x / CELL_SIZE) + ox) * CELL_SIZE;
  const y = (Math.floor(p.y / CELL_SIZE) + oy) * CELL_SIZE;
  const cell = cellRect(x, y);
  return { x, y, spot: isFloorFree(state, cell) && canSeeCell(state, cell) ? findStandingSpot(state, cell, ox, oy) : null };
}

function getPlacementCell(state, aimX, aimY) {
  const { x, y, spot } = planPlacement(state, aimX, aimY);
  return { x, y, valid: spot !== null };
}

// F: picks up the mirror next to the player, otherwise puts down the one in hand.
function useMirror(state, aimX, aimY) {
  if (state.isCraftingOpen || state.isNotebookOpen || state.isMenuOpen || state.isCompleted) return false;
  const room = state.rooms[state.currentRoomIndex];
  const m = state.mirror;
  const standing = getMirrorCell(state);
  if (standing && isNextToPlayer(state, standing)) {
    if (!canSeeCell(state, standing)) return denyMirror(state, 'KHÔNG NHẶT ĐƯỢC — BỊ CHẮN');
    if (!m.owned) {
      m.owned = true;
      m.facing = standing.facing;
      state.mirrorEntryFacing = standing.facing;
      addLog(state, 'Đã nhận Gương đồng. F: đặt hoặc nhặt, Q: xoay.');
    }
    m.held = !room.hasRack;
    m.x = m.y = null;
    return true;
  }
  if (!m.held) return false;
  const cell = planPlacement(state, aimX, aimY);
  if (!cell.spot) return denyMirror(state, 'KHÔNG ĐẶT ĐƯỢC');
  state.player.x = cell.spot.x;
  state.player.y = cell.spot.y;
  m.held = false;
  m.x = cell.x;
  m.y = cell.y;
  return true;
}

// A refused F: the reason floats once, the sound plays every time.
function denyMirror(state, hint) {
  if (!state.floatingTexts.some(t => t.text === hint)) {
    addFloatingText(state, hint, state.player.x, state.player.y - 24, '#ff4d4d');
  }
  pushEvent(state, 'deny');
  return false;
}

// What to say beside a mirror the player could take, or beside the rack that keeps it:
// { x, y, text } above the thing, or null.
function getMirrorPrompt(state) {
  const { rack } = state.rooms[state.currentRoomIndex];
  if (rack) {
    const x = rack.x + CELL_SIZE / 2;
    const near = Math.hypot(x - state.player.x, rack.y + CELL_SIZE / 2 - state.player.y) <= CONFIG.INSCRIPTION_RANGE;
    return near && state.mirror.owned ? { x, y: rack.y - 36, text: 'Gương ở lại trên giá' } : null;
  }
  const cell = getMirrorCell(state);
  if (!cell || !isNextToPlayer(state, cell) || !canSeeCell(state, cell)) return null;
  return { x: cell.x + CELL_SIZE / 2, y: cell.y - 6, text: 'F: lấy gương' };
}

// Q: swaps the diagonal of the mirror in hand or next to the player.
function rotateMirror(state) {
  if (state.isCraftingOpen || state.isNotebookOpen || state.isMenuOpen || state.isCompleted || !state.mirror.owned) return false;
  const standing = getMirrorCell(state);
  if (!state.mirror.held && !(standing && isNextToPlayer(state, standing) && canSeeCell(state, standing))) return false;
  state.mirror.facing = state.mirror.facing === '/' ? '\\' : '/';
  return true;
}
