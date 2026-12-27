"use strict";
// water.js: ice and what it does to the player, stones and enemies (rules W1-W4).

// One label for everything a cast does to the water, however many tiles it reaches.
function addCastLabel(state, castId, text, tile, color) {
  if (state.floatingTexts.some(t => t.text === text && t.castId === castId)) return;
  addFloatingText(state, text, tile.x + tile.width / 2, tile.y - 6, color);
  state.floatingTexts.at(-1).castId = castId;
}

// Ice lasts ICE_DURATION. Freezing a tile that is already ice leaves its clock alone.
function freezeWater(state, tile, castId) {
  if (tile.isFrozen) return;
  tile.isFrozen = true;
  tile.thawLeft = CONFIG.ICE_DURATION;
  tile.castId = castId;
  pushEvent(state, 'freeze');
  addCastLabel(state, castId, 'ĐÓNG BĂNG!', tile, '#3cd7ff');
  addLog(state, `Mặt nước đã đóng băng thành bề mặt vững chắc trong ${CONFIG.ICE_DURATION} giây!`);
}

// Both ways ice ends: its time runs out, or fire (`byFire`). It can reset the room.
function meltWater(state, tile, byFire) {
  tile.isFrozen = false;
  tile.thawLeft = 0;
  const p = state.player;
  if (!isInvulnerable(state) && circleIntersectsRect(p.x, p.y, p.radius - 2, tile.x, tile.y, tile.width, tile.height)) {
    noteGuide(state, 'fall');
    resetCurrentRoom(state, 'Rơi xuống nước tan chảy');
    // Said after the reset, which clears the floating texts, so that the player can read it.
    addFloatingText(state, byFire ? 'LỬA NỔ KHI BẠN CÒN ĐỨNG ĐÓ!' : 'BĂNG TAN DƯỚI CHÂN!', p.x, p.y - 30, byFire ? '#ff7722' : '#3cd7ff', 3);
    addLog(state, byFire ? 'Lửa làm tan băng dưới chân. Giá như lúc nó nổ, bạn ở chỗ khác.' : 'Băng hết giờ và tan ngay dưới chân bạn!');
    return;
  }
  const room = state.rooms[state.currentRoomIndex];
  for (const crate of [...room.crates]) {
    if (isCentreOn(crate, tile)) sinkStone(state, crate, tile);
  }
  // An enemy drowns if its box, the body it moves with, reaches into the tile: left standing
  // there it could never move again. A boss does not drown.
  const enemy = room.enemy;
  if (enemy && enemy.kind !== 'boss' && !isOut(enemy) && checkAABB(tile, getEnemyBox(enemy))) {
    enemy.isDead = true;
    pushEvent(state, 'sink');
    addFloatingText(state, 'CHẾT ĐUỐI!', enemy.x, enemy.y - 30, '#3cd7ff');
    addLog(state, `${getEnemyName(enemy)} đã chìm mất khi lớp băng dưới chân tan!`);
  }
}

// Spell ice under the player waits, and with it every tile of the same cast.
function getHeldIce(state) {
  const p = state.player;
  const ice = state.rooms[state.currentRoomIndex].waters.filter(t => t.isFrozen && t.thawLeft !== undefined);
  const casts = new Set(ice.filter(t => circleIntersectsRect(p.x, p.y, p.radius - 2, t.x, t.y, t.width, t.height)).map(t => t.castId));
  return new Set(ice.filter(t => casts.has(t.castId)));
}

// Counts the ice down, warns before it gives way, and melts what is due.
function updateWater(state, dt) {
  const revision = state.roomRevision;
  let warned = false; // tiles that reach their warning together share one
  const held = getHeldIce(state);
  for (const tile of [...state.rooms[state.currentRoomIndex].waters]) {
    // Ice without a clock was not made by a spell, and stays.
    if (!tile.isFrozen || tile.thawLeft === undefined) continue;
    if (held.has(tile)) continue;
    const before = tile.thawLeft;
    tile.thawLeft -= dt;
    if (tile.thawLeft <= 1e-9) {
      pushEvent(state, 'thaw');
      meltWater(state, tile);
      if (state.roomRevision !== revision) return;
    } else if (!warned && before > CONFIG.ICE_WARNING && tile.thawLeft <= CONFIG.ICE_WARNING) {
      warnOfThaw(state, tile);
      warned = true;
    }
  }
}

function warnOfThaw(state, tile) {
  pushEvent(state, 'creak');
  addFloatingText(state, 'BĂNG SẮP TAN!', tile.x + tile.width / 2, tile.y - 6, '#3cd7ff');
  addLog(state, 'Băng sắp tan: rời khỏi mặt băng!');
}

// A stone moves along one of the four straight directions, the dominant axis of the push (a tie
// counts as horizontal): one step, then on over ice until something solid or the end of the ice.
function pushCrate(state, crate, dirX, dirY) {
  // The slack makes an exact diagonal a tie despite rounding.
  const horizontal = Math.abs(dirX) >= Math.abs(dirY) - 1e-9;
  const stepX = horizontal ? Math.sign(dirX) : 0;
  const stepY = horizontal ? 0 : Math.sign(dirY);
  // Water does not stop a stone: it goes in.
  const obstacles = getSolidObstacles(state, true, false);
  const room = state.rooms[state.currentRoomIndex];
  for (;;) {
    const moved = pushEntityWithClipping(crate, stepX, stepY, CONFIG.CRATE_PUSH_DISTANCE, obstacles);
    const tile = room.waters.find(water => isCentreOn(crate, water));
    if (!tile) return;
    if (!tile.isFrozen) {
      sinkStone(state, crate, tile);
      return;
    }
    if (moved < CONFIG.CRATE_PUSH_DISTANCE - 1e-6) return;
  }
}

function isCentreOn(box, tile) {
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  return x >= tile.x && x < tile.x + tile.width && y >= tile.y && y < tile.y + tile.height;
}

// The stone is gone and the tile it went into is floor until the room is reset.
function sinkStone(state, crate, tile) {
  const room = state.rooms[state.currentRoomIndex];
  room.crates.splice(room.crates.indexOf(crate), 1);
  if (room.waters.includes(tile)) {
    room.waters.splice(room.waters.indexOf(tile), 1);
    room.sunk.push({ id: tile.id, x: tile.x, y: tile.y, width: tile.width, height: tile.height });
  }
  pushEvent(state, 'sink');
  addFloatingText(state, 'ĐÁ CHÌM!', crate.x + crate.width / 2, crate.y + crate.height / 2, '#e8e0c8');
  addLog(state, 'Khối đá chìm xuống nước, lấp chỗ đó thành sàn đá.');
}
