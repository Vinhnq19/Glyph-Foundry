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
    selectedSlot: 0,
    stats: { time: 0, resets: 0, casts: 0 },
    events: [],
    projectiles: [],
    activeBeams: [],
    activeAreas: [],
    floatingTexts: [],
    isCraftingOpen: false,
    isCompleted: false,
    nextCastId: 1,
    castHits: {},
    reactionLogs: [],
    lastResetReason: null,
    roomRevision: 0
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

function addFloatingText(state, text, x, y, color = '#ffdf7a') {
  state.floatingTexts.push({ text, x, y, color, life: 1.0 });
}

function pushEvent(state, name) {
  if (state.events.length < 32) state.events.push(name);
}

function initRoom(state, roomIndex) {
  state.roomRevision = (state.roomRevision || 0) + 1;
  const freshRooms = createRooms();
  state.currentRoomIndex = roomIndex;
  state.rooms[roomIndex] = freshRooms[roomIndex];
  const room = state.rooms[roomIndex];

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

  state.projectiles = [];
  state.activeBeams = [];
  state.activeAreas = [];
  state.floatingTexts = [];
  state.castHits = {};
}

function resetCurrentRoom(state, reason = 'Phím R') {
  state.lastResetReason = reason;
  addLog(state, `Đặt lại phòng (${reason}).`);
  state.stats.resets++;
  pushEvent(state, 'reset');
  state.mirror.facing = state.mirrorEntryFacing;
  initRoom(state, state.currentRoomIndex);
}

// Start a new run from room 0. Not counted as a room reset.
function restartGame(state, keepSlots) {
  state.isCompleted = false;
  state.stats = { time: 0, resets: 0, casts: 0 };
  state.lastResetReason = null;
  state.reactionLogs = [];
  state.events = [];
  if (!keepSlots) {
    state.spellSlots = [null, null, null];
    state.selectedSlot = 0;
    state.mirror = createMirror();
  }
  initRoom(state, 0);
}

// True while the player, a living enemy or a crate overlaps the rectangle.
function isRectOccupied(state, room, rect) {
  const p = state.player;
  if (circleIntersectsRect(p.x, p.y, p.radius, rect.x, rect.y, rect.width, rect.height)) return true;
  const e = room.enemy;
  // The enemy moves as a square box, so it is measured the same way here.
  if (e && !e.isDead && checkAABB(rect, { x: e.x - e.radius, y: e.y - e.radius, width: e.radius * 2, height: e.radius * 2 })) return true;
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
  return !room.enemy || room.enemy.isDead;
}

function isGateConditionMet(state, room, gate, condition) {
  if (condition === 'plate') {
    const linked = room.plates.filter(plate => plate.linkedGateId === gate.id);
    return linked.length > 0 && linked.every(plate => plate.isPressed);
  }
  if (condition === 'enemy') return isRoomCleared(room);
  if (condition === 'tool') return Boolean(state.mirror && state.mirror.owned);
  return false;
}

function updateGates(state, room) {
  for (const plate of room.plates) {
    const pressed = isPlatePressed(state, room, plate);
    if (pressed && !plate.isPressed) {
      const gate = room.gates.find(g => g.id === plate.linkedGateId);
      if (gate && gate.requires && gate.requires.includes('enemy') && !isRoomCleared(room)) {
        addLog(state, 'Đĩa đã lún nhưng cổng vẫn bị Lính gác khóa!');
      }
    }
    plate.isPressed = pressed;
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
}

function assignSpellSlot(state, slotIndex, blueprint) {
  if (!validateBlueprint(blueprint)) return false;
  if (slotIndex < 0 || slotIndex > 2) return false;
  state.spellSlots[slotIndex] = { ...blueprint };
  state.selectedSlot = slotIndex;
  addLog(state, `Đã gán [${blueprint.form}-${blueprint.effect}] vào Ô ${slotIndex + 1}.`);
  return true;
}

function selectSpellSlot(state, slotIndex) {
  if (slotIndex >= 0 && slotIndex <= 2) {
    state.selectedSlot = slotIndex;
  }
}

function setCraftingOpen(state, isOpen) {
  state.isCraftingOpen = isOpen;
}

function updateGame(state, dt, input = { moveX: 0, moveY: 0, aimX: 0, aimY: 0 }) {
  if (state.isCraftingOpen || state.isCompleted) return;

  state.stats.time += dt;
  for (const c of state.slotCooldowns) c.left = Math.max(0, c.left - dt);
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

  for (const wt of room.waters) {
    if (!wt.isFrozen && circleIntersectsRect(state.player.x, state.player.y, state.player.radius - 3, wt.x, wt.y, wt.width, wt.height)) {
      resetCurrentRoom(state, 'Rơi xuống nước');
      return;
    }
  }

  updateGates(state, room);

  if (room.enemy && !room.enemy.isDead) {
    const e = room.enemy;
    if (e.isFrozen) {
      e.freezeTimer -= dt;
      if (e.freezeTimer <= 0) {
        e.isFrozen = false;
        addLog(state, 'Lính gác đã thoát khỏi băng giá!');
      }
    } else {
      const ex = state.player.x - e.x;
      const ey = state.player.y - e.y;
      const eDist = Math.hypot(ex, ey);
      if (eDist > 1e-3) {
        const edx = ex / eDist;
        const edy = ey / eDist;
        const eMove = CONFIG.ENEMY_SPEED * dt;
        const eBox = { x: e.x - e.radius, y: e.y - e.radius, width: e.radius * 2, height: e.radius * 2 };
        const obstacles = getSolidObstacles(state, true, true);
        pushEntityWithClipping(eBox, edx, edy, eMove, obstacles);
        e.x = eBox.x + e.radius;
        e.y = eBox.y + e.radius;
      }

      const distToPlayer = Math.hypot(state.player.x - e.x, state.player.y - e.y);
      if (distToPlayer <= state.player.radius + e.radius) {
        if (state.player.graceTimer <= 0) {
          state.player.hp -= 1;
          state.player.graceTimer = CONFIG.PLAYER_GRACE_PERIOD;
          pushEvent(state, 'hurt');
          addFloatingText(state, '-1 MÁU', state.player.x, state.player.y - 20, '#ff3333');
          addLog(state, `Bị Lính gác tấn công! Máu còn: ${state.player.hp}/${state.player.maxHp}`);
          if (state.player.hp <= 0) {
            resetCurrentRoom(state, 'Hết máu');
            return;
          }
        }
      }
    }
  }

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    const rawStepLen = Math.hypot(p.vx * dt, p.vy * dt);
    const stepLen = Math.min(rawStepLen, Math.max(0, p.maxRange - p.traveled));
    if (stepLen <= 0) {
      state.projectiles.splice(i, 1);
      continue;
    }
    const currentRev = state.roomRevision;

    let closestT = stepLen;
    let hitItem = null;
    let hitType = null;

    // 1. Solid walls & closed gates
    const solidObstacles = [...room.walls];
    for (const g of room.gates) {
      if (!g.isOpen) solidObstacles.push(g);
    }
    for (const w of solidObstacles) {
      const t = sweepSegmentAgainstTarget(p.x, p.y, p.dirX, p.dirY, closestT, p.radius, w, 'rect');
      if (t !== null && t <= closestT) {
        closestT = t;
        hitItem = w;
        hitType = 'wall';
      }
    }

    // 2. Woods
    for (const wd of room.woods) {
      if (!wd.destroyed) {
        const t = sweepSegmentAgainstTarget(p.x, p.y, p.dirX, p.dirY, closestT, p.radius, wd, 'rect');
        if (t !== null && t <= closestT) {
          closestT = t;
          hitItem = wd;
          hitType = 'wood';
        }
      }
    }

    // 3. Waters
    for (const wt of room.waters) {
      // Ice and push fly over frozen water; fire still hits it and melts it.
      if (wt.isFrozen && p.effect !== 'fire') continue;
      const t = sweepSegmentAgainstTarget(p.x, p.y, p.dirX, p.dirY, closestT, p.radius, wt, 'rect');
      if (t !== null && t <= closestT) {
        closestT = t;
        hitItem = wt;
        hitType = 'water';
      }
    }

    // 4. Crates
    for (const cr of room.crates) {
      const t = sweepSegmentAgainstTarget(p.x, p.y, p.dirX, p.dirY, closestT, p.radius, cr, 'rect');
      if (t !== null && t <= closestT) {
        closestT = t;
        hitItem = cr;
        hitType = 'crate';
      }
    }

    // 5. Dummy
    if (room.dummy) {
      const t = sweepSegmentAgainstTarget(p.x, p.y, p.dirX, p.dirY, closestT, p.radius, room.dummy, 'circle');
      if (t !== null && t <= closestT) {
        closestT = t;
        hitItem = room.dummy;
        hitType = 'dummy';
      }
    }

    // 6. Enemy
    if (room.enemy && !room.enemy.isDead) {
      const t = sweepSegmentAgainstTarget(p.x, p.y, p.dirX, p.dirY, closestT, p.radius, room.enemy, 'circle');
      if (t !== null && t <= closestT) {
        closestT = t;
        hitItem = room.enemy;
        hitType = 'enemy';
      }
    }

    if (hitType) {
      p.x += p.dirX * closestT;
      p.y += p.dirY * closestT;
      state.projectiles.splice(i, 1);
      if (hitType !== 'wall') {
        applySpellEffect(state, p.castId, p.effect, hitType, hitItem, p.dirX, p.dirY);
        if (state.roomRevision !== currentRev) return;
      }
    } else {
      p.x += p.dirX * stepLen;
      p.y += p.dirY * stepLen;
      p.traveled += stepLen;
      if (p.traveled >= p.maxRange) {
        state.projectiles.splice(i, 1);
      }
    }
  }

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

  const exit = room.exit;
  if (exit && circleIntersectsRect(state.player.x, state.player.y, state.player.radius, exit.x, exit.y, exit.width, exit.height)) {
    let canPass = true;
    for (const g of room.gates) {
      if (!g.isOpen && checkAABB(g, exit)) canPass = false;
    }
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
    isCompleted: state.isCompleted,
    gates: room.gates.map(g => ({ id: g.id, isOpen: g.isOpen })),
    plates: room.plates.map(p => ({ id: p.id, isPressed: p.isPressed })),
    enemy: room.enemy ? {
      hp: room.enemy.hp,
      isDead: room.enemy.isDead,
      isFrozen: room.enemy.isFrozen,
      freezeTimer: Number(room.enemy.freezeTimer.toFixed(2))
    } : null,
    activeProjectilesCount: state.projectiles.length,
    lastResetReason: state.lastResetReason
  };
}
