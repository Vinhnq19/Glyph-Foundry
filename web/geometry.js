"use strict";
// geometry.js

function checkAABB(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x &&
         a.y < b.y + b.height && a.y + a.height > b.y;
}

function circleIntersectsRect(cx, cy, radius, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return (dx * dx + dy * dy) <= (radius * radius);
}

function rayIntersectsRect(ox, oy, dx, dy, maxDist, rx, ry, rw, rh) {
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dx) < 1e-8) {
    if (ox < rx || ox > rx + rw) return null;
  } else {
    let t1 = (rx - ox) / dx;
    let t2 = (rx + rw - ox) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < ry || oy > ry + rh) return null;
  } else {
    let t1 = (ry - oy) / dy;
    let t2 = (ry + rh - oy) / dy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (tmin < 0) {
    return 0;
  }
  return tmin <= maxDist ? tmin : null;
}

function hasLineOfSight(x1, y1, x2, y2, walls) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  if (dist < 1e-4) return true;
  const dx = (x2 - x1) / dist;
  const dy = (y2 - y1) / dist;

  for (const w of walls) {
    const t = rayIntersectsRect(x1, y1, dx, dy, dist, w.x, w.y, w.width, w.height);
    if (t !== null && t > 1e-4 && t < dist - 1e-4) {
      return false;
    }
  }
  return true;
}

function getBeamMaxRange(ox, oy, dirX, dirY, maxRange, walls) {
  let closest = maxRange;
  for (const w of walls) {
    const t = rayIntersectsRect(ox, oy, dirX, dirY, maxRange, w.x, w.y, w.width, w.height);
    if (t !== null && t < closest) {
      closest = t;
    }
  }
  return closest;
}

function isTargetHitByBeam(ox, oy, dirX, dirY, beamRange, beamWidth, targetBox, solidWalls = []) {
  const tx = targetBox.x + targetBox.width / 2;
  const ty = targetBox.y + targetBox.height / 2;
  const tr = Math.max(targetBox.width, targetBox.height) / 2;

  const vx = tx - ox;
  const vy = ty - oy;
  const proj = vx * dirX + vy * dirY;
  if (proj < 0 || proj > beamRange) return false;

  const perp = Math.abs(vx * (-dirY) + vy * dirX);
  if (perp > (beamWidth / 2 + tr)) return false;

  if (solidWalls && solidWalls.length > 0) {
    if (!hasLineOfSight(ox, oy, tx, ty, solidWalls)) return false;
  }

  return true;
}

function sweepSegmentAgainstTarget(ox, oy, dx, dy, maxDist, pr, target, type) {
  if (type === 'circle') {
    const R = target.radius + pr;
    const vx = target.x - ox;
    const vy = target.y - oy;
    const proj = vx * dx + vy * dy;
    if (proj < -R) return null;
    const perpSq = (vx * vx + vy * vy) - (proj * proj);
    if (perpSq > R * R) return null;
    const d = Math.sqrt(Math.max(0, R * R - perpSq));
    const t = proj - d;
    if (t < 0) return 0;
    return t <= maxDist ? t : null;
  } else {
    const rx = target.x - pr;
    const ry = target.y - pr;
    const rw = target.width + pr * 2;
    const rh = target.height + pr * 2;
    return rayIntersectsRect(ox, oy, dx, dy, maxDist, rx, ry, rw, rh);
  }
}

function pushEntityWithClipping(entity, dirX, dirY, distance, obstacles) {
  const startX = entity.x;
  const startY = entity.y;
  const steps = 16;
  const stepDist = distance / steps;

  for (let s = 0; s < steps; s++) {
    const nextX = entity.x + dirX * stepDist;
    const testBoxX = { x: nextX, y: entity.y, width: entity.width, height: entity.height };
    let collideX = false;
    for (const ob of obstacles) {
      if (ob === entity) continue;
      if (checkAABB(testBoxX, ob)) {
        collideX = true;
        break;
      }
    }
    if (!collideX) {
      entity.x = nextX;
    }

    const nextY = entity.y + dirY * stepDist;
    const testBoxY = { x: entity.x, y: nextY, width: entity.width, height: entity.height };
    let collideY = false;
    for (const ob of obstacles) {
      if (ob === entity) continue;
      if (checkAABB(testBoxY, ob)) {
        collideY = true;
        break;
      }
    }
    if (!collideY) {
      entity.y = nextY;
    }

    if (collideX && collideY) break;
  }
  return Math.hypot(entity.x - startX, entity.y - startY);
}

// Everything a body cannot walk through in the current room, the standing mirror included.
function getSolidObstacles(state, includeCrates = true, includeWater = true) {
  const room = state.rooms[state.currentRoomIndex];
  const obs = [...room.walls];
  const mirror = getMirrorCell(state);
  if (mirror) obs.push(mirror);
  for (const g of room.gates) {
    if (!g.isOpen) obs.push(g);
  }
  for (const w of room.woods) {
    if (!w.destroyed) obs.push(w);
  }
  if (includeCrates) {
    for (const c of room.crates) {
      obs.push(c);
    }
  }
  if (includeWater) {
    for (const wt of room.waters) {
      if (!wt.isFrozen) obs.push(wt);
    }
  }
  return obs;
}
