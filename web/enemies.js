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

// Dead, or a boss on its knees: it no longer moves, strikes, weighs on a plate or takes a hit.
function isOut(enemy) {
  return enemy.isDead || Boolean(enemy.isDefeated);
}

// A boss quickens with each hit it has taken.
function getEnemySpeed(enemy) {
  const { speed, speeds } = getEnemySpec(enemy);
  return speeds ? speeds[Math.min(enemy.maxHp - enemy.hp, speeds.length - 1)] : speed;
}

// The ice lets go. A boss cannot be frozen again for a while.
function thaw(enemy) {
  enemy.isFrozen = false;
  enemy.freezeTimer = 0;
  if (enemy.kind === 'boss') enemy.immuneTimer = getEnemySpec(enemy).freezeImmunity;
}

// The three ways fire can reach the boss: `tag` for the mark on screen, `name` for the log.
const BOSS_METHODS = {
  delay: { tag: 'Trễ', name: 'phép chờ Trễ' },
  mirror: { tag: 'qua gương', name: 'phép bẻ qua gương' },
  freeze: { tag: 'đánh lén', name: 'đánh lén lúc đóng băng' }
};

// One hit on the boss. Stunned it takes none, so spells landing together count once. It never
// takes the same method twice running: such a hit changes nothing, not even its freeze.
function hurtBoss(state, boss, method) {
  if (boss.stunTimer > 0) {
    addFloatingText(state, 'ĐANG CHOÁNG', boss.x, boss.y - 30, '#e8e0c8');
    return;
  }
  const name = getEnemyName(boss);
  if (method === boss.lastWound) {
    pushEvent(state, 'repeat');
    addFloatingText(state, 'NÓ ĐÃ QUEN ĐÒN NÀY', boss.x, boss.y - 48, '#ffb46a', 2.5);
    addFloatingText(state, 'Cho lửa tới bằng lối khác', boss.x, boss.y - 30, '#e8e0c8', 2.5);
    addLog(state, `${name} đã quen đòn này (${BOSS_METHODS[method].name}). Đổi phép chưa đủ: hãy cho lửa tới bằng lối khác.`);
    return;
  }
  boss.lastWound = method;
  boss.hp -= CONFIG.FIRE_DAMAGE;
  if (boss.isFrozen) thaw(boss);
  pushEvent(state, 'hit');
  if (boss.hp > 0) {
    boss.stunTimer = getEnemySpec(boss).stun;
    addFloatingText(state, 'TRÚNG ĐÒN!', boss.x, boss.y - 30, '#ff5522');
    addLog(state, `${name} trúng ${BOSS_METHODS[method].name} và choáng váng. Nó đã quen lối đó. Còn ${boss.hp}/${boss.maxHp}.`);
  } else {
    boss.isDefeated = true;
    addFloatingText(state, 'QUỲ XUỐNG!', boss.x, boss.y - 30, '#ffdf7a', 2.5);
    addLog(state, `${name} quỳ xuống.`);
  }
}

// The boss does not walk round the mirror: touching it sends it back to the player's hand.
function knockMirror(state, boss) {
  const mirror = state.mirror;
  const cell = getMirrorCell(state);
  if (!mirror.owned || !cell || !checkAABB(getEnemyBox(boss), cell)) return;
  mirror.held = true;
  mirror.x = mirror.y = null;
  pushEvent(state, 'knock');
  addFloatingText(state, 'GƯƠNG BỊ HẤT VỀ TAY!', state.player.x, state.player.y - 24, '#ffdf7a', 1.8);
  addLog(state, `${getEnemyName(boss)} hất gương về tay bạn.`);
}

// An enemy moves as a square box.
function getEnemyBox(enemy) {
  return { x: enemy.x - enemy.radius, y: enemy.y - enemy.radius, width: enemy.radius * 2, height: enemy.radius * 2 };
}

// Where to walk next: the player, or the first corner of the shortest way round what stands
// between. Without this a chaser stops dead against a wall square to its path.
function findWay(from, to, radius, obstacles) {
  // Obstacles grown by the walker's radius, so that the walker is a point.
  const grown = obstacles.map(o => ({ x: o.x - radius, y: o.y - radius, width: o.width + radius * 2, height: o.height + radius * 2 }));
  const inside = (p, r) => p.x > r.x && p.x < r.x + r.width && p.y > r.y && p.y < r.y + r.height;
  const free = p => p.x > 0 && p.x < CONFIG.CANVAS_WIDTH && p.y > 0 && p.y < CONFIG.CANVAS_HEIGHT && !grown.some(r => inside(p, r));
  // A player hugging a wall stands where the walker's centre cannot: head for the nearest spot it can.
  const goal = { x: to.x, y: to.y };
  for (let i = 0; i < 2; i++) {
    for (const r of grown) {
      if (!inside(goal, r)) continue;
      const exits = [
        { x: r.x, y: goal.y }, { x: r.x + r.width, y: goal.y },
        { x: goal.x, y: r.y }, { x: goal.x, y: r.y + r.height }
      ].sort((a, b) => Math.hypot(a.x - goal.x, a.y - goal.y) - Math.hypot(b.x - goal.x, b.y - goal.y));
      Object.assign(goal, exits.find(free) || exits[0]);
    }
  }
  // Its own segment test: this runs thousands of times a frame. A segment only grazing an edge
  // is clear.
  const clear = (a, b) => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    for (let i = 0; i < grown.length; i++) {
      const r = grown[i];
      let near = 0;
      let far = 1;
      if (dx !== 0) {
        const t1 = (r.x - a.x) / dx;
        const t2 = (r.x + r.width - a.x) / dx;
        near = t1 < t2 ? (t1 > near ? t1 : near) : (t2 > near ? t2 : near);
        far = t1 < t2 ? (t2 < far ? t2 : far) : (t1 < far ? t1 : far);
      } else if (a.x <= r.x || a.x >= r.x + r.width) continue;
      if (dy !== 0) {
        const t1 = (r.y - a.y) / dy;
        const t2 = (r.y + r.height - a.y) / dy;
        near = t1 < t2 ? (t1 > near ? t1 : near) : (t2 > near ? t2 : near);
        far = t1 < t2 ? (t2 < far ? t2 : far) : (t1 < far ? t1 : far);
      } else if (a.y <= r.y || a.y >= r.y + r.height) continue;
      if (far - near > 1e-6) return false;
    }
    return true;
  };
  if (clear(from, goal)) return goal;

  const nodes = [goal];
  for (const r of grown) {
    for (const x of [r.x - 1, r.x + r.width + 1]) {
      for (const y of [r.y - 1, r.y + r.height + 1]) {
        if (free({ x, y })) nodes.push({ x, y });
      }
    }
  }
  // Shortest paths from the goal outwards, until no corner can give a shorter way than the best.
  const dist = nodes.map((n, i) => (i === 0 ? 0 : Infinity));
  const done = nodes.map(() => false);
  let best = null;
  let bestLength = Infinity;
  for (;;) {
    let i = -1;
    for (let j = 0; j < nodes.length; j++) {
      if (!done[j] && (i < 0 || dist[j] < dist[i])) i = j;
    }
    if (i < 0 || dist[i] >= bestLength) return best || goal;
    done[i] = true;
    const node = nodes[i];
    const gap = Math.hypot(node.x - from.x, node.y - from.y);
    // A corner already reached leads nowhere.
    if (gap > 0.01 && dist[i] + gap < bestLength && clear(from, node)) {
      best = node;
      bestLength = dist[i] + gap;
    }
    for (let j = 0; j < nodes.length; j++) {
      if (done[j]) continue;
      const next = dist[i] + Math.hypot(nodes[j].x - node.x, nodes[j].y - node.y);
      if (next < dist[j] && clear(node, nodes[j])) dist[j] = next;
    }
  }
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
  if (!enemy || isOut(enemy)) return;
  const player = state.player;
  const name = getEnemyName(enemy);
  const boss = enemy.kind === 'boss';

  // A push can have put the boss on the mirror.
  if (boss) knockMirror(state, enemy);
  if (enemy.stunTimer > 0) enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);

  if (enemy.isFrozen) {
    enemy.windup = 0;
    enemy.freezeTimer -= dt;
    if (enemy.freezeTimer <= 0) {
      thaw(enemy);
      faceTarget(enemy, player);
      addLog(state, `${name} đã thoát khỏi băng giá!`);
    }
    return;
  }
  if (enemy.immuneTimer > 0) enemy.immuneTimer = Math.max(0, enemy.immuneTimer - dt);
  // Stunned it stands, turns and does no harm.
  if (enemy.stunTimer > 0) {
    enemy.windup = 0;
    faceTarget(enemy, player);
    return;
  }

  const reach = player.radius + enemy.radius;
  // A small slack keeps jitter at contact range from cancelling a windup.
  if (enemy.windup > 0 && Math.hypot(player.x - enemy.x, player.y - enemy.y) > reach + 6) {
    enemy.windup = 0;
  }
  if (enemy.windup > 0) {
    faceTarget(enemy, player);
    enemy.windup += dt;
    if (enemy.windup >= CONFIG.STRIKE_WINDUP - 1e-9) strike(state, enemy, name);
    return;
  }

  const obstacles = getSolidObstacles(state, true, true, !boss);
  const goal = boss ? findWay(enemy, player, enemy.radius, obstacles) : player;
  const dx = goal.x - enemy.x;
  const dy = goal.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 1e-3) {
    const box = getEnemyBox(enemy);
    const move = getEnemySpeed(enemy) * dt;
    pushEntityWithClipping(box, dx / dist, dy / dist, boss ? Math.min(move, dist) : move, obstacles);
    enemy.x = box.x + enemy.radius;
    enemy.y = box.y + enemy.radius;
  }
  faceTarget(enemy, player);
  if (boss) knockMirror(state, enemy);

  if (Math.hypot(player.x - enemy.x, player.y - enemy.y) > reach) return;
  if (player.graceTimer > 0 || isInvulnerable(state)) return;
  if (!enemy.windup) {
    enemy.windup = dt;
    pushEvent(state, 'windup');
    addFloatingText(state, '!', enemy.x, enemy.y - enemy.radius - 12, '#ffb347');
  }
}

// Resolves a finished windup if the player is still open to a hit.
function strike(state, enemy, name) {
  enemy.windup = 0;
  const player = state.player;
  if (player.graceTimer > 0 || isInvulnerable(state)) return;
  player.hp -= 1;
  player.graceTimer = CONFIG.PLAYER_GRACE_PERIOD;
  pushEvent(state, 'hurt');
  addFloatingText(state, '-1 MÁU', player.x, player.y - 20, '#ff3333');
  addLog(state, `Bị ${name} tấn công! Máu còn: ${player.hp}/${player.maxHp}`);
  if (player.hp <= 0) resetCurrentRoom(state, 'Hết máu', { full: true });
}
