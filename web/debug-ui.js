"use strict";
// debug-ui.js: the debug panel ([`]) and the overlay, a canvas of its own over the game's. A release build leaves this file out.

const debugControl = { speed: 1, paused: false, step: false };
const DEBUG_DRAW_SAMPLES = 600;
const debugDrawTimes = [];
let debugDrawFrames = 0;
let debugOverlayOn = false;

const debugPanel = document.createElement('aside');
debugPanel.id = 'debug-panel';
debugPanel.hidden = true;
debugPanel.setAttribute('aria-label', 'Bảng gỡ lỗi');

{
  const style = document.createElement('style');
  style.textContent = `
#debug-panel { position: fixed; top: calc(var(--header-h) + var(--s2)); right: var(--s2); z-index: 200;
  width: 300px; max-height: calc(100vh - var(--header-h) - var(--s4)); overflow-y: auto;
  display: flex; flex-direction: column; gap: var(--s2); padding: var(--s3); font-size: 13px;
  background: linear-gradient(var(--surface-2), var(--surface-1)); border: 2px solid var(--bronze);
  border-radius: var(--r2); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.7); }
#debug-panel > * { flex-shrink: 0; }
#debug-panel strong { font-family: var(--serif); font-size: 15px; letter-spacing: 1px; color: var(--gold); }
#debug-panel label { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); }
#debug-panel .debug-checks { display: grid; grid-template-columns: 1fr 1fr; gap: var(--s2); }
#debug-panel .debug-checks label { justify-content: flex-start; }
#debug-panel select, #debug-panel button, #debug-panel textarea { color: var(--text); background: var(--bg);
  border: 1px solid var(--line); border-radius: var(--r1); padding: var(--s1) var(--s2); font-size: 12px; }
#debug-panel select { width: 210px; }
#debug-panel button { cursor: pointer; border-color: var(--bronze); }
#debug-panel textarea { height: 90px; resize: vertical; user-select: text; }
#debug-status { color: var(--text-dim); }
#debug-panel .debug-logs-title { font-size: 11px; font-weight: 700; color: var(--bronze); letter-spacing: 0.4px; }
#debug-logs { list-style: none; font-size: 11px; line-height: 1.4; max-height: 180px; overflow-y: auto;
  padding: var(--s1) var(--s2); background: var(--bg); border: 1px solid var(--line); border-radius: var(--r1); }
#debug-logs li + li { color: var(--text-dim); margin-top: 2px; }
#debug-logs .log-time { color: #a8906c; font-variant-numeric: tabular-nums; }
#debug-skip { position: absolute; right: var(--s2); bottom: var(--s2); z-index: 5; }
#debug-overlay-canvas { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); pointer-events: none;
  width: min(100cqw, calc(100cqh * 16 / 9)); aspect-ratio: 16 / 9; }`;
  document.head.append(style);

  const picker = (id, label) => `<label>${label}<select id="${id}"></select></label>`;
  const check = (id, label) => `<label><input type="checkbox" id="${id}">${label}</label>`;
  debugPanel.innerHTML = `
    <strong>GỠ LỖI [\`]</strong>
    ${picker('debug-room', 'Đoạn')}
    <div class="debug-checks">
      ${check('debug-mirror', 'Có gương')}
      ${check('debug-delay', `Có chữ ${MODIFIERS.delay.nameVi}`)}
      ${check('debug-invulnerable', 'Bất tử')}
      ${check('debug-no-cooldown', 'Không hồi chiêu')}
      ${check('debug-overlay', 'Lớp phủ')}
      ${check('debug-paused', 'Tạm dừng')}
    </div>
    ${picker('debug-slot-1', 'Ô 1')}
    ${picker('debug-slot-2', 'Ô 2')}
    ${picker('debug-slot-3', 'Ô 3')}
    ${picker('debug-speed', 'Tốc độ')}
    <button type="button" id="debug-step">Tiến 1 khung hình</button>
    <button type="button" id="debug-copy">Chép trạng thái (JSON)</button>
    <textarea id="debug-json" readonly hidden aria-label="Trạng thái dạng JSON"></textarea>
    <div id="debug-status" aria-live="polite"></div>
    <div id="debug-draw-time"></div>
    <div class="debug-logs-title">NHẬT KÝ TÁC ĐỘNG</div>
    <ul id="debug-logs"></ul>`;
  document.body.append(debugPanel);
}

// Laid exactly over the game canvas, and sized like it (see #game-canvas).
const debugCanvas = document.createElement('canvas');
debugCanvas.id = 'debug-overlay-canvas';
debugCanvas.width = CONFIG.CANVAS_WIDTH;
debugCanvas.height = CONFIG.CANVAS_HEIGHT;
debugCanvas.hidden = true;
document.getElementById('canvas-wrapper').append(debugCanvas);

// Goes to the next room with the gear it needs, so a tester need not replay the earlier ones.
const debugSkipButton = document.createElement('button');
debugSkipButton.type = 'button';
debugSkipButton.id = 'debug-skip';
debugSkipButton.className = 'action-btn';
debugSkipButton.textContent = 'QUA MÀN ▶ [P]';
document.getElementById('canvas-wrapper').append(debugSkipButton);

function debugGoToRoom(number) {
  if (!debugJumpToRoom(gameState, number)) return;
  victoryModal.classList.add('hidden');
  logBox.hidden = true;
  logStatus.textContent = '';
}

function debugSkipRoom() {
  if (gameState.isCraftingOpen || gameState.isNotebookOpen || gameState.isMenuOpen) return;
  const { targetRoom } = gameState.rooms[gameState.currentRoomIndex].exit;
  if (targetRoom !== null) debugGoToRoom(targetRoom + 1);
}

debugSkipButton.addEventListener('click', () => {
  debugSkipButton.blur();
  debugSkipRoom();
});

const debugEl = id => document.getElementById(`debug-${id}`);
const debugSlotPickers = [1, 2, 3].map(n => debugEl(`slot-${n}`));

{
  debugEl('room').append(...gameState.rooms.map((room, i) => new Option(room.label ? `${room.label}: ${room.titleVi}` : room.titleVi, i + 1)));
  const spells = [new Option('Trống', '')];
  for (const form of Object.values(FORMS)) {
    for (const effect of Object.values(EFFECTS)) {
      const name = `${form.nameVi} + ${effect.nameVi}`;
      spells.push(new Option(name, `${form.id}-${effect.id}`),
        new Option(`${name} + ${MODIFIERS.delay.nameVi}`, `${form.id}-${effect.id}-delay`));
    }
  }
  for (const picker of debugSlotPickers) picker.append(...spells.map(o => o.cloneNode(true)));
  debugEl('speed').append(...[0.25, 0.5, 1, 2, 4].map(speed => new Option(`×${speed}`, speed)));
}

// Shows what the game holds now: rooms and gear also change by playing.
function syncDebugPanel() {
  debugEl('room').value = gameState.currentRoomIndex + 1;
  debugEl('mirror').checked = gameState.mirror.owned;
  debugEl('delay').checked = gameState.glyphs.delay.owned;
  debugEl('invulnerable').checked = isInvulnerable(gameState);
  debugEl('no-cooldown').checked = Boolean(gameState.debug && gameState.debug.noCooldown);
  debugEl('overlay').checked = debugOverlayOn;
  debugEl('paused').checked = debugControl.paused;
  debugEl('speed').value = debugControl.speed;
  debugSlotPickers.forEach((picker, i) => {
    const s = gameState.spellSlots[i];
    picker.value = s ? [s.form, s.effect, s.modifier].filter(Boolean).join('-') : '';
  });
  const stats = debugDrawStats(debugDrawTimes);
  debugEl('draw-time').textContent = stats
    ? `Vẽ (${debugDrawTimes.length} khung): TB ${stats.mean.toFixed(2)} ms, p95 ${stats.p95.toFixed(2)} ms`
    : '';
  debugEl('logs').replaceChildren(...gameState.reactionLogs.slice(0, 12).map(log => {
    const li = document.createElement('li');
    const time = document.createElement('span');
    time.className = 'log-time';
    time.textContent = `[${log.time}] `;
    li.append(time, log.text);
    return li;
  }));
}

// Called by main.js once a frame with the time renderGame took.
function debugRecordDraw(ms) {
  debugDrawTimes.push(ms);
  if (debugDrawTimes.length > DEBUG_DRAW_SAMPLES) debugDrawTimes.shift();
  // A focused control is being used: leave it alone.
  if (++debugDrawFrames % 15 === 0 && !debugPanel.hidden && !debugPanel.contains(document.activeElement)) syncDebugPanel();
}

function toggleDebugPanel() {
  debugPanel.hidden = !debugPanel.hidden;
  if (debugPanel.hidden) {
    if (debugPanel.contains(document.activeElement)) document.activeElement.blur();
  } else {
    syncDebugPanel();
  }
}

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP' && !e.target.matches('input, textarea, select')) debugSkipRoom();
  if (e.code !== 'Backquote') return;
  e.preventDefault();
  toggleDebugPanel();
});

// Keys typed into the panel stay in it. A dropdown closed without a choice keeps the focus, so any
// key but Tab drops that focus and changes nothing; the game has the keys again.
debugPanel.addEventListener('keydown', (e) => {
  if (e.code === 'Backquote') return;
  e.stopPropagation();
  if (e.target.tagName === 'SELECT' && e.code !== 'Tab') {
    e.preventDefault();
    e.target.blur();
  }
});

const debugHandlers = {
  room: el => debugGoToRoom(Number(el.value)),
  mirror: el => debugSetMirror(gameState, el.checked),
  delay: el => debugSetDelay(gameState, el.checked),
  invulnerable: el => { gameState.debug = { ...gameState.debug, invulnerable: el.checked }; },
  'no-cooldown': el => { gameState.debug = { ...gameState.debug, noCooldown: el.checked }; },
  overlay: el => { debugOverlayOn = el.checked; },
  paused: el => { debugControl.paused = el.checked; },
  speed: el => { debugControl.speed = Number(el.value); },
  'slot-1': () => debugFillSlots(gameState, debugSlotPickers.map(p => p.value)),
  'slot-2': () => debugHandlers['slot-1'](),
  'slot-3': () => debugHandlers['slot-1']()
};

// Every control gives the focus back once used, so the game keys work again.
debugPanel.addEventListener('change', (e) => {
  debugHandlers[e.target.id.replace('debug-', '')](e.target);
  e.target.blur();
  if (gameState.isCraftingOpen) updateCraftUI();
  syncDebugPanel();
});

debugEl('step').addEventListener('click', (e) => {
  debugControl.paused = debugControl.step = true;
  e.currentTarget.blur();
  syncDebugPanel();
});

debugEl('copy').addEventListener('click', (e) => {
  e.currentTarget.blur();
  const box = debugEl('json');
  box.value = JSON.stringify(getDebugSnapshot(gameState), null, 2);
  const showBox = () => {
    box.hidden = false;
    box.select();
    debugEl('status').textContent = 'Không chép tự động được. Hãy nhấn Ctrl+C để sao chép khung trên.';
  };
  if (!navigator.clipboard) return showBox();
  navigator.clipboard.writeText(box.value).then(() => {
    box.hidden = true;
    debugEl('status').textContent = 'Đã sao chép trạng thái.';
  }, showBox);
});

// Hitboxes, spell ranges and the timers the eye cannot see, drawn over the finished frame.
function drawDebugOverlay(state) {
  debugCanvas.hidden = !debugOverlayOn;
  if (!debugOverlayOn) return;
  const ctx = debugCanvas.getContext('2d');
  ctx.clearRect(0, 0, debugCanvas.width, debugCanvas.height);
  const room = state.rooms[state.currentRoomIndex];
  const p = state.player;

  const rect = (r, color, dashed = false) => {
    ctx.strokeStyle = color;
    ctx.setLineDash(dashed ? [4, 4] : []);
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.width - 1, r.height - 1);
  };
  const circle = (x, y, radius, color, dashed = false) => {
    ctx.strokeStyle = color;
    ctx.setLineDash(dashed ? [8, 6] : []);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  };
  const label = (text, x, y, color = '#f1e4cc') => {
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.setLineDash([]);
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.lineWidth = 1;
  };

  ctx.save();
  ctx.lineWidth = 1;
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const wall of room.walls) rect(wall, '#ff7a68');
  for (const gate of room.gates) rect(gate, '#ff7a68', gate.isOpen);
  for (const wood of room.woods) if (!wood.destroyed) rect(wood, '#fb9a52');
  for (const crate of room.crates) rect(crate, '#ffffff');
  for (const lamp of room.lamps) {
    rect(lamp, '#ffe066');
    if (lamp.flare > 0) label(`Đèn ${lamp.flare.toFixed(1)}s`, lamp.x + lamp.width / 2, lamp.y + lamp.height + 10, '#ffe066');
  }
  for (const water of room.waters) rect(water, '#7dd3fc', water.isFrozen);
  for (const plate of room.plates) rect(plate, '#f2c46b');
  for (const spike of room.spikes) rect(spike, '#ff3333', true);
  if (room.exit) rect(room.exit, '#7ee787');
  const mirror = getMirrorCell(state);
  if (mirror) rect(mirror, '#c4b5fd');
  if (room.dummy) circle(room.dummy.x, room.dummy.y, room.dummy.radius, '#ffffff');
  for (const shot of state.projectiles) circle(shot.x, shot.y, shot.radius, '#ffffff');
  circle(p.x, p.y, p.radius, '#7ee787');

  const ranges = [
    ['Vùng', CONFIG.AREA_RADIUS, '#fb9a52'],
    ['Tia', CONFIG.BEAM_RANGE, '#7dd3fc'],
    ['Đạn', CONFIG.PROJECTILE_RANGE, '#f2c46b']
  ];
  for (const [name, radius, color] of ranges) {
    circle(p.x, p.y, radius, color, true);
    label(`${name} ${radius}`, p.x, p.y < CONFIG.CANVAS_HEIGHT / 2 ? p.y + radius : p.y - radius, color);
  }

  for (const water of room.waters) {
    if (water.isFrozen && water.thawLeft !== undefined) {
      label(water.thawLeft.toFixed(1), water.x + water.width / 2, water.y + water.height / 2, '#7dd3fc');
    }
  }

  const e = room.enemy;
  if (e && !e.isDead) {
    rect(getEnemyBox(e), '#ff7a68', true);
    circle(e.x, e.y, e.radius, '#ff7a68');
    if (e.isFrozen) label(`Băng ${e.freezeTimer.toFixed(1)}s`, e.x, e.y + e.radius + 12, '#7dd3fc');
    const parts = [`${getEnemyName(e)}: máu ${e.hp}/${e.maxHp}`];
    if (e.stunTimer !== undefined) parts.push(`choáng ${e.stunTimer.toFixed(1)}s`);
    if (e.immuneTimer !== undefined) parts.push(`miễn băng ${e.immuneTimer.toFixed(1)}s`);
    if (e.lastWound !== undefined) parts.push(`đòn cuối ${e.lastWound || 'chưa có'}`);
    ctx.textAlign = 'left';
    label(parts.join(' · '), 48, 56);
  }
  ctx.restore();
}
