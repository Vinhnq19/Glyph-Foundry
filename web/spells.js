"use strict";
// spells.js

function castSpell(state, slotIndex = state.selectedSlot, aimX = state.player.aimX, aimY = state.player.aimY) {
  if (state.isCraftingOpen || state.isNotebookOpen || state.isCompleted) return false;
  const bp = state.spellSlots[slotIndex];
  if (!validateBlueprint(bp)) {
    const hint = 'Ô TRỐNG — NHẤN E';
    if (!state.floatingTexts.some(t => t.text === hint)) {
      addFloatingText(state, hint, state.player.x, state.player.y - 24);
    }
    return false;
  }
  const cooldown = state.slotCooldowns[slotIndex];
  if (cooldown.left > 0 || state.pending.some(spell => spell.slot === slotIndex)) return false;

  cooldown.total = CONFIG.SPELL_COOLDOWNS[`${bp.form}-${bp.effect}`];
  cooldown.left = cooldown.total;
  state.stats.casts++;
  state.roomLog.at(-1).casts++;
  pushEvent(state, 'cast');

  const px = state.player.x;
  const py = state.player.y;
  let dx = aimX - px;
  let dy = aimY - py;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) {
    dx = 1;
    dy = 0;
  } else {
    dx /= len;
    dy /= len;
  }

  const spell = { castId: state.nextCastId++, form: bp.form, effect: bp.effect, ox: px, oy: py, dirX: dx, dirY: dy };
  if (bp.modifier === 'delay') {
    state.pending.push({ slot: slotIndex, ...spell, left: CONFIG.DELAY_TIME });
    addLog(state, 'Phép đã neo lại trên sàn.');
  } else {
    fireSpell(state, { ...spell, direct: true });
  }
  return true;
}

// Counts the waiting spells down and fires those that are due. A spell that resets the room
// drops the rest with it.
function updatePending(state, dt) {
  for (const spell of state.pending) spell.left -= dt;
  const revision = state.roomRevision;
  while (state.roomRevision === revision && state.pending.length && state.pending[0].left <= 1e-9) {
    const spell = state.pending.shift();
    if (isInClosedGate(state, spell.ox, spell.oy)) {
      pushEvent(state, 'block');
      addFloatingText(state, 'BỊ CHẶN', spell.ox, spell.oy - 24);
      addLog(state, 'Cổng đã đóng đè lên điểm neo: phép bị chặn.');
    } else {
      fireSpell(state, { ...spell, direct: false });
    }
    // Either way the spell has had its turn, so the glyph is read.
    decodeGlyph(state, 'delay');
  }
}

// A gate that has shut around a spell's starting point swallows it.
function isInClosedGate(state, x, y) {
  return state.rooms[state.currentRoomIndex].gates.some(g =>
    !g.isOpen && x >= g.x && x <= g.x + g.width && y >= g.y && y <= g.y + g.height);
}

// A shot has met the mirror.
function noteReflection(state) {
  state.mirror.identified = true;
  pushEvent(state, 'reflect');
}

// Sends a spell out from (ox, oy) along a unit direction. `direct` is true only for an
// immediate cast by the player.
function fireSpell(state, { castId, form, effect, ox, oy, dirX, dirY, direct }) {
  state.castHits[castId] = new Set();

  if (form === 'projectile') {
    state.projectiles.push({
      id: `proj_${castId}`,
      castId,
      effect,
      x: ox,
      y: oy,
      vx: dirX * CONFIG.PROJECTILE_SPEED,
      vy: dirY * CONFIG.PROJECTILE_SPEED,
      dirX,
      dirY,
      fromX: ox,
      fromY: oy,
      direct,
      bends: 0,
      bentAt: null,
      traveled: 0,
      maxRange: CONFIG.PROJECTILE_RANGE,
      radius: CONFIG.PROJECTILE_RADIUS,
      alive: true
    });
    addLog(state, `Thi triển Đạn Thần (${effect}).`);
  } else if (form === 'beam') {
    const path = tracePath(ox, oy, dirX, dirY, CONFIG.BEAM_RANGE, getShotBlockers(state), getMirrorCell(state));
    if (path.length > 1) noteReflection(state);
    state.activeBeams.push({
      castId,
      effect,
      path,
      width: CONFIG.BEAM_WIDTH,
      timer: CONFIG.BEAM_DURATION
    });
    const revision = state.roomRevision;
    for (const seg of path) {
      const origin = { fromX: seg.ox, fromY: seg.oy, direct: direct && !seg.bent };
      applyBeamHits(state, castId, effect, seg.ox, seg.oy, seg.dirX, seg.dirY, seg.length, CONFIG.BEAM_WIDTH, origin);
      if (state.roomRevision !== revision) break;
    }
    const reach = path.reduce((sum, seg) => sum + seg.length, 0);
    addLog(state, `Phóng Tia Năng Lượng (${effect}) tầm xa ${Math.round(reach)}.`);
  } else if (form === 'area') {
    state.activeAreas.push({
      castId,
      effect,
      ox,
      oy,
      radius: CONFIG.AREA_RADIUS,
      timer: CONFIG.AREA_DURATION
    });
    applyAreaHits(state, castId, effect, ox, oy, CONFIG.AREA_RADIUS, { fromX: ox, fromY: oy, direct });
    addLog(state, `Bộc phát Sóng Chấn Động (${effect}).`);
  }
}

// `origin` is where the hit comes from: { fromX, fromY, direct }.
function applySpellEffect(state, castId, effect, targetType, target, pushDirX, pushDirY, origin) {
  if (!target || !target.id) return;
  const hitSet = state.castHits[castId];
  if (hitSet && hitSet.has(target.id)) return;
  if (hitSet) hitSet.add(target.id);

  const room = state.rooms[state.currentRoomIndex];

  if (targetType === 'wood') {
    if (effect === 'fire') {
      target.destroyed = true;
      pushEvent(state, 'burn');
      addFloatingText(state, 'THIÊU RỤI!', target.x + 10, target.y + 20, '#ff7722');
      addLog(state, 'Chướng ngại gỗ đã bị thiêu rụi hoàn toàn!');
    } else {
      addLog(state, 'Gỗ không phản ứng với phép này (cần Hỏa Viêm).');
    }
  } else if (targetType === 'water') {
    if (effect === 'ice' && !target.isFrozen) {
      target.isFrozen = true;
      pushEvent(state, 'freeze');
      addFloatingText(state, 'ĐÓNG BĂNG!', target.x + 10, target.y + 20, '#3cd7ff');
      addLog(state, 'Mặt nước đã đóng băng thành bề mặt vững chắc!');
    } else if (effect === 'fire' && target.isFrozen) {
      target.isFrozen = false;
      pushEvent(state, 'burn');
      addFloatingText(state, 'TAN CHẢY!', target.x + 10, target.y + 20, '#ff7722');
      addLog(state, 'Băng đã tan chảy thành nước sâu!');
      if (!isInvulnerable(state) && circleIntersectsRect(state.player.x, state.player.y, state.player.radius - 2, target.x, target.y, target.width, target.height)) {
        resetCurrentRoom(state, 'Rơi xuống nước tan chảy');
        return;
      }
    }
  } else if (targetType === 'crate') {
    if (effect === 'push') {
      const obstacles = getSolidObstacles(state, true, true);
      pushEntityWithClipping(target, pushDirX, pushDirY, CONFIG.CRATE_PUSH_DISTANCE, obstacles);
      pushEvent(state, 'push');
      addFloatingText(state, 'ĐẨY!', target.x + 10, target.y - 10, '#c060ff');
      addLog(state, 'Khối đá đã bị đẩy dịch chuyển!');
    } else {
      addLog(state, 'Khối đá quá nặng, chỉ có Xung Lực mới có thể đẩy.');
    }
  } else if (targetType === 'dummy') {
    target.hitCount++;
    pushEvent(state, effect === 'fire' ? 'burn' : 'hit');
    if (effect === 'fire') {
      addFloatingText(state, 'BỐC HỎA!', target.x, target.y - 16, '#ff7722');
      addLog(state, `Bù nhìn bị thiêu đốt! (Lượt đánh: ${target.hitCount})`);
    } else if (effect === 'ice') {
      addFloatingText(state, 'BĂNG GIÁ!', target.x, target.y - 16, '#3cd7ff');
      addLog(state, `Bù nhìn bị phủ băng! (Lượt đánh: ${target.hitCount})`);
    } else if (effect === 'push') {
      addFloatingText(state, 'RUNG CHUYỂN!', target.x, target.y - 16, '#c060ff');
      addLog(state, `Bù nhìn hấp thụ lực đẩy! (Lượt đánh: ${target.hitCount})`);
    }
  } else if (targetType === 'enemy') {
    if (isOut(target)) return;
    if (isShielded(target, state.player, origin)) {
      pushEvent(state, 'block');
      addFloatingText(state, 'KHIÊN!', target.x, target.y - 16, '#e8e0c8');
      return;
    }
    const name = getEnemyName(target);
    const boss = target.kind === 'boss';
    if (effect === 'fire' && boss) {
      hurtBoss(state, target);
    } else if (effect === 'ice' && boss && (target.isFrozen || target.immuneTimer > 0)) {
      addFloatingText(state, 'MIỄN BĂNG', target.x, target.y - 30, '#3cd7ff');
      addLog(state, `${name} chưa thể bị đóng băng lại.`);
    } else if (effect === 'fire') {
      target.hp -= CONFIG.FIRE_DAMAGE;
      pushEvent(state, 'hit');
      addFloatingText(state, `-${CONFIG.FIRE_DAMAGE} HP`, target.x, target.y - 16, '#ff5522');
      addLog(state, `${name} trúng lửa! HP còn ${target.hp}/${target.maxHp}`);
      if (target.hp <= 0) {
        target.isDead = true;
        addFloatingText(state, 'TIÊU DIỆT!', target.x, target.y - 30, '#ff2222');
        addLog(state, `${name} đã bị thiêu rụi và gục ngã!`);
      }
    } else if (effect === 'ice') {
      target.isFrozen = true;
      target.freezeTimer = CONFIG.FREEZE_DURATION;
      pushEvent(state, 'freeze');
      addFloatingText(state, 'BĂNG PHONG 3S!', target.x, target.y - 16, '#3cd7ff');
      addLog(state, `${name} đã bị đóng băng trong 3 giây!`);
    } else if (effect === 'push') {
      const enemyBox = getEnemyBox(target);
      const obstacles = getSolidObstacles(state, true, true, !boss);
      // Short segments with a spike check after each, so a push never skips over spikes.
      const segments = 5;
      let spiked = false;
      for (let i = 0; i < segments && !spiked; i++) {
        pushEntityWithClipping(enemyBox, pushDirX, pushDirY, getEnemySpec(target).push / segments, obstacles);
        target.x = enemyBox.x + target.radius;
        target.y = enemyBox.y + target.radius;
        spiked = room.spikes.some(sp => circleIntersectsRect(target.x, target.y, target.radius, sp.x, sp.y, sp.width, sp.height));
      }
      pushEvent(state, 'push');
      addFloatingText(state, 'ĐẨY LÙI!', target.x, target.y - 16, '#c060ff');
      addLog(state, `${name} bị đẩy lùi mạnh mẽ!`);
      if (spiked) {
        target.isDead = true;
        pushEvent(state, 'hit');
        addFloatingText(state, 'SẬP BẪY GAI!', target.x, target.y - 30, '#ff2222');
        addLog(state, `${name} bị đẩy vào bẫy gai và tiêu diệt ngay lập tức!`);
      }
    }
  }
}

function applyBeamHits(state, castId, effect, ox, oy, dirX, dirY, beamReach, beamWidth, origin) {
  const room = state.rooms[state.currentRoomIndex];
  const revision = state.roomRevision;
  const solidWalls = getShotBlockers(state);

  for (const w of room.woods) {
    if (!w.destroyed && isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, w, solidWalls)) {
      applySpellEffect(state, castId, effect, 'wood', w, dirX, dirY, origin);
    }
  }
  for (const wt of room.waters) {
    if (isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, wt, solidWalls)) {
      applySpellEffect(state, castId, effect, 'water', wt, dirX, dirY, origin);
      if (state.roomRevision !== revision) return;
    }
  }
  for (const c of room.crates) {
    if (isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, c, solidWalls)) {
      applySpellEffect(state, castId, effect, 'crate', c, dirX, dirY, origin);
    }
  }
  if (room.dummy) {
    const dBox = { x: room.dummy.x - room.dummy.radius, y: room.dummy.y - room.dummy.radius, width: room.dummy.radius * 2, height: room.dummy.radius * 2 };
    if (isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, dBox, solidWalls)) {
      applySpellEffect(state, castId, effect, 'dummy', room.dummy, dirX, dirY, origin);
    }
  }
  if (room.enemy && !isOut(room.enemy)) {
    const eBox = { x: room.enemy.x - room.enemy.radius, y: room.enemy.y - room.enemy.radius, width: room.enemy.radius * 2, height: room.enemy.radius * 2 };
    if (isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, eBox, solidWalls)) {
      applySpellEffect(state, castId, effect, 'enemy', room.enemy, dirX, dirY, origin);
    }
  }
}

function applyAreaHits(state, castId, effect, ox, oy, radius, origin) {
  const room = state.rooms[state.currentRoomIndex];
  const revision = state.roomRevision;
  const walls = getShotBlockers(state);

  function checkTargetInArea(box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const dist = Math.hypot(cx - ox, cy - oy);
    if (dist > radius + Math.max(box.width, box.height) / 2) return null;
    if (!hasLineOfSight(ox, oy, cx, cy, walls)) return null;
    let pX = dist > 1e-4 ? (cx - ox) / dist : 1;
    let pY = dist > 1e-4 ? (cy - oy) / dist : 0;
    return { pX, pY };
  }

  for (const w of room.woods) {
    if (!w.destroyed) {
      const p = checkTargetInArea(w);
      if (p) applySpellEffect(state, castId, effect, 'wood', w, p.pX, p.pY, origin);
    }
  }
  for (const wt of room.waters) {
    const p = checkTargetInArea(wt);
    if (p) applySpellEffect(state, castId, effect, 'water', wt, p.pX, p.pY, origin);
    if (state.roomRevision !== revision) return;
  }
  for (const c of room.crates) {
    const p = checkTargetInArea(c);
    if (p) applySpellEffect(state, castId, effect, 'crate', c, p.pX, p.pY, origin);
  }
  if (room.dummy) {
    const dBox = { x: room.dummy.x - room.dummy.radius, y: room.dummy.y - room.dummy.radius, width: room.dummy.radius * 2, height: room.dummy.radius * 2 };
    const p = checkTargetInArea(dBox);
    if (p) applySpellEffect(state, castId, effect, 'dummy', room.dummy, p.pX, p.pY, origin);
  }
  if (room.enemy && !isOut(room.enemy)) {
    const eBox = { x: room.enemy.x - room.enemy.radius, y: room.enemy.y - room.enemy.radius, width: room.enemy.radius * 2, height: room.enemy.radius * 2 };
    const p = checkTargetInArea(eBox);
    if (p) applySpellEffect(state, castId, effect, 'enemy', room.enemy, p.pX, p.pY, origin);
  }
}
