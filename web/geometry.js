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

// The mirror sends a shot out on an exact axis, chosen by the dominant axis of the shot
// (a tie counts as horizontal) and the diagonal of the mirror. Screen y grows downward.
function reflect(dirX, dirY, facing) {
  const horizontal = Math.abs(dirX) >= Math.abs(dirY);
  const along = Math.sign(horizontal ? dirX : dirY);
  const turned = facing === '/' ? -along : along;
  return horizontal ? { x: 0, y: turned } : { x: turned, y: 0 };
}

// Where the centre line of a shot enters the mirror's cell within maxDist, or null. Beams and
// projectiles both use this, so they bend from the same aim. `used` is the range spent on
// reaching the mirror: up to the entry point, then on to the cell centre, where it leaves from.
function findMirrorEntry(ox, oy, dirX, dirY, maxDist, mirror) {
  const t = rayIntersectsRect(ox, oy, dirX, dirY, maxDist, mirror.x, mirror.y, mirror.width, mirror.height);
  if (t === null) return null;
  const x = mirror.x + mirror.width / 2;
  const y = mirror.y + mirror.height / 2;
  return { t, x, y, used: t + Math.hypot(x - ox - dirX * t, y - oy - dirY * t) };
}

// The straight segments of a shot: { ox, oy, dirX, dirY, length, bent }. `bent` marks a segment
// that leaves a mirror. The segment before it counts the way to the cell centre in its length.
function tracePath(ox, oy, dirX, dirY, range, walls, mirror) {
  const path = [];
  let left = range;
  let ahead = mirror;
  for (;;) {
    const bent = path.length > 0;
    const reach = getBeamMaxRange(ox, oy, dirX, dirY, left, walls);
    const entry = ahead && path.length < CONFIG.MAX_BENDS
      ? findMirrorEntry(ox, oy, dirX, dirY, reach, ahead)
      : null;
    // A wall at the very point of entry wins.
    if (!entry || (entry.t >= reach && reach < left)) {
      path.push({ ox, oy, dirX, dirY, length: reach, bent });
      return path;
    }
    const length = Math.min(entry.used, left);
    path.push({ ox, oy, dirX, dirY, length, bent });
    left -= length;
    ({ x: ox, y: oy } = entry);
    ({ x: dirX, y: dirY } = reflect(dirX, dirY, ahead.facing));
    ahead = null; // the one mirror is behind the shot now
  }
}

// The corners to draw a traced path through: origin, each mirror's edge and centre, then the end.
// The next segment starts at the mirror's centre, which gives the cell the one before it entered.
function getPathPoints(path) {
  const points = [];
  for (let i = 0; i < path.length; i++) {
    const { ox, oy, dirX, dirY } = path[i];
    points.push({ x: ox, y: oy });
    const next = path[i + 1];
    if (!next) break;
    const half = CELL_SIZE / 2;
    const t = rayIntersectsRect(ox, oy, dirX, dirY, Infinity, next.ox - half, next.oy - half, CELL_SIZE, CELL_SIZE);
    points.push({ x: ox + dirX * t, y: oy + dirY * t });
  }
  const last = path[path.length - 1];
  points.push({ x: last.ox + last.dirX * last.length, y: last.oy + last.dirY * last.length });
  return points;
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

// What stops a shot, and sight: walls and closed gates.
function getShotBlockers(state) {
  const room = state.rooms[state.currentRoomIndex];
  return [...room.walls, ...room.gates.filter(g => !g.isOpen)];
}

// Everything a body cannot walk through in the current room, the standing mirror included unless
// left out: the boss walks into it.
function getSolidObstacles(state, includeCrates = true, includeWater = true, includeMirror = true) {
  const room = state.rooms[state.currentRoomIndex];
  const obs = [...room.walls, ...room.lamps];
  const mirror = includeMirror && getMirrorCell(state);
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
