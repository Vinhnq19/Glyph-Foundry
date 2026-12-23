"use strict";
// render.js
// Canvas drawing only: it reads `state` and never writes to it. One small function per object type,
// so each can become a PixiJS display object later. Shapes are drawn at their collision sizes;
// only glows, trails and labels reach outside them.

const ELEMENT_COLORS = {
  fire: { base: '#EA580C', glow: '#fb9a52', pale: '#ffe3c4' },
  ice: { base: '#0284C7', glow: '#7dd3fc', pale: '#e6f8ff' },
  push: { base: '#7C3AED', glow: '#c4b5fd', pale: '#efe9ff' }
};
// The engine still names the old element colours on its floating texts.
const TEXT_COLORS = { '#ff7722': '#fb9a52', '#3cd7ff': '#7dd3fc', '#c060ff': '#c4b5fd' };
const UI_FACE = '"Segoe UI", system-ui, sans-serif';
const SERIF_FACE = '"Palatino Linotype", Palatino, Georgia, serif';
const TAU = Math.PI * 2;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// What the renderer remembers between frames: the cached floor, and short-lived accents.
const renderFx = { room: null, layer: null, shots: new Map(), beams: new Set(), marks: [], shakeUntil: 0 };

function renderGame(ctx, state) {
  const room = state.rooms[state.currentRoomIndex];
  const now = performance.now();
  const time = reducedMotion.matches ? 0 : now / 1000;
  updateRenderFx(state, room, now);

  ctx.fillStyle = '#1a1410';
  ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
  ctx.save();
  const shake = renderFx.shakeUntil - now;
  if (shake > 0) ctx.translate(Math.sin(now / 17) * shake / 60, Math.cos(now / 13) * shake / 60);
  ctx.drawImage(renderFx.layer, 0, 0);

  // Floor level
  drawPlateLinks(ctx, room);
  drawLampLinks(ctx, room);
  for (const plate of room.plates) drawPlate(ctx, plate);
  for (const spike of room.spikes) drawSpikes(ctx, spike);
  for (const tile of room.sunk) drawSunkTile(ctx, tile);
  for (const water of room.waters) drawWater(ctx, water, room.waters, time);
  // A post standing in the water is painted again, or the water would hide what blocks the way.
  paintWalls(ctx, room.walls.filter(w => room.waters.some(tile => checkAABB(w, tile))));
  for (const water of room.waters) if (water.isFrozen && water.thawLeft <= CONFIG.ICE_WARNING) drawThaw(ctx, water);
  if (room.inscription) drawInscriptionMark(ctx, room.inscription);
  if (room.exit) (room.exit.isDoor ? drawDoor : drawExit)(ctx, room.exit);

  // Standing things
  for (const gate of room.gates) drawGate(ctx, gate);
  for (const wood of room.woods) if (!wood.destroyed) drawWood(ctx, wood);
  for (const crate of room.crates) drawCrate(ctx, crate);
  // Over the stone it grips, or it would read as bare stone.
  for (const wall of room.walls) if (wall.grip) drawClamp(ctx, wall);
  for (const lamp of room.lamps) drawLamp(ctx, lamp, time);
  if (room.rack) drawRack(ctx, state, room.rack);
  drawMirrorTool(ctx, state, room);
  const glyph = room.glyphPickup;
  if (glyph && !state.glyphs[glyph.id].owned) drawGlyphPickup(ctx, glyph, time);
  for (const spell of state.pending) drawPendingSpell(ctx, spell);
  if (room.dummy) drawDummy(ctx, room.dummy);
  if (room.enemy && room.enemy.kind === 'boss') drawBoss(ctx, room.enemy);
  else if (room.enemy && !room.enemy.isDead) drawEnemy(ctx, room.enemy, state.player);

  // Spells
  for (const area of state.activeAreas) drawArea(ctx, area);
  for (const beam of state.activeBeams) drawBeam(ctx, beam);
  for (const shot of state.projectiles) drawProjectile(ctx, shot, time);
  for (const mark of renderFx.marks) drawMark(ctx, mark, now);

  drawPlayer(ctx, state.player);
  const prompt = getMirrorPrompt(state);
  if (prompt) drawPrompt(ctx, prompt);
  ctx.restore();

  drawReticle(ctx, state.player);
  for (const text of state.floatingTexts) drawFloatingText(ctx, text);
  if (room.enemy && room.enemy.kind === 'boss') drawBossStatus(ctx, room.enemy);
  if (room.inscription && state.inscriptionFade > 0) drawInscriptionBanner(ctx, state, room.inscription.text);
}

// New room: repaint the cached floor and forget the accents. Otherwise note where shots ended.
function updateRenderFx(state, room, now) {
  if (renderFx.room !== room) {
    renderFx.room = room;
    renderFx.layer = paintRoomLayer(room);
    renderFx.shots.clear();
    renderFx.beams.clear();
    renderFx.marks = [];
    renderFx.shakeUntil = 0;
  }
  if (!reducedMotion.matches && state.events.some(name => name === 'hurt' || name === 'knock' || name === 'hit')) {
    renderFx.shakeUntil = now + 180;
  }

  const flying = new Set();
  for (const shot of state.projectiles) {
    flying.add(shot.id);
    renderFx.shots.set(shot.id, { x: shot.x, y: shot.y, dirX: shot.dirX, dirY: shot.dirY, effect: shot.effect,
      spent: shot.traveled >= shot.maxRange - 30 });
  }
  for (const [id, last] of renderFx.shots) {
    if (flying.has(id)) continue;
    renderFx.marks.push({ ...last, start: now, life: last.spent ? 500 : 220 });
    renderFx.shots.delete(id);
  }

  for (const beam of state.activeBeams) {
    if (renderFx.beams.has(beam.castId)) continue;
    renderFx.beams.add(beam.castId);
    const tail = beam.path[beam.path.length - 1];
    const reach = beam.path.reduce((sum, seg) => sum + seg.length, 0);
    const spent = reach >= CONFIG.BEAM_RANGE - 0.5;
    renderFx.marks.push({
      x: tail.ox + tail.dirX * tail.length, y: tail.oy + tail.dirY * tail.length,
      dirX: tail.dirX, dirY: tail.dirY, effect: beam.effect, spent, start: now, life: spent ? 700 : 240
    });
  }
  renderFx.marks = renderFx.marks.filter(mark => now - mark.start < mark.life);
}

// ---------------------------------------------------------------- shared shapes

function tracePoly(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
}

function paintPoly(ctx, points, fill, stroke, width = 2) {
  tracePoly(ctx, points);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function paintDisc(ctx, x, y, radius, fill, stroke, width = 2) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function paintLines(ctx, segments, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segments) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.stroke();
}

function paintGlow(ctx, x, y, radius, rgb, alpha) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  glow.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// Text with a dark edge, readable on any floor.
function paintLabel(ctx, text, x, y, color = '#f6ead2', size = 15) {
  ctx.save();
  ctx.font = `700 ${size}px ${UI_FACE}`;
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(14, 10, 6, 0.92)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// Each element has its own shape, pointing along `angle`: a flame, a snow crystal, chevrons.
function paintElement(ctx, effect, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (effect === 'fire') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size * 1.3, 0);
    ctx.bezierCurveTo(size * 0.2, -size * 0.2, size * 0.2, -size, -size * 0.4, -size * 0.8);
    ctx.bezierCurveTo(-size * 1.2, -size * 0.4, -size * 1.2, size * 0.4, -size * 0.4, size * 0.8);
    ctx.bezierCurveTo(size * 0.1, size, size * 0.3, size * 0.4, size * 1.3, 0);
    ctx.fill();
  } else if (effect === 'ice') {
    const spokes = [];
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const cos = Math.cos(a), sin = Math.sin(a);
      spokes.push([0, 0, cos * size, sin * size]);
      for (const side of [-0.7, 0.7]) {
        spokes.push([cos * size * 0.55, sin * size * 0.55,
          cos * size * 0.55 + Math.cos(a + side) * size * 0.4, sin * size * 0.55 + Math.sin(a + side) * size * 0.4]);
      }
    }
    paintLines(ctx, spokes, color, Math.max(1.5, size * 0.18));
  } else {
    const chevrons = [];
    for (const dx of [-size * 0.55, size * 0.35]) {
      chevrons.push([dx, -size, dx + size * 0.65, 0], [dx + size * 0.65, 0, dx, size]);
    }
    paintLines(ctx, chevrons, color, Math.max(2, size * 0.3));
  }
  ctx.restore();
}

// ---------------------------------------------------------------- floor and walls (cached)

// A fixed pseudo-random 0..1 from a position, so the stones never flicker.
function hashAt(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function paintRoomLayer(room) {
  const layer = document.createElement('canvas');
  layer.width = CONFIG.CANVAS_WIDTH;
  layer.height = CONFIG.CANVAS_HEIGHT;
  const ctx = layer.getContext('2d');
  ctx.fillStyle = '#1a1410';
  ctx.fillRect(0, 0, layer.width, layer.height);
  const box = {
    x: Math.min(...room.walls.map(w => w.x)),
    y: Math.min(...room.walls.map(w => w.y)),
    right: Math.max(...room.walls.map(w => w.x + w.width)),
    bottom: Math.max(...room.walls.map(w => w.y + w.height))
  };
  paintFloor(ctx, box);
  paintWalls(ctx, room.walls);
  return layer;
}

// Stone flags in staggered rows.
function paintFloor(ctx, { x, y, right, bottom }) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, right - x, bottom - y);
  ctx.clip();
  ctx.fillStyle = '#1f1914';
  ctx.fillRect(x, y, right - x, bottom - y);
  for (let row = y; row < bottom; row += 40) {
    let col = x - (hashAt(row, 3) > 0.5 ? 40 : 0);
    while (col < right) {
      const width = hashAt(col, row) > 0.45 ? 80 : 40;
      const tone = hashAt(row, col);
      ctx.fillStyle = `hsl(${27 + tone * 8}, ${13 + tone * 5}%, ${15.5 + hashAt(col + 7, row) * 3}%)`;
      ctx.fillRect(col + 1, row + 1, width - 2, 38);
      paintLines(ctx, [[col + 2, row + 1.5, col + width - 2, row + 1.5]], 'rgba(255, 226, 180, 0.05)', 1);
      if (tone > 0.82) {
        const cx = col + 8 + hashAt(col, row + 5) * (width - 24);
        paintLines(ctx, [[cx, row + 8, cx + 7, row + 17], [cx + 7, row + 17, cx + 5, row + 27]], 'rgba(10, 7, 4, 0.45)', 1);
      } else if (tone < 0.2) {
        ctx.fillStyle = 'rgba(10, 7, 4, 0.35)';
        for (let i = 0; i < 4; i++) ctx.fillRect(col + 4 + hashAt(i, col + row) * (width - 10), row + 5 + hashAt(row + i, col) * 30, 2, 2);
      }
      col += width;
    }
  }
  const cx = (x + right) / 2, cy = (y + bottom) / 2;
  const vignette = ctx.createRadialGradient(cx, cy, (bottom - y) * 0.3, cx, cy, (right - x) * 0.6);
  vignette.addColorStop(0, 'rgba(255, 200, 130, 0.04)');
  vignette.addColorStop(1, 'rgba(8, 5, 2, 0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(x, y, right - x, bottom - y);
  ctx.restore();
}

// A lit top face and a darker front edge along the bottom, all inside the collision rectangle.
function paintWalls(ctx, walls) {
  const sorted = [...walls].sort((a, b) => a.y - b.y);
  ctx.fillStyle = 'rgba(6, 4, 2, 0.35)';
  for (const w of sorted) ctx.fillRect(w.x + 2, w.y + 4, w.width, w.height);
  ctx.strokeStyle = '#0f0b07';
  ctx.lineWidth = 3;
  for (const w of sorted) ctx.strokeRect(w.x, w.y, w.width, w.height);
  ctx.fillStyle = '#3f3125';
  for (const w of sorted) ctx.fillRect(w.x, w.y, w.width, w.height);
  for (const w of sorted) {
    const lip = Math.min(9, Math.floor(w.height * 0.3));
    const top = w.height - lip;
    ctx.fillStyle = '#7a6650';
    ctx.fillRect(w.x, w.y, w.width, top);
    // Where another wall carries on below, there is no front edge to show.
    for (const other of walls) {
      if (other === w || other.y > w.y + w.height || other.y + other.height <= w.y + w.height) continue;
      const left = Math.max(w.x, other.x);
      const width = Math.min(w.x + w.width, other.x + other.width) - left;
      if (width > 0) ctx.fillRect(left, w.y + top, width, lip);
    }
    const joints = [];
    if (w.width >= w.height) {
      for (let x = w.x + 40; x < w.x + w.width - 8; x += 40) joints.push([x, w.y + 1, x, w.y + top]);
    } else {
      for (let y = w.y + 40; y < w.y + top - 8; y += 40) joints.push([w.x + 1, y, w.x + w.width - 1, y]);
    }
    paintLines(ctx, joints, 'rgba(30, 20, 12, 0.55)', 1.5);
    paintLines(ctx, [[w.x + 1, w.y + 1, w.x + w.width - 1, w.y + 1]], '#a68e70', 1.5);
  }
}

// ---------------------------------------------------------------- floor objects

// A bronze inlay from each plate to its gate.
function drawPlateLinks(ctx, room) {
  ctx.save();
  ctx.setLineDash([8, 8]);
  for (const plate of room.plates) {
    const gate = room.gates.find(g => g.id === plate.linkedGateId);
    if (!gate) continue;
    paintLines(ctx, [[plate.x + plate.width / 2, plate.y + plate.height / 2, gate.x + gate.width / 2, gate.y + gate.height / 2]],
      plate.isPressed ? '#ffd27f' : 'rgba(198, 150, 82, 0.45)', plate.isPressed ? 3 : 2);
  }
  ctx.restore();
}

// An inset ring: hollow while free, sunk and lit when pressed.
// The floor chain: beads from lamp to lamp of one group, and from the group on to the gate it
// opens. Beads, so it is not taken for the dashed line of a plate.
function drawLampLinks(ctx, room) {
  const middle = r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  ctx.save();
  for (const gateId of new Set(room.lamps.map(lamp => lamp.linkedGateId))) {
    const group = getLampGroup(room, gateId);
    const points = group.map(middle);
    // Round the group, closing the ring from three lamps on.
    const links = points.slice(1).map((p, i) => [points[i], p]);
    if (points.length > 2) links.push([points.at(-1), points[0]]);
    const gate = room.gates.find(g => g.id === gateId);
    if (gate) {
      const end = middle(gate);
      links.push([points.reduce((a, b) => (distance(b, end) < distance(a, end) ? b : a)), end]);
    }
    const lit = group.every(lamp => lamp.isLit);
    for (const [a, b] of links) {
      const steps = Math.max(1, Math.round(distance(a, b) / 12));
      for (let i = 1; i < steps; i++) {
        paintDisc(ctx, a.x + (b.x - a.x) * i / steps, a.y + (b.y - a.y) * i / steps, i % 2 ? 3 : 1.8,
          lit ? '#ffd679' : null, lit ? null : 'rgba(214, 190, 150, 0.6)', 1.5);
      }
    }
  }
  ctx.restore();
}

// A bronze bowl on a three-footed stand. The shapes tell the states apart, not the colour: unlit,
// an empty bowl with a bare wick; flaring, a small flame inside a broken ring that runs down;
// lit, a tall flame with rays.
function drawLamp(ctx, { x, y, width, isLit, flare }, time) {
  const cx = x + width / 2;
  const burning = isLit || flare > 0;
  const still = reducedMotion.matches;
  ctx.save();
  paintPoly(ctx, [[x + 6, y + 39], [x + 13, y + 39], [cx - 2, y + 31], [cx + 2, y + 31], [x + 27, y + 39], [x + 34, y + 39], [cx + 6, y + 26], [cx - 6, y + 26]], '#6b4d2a', '#171310', 2);
  paintPoly(ctx, [[x + 2, y + 18], [x + 38, y + 18], [x + 31, y + 28], [x + 9, y + 28]], burning ? '#c99a52' : '#7d5f38', '#171310', 2);
  paintLines(ctx, [[x + 2, y + 18, x + 38, y + 18]], burning ? '#fff0c8' : '#c39a5c', 3);
  if (burning) {
    const tall = isLit ? 30 : 12;
    const h = tall + Math.sin(time * 9 + x) * 2;
    paintPoly(ctx, [[cx, y + 16 - h], [cx + 5, y + 12 - h / 3], [cx + 9, y + 11], [cx + 5, y + 16], [cx - 5, y + 16], [cx - 9, y + 11], [cx - 3, y + 10 - h / 3]], '#ff9a33', '#5a2408', 2);
    paintPoly(ctx, [[cx, y + 13 - h / 3], [cx + 4, y + 12], [cx, y + 15], [cx - 4, y + 12]], '#fff3cf');
    if (isLit) {
      const rays = [-155, -125, -55, -25].map(d => d * Math.PI / 180)
        .map(a => [cx + Math.cos(a) * 18, y + 10 + Math.sin(a) * 18, cx + Math.cos(a) * 30, y + 10 + Math.sin(a) * 30]);
      paintLines(ctx, rays, '#ffd679', 3);
    } else {
      const left = still ? 1 : flare / CONFIG.LAMP_FLARE;
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#f6ead2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, y + 20, 26, -Math.PI / 2, -Math.PI / 2 + TAU * left);
      ctx.stroke();
    }
  } else {
    paintLines(ctx, [[cx, y + 18, cx, y + 9], [cx, y + 9, cx + 4, y + 6]], '#c3bcae', 2.5);
  }
  ctx.restore();
}

function drawPlate(ctx, { x, y, width, height, isPressed }) {
  const cx = x + width / 2, cy = y + height / 2;
  const r = Math.min(width, height) / 2;
  ctx.save();
  ctx.fillStyle = isPressed ? '#6b4d1f' : '#40352a';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = isPressed ? '#ffd679' : '#a98452';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, width - 3, height - 3);
  if (isPressed) {
    paintDisc(ctx, cx, cy, r * 0.68, '#f2c46b', '#fff3cf', 3);
    paintPoly(ctx, [[cx, cy - 8], [cx + 8, cy], [cx, cy + 8], [cx - 8, cy]], '#6b4d1f');
  } else {
    paintDisc(ctx, cx, cy, r * 0.68, '#2a2219', '#c39a5c', 3);
    paintDisc(ctx, cx, cy, r * 0.3, null, '#8a6b3e', 2);
  }
  ctx.restore();
}

// Steel points in a dark pit.
function drawSpikes(ctx, { x, y, width, height }) {
  ctx.fillStyle = '#0f0b08';
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = '#6f675c';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
  const cols = Math.max(1, Math.round(width / 20));
  const rows = Math.max(1, Math.round(height / 20));
  const w = (width - 4) / cols, h = (height - 4) / rows;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const left = x + 2 + col * w, top = y + 2 + row * h;
      const tip = [left + w / 2, top + 1];
      paintPoly(ctx, [[left + 3, top + h - 2], tip, [left + w / 2, top + h - 2]], '#e4e8ea');
      paintPoly(ctx, [[left + w / 2, top + h - 2], tip, [left + w - 3, top + h - 2]], '#868f96');
    }
  }
}

// Liquid water ripples inside a stone rim; frozen it is pale, faceted and cracked.
function drawWater(ctx, water, waters, time) {
  const { x, y, width, height, isFrozen } = water;
  ctx.save();
  ctx.fillStyle = isFrozen ? '#b9dbe4' : '#1d4753';
  ctx.fillRect(x, y, width, height);
  if (isFrozen) {
    paintPoly(ctx, [[x, y], [x + width * 0.6, y], [x + width * 0.3, y + height * 0.45], [x, y + height * 0.6]], '#e3f4f8');
    paintPoly(ctx, [[x + width, y + height * 0.3], [x + width, y + height], [x + width * 0.45, y + height], [x + width * 0.7, y + height * 0.55]], '#93c1ce');
    const mx = x + width * (0.35 + hashAt(x, y) * 0.3), my = y + height * 0.5;
    paintLines(ctx, [[mx, my, x + 5, y + height - 7], [mx, my, x + width - 6, y + 9], [mx, my, x + width * 0.6, y + height - 4],
      [mx, my, x + 8, y + 7]], '#ffffff', 1.5);
  } else {
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const sway = Math.sin(time * 1.4 + hashAt(x, y + i) * TAU) * 3;
      const ry = y + height * (0.33 + i * 0.36), rx = x + width * (0.3 + hashAt(y, x + i) * 0.4) + sway;
      ctx.beginPath();
      ctx.moveTo(rx - 11, ry);
      ctx.quadraticCurveTo(rx - 5, ry - 5, rx, ry);
      ctx.quadraticCurveTo(rx + 5, ry + 5, rx + 11, ry);
      ctx.strokeStyle = '#6fb0b8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // The rim only where no water lies next to this tile.
  const joined = (dx, dy) => waters.some(o => o !== water && o.isFrozen === isFrozen &&
    o.x < x + width + dx && o.x + o.width > x + dx && o.y < y + height + dy && o.y + o.height > y + dy);
  const rim = [];
  if (!joined(0, -2)) rim.push([x, y + 2, x + width, y + 2]);
  if (!joined(0, 2)) rim.push([x, y + height - 2, x + width, y + height - 2]);
  if (!joined(-2, 0)) rim.push([x + 2, y, x + 2, y + height]);
  if (!joined(2, 0)) rim.push([x + width - 2, y, x + width - 2, y + height]);
  paintLines(ctx, rim, isFrozen ? '#eefbff' : '#877660', 4);
  ctx.restore();
}

// Ice about to give way: cracks that spread from the middle and a dashed dark rim, both read
// without colour, and a slow wash of open water (2 Hz, held still under reduced motion). The
// clock is the ice's own, so it stops behind panels.
function drawThaw(ctx, { x, y, width, height, thawLeft }) {
  const worn = 1 - thawLeft / CONFIG.ICE_WARNING;
  const wash = reducedMotion.matches ? 0.25 : 0.25 - 0.2 * Math.cos(thawLeft * TAU * 2);
  ctx.save();
  ctx.fillStyle = `rgba(29, 71, 83, ${wash})`;
  ctx.fillRect(x, y, width, height);
  const cx = x + width / 2, cy = y + height / 2;
  const ends = [[0.05, 0.1], [0.95, 0.85], [0.9, 0.08], [0.12, 0.92], [0.5, 0.02], [0.55, 0.98]];
  const cracks = [];
  for (const [u, v] of ends.slice(0, 2 + Math.floor(worn * 5))) {
    const ex = x + u * width, ey = y + v * height;
    const bx = (cx + ex) / 2 + (hashAt(ex, ey) - 0.5) * 12, by = (cy + ey) / 2 + (hashAt(ey, ex) - 0.5) * 12;
    cracks.push([cx, cy, bx, by], [bx, by, ex, ey]);
  }
  paintLines(ctx, cracks, '#0d2630', 2);
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = '#0d2630';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 4, y + 4, width - 8, height - 8);
  ctx.restore();
}

// A tile that a stone has filled: floor again, the stone's top level with it.
function drawSunkTile(ctx, { x, y, width, height }) {
  ctx.save();
  ctx.fillStyle = '#2b241d';
  ctx.fillRect(x, y, width, height);
  const inset = 5;
  const left = x + inset, top = y + inset, right = x + width - inset, bottom = y + height - inset;
  paintPoly(ctx, [[left + 5, top], [right - 5, top], [right, top + 5], [right, bottom - 5], [right - 5, bottom],
    [left + 5, bottom], [left, bottom - 5], [left, top + 5]], '#4f473c', '#1c1712', 2);
  const cx = x + width / 2, cy = y + height / 2;
  paintLines(ctx, [[cx, cy - 9, cx, cy + 9], [cx, cy - 9, cx + 7, cy - 3], [cx + 7, cy - 3, cx, cy + 2], [cx, cy + 2, cx - 7, cy + 9]],
    '#2b241d', 2.5);
  ctx.restore();
}

// The carved stone tablet on the wall.
function drawInscriptionMark(ctx, { x, y }) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 14);
  ctx.lineTo(x - 13, y - 4);
  ctx.arc(x, y - 4, 13, Math.PI, 0);
  ctx.lineTo(x + 13, y + 14);
  ctx.closePath();
  ctx.fillStyle = '#8d8066';
  ctx.fill();
  ctx.strokeStyle = '#e4d3a4';
  ctx.lineWidth = 2;
  ctx.stroke();
  paintLines(ctx, [[x - 7, y - 5, x + 7, y - 5], [x - 7, y + 1, x + 2, y + 1], [x - 7, y + 7, x + 7, y + 7]], '#2e261b', 2);
  ctx.restore();
}

// A lit archway out of the room.
function drawExit(ctx, { x, y, width, height }) {
  const cx = x + width / 2;
  ctx.save();
  paintGlow(ctx, cx, y + height / 2, height, '255, 214, 140', 0.26);
  const arch = inset => {
    const r = width / 2 - inset;
    ctx.beginPath();
    ctx.moveTo(x + inset, y + height);
    ctx.lineTo(x + inset, y + width / 2);
    ctx.arc(cx, y + width / 2, r, Math.PI, 0);
    ctx.lineTo(x + width - inset, y + height);
    ctx.closePath();
  };
  arch(0);
  ctx.fillStyle = '#8a7357';
  ctx.fill();
  ctx.strokeStyle = '#d9bd86';
  ctx.lineWidth = 2;
  ctx.stroke();
  const light = ctx.createLinearGradient(x, y, x, y + height);
  light.addColorStop(0, '#fff6d6');
  light.addColorStop(1, '#d59a45');
  arch(6);
  ctx.fillStyle = light;
  ctx.fill();
  // Steps up into the light.
  paintLines(ctx, [[x + 8, y + height - 8, x + width - 8, y + height - 8], [x + 10, y + height - 18, x + width - 10, y + height - 18],
    [x + 12, y + height - 27, x + width - 12, y + height - 27]], 'rgba(110, 70, 25, 0.6)', 2);
  ctx.restore();
}

// The door out of Khu 1: an arched double door with one leaf swung in and light behind it.
function drawDoor(ctx, { x, y, width, height }) {
  const cx = x + width / 2;
  const arch = inset => {
    ctx.beginPath();
    ctx.moveTo(x + inset, y + height - inset / 2);
    ctx.lineTo(x + inset, y + width / 2);
    ctx.arc(cx, y + width / 2, width / 2 - inset, Math.PI, 0);
    ctx.lineTo(x + width - inset, y + height - inset / 2);
    ctx.closePath();
  };
  ctx.save();
  paintGlow(ctx, cx, y + height / 2, 170, '255, 232, 165', 0.45);
  arch(0);
  ctx.fillStyle = '#8a7357';
  ctx.fill();
  ctx.strokeStyle = '#e8cf98';
  ctx.lineWidth = 2;
  ctx.stroke();
  arch(7);
  ctx.fillStyle = '#fff1c2';
  ctx.fill();
  ctx.save();
  ctx.clip();
  // The left leaf is still shut.
  ctx.fillStyle = '#6a4a25';
  ctx.fillRect(x, y, width / 2, height);
  paintLines(ctx, [18, 28].map(dx => [x + dx, y, x + dx, y + height]), '#3f2a12', 2);
  paintLines(ctx, [[x, y + 40, cx, y + 40], [x, y + height - 22, cx, y + height - 22]], '#d8a457', 4);
  paintDisc(ctx, cx - 7, y + height * 0.6, 3.5, '#f2c46b');
  ctx.restore();
  // The right leaf stands open against its jamb.
  paintPoly(ctx, [[x + width - 7, y + 25], [x + width - 19, y + 40], [x + width - 19, y + height - 16], [x + width - 7, y + height - 4]],
    '#54391c', '#d8a457', 2);
  ctx.restore();
}

// ---------------------------------------------------------------- standing objects

// A portcullis. Shut it fills the gap with bars; open only the stubs remain in the posts.
function drawGate(ctx, { x, y, width, height, isOpen }) {
  const tall = height >= width;
  const length = tall ? height : width, thick = tall ? width : height;
  ctx.save();
  // Draw as an upright gate, turned for one lying flat.
  ctx.translate(x, y);
  if (!tall) ctx.transform(0, 1, 1, 0, 0, 0);
  const rails = [thick * 0.3, thick * 0.7];
  if (isOpen) {
    ctx.setLineDash([3, 5]);
    paintLines(ctx, [[2, 0, 2, length], [thick - 2, 0, thick - 2, length]], '#c9a86e', 1.5);
    ctx.setLineDash([]);
    paintLines(ctx, rails.flatMap(rx => [[rx, 0, rx, 11], [rx, length, rx, length - 11]]), '#d8b06a', 4);
  } else {
    ctx.fillStyle = '#140f0a';
    ctx.fillRect(0, 0, thick, length);
    const rungs = [];
    const count = Math.max(2, Math.round(length / 16));
    for (let i = 1; i < count; i++) rungs.push([1, i * length / count, thick - 1, i * length / count]);
    paintLines(ctx, rungs, '#a8813f', 4);
    paintLines(ctx, rails.map(rx => [rx, 0, rx, length]), '#e2b566', 4);
    ctx.strokeStyle = '#f0c97e';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, thick - 2, length - 2);
  }
  for (const py of [0, length - 7]) {
    ctx.fillStyle = '#c4a06a';
    ctx.fillRect(0, py, thick, 7);
    ctx.fillStyle = '#6b5332';
    ctx.fillRect(0, py + 5, thick, 2);
  }
  ctx.restore();
}

// A plank fence: planks along the long side, two braces with nails across.
function drawWood(ctx, { x, y, width, height }) {
  const tall = height >= width;
  const length = tall ? height : width, thick = tall ? width : height;
  ctx.save();
  ctx.translate(x, y);
  if (!tall) ctx.transform(0, 1, 1, 0, 0, 0);
  const planks = Math.max(2, Math.round(thick / 12));
  const w = thick / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = ['#96602f', '#85512a', '#a06a37'][i % 3];
    ctx.fillRect(i * w, 0, w, length);
    const grain = i * w + w * 0.55;
    paintLines(ctx, [[grain, 5, grain - 1.5, length * 0.38], [grain - 2, length * 0.55, grain + 1, length - 7]], '#5c3516', 1);
    paintLines(ctx, [[i * w + 2, 1, i * w + 2, length - 1]], '#c58d52', 1);
    if (i) paintLines(ctx, [[i * w, 0, i * w, length]], '#2b1808', 2);
  }
  const brace = Math.min(9, length / 5);
  for (const at of [length * 0.18, length * 0.82 - brace]) {
    ctx.fillStyle = '#5a3516';
    ctx.fillRect(0, at, thick, brace);
    paintLines(ctx, [[0, at + 1, thick, at + 1]], '#b07a42', 1);
    for (let i = 0; i < planks; i++) paintDisc(ctx, i * w + w / 2, at + brace / 2, 2, '#e8ddc8');
  }
  ctx.strokeStyle = '#231306';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, thick - 2, length - 2);
  ctx.restore();
}

// A carved boulder block with a rune.
function drawCrate(ctx, { x, y, width, height }) {
  const cut = 8;
  const right = x + width, bottom = y + height;
  const outline = [[x + cut, y], [right - cut, y], [right, y + cut], [right, bottom - cut], [right - cut, bottom],
    [x + cut, bottom], [x, bottom - cut], [x, y + cut]];
  ctx.save();
  paintPoly(ctx, outline, '#6f685d');
  paintPoly(ctx, [[x + cut, y], [right - cut, y], [right, y + cut], [right - 6, y + 7], [x + 6, y + 7], [x, y + cut]], '#c3bcae');
  paintPoly(ctx, [[x + 6, y + 7], [right - 6, y + 7], [right - 6, bottom - 9], [x + 6, bottom - 9]], '#989082');
  paintPoly(ctx, outline, null, '#171310', 2);
  const cx = x + width / 2, cy = y + height / 2 - 1;
  paintLines(ctx, [[cx, cy - 9, cx, cy + 9], [cx, cy - 9, cx + 7, cy - 3], [cx + 7, cy - 3, cx, cy + 2], [cx, cy + 2, cx - 7, cy + 9]],
    '#362e24', 2.5);
  ctx.restore();
}

// The wooden stand that keeps the mirror at the entrance of a room, with its name over it.
// An iron jaw, far larger than the sliver of wall it stands for: bolted into the alcove's wall and
// hooked over the corner of the stone it holds. `grip` points from the wall into that stone.
function drawClamp(ctx, { x, y, width, height, grip: [sx, sy] }) {
  ctx.save();
  ctx.translate(sx > 0 ? x + width : x, sy > 0 ? y : y + height);
  ctx.scale(sx, sy);
  const iron = points => {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = '#2b2f36';
    ctx.fill();
    ctx.strokeStyle = '#0b0c0e';
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  iron([[-9, -13], [7, -13], [7, -2], [-9, -2]]);
  iron([[-5, -4], [17, -4], [17, 5], [5, 5], [5, 17], [-5, 17]]);
  ctx.fillStyle = '#6b737f';
  for (const [bx, by] of [[-1, -8], [0, 1]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRack(ctx, state, { x, y }) {
  const size = CELL_SIZE;
  ctx.save();
  ctx.fillStyle = '#2a1c0e';
  ctx.fillRect(x, y, size, size);
  if (state.mirror.owned && !state.mirror.held && state.mirror.x === null) {
    drawMirror(ctx, x, y, state.mirror.facing);
  } else {
    // An empty slot, waiting for the mirror.
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = '#d8b06a';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 7, y + 7, size - 14, size - 14);
    ctx.setLineDash([]);
  }
  const frame = [[x, y - 2, x, y + size], [x + size, y - 2, x + size, y + size], [x - 3, y + size, x + size + 3, y + size]];
  paintLines(ctx, frame, '#1f1206', 7);
  paintLines(ctx, frame, '#b98348', 4);
  for (const px of [x, x + size]) paintDisc(ctx, px, y - 2, 3.5, '#e8c27a');
  ctx.restore();
  paintLabel(ctx, 'GIÁ GƯƠNG', x + size / 2, y - 11, '#fff1cf');
}

// The pedestal, the mirror where it lies, and where F would put a carried one.
function drawMirrorTool(ctx, state, room) {
  const pedestal = room.mirrorPedestal;
  if (pedestal) {
    const cx = pedestal.x + CELL_SIZE / 2, cy = pedestal.y + CELL_SIZE / 2;
    paintDisc(ctx, cx, cy, CELL_SIZE / 2 - 1, '#6f604c', '#b8a07a', 2);
    paintDisc(ctx, cx, cy, CELL_SIZE / 2 - 8, '#463a2c', '#2a2118', 2);
  }
  const cell = getMirrorCell(state);
  if (cell) drawMirror(ctx, cell.x, cell.y, cell.facing);
  if (!state.mirror.held) return;
  const spot = getPlacementCell(state, state.player.aimX, state.player.aimY);
  ctx.save();
  ctx.globalAlpha = 0.45;
  if (spot.valid) drawMirror(ctx, spot.x, spot.y, state.mirror.facing);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = spot.valid ? '#ffd679' : '#ff6a5a';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(spot.x + 1, spot.y + 1, CELL_SIZE - 2, CELL_SIZE - 2);
  // A cross as well as red, for a spot that will not take it.
  if (!spot.valid) paintLines(ctx, [[spot.x + 13, spot.y + 13, spot.x + 27, spot.y + 27], [spot.x + 27, spot.y + 13, spot.x + 13, spot.y + 27]], '#ff6a5a', 3);
  ctx.restore();
}

// A polished bronze tile with one bright blade of reflection: '/' or '\\'.
function drawMirror(ctx, x, y, facing) {
  const s = CELL_SIZE;
  const rising = facing === '/';
  ctx.save();
  const bronze = ctx.createLinearGradient(x, y, x + s, y + s);
  bronze.addColorStop(0, '#d9a552');
  bronze.addColorStop(0.5, '#8c5d26');
  bronze.addColorStop(1, '#5e3d17');
  ctx.fillStyle = bronze;
  ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
  ctx.strokeStyle = '#f2c878';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, y + 2, s - 4, s - 4);
  for (const [dx, dy] of rising ? [[9, 9], [s - 9, s - 9]] : [[s - 9, 9], [9, s - 9]]) paintDisc(ctx, x + dx, y + dy, 2.5, '#f7dca0');
  const blade = [[x + 6, y + (rising ? s - 6 : 6), x + s - 6, y + (rising ? 6 : s - 6)]];
  ctx.lineCap = 'round';
  paintLines(ctx, blade, '#3a230b', 10);
  paintLines(ctx, blade, '#fff6dd', 6);
  ctx.restore();
}

// The strange glyph lying on the floor: an hourglass in a pale halo.
function drawGlyphPickup(ctx, { x, y }, time) {
  const r = CONFIG.GLYPH_RADIUS;
  ctx.save();
  paintGlow(ctx, x, y, r * 2.6, '255, 232, 170', 0.35 + Math.sin(time * 3) * 0.1);
  paintDisc(ctx, x, y, r, '#33281a', '#ffe2a0', 2);
  paintPoly(ctx, [[x - 6, y - 8], [x + 6, y - 8], [x - 6, y + 8], [x + 6, y + 8]], null, '#fff3d0', 2);
  ctx.restore();
}

// A straw target on a cross of sticks.
function drawDummy(ctx, { x, y, radius: r }) {
  ctx.save();
  ctx.lineCap = 'round';
  paintLines(ctx, [[x - r - 3, y, x + r + 3, y]], '#6a4520', 5);
  paintDisc(ctx, x, y, r, '#cfa95c', '#5f4518', 2);
  const straw = [];
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16 + 0.1;
    straw.push([x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, x + Math.cos(a + 0.12) * (r - 1), y + Math.sin(a + 0.12) * (r - 1)]);
  }
  paintLines(ctx, straw, '#f6dc97', 1.5);
  paintDisc(ctx, x, y, r * 0.6, '#8f2f2a');
  paintDisc(ctx, x, y, r * 0.38, '#f1e3c2');
  paintDisc(ctx, x, y, r * 0.17, '#8f2f2a');
  ctx.restore();
}

// ---------------------------------------------------------------- enemies

// A guard in a horned helmet; the shield guard is broader, iron-clad, with a slit visor.
function drawEnemy(ctx, enemy, player) {
  const { x, y, radius: r } = enemy;
  const shielded = hasShield(enemy);
  const face = enemy.facing || { x: player.x - x, y: player.y - y };
  ctx.save();
  paintDisc(ctx, x + 2, y + 4, r, 'rgba(6, 4, 2, 0.4)');
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(face.y, face.x));
  ctx.lineJoin = 'round';
  if (shielded) {
    paintPoly(ctx, [[r * 0.5, -r], [r, -r * 0.3], [r, r * 0.3], [r * 0.5, r], [-r * 0.6, r * 0.85], [-r, 0], [-r * 0.6, -r * 0.85]],
      '#737a68', '#e3dcc4', 2);
    paintDisc(ctx, -r * 0.1, 0, r * 0.55, '#b8b7ab', '#2f2f28', 2);
    paintLines(ctx, [[r * 0.2, -r * 0.34, r * 0.2, r * 0.34]], '#14120e', 3.5);
    paintLines(ctx, [[-r * 0.55, 0, r * 0.1, 0]], '#56564a', 3);
  } else {
    for (const side of [-1, 1]) paintPoly(ctx, [[-r * 0.3, side * r * 0.7], [r * 0.35, side * r], [r * 0.1, side * r * 0.4]], '#efe2c2', '#3a2a17', 1.5);
    paintDisc(ctx, 0, 0, r * 0.95, '#9a352c', '#f0b7a4', 2);
    paintPoly(ctx, [[r * 0.6, 0], [0, -r * 0.55], [-r * 0.65, 0], [0, r * 0.55]], '#5a1c17', '#2a0d0a', 1.5);
    for (const side of [-1, 1]) paintDisc(ctx, r * 0.55, side * r * 0.3, 2.5, '#ffe08a');
  }
  ctx.restore();
  if (enemy.isFrozen) drawFrost(ctx, x, y, r);
  if (shielded) drawShield(ctx, enemy);

  const stuck = shielded && enemy.isFrozen ? ' · khiên kẹt' : '';
  const status = enemy.isFrozen ? ' · BĂNG' : ` · ${enemy.hp}/${enemy.maxHp}`;
  paintLabel(ctx, getEnemyName(enemy) + status + stuck, x, y + r + 29, enemy.isFrozen ? '#bfecff' : '#f6ead2');
}

// An ice shell over a frozen body.
function drawFrost(ctx, x, y, r) {
  const shell = Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * Math.PI / 3) * r, y + Math.sin(i * Math.PI / 3) * r]);
  paintPoly(ctx, shell, 'rgba(178, 228, 244, 0.45)', '#eefbff', 2.5);
  paintElement(ctx, 'ice', x, y - r * 0.15, r * 0.45, Math.PI / 6, '#ffffff');
}

// Người Gác Đền: a horned stone octagon, larger than the guards, with one eye on the player.
// Beaten, it sinks into a low heap with its head bowed.
function drawBoss(ctx, boss) {
  const { x, y, radius: r } = boss;
  const facing = boss.facing || { x: 0, y: 1 };
  const shape = (points, fill, stroke) => paintPoly(ctx, points.map(([px, py]) => [x + px, y + py]), fill, stroke, 3);
  ctx.save();
  ctx.lineJoin = 'round';

  if (boss.isDefeated) {
    shape([[-r - 6, r], [-r * 0.7, -r * 0.1], [r * 0.7, -r * 0.1], [r + 6, r]], '#6c6252', '#c8b894');
    // The bowed head, horns to the floor.
    shape([[-10, -r * 0.1], [-7, -r * 0.6], [7, -r * 0.6], [10, -r * 0.1], [0, r * 0.45]], '#857a66', '#d8c8a0');
    for (const side of [-1, 1]) shape([[side * 7, -r * 0.55], [side * r * 0.95, r * 0.75], [side * 12, -r * 0.1]], '#d8c8a0', '#4a4030');
    ctx.restore();
    paintLabel(ctx, `${getEnemyName(boss)} · quỳ`, x, y + r + 21, '#ffdf7a');
    return;
  }

  paintDisc(ctx, x + 3, y + 5, r, 'rgba(6, 4, 2, 0.45)');
  const body = boss.isFrozen ? '#8ccfe4' : boss.stunTimer > 0 ? '#8f7c55' : '#5e4a43';
  const edge = boss.isFrozen ? '#eefbff' : '#e7b04a';
  for (const side of [-1, 1]) shape([[side * r * 0.85, -r * 0.4], [side * r * 1.15, -r * 1.35], [side * r * 0.3, -r * 0.85]], '#e9dcbc', '#4a3820');
  const octagon = k => Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 8 + i * Math.PI / 4;
    return [Math.cos(a) * r * k, Math.sin(a) * r * k];
  });
  shape(octagon(1), body, edge);
  shape(octagon(0.68), boss.isFrozen ? '#b9e6f2' : '#3d2f2b', 'rgba(20, 12, 8, 0.6)');
  paintLines(ctx, octagon(1).map(([px, py]) => [x + px * 0.72, y + py * 0.72, x + px * 0.94, y + py * 0.94]), '#c79a48', 1.5);
  const eyeX = x + facing.x * r * 0.42, eyeY = y + facing.y * r * 0.42;
  paintGlow(ctx, eyeX, eyeY, 15, '255, 223, 122', 0.7);
  paintDisc(ctx, eyeX, eyeY, 5.5, '#ffe68f', '#4a2f08', 1.5);
  if (boss.stunTimer > 0) {
    for (const dx of [-16, 0, 16]) paintPoly(ctx, [[x + dx, y - r - 14], [x + dx + 3, y - r - 9], [x + dx, y - r - 4], [x + dx - 3, y - r - 9]], '#fff2b0');
  }
  ctx.restore();
  drawShield(ctx, boss);

  const status = boss.isFrozen ? ' · BĂNG · khiên kẹt' : boss.stunTimer > 0 ? ' · choáng' : '';
  paintLabel(ctx, getEnemyName(boss) + status, x, y + r + 29, boss.isFrozen ? '#bfecff' : '#f6ead2');
  let below = y + r + 47;
  if (boss.lastWound) {
    paintLabel(ctx, `đã quen: ${BOSS_METHODS[boss.lastWound].tag}`, x, below, '#ffb46a');
    below += 18;
  }
  if (boss.immuneTimer > 0) paintLabel(ctx, `miễn băng ${Math.ceil(boss.immuneTimer)}s`, x, below, '#bfecff');
}

// Its hearts and phase, in the strip above the hall.
function drawBossStatus(ctx, boss) {
  const phase = boss.isDefeated ? 'đã quỳ xuống' : `Giai đoạn ${boss.maxHp - boss.hp + 1}/${boss.maxHp}`;
  const name = getEnemyName(boss).toUpperCase();
  // The method it now refuses, so that the next hit can be planned.
  const known = !boss.isDefeated && boss.lastWound ? `đã quen: ${BOSS_METHODS[boss.lastWound].tag}` : '';
  ctx.save();
  ctx.font = `700 19px ${SERIF_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffdf7a';
  const hearts = boss.maxHp * 26;
  const knownWidth = known ? ctx.measureText(known).width + 36 : 0;
  let x = (CONFIG.CANVAS_WIDTH - ctx.measureText(name).width - ctx.measureText(phase).width - hearts - 48 - knownWidth) / 2;
  ctx.fillText(name, x, 23);
  x += ctx.measureText(name).width + 24;
  for (let i = 0; i < boss.maxHp; i++) drawBossHeart(ctx, x + 11 + i * 26, 22, i < boss.hp);
  ctx.fillStyle = '#ffdf7a';
  ctx.fillText(phase, x + hearts + 24, 23);
  if (known) {
    ctx.fillStyle = '#ffb46a';
    ctx.fillText(known, x + hearts + 60 + ctx.measureText(phase).width, 23);
  }
  ctx.restore();
}

function drawBossHeart(ctx, x, y, full) {
  ctx.beginPath();
  ctx.moveTo(x, y + 9);
  ctx.bezierCurveTo(x - 17, y - 2, x - 7, y - 15, x, y - 5);
  ctx.bezierCurveTo(x + 7, y - 15, x + 17, y - 2, x, y + 9);
  ctx.fillStyle = full ? '#e8564a' : '#1a1410';
  ctx.fill();
  ctx.strokeStyle = full ? '#ffb0a0' : '#8f7a62';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// The arc the shield covers. Frozen, it turns to dashed ice pinned at both ends.
function drawShield(ctx, enemy) {
  const facing = enemy.facing || { x: 0, y: 1 };
  const mid = Math.atan2(facing.y, facing.x);
  // Far enough out to stand clear of the body.
  const radius = enemy.radius + 11;
  const ends = [mid - CONFIG.SHIELD_HALF_ANGLE, mid + CONFIG.SHIELD_HALF_ANGLE];
  const arc = (color, width, at = radius) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, at, ...ends);
    ctx.stroke();
  };
  ctx.save();
  if (enemy.isFrozen) ctx.setLineDash([6, 4]);
  arc('#14100b', 10);
  arc(enemy.isFrozen ? '#d9f5ff' : '#e9dfc0', 6);
  ctx.setLineDash([]);
  if (enemy.isFrozen) {
    paintLines(ctx, ends.map(a => [enemy.x + Math.cos(a) * (radius - 6), enemy.y + Math.sin(a) * (radius - 6),
      enemy.x + Math.cos(a) * (radius + 8), enemy.y + Math.sin(a) * (radius + 8)]), '#eefbff', 3);
  } else {
    for (const a of [ends[0], mid, ends[1]]) paintDisc(ctx, enemy.x + Math.cos(a) * radius, enemy.y + Math.sin(a) * radius, 3, '#7a5a2c');
  }
  ctx.restore();
}

// ---------------------------------------------------------------- spells

// The floor ring of a waiting spell: it empties as the time runs out, with the seconds left,
// in the element's colour, and an arrow along the aim.
function drawPendingSpell(ctx, spell) {
  const { ox, oy, dirX, dirY, left } = spell;
  const { base, glow, pale } = ELEMENT_COLORS[spell.effect];
  const radius = 24;
  const from = -Math.PI / 2;
  const sweep = TAU * Math.max(0, left / CONFIG.DELAY_TIME);
  const ring = (color, width, to) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(ox, oy, radius, from, to);
    ctx.stroke();
  };
  ctx.save();
  // A wave fills a circle from here: shown faintly while it waits, so that its reach can be judged
  // before walking away from it.
  if (spell.form === 'area') {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = base;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(ox, oy, CONFIG.AREA_RADIUS, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  ring('rgba(10, 7, 4, 0.75)', 9, from + TAU);
  ring(base, 5, from + sweep);
  ring(pale, 1.5, from + sweep);

  const tipX = ox + dirX * (radius + 32), tipY = oy + dirY * (radius + 32);
  paintLines(ctx, [[ox + dirX * (radius + 5), oy + dirY * (radius + 5), tipX, tipY]], glow, 3);
  paintPoly(ctx, [[tipX + dirX * 10, tipY + dirY * 10], [tipX - dirY * 7, tipY + dirX * 7], [tipX + dirY * 7, tipY - dirX * 7]], glow);
  ctx.restore();
  paintElement(ctx, spell.effect, ox - 19, oy - radius - 16, 8, spell.effect === 'fire' ? -Math.PI / 2 : 0, glow);
  paintLabel(ctx, `${left.toFixed(1)}s`, ox + 8, oy - radius - 10, pale);
}

// An arrow-like shot with the element's own shape; a flash where it leaves.
function drawProjectile(ctx, shot, time) {
  const { x, y, radius: r, dirX, dirY, effect } = shot;
  const { base, glow, pale } = ELEMENT_COLORS[effect];
  const angle = Math.atan2(dirY, dirX);
  ctx.save();
  if (shot.traveled < 36) {
    ctx.globalAlpha = 1 - shot.traveled / 36;
    paintDisc(ctx, shot.fromX, shot.fromY, 12 + shot.traveled / 2, null, pale, 3);
    ctx.globalAlpha = 1;
  }
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (effect === 'fire') {
    paintPoly(ctx, [[0, -r], [-r * 2.2, -r * 0.7], [-r * 1.6, -r * 0.1], [-r * 3.4, r * 0.1], [-r * 1.5, r * 0.4], [-r * 2.3, r * 0.9], [0, r]], base);
    paintDisc(ctx, 0, 0, r, base);
    paintElement(ctx, 'fire', 0, 0, r * 0.65, Math.PI, pale);
  } else if (effect === 'ice') {
    paintLines(ctx, [[-r * 3, 0, -r, 0], [-r * 2.2, -r * 0.7, -r, -r * 0.5], [-r * 2.2, r * 0.7, -r, r * 0.5]], glow, 2);
    paintPoly(ctx, [[r * 1.3, 0], [r * 0.3, -r], [-r, -r * 0.6], [-r, r * 0.6], [r * 0.3, r]], base, pale, 1.5);
    paintElement(ctx, 'ice', 0, 0, r * 0.85, time * 4, pale);
  } else {
    for (let i = 2; i >= 0; i--) {
      ctx.globalAlpha = 1 - i * 0.28;
      const at = -i * r * 1.1;
      paintLines(ctx, [[at - r * 0.3, -r, at + r, 0], [at + r, 0, at - r * 0.3, r]], base, 6);
      paintLines(ctx, [[at - r * 0.3, -r, at + r, 0], [at + r, 0, at - r * 0.3, r]], pale, 2);
    }
  }
  ctx.restore();
}

// A thick ray along the traced path, studded with the element's shape.
function drawBeam(ctx, beam) {
  const { base, glow, pale } = ELEMENT_COLORS[beam.effect];
  const points = getPathPoints(beam.path);
  ctx.save();
  ctx.globalAlpha = Math.min(1, beam.timer * 6);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const stroke = (color, width) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y));
    ctx.stroke();
  };
  stroke(base, beam.width);
  stroke(glow, beam.width / 2);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    for (let at = 26; at < length - 8; at += 34) {
      const x = a.x + (b.x - a.x) * at / length, y = a.y + (b.y - a.y) * at / length;
      // Flames lick out sideways, crystals and chevrons sit on the ray.
      if (beam.effect === 'fire') {
        const side = Math.round((at - 26) / 34) % 2 ? 1 : -1;
        paintElement(ctx, 'fire', x - Math.sin(angle) * side * 8, y + Math.cos(angle) * side * 8, 7, angle + side * 2.3, glow);
        paintDisc(ctx, x, y, 2.5, pale);
      } else {
        paintElement(ctx, beam.effect, x, y, beam.effect === 'ice' ? 11 : 8, angle, pale);
      }
    }
  }
  // Muzzle, then a bright dot at each bend.
  paintDisc(ctx, points[0].x, points[0].y, beam.width * 0.75, glow, pale, 2);
  for (const seg of beam.path.slice(1)) paintDisc(ctx, seg.ox, seg.oy, beam.width * 0.6, pale);
  ctx.restore();
}

// The ring is the exact reach; the shapes ride inside it and the fill stays faint.
function drawArea(ctx, area) {
  const { base, glow, pale } = ELEMENT_COLORS[area.effect];
  const { ox, oy, radius } = area;
  const fade = Math.min(1, area.timer * 5);
  ctx.save();
  ctx.globalAlpha = 0.12 * fade;
  paintDisc(ctx, ox, oy, radius, base);
  ctx.globalAlpha = fade;
  paintDisc(ctx, ox, oy, radius - 3, null, base, 6);
  paintDisc(ctx, ox, oy, radius - 1, null, pale, 1.5);
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    paintElement(ctx, area.effect, ox + Math.cos(a) * (radius - 18), oy + Math.sin(a) * (radius - 18), 9, a, glow);
  }
  ctx.restore();
}

// Where a shot ended: a burst when it struck something, a broken end when it ran out of range.
function drawMark(ctx, mark, now) {
  const { x, y, dirX, dirY, effect, spent } = mark;
  const { glow, pale } = ELEMENT_COLORS[effect];
  const age = (now - mark.start) / mark.life;
  ctx.save();
  ctx.globalAlpha = 1 - age * age;
  ctx.lineCap = 'round';
  if (spent) {
    // Three short dashes fanning out past a bar across the line: out of range.
    const nx = -dirY, ny = dirX;
    paintLines(ctx, [[x + nx * 11, y + ny * 11, x - nx * 11, y - ny * 11]], '#14100b', 7);
    paintLines(ctx, [[x + nx * 11, y + ny * 11, x - nx * 11, y - ny * 11]], pale, 3);
    paintLines(ctx, [-0.7, 0, 0.7].map(turn => {
      const cos = Math.cos(turn), sin = Math.sin(turn);
      const dx = dirX * cos - dirY * sin, dy = dirX * sin + dirY * cos;
      const near = 7 + age * 6;
      return [x + dx * near, y + dy * near, x + dx * (near + 7), y + dy * (near + 7)];
    }), glow, 3);
  } else {
    const rays = [];
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + 0.4;
      const near = 7 + age * 10, far = near + 8;
      rays.push([x + Math.cos(a) * near, y + Math.sin(a) * near, x + Math.cos(a) * far, y + Math.sin(a) * far]);
    }
    paintLines(ctx, rays, pale, 2.5);
    paintElement(ctx, effect, x, y, 8, -Math.PI / 2, glow);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- player and overlay

// The hooded smith: cloak and hood pointed behind, a face turned to the aim, a hammer at the side.
function drawPlayer(ctx, player) {
  const { x, y, radius: r, aimX, aimY } = player;
  const aim = Math.hypot(aimX - x, aimY - y);
  const angle = aim > 1e-3 ? Math.atan2(aimY - y, aimX - x) : 0;
  ctx.save();
  if (player.graceTimer > 0 && Math.floor(Date.now() / 100) % 2 === 0) ctx.globalAlpha = 0.5;
  paintDisc(ctx, x + 2, y + 4, r, 'rgba(6, 4, 2, 0.45)');
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (aim > 1e-3) paintLines(ctx, [[r, 0, 22, 0]], '#ffe09a', 3);
  // Shoulders under the cloak.
  paintDisc(ctx, 0, 0, r, '#27605d', '#f6d488', 2);
  // The hood: round at the brow, drawn out to a point behind.
  ctx.beginPath();
  ctx.moveTo(-r, 0);
  ctx.quadraticCurveTo(-r * 0.45, -r * 0.8, r * 0.15, -r * 0.74);
  ctx.bezierCurveTo(r * 1.05, -r * 0.66, r * 1.05, r * 0.66, r * 0.15, r * 0.74);
  ctx.quadraticCurveTo(-r * 0.45, r * 0.8, -r, 0);
  ctx.fillStyle = '#58ada0';
  ctx.fill();
  ctx.strokeStyle = '#123130';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  paintLines(ctx, [[-r * 0.85, 0, -r * 0.1, 0]], '#1f5450', 1.5);
  // The shadowed opening at the front, with two ember eyes.
  ctx.beginPath();
  ctx.ellipse(r * 0.5, 0, r * 0.32, r * 0.52, 0, 0, TAU);
  ctx.fillStyle = '#120d09';
  ctx.fill();
  for (const side of [-1, 1]) paintDisc(ctx, r * 0.58, side * r * 0.2, 1.7, '#ffd27a');
  paintLines(ctx, [[-r * 0.3, r * 0.86, r * 0.45, r * 0.86]], '#e0b070', 2.5);
  paintPoly(ctx, [[r * 0.36, r * 0.62], [r * 0.68, r * 0.62], [r * 0.68, r * 1.1], [r * 0.36, r * 1.1]], '#c9ced3', '#1a130c', 1);
  ctx.restore();
}

function drawReticle(ctx, { aimX: x, aimY: y }) {
  ctx.save();
  const ticks = [[x - 12, y, x - 5, y], [x + 5, y, x + 12, y], [x, y - 12, x, y - 5], [x, y + 5, x, y + 12]];
  paintLines(ctx, ticks, '#14100b', 4);
  paintLines(ctx, ticks, '#ffe6a8', 2);
  paintDisc(ctx, x, y, 2, '#ffe6a8');
  ctx.restore();
}

function drawFloatingText(ctx, { text, x, y, color }) {
  // Kept inside the canvas: the text is centred, and near an edge it would lose letters.
  ctx.font = `700 16px ${UI_FACE}`;
  const half = ctx.measureText(text).width / 2 + 4;
  const cx = Math.max(half, Math.min(x, CONFIG.CANVAS_WIDTH - half));
  paintLabel(ctx, text, cx, y, TEXT_COLORS[color] || color, 16);
}

// A short line on a dark plate, centred on (x, y) and kept on the canvas.
function drawPrompt(ctx, { x, y, text }) {
  ctx.save();
  ctx.font = `700 16px ${UI_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const half = ctx.measureText(text).width / 2 + 10;
  const cx = Math.max(half, Math.min(x, CONFIG.CANVAS_WIDTH - half));
  const cy = Math.max(13, y - 8);
  ctx.fillStyle = 'rgba(26, 19, 13, 0.95)';
  ctx.fillRect(cx - half, cy - 13, half * 2, 26);
  ctx.strokeStyle = '#a98452';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - half, cy - 13, half * 2, 26);
  ctx.fillStyle = '#ffd679';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

// The words, large, in the half of the screen away from the player.
function drawInscriptionBanner(ctx, state, text) {
  const line = `“${text}”`;
  ctx.save();
  ctx.globalAlpha = state.inscriptionFade;
  ctx.font = `italic 27px ${SERIF_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(line).width + 64;
  const x = CONFIG.CANVAS_WIDTH / 2;
  const y = state.inscriptionAtBottom ? CONFIG.CANVAS_HEIGHT - 103 : 103;
  ctx.fillStyle = 'rgba(31, 24, 18, 0.95)';
  ctx.fillRect(x - width / 2, y - 32, width, 64);
  ctx.strokeStyle = '#a98452';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - width / 2, y - 32, width, 64);
  ctx.strokeStyle = '#56432c';
  ctx.strokeRect(x - width / 2 + 5, y - 27, width - 10, 54);
  ctx.fillStyle = '#fff1cf';
  ctx.fillText(line, x, y);
  ctx.restore();
}
