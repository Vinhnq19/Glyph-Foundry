"use strict";
// engine.js

function createGameState(initialRoomIndex = 0) {
  const rooms = createRooms();
  const state = {
    rooms,
    currentRoomIndex: initialRoomIndex,
    player: {
      x: 0,
      y: 0,
      radius: CONFIG.PLAYER_RADIUS,
      hp: CONFIG.PLAYER_MAX_HP,
      maxHp: CONFIG.PLAYER_MAX_HP,
      graceTimer: 0,
      aimX: 0,
      aimY: 0
    },
    spellSlots: [null, null, null],
    slotCooldowns: [],
    mirror: createMirror(),
    mirrorEntryFacing: '/',
    glyphs: createGlyphs(),
    pending: [],
    selectedSlot: 0,
    stats: { time: 0, resets: 0, casts: 0, hints: 0 },
    roomLog: [], // one entry per room played; the last one is the current room
    events: [],
    projectiles: [],
    activeBeams: [],
    activeAreas: [],
    floatingTexts: [],
    isCraftingOpen: false,
    isNotebookOpen: false,
    isMenuOpen: false,
    readInscriptions: [], // room numbers, in the order read
    inscriptionFade: 0,
    intro: null, // { title, text, left, total } while a main room's inscription covers the screen
    introRoom: null, // the last room entered with the guide on
    isCompleted: false,
    nextCastId: 1,
    castHits: {},
    reactionLogs: [],
    lastResetReason: null,
    roomRevision: 0,
    checkpoint: null, // { roomIndex, room, mirror } once the room's line is crossed
    unlocks: allUnlocks(),
    guide: createGuide(false),
    firsts: { move: null, cast: null, craft: null },
    startRoom: 0
  };

  initRoom(state, initialRoomIndex);
  return state;
}

function addLog(state, message) {
  state.reactionLogs.unshift({
    id: Date.now() + Math.random(),
    text: message,
    time: new Date().toLocaleTimeString('vi-VN')
  });
  if (state.reactionLogs.length > 8) {
    state.reactionLogs.pop();
  }
}

function addFloatingText(state, text, x, y, color = '#ffdf7a', life = 1.0) {
  state.floatingTexts.push({ text, x, y, color, life });
}

function pushEvent(state, name) {
  if (state.events.length < 32) state.events.push(name);
}

// A debug cheat: water does not reset the player and enemies do not strike.
function isInvulnerable(state) {
  return Boolean(state.debug && state.debug.invulnerable);
}

function initRoom(state, roomIndex) {
  state.roomRevision = (state.roomRevision || 0) + 1;
  const freshRooms = createRooms();
  state.currentRoomIndex = roomIndex;
  state.rooms[roomIndex] = freshRooms[roomIndex];
  const room = state.rooms[roomIndex];
  room.sunk = []; // water tiles that a stone has filled
  room.lamps = room.lamps || [];
  dropTakenPickups(state, room);
  // A reset keeps the entry, so the hint counters and the log carry on.
  if (state.roomLog.at(-1)?.room !== roomIndex + 1) {
    const entry = { room: roomIndex + 1, time: 0, resets: 0, hints: 0, casts: 0 };
    if (room.label) entry.label = room.label;
    state.roomLog.push(entry);
  }

  // The mirror comes back to hand, unless the room has a rack that keeps it at the entrance.
  const mirror = state.mirror;
  mirror.held = mirror.owned && !room.hasRack;
  mirror.x = mirror.y = null;
  state.mirrorEntryFacing = mirror.facing;

  state.player.x = room.playerSpawn.x;
  state.player.y = room.playerSpawn.y;
  state.player.hp = CONFIG.PLAYER_MAX_HP;
  state.player.graceTimer = 0;
  state.slotCooldowns = [0, 1, 2].map(() => ({ left: 0, total: 0 }));
  state.spellCooldowns = {}; // by 'form-effect', for ice spells only

  state.inscriptionFade = 0;
  state.pending = [];
  state.projectiles = [];
  state.activeBeams = [];
  state.activeAreas = [];
  state.floatingTexts = [];
  state.castHits = {};
  state.checkpoint = null;
  enterGuideRoom(state, room, roomIndex);
}

// `full` starts the room over; otherwise the player goes back to the mark, if this room has one recorded.
function resetCurrentRoom(state, reason = 'Phím R', { full = false } = {}) {
  state.lastResetReason = reason;
  const mark = !full && state.checkpoint?.roomIndex === state.currentRoomIndex ? state.checkpoint : null;
  addLog(state, `${mark ? 'Trở về mốc' : 'Đặt lại đoạn'} (${reason}).`);
  state.stats.resets++;
  state.roomLog.at(-1).resets++;
  pushEvent(state, 'reset');
  if (mark) {
    restoreCheckpoint(state, mark);
    addFloatingText(state, 'TRỞ VỀ MỐC', state.player.x, state.player.y - 50, '#bfe8c8', 2);
    return;
  }
  state.mirror.facing = state.mirrorEntryFacing;
  initRoom(state, state.currentRoomIndex);
}

// The first time the player steps on a room's `checkpoint`, keeps a copy of the room and the mirror.
function reachCheckpoint(state) {
  const room = state.rooms[state.currentRoomIndex];
  const line = room.checkpoint;
  if (!line || state.checkpoint?.roomIndex === state.currentRoomIndex) return;
  const p = state.player;
  if (!circleIntersectsRect(p.x, p.y, p.radius, line.x, line.y, line.width, line.height)) return;
  // Room data is plain, and links in it go by id, so a JSON copy is a whole one.
  state.checkpoint = { roomIndex: state.currentRoomIndex, room: JSON.stringify(room), mirror: { ...state.mirror } };
  pushEvent(state, 'glyph');
  addFloatingText(state, 'ĐÃ GHI MỐC', p.x, p.y - 24, '#bfe8c8', 1.5);
  addLog(state, 'Đã ghi mốc: rơi nước sẽ trở về đây. Phím R vẫn làm lại cả đoạn.');
}

// Back to the line: initRoom clears what was in flight, then the kept copy replaces the fresh room.
function restoreCheckpoint(state, mark) {
  const entryFacing = state.mirrorEntryFacing;
  initRoom(state, mark.roomIndex);
  state.checkpoint = mark;
  state.mirrorEntryFacing = entryFacing;
  Object.assign(state.mirror, mark.mirror, { identified: state.mirror.identified });
  const room = JSON.parse(mark.room);
  state.rooms[mark.roomIndex] = room;
  dropTakenPickups(state, room);
  state.player.x = room.checkpoint.spawn.x;
  state.player.y = room.checkpoint.spawn.y;
  // A mirror standing where the player comes back would hold them fast: it goes to their hand.
  const cell = getMirrorCell(state);
  const p = state.player;
  if (state.mirror.owned && cell && circleIntersectsRect(p.x, p.y, p.radius, cell.x, cell.y, 40, 40)) {
    state.mirror.held = !room.hasRack;
    state.mirror.x = state.mirror.y = null;
  }
  // Spell ice is gone, so whatever rested on it goes in, as when it thaws.
  for (const tile of [...room.waters]) {
    if (tile.isFrozen && tile.thawLeft !== undefined) meltWater(state, tile);
  }
}

// Start a new run from room 0. Not counted as a room reset.
function restartGame(state, keepSlots) {
  state.isCompleted = false;
  state.isMenuOpen = false;
  state.stats = { time: 0, resets: 0, casts: 0, hints: 0 };
  state.firsts = { move: null, cast: null, craft: null };
  state.lastResetReason = null;
  state.roomLog = [];
  state.reactionLogs = [];
  state.events = [];
  if (!keepSlots) {
    state.spellSlots = [null, null, null];
    state.selectedSlot = 0;
    state.mirror = createMirror();
    state.glyphs = createGlyphs();
    state.readInscriptions = [];
    if (state.startRoom !== 0) {
      state.unlocks = noUnlocks();
      state.guide = createGuide(state.guide.on);
    }
  }
  state.introRoom = null;
  state.intro = null;
  initRoom(state, keepSlots ? 0 : state.startRoom);
}

// The strange glyphs: `owned` once picked up, `known` once a spell carrying it has fired.
function createGlyphs() {
  return { delay: { owned: false, known: false } };
}

// Its name as the player knows it.
function getGlyphName(state, id) {
  return state.glyphs[id].known ? MODIFIERS[id].nameVi : '???';
}

function decodeGlyph(state, id) {
  if (state.glyphs[id].known) return;
  state.glyphs[id].known = true;
  const notice = `GIẢI MÃ CHỮ LẠ: ${MODIFIERS[id].nameVi.toUpperCase()}`;
  addFloatingText(state, notice, state.player.x, state.player.y - 30, '#ffdf7a', 2.5);
  addLog(state, `Đã giải mã chữ lạ. ${MODIFIERS[id].desc}`);
}

// Walking over the glyph lying in the room takes it for the rest of the run.
function pickUpGlyph(state, room) {
  const glyph = room.glyphPickup;
  const p = state.player;
  if (!glyph || state.glyphs[glyph.id].owned) return;
  if (Math.hypot(glyph.x - p.x, glyph.y - p.y) > p.radius + CONFIG.GLYPH_RADIUS) return;
  state.glyphs[glyph.id].owned = true;
  if (state.guide.on) state.guide.toTry.push(glyph.id);
  pushEvent(state, 'glyph');
  addFloatingText(state, 'NHẶT ĐƯỢC CHỮ LẠ', p.x, p.y - 24);
  addLog(state, 'Nhặt được chữ lạ. Mở bảng khắc phép để gắn thử.');
}

// True while the player, an enemy still in the fight (unless left out) or a crate overlaps the rectangle.
function isRectOccupied(state, room, rect, withEnemy = true) {
  const p = state.player;
  if (circleIntersectsRect(p.x, p.y, p.radius, rect.x, rect.y, rect.width, rect.height)) return true;
  const e = room.enemy;
  // The enemy moves as a square box, so it is measured the same way here.
  if (withEnemy && e && !isOut(e) && checkAABB(rect, { x: e.x - e.radius, y: e.y - e.radius, width: e.radius * 2, height: e.radius * 2 })) return true;
  return room.crates.some(crate => checkAABB(rect, crate));
}

function isPlatePressed(state, room, plate) {
  return isRectOccupied(state, room, plate);
}

function isGateBlocked(state, room, gate) {
  return isRectOccupied(state, room, gate);
}

// What the 'enemy' gate condition asks for.
function isRoomCleared(room) {
  return !room.enemy || isOut(room.enemy);
}

function isGateConditionMet(state, room, gate, condition) {
  if (condition === 'plate') {
    const linked = room.plates.filter(plate => plate.linkedGateId === gate.id);
    return linked.length > 0 && linked.every(plate => plate.isPressed);
  }
  if (condition === 'enemy') return isRoomCleared(room);
  if (condition === 'tool') return Boolean(state.mirror && state.mirror.owned);
  if (condition === 'lamps') {
    const linked = getLampGroup(room, gate.id);
    return linked.length > 0 && linked.every(lamp => lamp.isLit);
  }
  return false;
}

function updateGates(state, room) {
  for (const plate of room.plates) {
    const pressed = isPlatePressed(state, room, plate);
    // The player or a stone: the enemy stepping on a plate says nothing about its lock.
    const held = isRectOccupied(state, room, plate, false);
    if (held && !plate.isHeld) {
      const gate = room.gates.find(g => g.id === plate.linkedGateId);
      if (gate && gate.requires && gate.requires.includes('enemy') && !isRoomCleared(room)) {
        addLog(state, `Đĩa đã lún nhưng cổng vẫn bị ${getEnemyName(room.enemy)} khóa!`);
      }
    }
    plate.isPressed = pressed;
    plate.isHeld = held;
  }

  for (const gate of room.gates) {
    // A gate with neither conditions nor a plate keeps whatever the room gave it.
    if (!gate.requires && !room.plates.some(plate => plate.linkedGateId === gate.id)) continue;
    const open = (gate.requires || ['plate']).every(condition => isGateConditionMet(state, room, gate, condition));
    if (gate.isOpen === open || (!open && isGateBlocked(state, room, gate))) continue;
    gate.isOpen = open;
    pushEvent(state, 'gate');
    addLog(state, open ? 'Cổng đồng đã mở ra!' : 'Cổng đồng đã sập xuống!');
  }
  noteNoWeight(state, room);
}

// Tells the player, once a visit, that a shut plate gate has nothing left that could stay on its
// plate: no stone and no enemy, in a room that had one. An enemy that the gate wants dead is no
// weight. It claims no more than that, because a room may have another way out. A gate marked
// `byHand` is left out: the player on its plate serves as well as a stone.
function noteNoWeight(state, room) {
  const enemy = Boolean(room.enemy && !isOut(room.enemy));
  const stones = room.crates.some(crate => !(crate.x >= crate.noPlateFrom));
  if (stones || enemy) room.hadWeight = true;
  if (stones || !room.hadWeight || room.toldNoWeight) return;
  const starved = gate => {
    const requires = gate.requires || ['plate'];
    return !gate.byHand && !gate.isOpen && requires.includes('plate') && (!enemy || requires.includes('enemy')) &&
      room.plates.some(plate => plate.linkedGateId === gate.id);
  };
  if (!room.gates.some(starved)) return;
  room.toldNoWeight = true;
  const p = state.player;
  addFloatingText(state, 'KHÔNG CÒN GÌ GIỮ ĐƯỢC ĐĨA', p.x, p.y - 44, '#ffdf7a', 3);
  addFloatingText(state, 'R: làm lại phòng', p.x, p.y - 24, '#ffdf7a', 3);
  addLog(state, 'Không còn gì trong đoạn giữ được đĩa. R: làm lại phòng.');
}

// A room that cannot be passed without the mirror says so, once a visit, to a player who has
// none. Normal play never gets there without it; the debug panel can.
function noteMissingMirror(state, room) {
  if (!room.needsMirror || state.mirror.owned || room.toldNoMirror) return;
  room.toldNoMirror = true;
  addFloatingText(state, 'BẠN CHƯA CÓ GƯƠNG ĐỒNG', state.player.x, state.player.y - 24, '#ffdf7a', 3);
  addLog(state, 'Đoạn này cần Gương đồng, lấy ở Đoạn 5.');
}

function assignSpellSlot(state, slotIndex, blueprint) {
  if (!validateBlueprint(blueprint)) return false;
  if (slotIndex < 0 || slotIndex > 2) return false;
  const spell = normalizeBlueprint(blueprint);
  if (spell.modifier && !state.glyphs[spell.modifier].owned) return false;
  const u = state.unlocks;
  if (!u.forms.includes(spell.form) || !u.effects.includes(spell.effect) || slotIndex >= u.slots) return false;
  // One form, one element: the form leaves any other slot it was in.
  state.spellSlots = state.spellSlots.map(held => (held && held.form === spell.form ? null : held));
  state.spellSlots[slotIndex] = spell;
  state.selectedSlot = slotIndex;
  const toTry = state.guide.toTry.filter(id => ![spell.form, spell.effect, spell.modifier].includes(id));
  if (state.isCraftingOpen && toTry.length < state.guide.toTry.length) state.guide.tried = true;
  state.guide.toTry = toTry;
  if (state.isCraftingOpen && state.firsts.craft === null) state.firsts.craft = state.stats.time;
  addLog(state, `Đã gán [${FORMS[blueprint.form].nameVi} - ${EFFECTS[blueprint.effect].nameVi}] vào Ô ${slotIndex + 1}.`);
  return true;
}

function clearSpellSlot(state, slotIndex) {
  if (slotIndex < 0 || slotIndex > 2) return;
  state.spellSlots[slotIndex] = null;
}

function selectSpellSlot(state, slotIndex) {
  if (slotIndex >= 0 && slotIndex <= 2 && slotIndex < state.unlocks.slots) {
    state.selectedSlot = slotIndex;
  }
}

// The crafting table within reach, or null.
function getCraftSpot(state) {
  const p = state.player;
  const spots = state.rooms[state.currentRoomIndex].craftSpots || [];
  return spots.find(s => Math.hypot(s.x - p.x, s.y - p.y) <= CONFIG.CRAFT_RANGE) || null;
}

// Only one panel is open at a time.
function setCraftingOpen(state, isOpen) {
  if (isOpen && (state.isNotebookOpen || state.isMenuOpen || isStoryUp(state))) return;
  state.isCraftingOpen = isOpen;
  state.guide.tried = false;
}

function openCrafting(state) {
  if (!getCraftSpot(state)) {
    const text = 'Lại bàn khắc để khắc lại';
    if (!state.floatingTexts.some(t => t.text === text)) {
      addFloatingText(state, text, state.player.x, state.player.y - 24);
    }
    return false;
  }
  setCraftingOpen(state, true);
  return state.isCraftingOpen;
}

function setNotebookOpen(state, isOpen) {
  if (isOpen && (state.isCraftingOpen || state.isMenuOpen || state.isCompleted || isStoryUp(state))) return;
  state.isNotebookOpen = isOpen;
}

function setMenuOpen(state, isOpen) {
  if (isOpen && (state.isCraftingOpen || state.isNotebookOpen || state.isCompleted)) return;
  state.isMenuOpen = isOpen;
}

// Shows the room's inscription while the player is near it and notes it as read.
function updateInscription(state, room, dt) {
  const insc = room.inscription;
  const p = state.player;
  const near = Boolean(insc) && Math.hypot(insc.x - p.x, insc.y - p.y) <= CONFIG.INSCRIPTION_RANGE;
  if (near) {
    const number = state.currentRoomIndex + 1;
    if (!state.readInscriptions.includes(number)) state.readInscriptions.push(number);
  }
  const change = dt / CONFIG.INSCRIPTION_FADE;
  state.inscriptionFade = Math.max(0, Math.min(1, state.inscriptionFade + (near ? change : -change)));
}

const GLYPH_MEANINGS = {
  projectile: 'Bay thẳng, dừng ở vật đầu tiên chạm phải.',
  beam: 'Tức thời, xuyên qua mục tiêu cho đến khi gặp tường.',
  area: 'Tỏa thành vòng tròn quanh người thi triển.',
  fire: 'Đốt gỗ, làm tan băng, gây sát thương.',
  ice: 'Đóng băng kẻ địch, hóa nước thành băng tạm thời. Phép Băng cùng loại dùng chung hồi chiêu.',
  push: 'Đẩy vật thể và kẻ địch ra xa.'
};

// What the notebook shows. Unknown entries read '???'.
function getNotebook(state) {
  const glyphs = [...Object.values(FORMS), ...Object.values(EFFECTS)].map(g => ({
    id: g.id, icon: g.icon, name: g.nameVi, meaning: GLYPH_MEANINGS[g.id]
  }));
  for (const [id, glyph] of Object.entries(state.glyphs)) {
    if (!glyph.owned) continue;
    glyphs.push({
      id,
      icon: MODIFIERS[id].icon,
      name: getGlyphName(state, id),
      meaning: glyph.known ? MODIFIERS[id].desc : '???'
    });
  }
  const tools = state.mirror.owned ? [{
    id: 'mirror',
    name: 'Gương đồng',
    description: state.mirror.identified
      ? 'Bẻ Đạn Thần và Tia Năng Lượng một góc vuông. [F] đặt hoặc nhặt, [Q] xoay.'
      : '???'
  }] : [];
  const inscriptions = state.readInscriptions.map(room => ({ room, text: INSCRIPTIONS[room] }));
  return { glyphs, tools, inscriptions };
}

// The first thing a projectile touches within `reach` along its direction, or null.
function sweepProjectile(state, p, reach) {
  const room = state.rooms[state.currentRoomIndex];
  // Fire that starts on ice takes it from underfoot, before anything on the muzzle (W6).
  if (p.effect === 'fire' && p.traveled === 0) {
    const under = room.waters.find(wt => wt.isFrozen && isPointOn(p.x, p.y, wt));
    if (under) return { t: 0, type: 'water', target: under };
  }
  let hit = null;
  const test = (target, type, shape) => {
    const t = sweepSegmentAgainstTarget(p.x, p.y, p.dirX, p.dirY, hit ? hit.t : reach, p.radius, target, shape);
    if (t !== null && t <= (hit ? hit.t : reach)) hit = { t, type, target };
  };

  for (const w of getShotBlockers(state)) test(w, 'wall', 'rect');
  for (const wd of room.woods) {
    if (!wd.destroyed) test(wd, 'wood', 'rect');
  }
  // Ice and push fly over frozen water; fire still hits it and melts it.
  for (const wt of room.waters) {
    if (!wt.isFrozen || p.effect === 'fire') test(wt, 'water', 'rect');
  }
  for (const cr of room.crates) test(cr, 'crate', 'rect');
  for (const lamp of room.lamps) test(lamp, 'lamp', 'rect');
  if (room.dummy) test(room.dummy, 'dummy', 'circle');
  if (room.enemy && !isOut(room.enemy)) test(room.enemy, 'enemy', 'circle');
  return hit;
}

// Flies one projectile for dt, bending at the mirror on the way. False once it is spent.
function advanceProjectile(state, p, dt) {
  let step = Math.hypot(p.vx * dt, p.vy * dt);
  for (;;) {
    const reach = Math.min(step, p.maxRange - p.traveled);
    if (reach <= 0) return step <= 0 && p.traveled < p.maxRange;

    // Looked up every frame: the mirror can be moved while the shot is in the air.
    const mirror = getMirrorCell(state);
    const passed = mirror && p.bentAt && p.bentAt.x === mirror.x && p.bentAt.y === mirror.y;
    const entry = mirror && !passed && p.bends < CONFIG.MAX_BENDS
      ? findMirrorEntry(p.x, p.y, p.dirX, p.dirY, reach, mirror)
      : null;

    const hit = sweepProjectile(state, p, entry ? entry.t : reach);
    if (hit) {
      p.x += p.dirX * hit.t;
      p.y += p.dirY * hit.t;
      if (hit.type !== 'wall') {
        if (hit.type === 'water' && !hit.target.isFrozen) noteGuide(state, 'waterShot');
        const origin = { fromX: p.fromX, fromY: p.fromY, direct: p.direct, delayed: p.delayed, bent: p.bends > 0 };
        applySpellEffect(state, p.castId, p.effect, hit.type, hit.target, p.dirX, p.dirY, origin);
      }
      return false;
    }
    if (!entry) {
      p.x += p.dirX * reach;
      p.y += p.dirY * reach;
      p.traveled += reach;
      if (p.traveled >= p.maxRange) {
        noteGuide(state, 'shortShot');
        return false;
      }
      return true;
    }

    const out = reflect(p.dirX, p.dirY, mirror.facing);
    p.x = p.fromX = entry.x;
    p.y = p.fromY = entry.y;
    p.dirX = out.x;
    p.dirY = out.y;
    p.vx = out.x * CONFIG.PROJECTILE_SPEED;
    p.vy = out.y * CONFIG.PROJECTILE_SPEED;
    p.direct = false;
    p.bends++;
    p.bentAt = { x: mirror.x, y: mirror.y };
    p.traveled += entry.used;
    step -= entry.used;
    noteReflection(state);
    if (step <= 0) return p.traveled < p.maxRange;
  }
}

function updateGame(state, dt, input = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 }) {
  if (state.isCraftingOpen || state.isNotebookOpen || state.isMenuOpen || state.isCompleted) return;
  // A room intro and a line of the spirit's hold everything: time, cooldowns, enemies.
  if (state.intro) {
    state.intro.left -= dt;
    if (state.intro.left <= 0) skipIntro(state);
    return;
  }
  if (isGuideTalking(state)) return;

  // debug.js is left out of a release build.
  if (typeof debugApplyCheats === 'function') debugApplyCheats(state);

  state.stats.time += dt;
  state.roomLog.at(-1).time += dt;
  for (const c of [...state.slotCooldowns, ...Object.values(state.spellCooldowns)]) c.left = Math.max(0, c.left - dt);
  if (state.player.graceTimer > 0) {
    state.player.graceTimer = Math.max(0, state.player.graceTimer - dt);
  }

  state.player.aimX = input.aimX;
  state.player.aimY = input.aimY;

  const room = state.rooms[state.currentRoomIndex];

  let moveX = input.moveX || 0;
  let moveY = input.moveY || 0;
  const moveLen = Math.hypot(moveX, moveY);
  if (moveLen > 1) {
    moveX /= moveLen;
    moveY /= moveLen;
  }

  if (moveLen > 0) {
    if (state.firsts.move === null) state.firsts.move = state.stats.time;
    const speed = CONFIG.PLAYER_SPEED;
    const dx = moveX * speed * dt;
    const dy = moveY * speed * dt;

    const obstacles = getSolidObstacles(state, true, false);
    const pr = state.player.radius;

    const nextPx = state.player.x + dx;
    let collideX = false;
    for (const ob of obstacles) {
      if (circleIntersectsRect(nextPx, state.player.y, pr, ob.x, ob.y, ob.width, ob.height)) {
        collideX = true;
        break;
      }
    }
    if (!collideX) state.player.x = nextPx;

    const nextPy = state.player.y + dy;
    let collideY = false;
    for (const ob of obstacles) {
      if (circleIntersectsRect(state.player.x, nextPy, pr, ob.x, ob.y, ob.width, ob.height)) {
        collideY = true;
        break;
      }
    }
    if (!collideY) state.player.y = nextPy;
  }

  const beforeWater = state.roomRevision;
  updateWater(state, dt);
  if (state.roomRevision !== beforeWater) return;

  for (const wt of room.waters) {
    if (!wt.isFrozen && !isInvulnerable(state) && circleIntersectsRect(state.player.x, state.player.y, state.player.radius - 3, wt.x, wt.y, wt.width, wt.height)) {
      noteGuide(state, 'fall');
      resetCurrentRoom(state, 'Rơi xuống nước');
      return;
    }
  }

  pickUpGlyph(state, room);
  pickUpUnlock(state, room);
  updateGuide(state, room, dt, moveLen > 0);
  updateInscription(state, room, dt);
  updateGates(state, room);
  noteMissingMirror(state, room);

  const beforeEnemy = state.roomRevision;
  updateEnemy(state, dt);
  if (state.roomRevision !== beforeEnemy) return;

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const revision = state.roomRevision;
    const flying = advanceProjectile(state, state.projectiles[i], dt);
    if (state.roomRevision !== revision) return;
    if (!flying) state.projectiles.splice(i, 1);
  }

  updateLamps(state, room, dt);

  // Clean finished castHits memory
  const activeCastIds = new Set();
  for (const p of state.projectiles) activeCastIds.add(p.castId);
  for (const b of state.activeBeams) activeCastIds.add(b.castId);
  for (const a of state.activeAreas) activeCastIds.add(a.castId);
  for (const cid in state.castHits) {
    if (!activeCastIds.has(Number(cid))) {
      delete state.castHits[cid];
    }
  }

  for (let i = state.activeBeams.length - 1; i >= 0; i--) {
    const b = state.activeBeams[i];
    b.timer -= dt;
    if (b.timer <= 0) state.activeBeams.splice(i, 1);
  }

  for (let i = state.activeAreas.length - 1; i >= 0; i--) {
    const a = state.activeAreas[i];
    a.timer -= dt;
    if (a.timer <= 0) state.activeAreas.splice(i, 1);
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.life -= dt;
    ft.y -= 18 * dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }

  reachCheckpoint(state);

  const exit = room.exit;
  if (exit && circleIntersectsRect(state.player.x, state.player.y, state.player.radius, exit.x, exit.y, exit.width, exit.height)) {
    let canPass = true;
    for (const g of room.gates) {
      if (!g.isOpen && checkAABB(g, exit)) canPass = false;
    }
    if (room.pickups?.length) canPass = false;
    if (canPass) {
      if (exit.targetRoom !== null && exit.targetRoom < state.rooms.length) {
        addLog(state, `Chuyển sang ${state.rooms[exit.targetRoom].titleVi}.`);
        initRoom(state, exit.targetRoom);
      } else {
        state.isCompleted = true;
        pushEvent(state, 'win');
        addLog(state, 'Chúc mừng! Bạn đã hoàn thành toàn bộ thử thách!');
      }
    }
  }
}

// Hints open after three minutes in a room or four resets in it, and are only shown when asked for.
function isHintAvailable(state) {
  const entry = state.roomLog.at(-1);
  // Summed frame times fall a hair short of the whole second.
  return Boolean(state.rooms[state.currentRoomIndex].hints) && (entry.time >= 180 - 1e-6 || entry.resets >= 4);
}

// The next unseen hint of this room, or null.
function nextHint(state) {
  if (!isHintAvailable(state)) return null;
  const entry = state.roomLog.at(-1);
  const hint = state.rooms[state.currentRoomIndex].hints[entry.hints];
  if (!hint) return null;
  entry.hints++;
  state.stats.hints++;
  return hint;
}

// The playtest log as plain text, for the player to copy by hand.
function formatRoomLog(state, { favourite = '', rating = '' } = {}) {
  const lines = state.roomLog.map(({ room, label, time, resets, hints, casts }) => {
    const seconds = Math.floor(time + 1e-6);
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    return `${label ?? `Đoạn ${room}`}: ${clock}, đặt lại ${resets}, gợi ý ${hints}, thi triển ${casts}`;
  });
  // One line per answer; a tab or line break typed by the player would split it.
  const oneLine = text => text.replace(/\s+/g, ' ').trim();
  if (oneLine(favourite)) lines.push(`Kết hợp thích nhất: ${oneLine(favourite)}`);
  if (rating) lines.push(`Đánh giá thử thách: ${rating}/5`);
  if (state.guide && state.guide.on) {
    const fmt = v => (v === null ? '—' : `${Math.floor(v)}s`);
    lines.push(`Lần đầu: đi ${fmt(state.firsts.move)}, bắn ${fmt(state.firsts.cast)}, khắc ${fmt(state.firsts.craft)}`);
  }
  return ['Nhật ký chơi thử, Khu 1', ...lines].join('\n');
}

function getDebugSnapshot(state) {
  const room = state.rooms[state.currentRoomIndex];
  return {
    currentRoomIndex: state.currentRoomIndex,
    roomTitle: room.titleVi,
    player: {
      x: Math.round(state.player.x),
      y: Math.round(state.player.y),
      hp: state.player.hp,
      graceTimer: Number(state.player.graceTimer.toFixed(2))
    },
    spellSlots: state.spellSlots.map(s => (s ? { ...s } : null)),
    slotCooldowns: state.slotCooldowns.map(c => Number(c.left.toFixed(2))),
    stats: { ...state.stats, time: Number(state.stats.time.toFixed(2)) },
    selectedSlot: state.selectedSlot,
    isCraftingOpen: state.isCraftingOpen,
    isNotebookOpen: state.isNotebookOpen,
    readInscriptions: [...state.readInscriptions],
    isCompleted: state.isCompleted,
    gates: room.gates.map(g => ({ id: g.id, isOpen: g.isOpen })),
    plates: room.plates.map(p => ({ id: p.id, isPressed: p.isPressed })),
    lamps: room.lamps.map(l => ({ id: l.id, isLit: Boolean(l.isLit), flare: Number((l.flare || 0).toFixed(2)) })),
    enemy: room.enemy ? {
      hp: room.enemy.hp,
      isDead: room.enemy.isDead,
      isDefeated: Boolean(room.enemy.isDefeated),
      isFrozen: room.enemy.isFrozen,
      freezeTimer: Number(room.enemy.freezeTimer.toFixed(2))
    } : null,
    activeProjectilesCount: state.projectiles.length,
    pending: state.pending.map(spell => ({ ...spell })),
    glyphs: Object.fromEntries(Object.entries(state.glyphs).map(([id, glyph]) => [id, { ...glyph }])),
    mirror: { ...state.mirror },
    lastResetReason: state.lastResetReason
  };
}
