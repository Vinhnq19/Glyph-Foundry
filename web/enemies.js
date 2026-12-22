"use strict";
// enemies.js

// Its name and numbers. An enemy of no stated kind is a guard.
function getEnemySpec(enemy) {
  return CONFIG.ENEMIES[enemy.kind] || CONFIG.ENEMIES.guard;
}

function getEnemyName(enemy) {
  return getEnemySpec(enemy).name;
}

function hasShield(enemy) {
  return enemy.kind === 'shield' || enemy.kind === 'boss';
}

// Turns the enemy towards the player. Standing on its very centre leaves it as it was.
function faceTarget(enemy, player) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 1e-6) enemy.facing = { x: dx / dist, y: dy / dist };
  else if (!enemy.facing) enemy.facing = { x: 0, y: 1 };
}

// Also turns a thawed enemy to face the player, so asking is not free of side effects.
// True when the shield stops a hit; `hit` is { fromX, fromY, direct }. A frozen shield stays
// where it was, so only the angle counts then.
function isShielded(enemy, player, hit) {
  if (!hasShield(enemy)) return false;
  if (!enemy.isFrozen) {
    faceTarget(enemy, player);
    if (hit.direct) return true;
  }
  const dx = hit.fromX - enemy.x;
  const dy = hit.fromY - enemy.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return true;
  // The slack keeps the edge of the arc inside it.
  return (dx * enemy.facing.x + dy * enemy.facing.y) / dist >= Math.cos(CONFIG.SHIELD_HALF_ANGLE) - 1e-9;
}

// Thaws or walks the enemy and lets it strike. A strike can reset the room.
function updateEnemy(state, dt) {
  const enemy = state.rooms[state.currentRoomIndex].enemy;
  if (!enemy || enemy.isDead) return;
  const player = state.player;
  const name = getEnemyName(enemy);

  if (enemy.isFrozen) {
    enemy.freezeTimer -= dt;
    if (enemy.freezeTimer <= 0) {
      enemy.isFrozen = false;
      faceTarget(enemy, player);
      addLog(state, `${name} đã thoát khỏi băng giá!`);
    }
    return;
  }

  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 1e-3) {
    const box = { x: enemy.x - enemy.radius, y: enemy.y - enemy.radius, width: enemy.radius * 2, height: enemy.radius * 2 };
    const move = getEnemySpec(enemy).speed * dt;
    pushEntityWithClipping(box, dx / dist, dy / dist, move, getSolidObstacles(state, true, true));
    enemy.x = box.x + enemy.radius;
    enemy.y = box.y + enemy.radius;
  }
  faceTarget(enemy, player);

  if (Math.hypot(player.x - enemy.x, player.y - enemy.y) > player.radius + enemy.radius) return;
  if (player.graceTimer > 0) return;
  player.hp -= 1;
  player.graceTimer = CONFIG.PLAYER_GRACE_PERIOD;
  pushEvent(state, 'hurt');
  addFloatingText(state, '-1 MÁU', player.x, player.y - 20, '#ff3333');
  addLog(state, `Bị ${name} tấn công! Máu còn: ${player.hp}/${player.maxHp}`);
  if (player.hp <= 0) resetCurrentRoom(state, 'Hết máu');
}
