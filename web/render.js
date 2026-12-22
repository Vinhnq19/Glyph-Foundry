"use strict";
// render.js

function renderGame(ctx, state) {
  ctx.clearRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
  const room = state.rooms[state.currentRoomIndex];

  // Floor tiles
  ctx.fillStyle = '#14171d';
  ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

  ctx.strokeStyle = '#1d222b';
  ctx.lineWidth = 1;
  const tileSize = 40;
  for (let x = 40; x < 1240; x += tileSize) {
    for (let y = 40; y < 680; y += tileSize) {
      ctx.strokeRect(x, y, tileSize, tileSize);
    }
  }

  // Plates
  for (const plate of room.plates) {
    ctx.fillStyle = plate.isPressed ? '#52432a' : '#2d271e';
    ctx.strokeStyle = plate.isPressed ? '#ffb347' : '#735933';
    ctx.lineWidth = 3;
    ctx.fillRect(plate.x, plate.y, plate.width, plate.height);
    ctx.strokeRect(plate.x, plate.y, plate.width, plate.height);

    ctx.fillStyle = plate.isPressed ? '#ffd27f' : '#8c6e3d';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ĐĨA', plate.x + plate.width / 2, plate.y + plate.height / 2 + 4);
  }

  // Spikes
  for (const sp of room.spikes) {
    ctx.fillStyle = '#3a1f1f';
    ctx.fillRect(sp.x, sp.y, sp.width, sp.height);
    ctx.strokeStyle = '#c44141';
    ctx.lineWidth = 2;
    ctx.strokeRect(sp.x, sp.y, sp.width, sp.height);
    const teeth = 4;
    const tWidth = sp.width / teeth;
    ctx.fillStyle = '#ff4d4d';
    for (let i = 0; i < teeth; i++) {
      ctx.beginPath();
      ctx.moveTo(sp.x + i * tWidth, sp.y + sp.height);
      ctx.lineTo(sp.x + (i + 0.5) * tWidth, sp.y);
      ctx.lineTo(sp.x + (i + 1) * tWidth, sp.y + sp.height);
      ctx.fill();
    }
  }

  // Water tiles
  for (const wt of room.waters) {
    if (wt.isFrozen) {
      ctx.fillStyle = '#6adcfc';
      ctx.fillRect(wt.x, wt.y, wt.width, wt.height);
      ctx.strokeStyle = '#d6f7ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(wt.x, wt.y, wt.width, wt.height);
      ctx.beginPath();
      ctx.moveTo(wt.x + 8, wt.y + 8);
      ctx.lineTo(wt.x + wt.width - 8, wt.y + wt.height - 8);
      ctx.moveTo(wt.x + wt.width - 8, wt.y + 8);
      ctx.lineTo(wt.x + 8, wt.y + wt.height - 8);
      ctx.stroke();
      ctx.fillStyle = '#6adcfc';
      ctx.fillRect(wt.x + 4, wt.y + wt.height / 2 - 8, wt.width - 8, 16);
      ctx.fillStyle = '#06293f';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BĂNG', wt.x + wt.width / 2, wt.y + wt.height / 2 + 4);
    } else {
      ctx.fillStyle = '#0f405c';
      ctx.fillRect(wt.x, wt.y, wt.width, wt.height);
      ctx.strokeStyle = '#1b6994';
      ctx.lineWidth = 1;
      ctx.strokeRect(wt.x, wt.y, wt.width, wt.height);
      ctx.fillStyle = '#2ab0f7';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('NƯỚC', wt.x + wt.width / 2, wt.y + wt.height / 2 + 4);
    }
  }

  // Exit portal
  if (room.exit && room.exit.isDoor) {
    drawDoor(ctx, room.exit);
  } else if (room.exit) {
    const ex = room.exit;
    ctx.fillStyle = '#1e382b';
    ctx.strokeStyle = '#44ffaa';
    ctx.lineWidth = 3;
    ctx.fillRect(ex.x, ex.y, ex.width, ex.height);
    ctx.strokeRect(ex.x, ex.y, ex.width, ex.height);
    ctx.fillStyle = '#88ffcc';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LỐI THOÁT', ex.x + ex.width / 2, ex.y + ex.height / 2 + 4);
  }

  // Walls
  for (const w of room.walls) {
    ctx.fillStyle = '#2a2832';
    ctx.fillRect(w.x, w.y, w.width, w.height);
    ctx.strokeStyle = '#5a5468';
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x, w.y, w.width, w.height);
  }

  // Gates
  for (const g of room.gates) {
    if (g.isOpen) {
      ctx.strokeStyle = '#3cd77a';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(g.x, g.y, g.width, g.height);
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = '#473f32';
      ctx.fillRect(g.x, g.y, g.width, g.height);
      ctx.strokeStyle = '#d49b42';
      ctx.lineWidth = 3;
      ctx.strokeRect(g.x, g.y, g.width, g.height);
      ctx.fillStyle = '#ffd685';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CỔNG', g.x + g.width / 2, g.y + g.height / 2 + 4);
    }
  }

  // Plate -> gate links
  ctx.save();
  ctx.setLineDash([8, 8]);
  for (const plate of room.plates) {
    const gate = room.gates.find(g => g.id === plate.linkedGateId);
    if (!gate) continue;
    ctx.strokeStyle = plate.isPressed ? '#ffd27f' : 'rgba(212, 155, 66, 0.4)';
    ctx.lineWidth = plate.isPressed ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(plate.x + plate.width / 2, plate.y + plate.height / 2);
    ctx.lineTo(gate.x + gate.width / 2, gate.y + gate.height / 2);
    ctx.stroke();
  }
  ctx.restore();

  // Wood barriers
  for (const w of room.woods) {
    if (!w.destroyed) {
      ctx.fillStyle = '#7a4e28';
      ctx.fillRect(w.x, w.y, w.width, w.height);
      ctx.strokeStyle = '#b87944';
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x, w.y, w.width, w.height);
      ctx.fillStyle = '#ffdfa8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GỖ', w.x + w.width / 2, w.y + w.height / 2 + 4);
    }
  }

  // Crates
  for (const c of room.crates) {
    ctx.fillStyle = '#9c6634';
    ctx.fillRect(c.x, c.y, c.width, c.height);
    ctx.strokeStyle = '#f0b06b';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x, c.y, c.width, c.height);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + c.width, c.y + c.height);
    ctx.moveTo(c.x + c.width, c.y);
    ctx.lineTo(c.x, c.y + c.height);
    ctx.stroke();
    ctx.fillStyle = '#fff0d4';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ĐÁ', c.x + c.width / 2, c.y + c.height / 2 + 4);
  }

  // The tablet goes under the mirror and its placement preview.
  if (room.inscription) drawInscriptionMark(ctx, room.inscription);

  if (room.rack) drawRack(ctx, state, room.rack);

  // Mirror: its pedestal, the mirror itself, and where F would put it
  const pedestal = room.mirrorPedestal;
  if (pedestal) {
    ctx.fillStyle = '#3b3846';
    ctx.fillRect(pedestal.x + 2, pedestal.y + 2, CELL_SIZE - 4, CELL_SIZE - 4);
  }
  const mirrorCell = getMirrorCell(state);
  if (mirrorCell) drawMirror(ctx, mirrorCell.x, mirrorCell.y, mirrorCell.facing);
  if (state.mirror.held) {
    const cell = getPlacementCell(state, state.player.aimX, state.player.aimY);
    ctx.save();
    ctx.globalAlpha = 0.45;
    if (cell.valid) drawMirror(ctx, cell.x, cell.y, state.mirror.facing);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = cell.valid ? '#ffd679' : '#ff4d4d';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(cell.x + 1, cell.y + 1, CELL_SIZE - 2, CELL_SIZE - 2);
    ctx.restore();
  }

  // A strange glyph lying on the floor
  const glyph = room.glyphPickup;
  if (glyph && !state.glyphs[glyph.id].owned) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(glyph.x, glyph.y, CONFIG.GLYPH_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = '#2a2140';
    ctx.shadowColor = '#c9a6ff';
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.strokeStyle = '#c9a6ff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f3eaff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(MODIFIERS[glyph.id].icon, glyph.x, glyph.y + 1);
    ctx.restore();
  }

  // Waiting spells
  for (const spell of state.pending) drawPendingSpell(ctx, spell);

  // Dummy
  if (room.dummy) {
    const d = room.dummy;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#c79c46';
    ctx.fill();
    ctx.strokeStyle = '#ffd885';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.radius / 2, 0, Math.PI * 2);
    ctx.fillStyle = '#a62424';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BÙ NHÌN', d.x, d.y + 32);
  }

  // Enemy
  if (room.enemy && room.enemy.kind === 'boss') {
    drawBoss(ctx, room.enemy);
  } else if (room.enemy && !room.enemy.isDead) {
    const e = room.enemy;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fillStyle = e.isFrozen ? '#58c7f3' : '#6b2020';
    ctx.fill();
    ctx.strokeStyle = e.isFrozen ? '#caf0ff' : '#ff4d4d';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Under the body text, so the arc never covers it.
    if (hasShield(e)) drawShield(ctx, e);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.isFrozen ? '❄ BĂNG' : `${e.hp}/${e.maxHp}`, e.x, e.y + 4);

    const shielded = hasShield(e);
    // Frozen, the shield is stuck: the label says so along with the dashes.
    const stuck = shielded && e.isFrozen ? ' · khiên kẹt' : '';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(getEnemyName(e) + stuck, e.x, e.y + e.radius + 24);
  }

  // Active Beams
  for (const b of state.activeBeams) {
    const color = EFFECTS[b.effect]?.color || '#ffffff';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = b.width;
    ctx.lineCap = 'round';
    ctx.globalAlpha = Math.min(1.0, b.timer * 6);
    const [start, ...corners] = getPathPoints(b.path);
    const turns = b.path.slice(1);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    for (const corner of corners) ctx.lineTo(corner.x, corner.y);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = b.width / 3;
    ctx.stroke();
    // A bright dot at each bend
    for (const seg of turns) {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(seg.ox, seg.oy, b.width * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Active Areas
  for (const a of state.activeAreas) {
    const color = EFFECTS[a.effect]?.color || '#ffffff';
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.globalAlpha = Math.min(0.9, a.timer * 4);
    ctx.beginPath();
    ctx.arc(a.ox, a.oy, a.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.globalAlpha = Math.min(0.2, a.timer);
    ctx.fill();
    ctx.restore();
  }

  // Projectiles
  for (const p of state.projectiles) {
    const color = EFFECTS[p.effect]?.color || '#ffffff';
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  const prompt = getMirrorPrompt(state);
  if (prompt) drawPrompt(ctx, prompt);

  // Player
  ctx.save();
  if (state.player.graceTimer > 0 && Math.floor(Date.now() / 100) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }
  ctx.beginPath();
  ctx.arc(state.player.x, state.player.y, state.player.radius, 0, Math.PI * 2);
  ctx.fillStyle = '#3f5984';
  ctx.fill();
  ctx.strokeStyle = '#d6b36a';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const pAimDist = Math.hypot(state.player.aimX - state.player.x, state.player.aimY - state.player.y);
  if (pAimDist > 1e-3) {
    const adx = (state.player.aimX - state.player.x) / pAimDist;
    const ady = (state.player.aimY - state.player.y) / pAimDist;
    ctx.beginPath();
    ctx.moveTo(state.player.x, state.player.y);
    ctx.lineTo(state.player.x + adx * 22, state.player.y + ady * 22);
    ctx.strokeStyle = '#f0c66d';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  // Aim pointer reticle
  ctx.strokeStyle = '#f5df98';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(state.player.aimX, state.player.aimY, 7, 0, Math.PI * 2);
  ctx.stroke();

  // Floating combat text
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  for (const ft of state.floatingTexts) {
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }

  if (room.enemy && room.enemy.kind === 'boss') drawBossStatus(ctx, room.enemy);
  if (room.inscription && state.inscriptionFade > 0) drawInscriptionBanner(ctx, state, room.inscription.text);
}

// Người Gác Đền: a horned stone octagon, larger than the guards, with one eye on the player.
// Beaten, it sinks into a low heap with its head bowed.
function drawBoss(ctx, boss) {
  const { x, y, radius: r } = boss;
  const facing = boss.facing || { x: 0, y: 1 };
  const shape = points => {
    ctx.beginPath();
    points.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](x + px, y + py));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  ctx.save();
  ctx.lineWidth = 3;
  ctx.textAlign = 'center';
  ctx.font = 'bold 11px sans-serif';

  if (boss.isDefeated) {
    ctx.fillStyle = '#5b5346';
    ctx.strokeStyle = '#b8a98a';
    shape([[-r - 6, r], [-r * 0.7, -r * 0.1], [r * 0.7, -r * 0.1], [r + 6, r]]);
    // The bowed head, horns to the floor.
    shape([[-10, -r * 0.1], [-7, -r * 0.6], [7, -r * 0.6], [10, -r * 0.1], [0, r * 0.45]]);
    ctx.fillStyle = '#ffdf7a';
    ctx.fillText(`${getEnemyName(boss)} · quỳ`, x, y + r + 18);
    ctx.restore();
    return;
  }

  ctx.fillStyle = boss.isFrozen ? '#58c7f3' : boss.stunTimer > 0 ? '#8a7a55' : '#4a2a63';
  ctx.strokeStyle = boss.isFrozen ? '#caf0ff' : '#e0a83c';
  for (const side of [-1, 1]) shape([[side * r * 0.85, -r * 0.4], [side * r * 1.15, -r * 1.35], [side * r * 0.3, -r * 0.85]]);
  shape(Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 8 + i * Math.PI / 4;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }));
  ctx.fillStyle = '#ffdf7a';
  ctx.beginPath();
  ctx.arc(x + facing.x * r * 0.5, y + facing.y * r * 0.5, 5, 0, Math.PI * 2);
  ctx.fill();
  drawShield(ctx, boss);

  ctx.fillStyle = '#ffffff';
  const state = boss.isFrozen ? ' · ❄ khiên kẹt' : boss.stunTimer > 0 ? ' · ✶ choáng' : '';
  ctx.fillText(getEnemyName(boss) + state, x, y + r + 26);
  if (boss.immuneTimer > 0) {
    ctx.fillStyle = '#9fe6ff';
    ctx.fillText(`miễn băng ${Math.ceil(boss.immuneTimer)}s`, x, y + r + 40);
  }
  ctx.restore();
}

// Its hearts and phase, in the strip above the hall.
function drawBossStatus(ctx, boss) {
  const hearts = '♥'.repeat(Math.max(0, boss.hp)) + '♡'.repeat(boss.maxHp - Math.max(0, boss.hp));
  const phase = boss.isDefeated ? 'đã quỳ xuống' : `Giai đoạn ${boss.maxHp - boss.hp + 1}/${boss.maxHp}`;
  ctx.save();
  ctx.fillStyle = '#ffdf7a';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${getEnemyName(boss).toUpperCase()}   ${hearts}   ${phase}`, CONFIG.CANVAS_WIDTH / 2, 28);
  ctx.restore();
}

// The door out of Khu 1, half open, with light behind it.
function drawDoor(ctx, { x, y, width, height }) {
  ctx.save();
  const glow = ctx.createRadialGradient(x + width / 2, y + height / 2, 10, x + width / 2, y + height / 2, 170);
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.55)');
  glow.addColorStop(1, 'rgba(255, 236, 170, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 170, y - 60, 340, height + 120);
  // The lit opening, then the two leaves: one shut, one swung inwards.
  ctx.fillStyle = '#fff1c2';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = '#5a4526';
  ctx.strokeStyle = '#d49b42';
  ctx.lineWidth = 3;
  ctx.fillRect(x, y, width, height / 2);
  ctx.strokeRect(x, y, width, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + width, y + height);
  ctx.lineTo(x + 8, y + height - 16);
  ctx.lineTo(x + 8, y + height - 34);
  ctx.lineTo(x + width, y + height - 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeRect(x, y, width, height);
  ctx.restore();
}

// The arc the shield covers. Frozen, it turns to dashed ice pinned at both ends.
function drawShield(ctx, enemy) {
  const facing = enemy.facing || { x: 0, y: 1 };
  const mid = Math.atan2(facing.y, facing.x);
  // Far enough out to clear the text on the body.
  const radius = enemy.radius + 11;
  const ends = [mid - CONFIG.SHIELD_HALF_ANGLE, mid + CONFIG.SHIELD_HALF_ANGLE];
  ctx.save();
  ctx.strokeStyle = enemy.isFrozen ? '#eafaff' : '#e8e0c8';
  ctx.lineWidth = 6;
  if (enemy.isFrozen) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(enemy.x, enemy.y, radius, ...ends);
  ctx.stroke();
  if (enemy.isFrozen) {
    ctx.setLineDash([]);
    ctx.lineWidth = 3;
    for (const angle of ends) {
      ctx.beginPath();
      ctx.moveTo(enemy.x + Math.cos(angle) * (radius - 6), enemy.y + Math.sin(angle) * (radius - 6));
      ctx.lineTo(enemy.x + Math.cos(angle) * (radius + 8), enemy.y + Math.sin(angle) * (radius + 8));
      ctx.stroke();
    }
  }
  ctx.restore();
}

// The rack that keeps the mirror at the entrance of a room, with its name over it.
function drawRack(ctx, state, { x, y }) {
  if (state.mirror.owned) drawMirror(ctx, x, y, state.mirror.facing);
  ctx.save();
  ctx.strokeStyle = '#d9c48f';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, CELL_SIZE, CELL_SIZE);
  ctx.fillStyle = '#fff1cf';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GIÁ GƯƠNG', x + CELL_SIZE / 2, y - 6);
  ctx.restore();
}

// A short line on a dark plate, centred on (x, y) and kept on the canvas.
function drawPrompt(ctx, { x, y, text }) {
  ctx.save();
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const half = ctx.measureText(text).width / 2 + 6;
  const cx = Math.max(half, Math.min(x, CONFIG.CANVAS_WIDTH - half));
  const cy = Math.max(10, y - 6);
  ctx.fillStyle = 'rgba(20, 17, 12, 0.92)';
  ctx.fillRect(cx - half, cy - 10, half * 2, 20);
  ctx.fillStyle = '#ffd679';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

// The carved stone tablet on the wall.
function drawInscriptionMark(ctx, { x, y }) {
  ctx.save();
  ctx.fillStyle = '#4a4335';
  ctx.fillRect(x - 14, y - 14, 28, 28);
  ctx.strokeStyle = '#d9c48f';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 14, y - 14, 28, 28);
  ctx.beginPath();
  for (const [dy, half] of [[-6, 8], [0, 6], [6, 8]]) {
    ctx.moveTo(x - half, y + dy);
    ctx.lineTo(x + half, y + dy);
  }
  ctx.stroke();
  ctx.restore();
}

// The words, large, in the half of the screen away from the player.
function drawInscriptionBanner(ctx, state, text) {
  const line = `“${text}”`;
  ctx.save();
  ctx.globalAlpha = state.inscriptionFade;
  ctx.font = 'italic 26px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(line).width + 48;
  const x = CONFIG.CANVAS_WIDTH / 2;
  const y = state.inscriptionAtBottom ? CONFIG.CANVAS_HEIGHT - 103 : 103;
  ctx.fillStyle = 'rgba(20, 17, 12, 0.92)';
  ctx.fillRect(x - width / 2, y - 30, width, 60);
  ctx.strokeStyle = '#d9c48f';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - width / 2, y - 30, width, 60);
  ctx.fillStyle = '#fff1cf';
  ctx.fillText(line, x, y);
  ctx.restore();
}

// The floor ring of a waiting spell: it empties as the time runs out, with the seconds left,
// in the element's colour, and an arrow along the aim.
function drawPendingSpell(ctx, spell) {
  const { ox, oy, dirX, dirY, left } = spell;
  const color = EFFECTS[spell.effect].color;
  const radius = 24;
  const from = -Math.PI / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(ox, oy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(ox, oy, radius, from, from + Math.PI * 2 * Math.max(0, left / CONFIG.DELAY_TIME));
  ctx.stroke();

  const tipX = ox + dirX * (radius + 32);
  const tipY = oy + dirY * (radius + 32);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + dirX * radius, oy + dirY * radius);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(tipX + dirX * 10, tipY + dirY * 10);
  ctx.lineTo(tipX - dirY * 7, tipY + dirX * 7);
  ctx.lineTo(tipX + dirY * 7, tipY - dirX * 7);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${EFFECTS[spell.effect].icon} ${left.toFixed(1)}`, ox, oy - radius - 8);
  ctx.restore();
}

// A bronze tile with one thick diagonal: '/' or '\\'.
function drawMirror(ctx, x, y, facing) {
  ctx.fillStyle = '#8a5f2a';
  ctx.fillRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4);
  ctx.strokeStyle = '#e0a957';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4);
  const rising = facing === '/';
  ctx.strokeStyle = '#fff6dd';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + 7, y + (rising ? CELL_SIZE - 7 : 7));
  ctx.lineTo(x + CELL_SIZE - 7, y + (rising ? 7 : CELL_SIZE - 7));
  ctx.stroke();
}
