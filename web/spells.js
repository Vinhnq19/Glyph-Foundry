"use strict";
// spells.js

function castSpell(state, slotIndex = state.selectedSlot, aimX = state.player.aimX, aimY = state.player.aimY) {
  if (state.isCraftingOpen || state.isCompleted) return false;
  const bp = state.spellSlots[slotIndex];
  if (!validateBlueprint(bp)) {
    const hint = 'Ô TRỐNG — NHẤN E';
    if (!state.floatingTexts.some(t => t.text === hint)) {
      addFloatingText(state, hint, state.player.x, state.player.y - 24);
    }
    return false;
  }
  const cooldown = state.slotCooldowns[slotIndex];
  if (cooldown.left > 0) return false;

  cooldown.total = CONFIG.SPELL_COOLDOWNS[`${bp.form}-${bp.effect}`];
  cooldown.left = cooldown.total;
  state.stats.casts++;
  pushEvent(state, 'cast');
  const castId = state.nextCastId++;
  state.castHits[castId] = new Set();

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

  if (bp.form === 'projectile') {
    state.projectiles.push({
      id: `proj_${castId}`,
      castId,
      effect: bp.effect,
      x: px,
      y: py,
      vx: dx * CONFIG.PROJECTILE_SPEED,
      vy: dy * CONFIG.PROJECTILE_SPEED,
      dirX: dx,
      dirY: dy,
      traveled: 0,
      maxRange: CONFIG.PROJECTILE_RANGE,
      radius: CONFIG.PROJECTILE_RADIUS,
      alive: true
    });
    addLog(state, `Thi triển Đạn Thần (${bp.effect}).`);
  } else if (bp.form === 'beam') {
    const room = state.rooms[state.currentRoomIndex];
    const solidWalls = [...room.walls];
    for (const g of room.gates) {
      if (!g.isOpen) solidWalls.push(g);
    }
    const beamReach = getBeamMaxRange(px, py, dx, dy, CONFIG.BEAM_RANGE, solidWalls);
    state.activeBeams.push({
      castId,
      effect: bp.effect,
      ox: px,
      oy: py,
      dirX: dx,
      dirY: dy,
      range: beamReach,
      width: CONFIG.BEAM_WIDTH,
      timer: CONFIG.BEAM_DURATION
    });
    applyBeamHits(state, castId, bp.effect, px, py, dx, dy, beamReach, CONFIG.BEAM_WIDTH);
    addLog(state, `Phóng Tia Năng Lượng (${bp.effect}) tầm xa ${Math.round(beamReach)}.`);
  } else if (bp.form === 'area') {
    state.activeAreas.push({
      castId,
      effect: bp.effect,
      ox: px,
      oy: py,
      radius: CONFIG.AREA_RADIUS,
      timer: CONFIG.AREA_DURATION
    });
    applyAreaHits(state, castId, bp.effect, px, py, CONFIG.AREA_RADIUS);
    addLog(state, `Bộc phát Sóng Chấn Động (${bp.effect}).`);
  }
  return true;
}

function applySpellEffect(state, castId, effect, targetType, target, pushDirX, pushDirY) {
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
      if (circleIntersectsRect(state.player.x, state.player.y, state.player.radius - 2, target.x, target.y, target.width, target.height)) {
        resetCurrentRoom(state, 'Rơi xuống nước tan chảy');
        return;
      }
    }
  } else if (targetType === 'crate') {
    if (effect === 'push') {
      const obstacles = getSolidObstacles(room, true, true);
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
    if (target.isDead) return;
    if (effect === 'fire') {
      target.hp -= CONFIG.FIRE_DAMAGE;
      pushEvent(state, 'hit');
      addFloatingText(state, `-${CONFIG.FIRE_DAMAGE} HP`, target.x, target.y - 16, '#ff5522');
      addLog(state, `Người gác đền trúng lửa! HP còn ${target.hp}/${target.maxHp}`);
      if (target.hp <= 0) {
        target.isDead = true;
        addFloatingText(state, 'TIÊU DIỆT!', target.x, target.y - 30, '#ff2222');
        addLog(state, 'Người gác đền đã bị thiêu rụi và gục ngã!');
      }
    } else if (effect === 'ice') {
      target.isFrozen = true;
      target.freezeTimer = CONFIG.FREEZE_DURATION;
      pushEvent(state, 'freeze');
      addFloatingText(state, 'BĂNG PHONG 3S!', target.x, target.y - 16, '#3cd7ff');
      addLog(state, 'Người gác đền đã bị đóng băng trong 3 giây!');
    } else if (effect === 'push') {
      const enemyBox = { x: target.x - target.radius, y: target.y - target.radius, width: target.radius * 2, height: target.radius * 2 };
      const obstacles = getSolidObstacles(room, true, true);
      // Short segments with a spike check after each, so a push never skips over spikes.
      const segments = 5;
      let spiked = false;
      for (let i = 0; i < segments && !spiked; i++) {
        pushEntityWithClipping(enemyBox, pushDirX, pushDirY, CONFIG.ENEMY_PUSH_DISTANCE / segments, obstacles);
        target.x = enemyBox.x + target.radius;
        target.y = enemyBox.y + target.radius;
        spiked = room.spikes.some(sp => circleIntersectsRect(target.x, target.y, target.radius, sp.x, sp.y, sp.width, sp.height));
      }
      pushEvent(state, 'push');
      addFloatingText(state, 'ĐẨY LÙI!', target.x, target.y - 16, '#c060ff');
      addLog(state, 'Người gác đền bị đẩy lùi mạnh mẽ!');
      if (spiked) {
        target.isDead = true;
        pushEvent(state, 'hit');
        addFloatingText(state, 'SẬP BẪY GAI!', target.x, target.y - 30, '#ff2222');
        addLog(state, 'Người gác đền bị đẩy vào bẫy gai và tiêu diệt ngay lập tức!');
      }
    }
  }
}

function applyBeamHits(state, castId, effect, ox, oy, dirX, dirY, beamReach, beamWidth) {
  const room = state.rooms[state.currentRoomIndex];
  const revision = state.roomRevision;
  const solidWalls = [...room.walls];
  for (const g of room.gates) {
    if (!g.isOpen) solidWalls.push(g);
  }

  for (const w of room.woods) {
    if (!w.destroyed && isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, w, solidWalls)) {
      applySpellEffect(state, castId, effect, 'wood', w, dirX, dirY);
    }
  }
  for (const wt of room.waters) {
    if (isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, wt, solidWalls)) {
      applySpellEffect(state, castId, effect, 'water', wt, dirX, dirY);
      if (state.roomRevision !== revision) return;
    }
  }
  for (const c of room.crates) {
    if (isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, c, solidWalls)) {
      applySpellEffect(state, castId, effect, 'crate', c, dirX, dirY);
    }
  }
  if (room.dummy) {
    const dBox = { x: room.dummy.x - room.dummy.radius, y: room.dummy.y - room.dummy.radius, width: room.dummy.radius * 2, height: room.dummy.radius * 2 };
    if (isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, dBox, solidWalls)) {
      applySpellEffect(state, castId, effect, 'dummy', room.dummy, dirX, dirY);
    }
  }
  if (room.enemy && !room.enemy.isDead) {
    const eBox = { x: room.enemy.x - room.enemy.radius, y: room.enemy.y - room.enemy.radius, width: room.enemy.radius * 2, height: room.enemy.radius * 2 };
    if (isTargetHitByBeam(ox, oy, dirX, dirY, beamReach, beamWidth, eBox, solidWalls)) {
      applySpellEffect(state, castId, effect, 'enemy', room.enemy, dirX, dirY);
    }
  }
}

function applyAreaHits(state, castId, effect, ox, oy, radius) {
  const room = state.rooms[state.currentRoomIndex];
  const revision = state.roomRevision;
  const walls = [...room.walls];
  for (const g of room.gates) {
    if (!g.isOpen) walls.push(g);
  }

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
      if (p) applySpellEffect(state, castId, effect, 'wood', w, p.pX, p.pY);
    }
  }
  for (const wt of room.waters) {
    const p = checkTargetInArea(wt);
    if (p) applySpellEffect(state, castId, effect, 'water', wt, p.pX, p.pY);
    if (state.roomRevision !== revision) return;
  }
  for (const c of room.crates) {
    const p = checkTargetInArea(c);
    if (p) applySpellEffect(state, castId, effect, 'crate', c, p.pX, p.pY);
  }
  if (room.dummy) {
    const dBox = { x: room.dummy.x - room.dummy.radius, y: room.dummy.y - room.dummy.radius, width: room.dummy.radius * 2, height: room.dummy.radius * 2 };
    const p = checkTargetInArea(dBox);
    if (p) applySpellEffect(state, castId, effect, 'dummy', room.dummy, p.pX, p.pY);
  }
  if (room.enemy && !room.enemy.isDead) {
    const eBox = { x: room.enemy.x - room.enemy.radius, y: room.enemy.y - room.enemy.radius, width: room.enemy.radius * 2, height: room.enemy.radius * 2 };
    const p = checkTargetInArea(eBox);
    if (p) applySpellEffect(state, castId, effect, 'enemy', room.enemy, p.pX, p.pY);
  }
}
