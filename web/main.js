"use strict";
// main.js

const canvas = document.getElementById('game-canvas');
// Set once PixiJS has started; see the end of this file.
let renderer = null;
// Until then, and for good without WebGL, nothing is drawn: keys and clicks must not play the game
// unseen. Registered first and on capture, so it stops the listeners of the page and of debug-ui.js.
// A key still held when the game starts is picked up by its auto-repeat.
for (const type of ['keydown', 'mousedown', 'click']) {
  window.addEventListener(type, e => { if (!renderer) e.stopImmediatePropagation(); }, true);
}

const gameState = createGameState(0);

// Input tracking
const keys = {
  KeyW: false, KeyS: false, KeyA: false, KeyD: false,
  ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false
};
let mouseScreenX = 640;
let mouseScreenY = 360;
let isMouseDown = false;

function getCanvasPointer(evt) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = CONFIG.CANVAS_WIDTH / rect.width;
  const scaleY = CONFIG.CANVAS_HEIGHT / rect.height;
  return {
    x: (evt.clientX - rect.left) * scaleX,
    y: (evt.clientY - rect.top) * scaleY
  };
}

// Icons come from the SVG sprite in index.html.
function iconMarkup(id, cls = '') {
  return `<svg class="icon ${cls}" aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`;
}
function chipMarkup(effect) {
  return `<span class="chip ${effect}">${iconMarkup(effect)}</span>`;
}

// syncDOM runs every frame: only touch the DOM when the markup really changes.
const shownMarkup = new WeakMap();
function setMarkup(el, html) {
  if (shownMarkup.get(el) === html) return;
  shownMarkup.set(el, html);
  el.innerHTML = html;
}

// Sound: short synth tones, no asset files.
const TONES = {
  // name: [start Hz, end Hz, seconds, wave]
  cast: [520, 760, 0.08, 'triangle'],
  creak: [180, 130, 0.18, 'sawtooth'],
  thaw: [500, 220, 0.2, 'sine'],
  sink: [240, 60, 0.35, 'sine'],
  burn: [220, 90, 0.18, 'sawtooth'],
  freeze: [1200, 1700, 0.14, 'sine'],
  push: [160, 80, 0.12, 'square'],
  hit: [300, 150, 0.1, 'square'],
  gate: [110, 220, 0.3, 'triangle'],
  lamp: [340, 520, 0.14, 'sine'],
  lampOut: [260, 90, 0.3, 'sine'],
  lampsLit: [520, 1560, 0.45, 'sine'],
  hurt: [200, 60, 0.2, 'sawtooth'],
  deny: [150, 110, 0.1, 'triangle'],
  block: [880, 830, 0.06, 'square'],
  windup: [330, 440, 0.12, 'triangle'],
  // The boss knows this one: a low falling buzz, unlike the clink of a shield or a wound.
  repeat: [240, 120, 0.35, 'sawtooth'],
  glyph: [600, 900, 0.2, 'triangle'],
  reflect: [900, 1350, 0.09, 'sine'],
  knock: [700, 250, 0.18, 'square'],
  reset: [400, 200, 0.25, 'sine'],
  win: [520, 1040, 0.5, 'triangle']
};
let audioCtx = null;
let isMuted = false;

function unlockAudio() {
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!audioCtx && AudioCtor) audioCtx = new AudioCtor();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  } catch (err) {
    audioCtx = null;
  }
}
window.addEventListener('pointerdown', unlockAudio, true);
window.addEventListener('keydown', unlockAudio, true);

function playTone(name) {
  const tone = TONES[name];
  if (!tone) return;
  const [from, to, duration, wave] = tone;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

function playEvents() {
  const names = new Set(gameState.events.splice(0));
  if (isMuted || !audioCtx || audioCtx.state !== 'running') return;
  try {
    names.forEach(playTone);
  } catch (err) {
    // Sound is optional.
  }
}

// Hints: nothing shows until the player presses H or the button.
const hintBtn = document.getElementById('btn-hint');
const hintPanel = document.getElementById('hint-panel');
let hintEntry = null; // the room the panel was last filled for

function closeHints() {
  hintPanel.hidden = true;
}

// Opens the hints already seen; when they are open, or none is seen yet, adds the next one.
function showHint() {
  if (gameState.isCraftingOpen || gameState.isNotebookOpen || gameState.isCompleted) return;
  if (!isHintAvailable(gameState)) return;
  const entry = gameState.roomLog.at(-1);
  if (!hintPanel.hidden || entry.hints === 0) nextHint(gameState);
  const hints = gameState.rooms[gameState.currentRoomIndex].hints;
  document.getElementById('hint-list').replaceChildren(...hints.slice(0, entry.hints).map(text => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  document.getElementById('hint-more').textContent =
    entry.hints < hints.length ? 'Nhấn H để xem gợi ý tiếp theo.' : 'Đã hết gợi ý.';
  hintPanel.hidden = false;
}
hintBtn.addEventListener('click', () => {
  showHint();
  hintBtn.blur(); // so that Space does not press it again
});
document.getElementById('close-hint-btn').addEventListener('click', closeHints);

function syncHints() {
  const entry = gameState.roomLog.at(-1);
  if (entry !== hintEntry) {
    hintEntry = entry;
    closeHints();
  }
  hintBtn.hidden = !isHintAvailable(gameState);
  // Keep to the half of the room the player is not in.
  hintPanel.classList.toggle('at-bottom', gameState.player.y < CONFIG.CANVAS_HEIGHT / 2);
}

// The playtest log stays on this machine: the clipboard, or a box to copy from.
const logBox = document.getElementById('log-text');
const logStatus = document.getElementById('log-status');
function showLogBox() {
  logBox.hidden = false;
  logBox.select();
  logStatus.textContent = 'Không chép tự động được. Hãy nhấn Ctrl+C để sao chép khung bên dưới.';
}
document.getElementById('btn-copy-log').addEventListener('click', () => {
  logBox.value = formatRoomLog(gameState, {
    favourite: document.getElementById('reflect-fav-spell').value,
    rating: document.getElementById('reflect-rating').value
  });
  if (!navigator.clipboard) return showLogBox();
  navigator.clipboard.writeText(logBox.value).then(() => {
    logStatus.textContent = 'Đã sao chép nhật ký.';
  }, showLogBox);
});

const muteBtn = document.getElementById('btn-mute');
function toggleMute() {
  isMuted = !isMuted;
  muteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
  muteBtn.querySelector('.btn-label').textContent = isMuted ? 'ĐÃ TẮT TIẾNG [M]' : 'ÂM THANH [M]';
}
muteBtn.addEventListener('click', toggleMute);

window.addEventListener('mousemove', (e) => {
  const p = getCanvasPointer(e);
  mouseScreenX = p.x;
  mouseScreenY = p.y;
});

window.addEventListener('mousedown', (e) => {
  if (e.target === canvas && e.button === 0) {
    isMouseDown = true;
    const p = getCanvasPointer(e);
    castSpell(gameState, gameState.selectedSlot, p.x, p.y);
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) isMouseDown = false;
});

window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  isMouseDown = false;
});

window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  // In play the arrows and Space must not scroll the page, though Space still presses a focused
  // button. With the notebook open the arrows scroll its text and Space presses its button.
  if (!gameState.isNotebookOpen && (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) ||
      (e.code === 'Space' && e.target.tagName !== 'BUTTON'))) {
    e.preventDefault();
  }
  if (e.code in keys) {
    keys[e.code] = true;
  }
  // Leave browser shortcuts alone (Ctrl+R, Ctrl+F...).
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyN') toggleNotebook();
  // Behind the notebook only sound can be switched.
  if (gameState.isNotebookOpen) {
    if (e.code === 'Escape') toggleNotebook(false);
    if (e.code === 'KeyM') toggleMute();
    return;
  }
  if (e.code === 'KeyE') {
    toggleCraftingModal();
  }
  // Not while a panel is open, like the reset button behind it.
  if (e.code === 'KeyR' && !gameState.isCraftingOpen && !gameState.isCompleted) {
    resetCurrentRoom(gameState, 'Người chơi nhấn R', { full: true });
  }
  if (e.code === 'KeyH') showHint();
  if (e.code === 'KeyF') useMirror(gameState, mouseScreenX, mouseScreenY);
  if (e.code === 'KeyQ') rotateMirror(gameState);
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Digit1') selectSpellSlot(gameState, 0);
  if (e.code === 'Digit2') selectSpellSlot(gameState, 1);
  if (e.code === 'Digit3') selectSpellSlot(gameState, 2);
  if (e.code === 'Escape') {
    if (gameState.isCraftingOpen) toggleCraftingModal(false);
    else closeHints();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) keys[e.code] = false;
});

// Crafting Modal UI State
const CRAFT_FORMS = ['projectile', 'beam', 'area'];
let craftFocus = 0;

const craftModal = document.getElementById('craft-modal');
const craftDesc = document.getElementById('craft-desc');
const craftPreview = document.getElementById('craft-preview');
const victoryModal = document.getElementById('victory-modal');

let previousActiveElement = null;

function getCraftRowSlot(rowIdx) {
  const form = CRAFT_FORMS[rowIdx];
  const direct = gameState.spellSlots[rowIdx];
  if (direct && direct.form === form) return { slot: direct, slotIdx: rowIdx };
  const foundIdx = gameState.spellSlots.findIndex(s => s && s.form === form);
  if (foundIdx !== -1) return { slot: gameState.spellSlots[foundIdx], slotIdx: foundIdx };
  return { slot: null, slotIdx: rowIdx };
}

function updateCraftUI() {
  const { owned, known } = gameState.glyphs.delay;
  craftModal.querySelectorAll('.craft-row').forEach((row, rowIdx) => {
    const { slot } = getCraftRowSlot(rowIdx);
    const currentEffect = slot ? slot.effect : 'none';
    row.querySelectorAll('.craft-pick').forEach(btn => {
      const active = btn.dataset.effect === currentEffect;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const delayBtn = row.querySelector('.craft-delay');
    delayBtn.hidden = !owned;
    delayBtn.disabled = !slot;
    const hasDelay = Boolean(owned && slot && slot.modifier === 'delay');
    delayBtn.classList.toggle('active', hasDelay);
    delayBtn.setAttribute('aria-pressed', hasDelay ? 'true' : 'false');
    setMarkup(delayBtn, `${iconMarkup('delay')}<span class="opt-name">${getGlyphName(gameState, 'delay')}</span>`);
  });

  document.getElementById('craft-mod-hint').textContent = owned
    ? (known ? MODIFIERS.delay.desc : 'Chữ lạ chưa rõ nghĩa. Hãy gắn nó vào một phép rồi thi triển thử.')
    : '';

  const focusForm = CRAFT_FORMS[craftFocus];
  const { slot: focusSlot } = getCraftRowSlot(craftFocus);
  const f = FORMS[focusForm];
  const art = document.getElementById('craft-art');
  if (focusSlot) {
    const ef = EFFECTS[focusSlot.effect];
    const mod = owned && focusSlot.modifier ? focusSlot.modifier : null;
    const extraName = mod ? ` + ${getGlyphName(gameState, mod)}` : '';
    craftPreview.textContent = `${f.nameVi} + ${ef.nameVi}${extraName}`;
    art.className = `preview-art ${focusSlot.effect}`;
    setMarkup(art, iconMarkup(focusForm) + chipMarkup(focusSlot.effect) +
      (mod ? iconMarkup(mod, 'delay-mark') : ''));
    craftDesc.textContent = getSpellDescription(focusForm, focusSlot.effect);
  } else {
    craftPreview.textContent = `${f.nameVi} (trống)`;
    art.className = 'preview-art';
    setMarkup(art, iconMarkup(focusForm));
    craftDesc.textContent = 'Chọn một nguyên tố cho hình thái này.';
  }
}

function toggleCraftingModal(open) {
  const willOpen = (open !== undefined) ? open : !gameState.isCraftingOpen;
  if ((gameState.isCompleted || gameState.isNotebookOpen) && willOpen) return;
  if (willOpen) {
    if (!openCrafting(gameState)) return;
  } else {
    setCraftingOpen(gameState, false);
  }
  craftModal.classList.toggle('hidden', !willOpen);
  if (willOpen) {
    previousActiveElement = document.activeElement;
    updateCraftUI();
    const firstActive = craftModal.querySelector('.craft-row .craft-pick.active');
    if (firstActive) firstActive.focus();
  } else {
    if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
      previousActiveElement.focus();
    }
  }
}

craftModal.addEventListener('keydown', (e) => {
  if (e.code !== 'Tab') return;
  const focusables = craftModal.querySelectorAll('button:not([disabled])');
  if (focusables.length === 0) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

craftModal.querySelectorAll('.craft-row').forEach((row, rowIdx) => {
  const form = CRAFT_FORMS[rowIdx];
  row.querySelectorAll('.craft-pick').forEach(btn => {
    btn.addEventListener('click', () => {
      const effect = btn.dataset.effect;
      const { slot, slotIdx } = getCraftRowSlot(rowIdx);
      if (effect === 'none') {
        clearSpellSlot(gameState, slotIdx);
      } else {
        const mod = gameState.glyphs.delay.owned && slot && slot.modifier ? slot.modifier : null;
        assignSpellSlot(gameState, rowIdx, {
          version: 2,
          form,
          effect,
          modifier: mod
        });
      }
      craftFocus = rowIdx;
      updateCraftUI();
    });
  });

  const delayBtn = row.querySelector('.craft-delay');
  delayBtn.addEventListener('click', () => {
    const { slot } = getCraftRowSlot(rowIdx);
    if (!slot || !gameState.glyphs.delay.owned) return;
    assignSpellSlot(gameState, rowIdx, {
      version: 2,
      form,
      effect: slot.effect,
      modifier: slot.modifier === 'delay' ? null : 'delay'
    });
    craftFocus = rowIdx;
    updateCraftUI();
  });
});

document.getElementById('close-craft-btn').addEventListener('click', () => {
  toggleCraftingModal(false);
});

document.getElementById('btn-open-craft').addEventListener('click', () => {
  toggleCraftingModal(true);
});

document.getElementById('btn-reset-room').addEventListener('click', () => {
  if (gameState.isCraftingOpen || gameState.isNotebookOpen) return;
  resetCurrentRoom(gameState, 'Nút Đặt lại', { full: true });
});

// Slot click listeners
[0, 1, 2].forEach(idx => {
  const el = document.getElementById(`spell-slot-${idx + 1}`);
  if (el) {
    el.addEventListener('click', () => selectSpellSlot(gameState, idx));
  }
});

// Notebook
const notebookModal = document.getElementById('notebook-modal');
let focusBeforeNotebook = null;

// Fills a list with one item per entry, or with a plain note when there is none.
function fillList(id, entries, emptyText) {
  const list = document.getElementById(id);
  list.replaceChildren(...(entries.length ? entries : [[emptyText]]).map(([text, title, iconId]) => {
    const item = document.createElement('li');
    if (title) {
      const strong = document.createElement('strong');
      strong.textContent = title;
      if (iconId) item.insertAdjacentHTML('beforeend', iconMarkup(iconId, iconId));
      item.append(strong, ' — ');
    }
    item.append(text);
    return item;
  }));
}

function toggleNotebook(open) {
  const willOpen = (open !== undefined) ? open : !gameState.isNotebookOpen;
  if (willOpen === gameState.isNotebookOpen) return;
  setNotebookOpen(gameState, willOpen);
  if (gameState.isNotebookOpen !== willOpen) return;
  notebookModal.classList.toggle('hidden', !willOpen);
  if (!willOpen) {
    focusBeforeNotebook?.focus?.();
    return;
  }
  focusBeforeNotebook = document.activeElement;
  const { glyphs, tools, inscriptions } = getNotebook(gameState);
  fillList('notebook-glyphs', glyphs.map(g => [g.meaning, g.name, g.id]), 'Chưa biết chữ nào.');
  fillList('notebook-tools', tools.map(t => [t.description, t.name]), 'Chưa có dụng cụ nào.');
  fillList('notebook-inscriptions', inscriptions.map(i => [`“${i.text}”`, `Đoạn ${i.room}`]), 'Chưa đọc dòng khắc nào.');
  notebookModal.querySelector('.modal-content').scrollTop = 0;
  document.getElementById('close-notebook-btn').focus();
}

notebookModal.addEventListener('keydown', (e) => {
  if (e.code !== 'Tab') return;
  // The close button is the only control, so Tab always comes back to it.
  e.preventDefault();
  document.getElementById('close-notebook-btn').focus();
});
document.getElementById('close-notebook-btn').addEventListener('click', () => toggleNotebook(false));
document.getElementById('btn-open-notebook').addEventListener('click', () => toggleNotebook(true));

// Victory modal buttons
function restartFromVictory(keepSlots) {
  victoryModal.classList.add('hidden');
  logBox.hidden = true;
  logStatus.textContent = '';
  restartGame(gameState, keepSlots);
}
document.getElementById('btn-restart-all').addEventListener('click', () => restartFromVictory(false));
document.getElementById('btn-back-workshop').addEventListener('click', () => restartFromVictory(true));

// Read-only state snapshot hook for QA
window.glyphDebug = {
  snapshot: () => getDebugSnapshot(gameState)
};

let lastTime = performance.now();

function loop(now) {
  // `now` is the start of the frame, which can lie before lastTime when the renderer was slow to
  // start; time never runs backwards.
  const dt = Math.max(0, Math.min(0.1, (now - lastTime) / 1000));
  lastTime = now;

  let moveX = 0;
  let moveY = 0;
  if (keys.KeyW || keys.ArrowUp) moveY -= 1;
  if (keys.KeyS || keys.ArrowDown) moveY += 1;
  if (keys.KeyA || keys.ArrowLeft) moveX -= 1;
  if (keys.KeyD || keys.ArrowRight) moveX += 1;

  // debug.js and debug-ui.js are optional: the game also runs without them.
  const debugging = typeof debugControl !== 'undefined';
  for (const step of debugging ? debugSteps(debugControl, dt) : [dt]) {
    updateGame(gameState, step, {
      moveX,
      moveY,
      aimX: mouseScreenX,
      aimY: mouseScreenY
    });
  }

  const drawStart = performance.now();
  renderer.render(gameState);
  if (debugging) {
    debugRecordDraw(performance.now() - drawStart);
    drawDebugOverlay(gameState);
  }
  syncDOM();
  playEvents();

  if (gameState.isCompleted && victoryModal.classList.contains('hidden')) {
    const { time, resets, casts, hints } = gameState.stats;
    const seconds = Math.floor(time);
    document.getElementById('victory-stats').textContent =
      `Thời gian: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} • Số lần đặt lại: ${resets} • Số lần thi triển: ${casts} • Số gợi ý đã xem: ${hints}`;
    victoryModal.classList.remove('hidden');
  }

  requestAnimationFrame(loop);
}

function syncDOM() {
  const room = gameState.rooms[gameState.currentRoomIndex];
  document.getElementById('room-title').textContent = room.titleVi;
  document.getElementById('room-objective').textContent = room.objectiveVi;

  const heartsContainer = document.getElementById('player-hp');
  const hp = Math.max(0, gameState.player.hp);
  setMarkup(heartsContainer, iconMarkup('heart', 'full').repeat(hp) +
    iconMarkup('heart', 'empty').repeat(Math.max(0, CONFIG.PLAYER_MAX_HP - hp)));
  heartsContainer.setAttribute('aria-label', `${hp} trên ${CONFIG.PLAYER_MAX_HP}`);

  [0, 1, 2].forEach(idx => {
    const slotEl = document.getElementById(`spell-slot-${idx + 1}`);
    const bp = gameState.spellSlots[idx];
    const isSel = (gameState.selectedSlot === idx);
    slotEl.classList.toggle('selected', isSel);
    slotEl.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    const iconEl = slotEl.querySelector('.slot-icon');
    const nameEl = slotEl.querySelector('.slot-name');
    if (iconEl) {
      setMarkup(iconEl, bp
        ? iconMarkup(bp.form) + chipMarkup(bp.effect) + (bp.modifier ? iconMarkup(bp.modifier) : '')
        : '—');
    }
    if (nameEl) {
      const extra = bp && bp.modifier ? ` - ${getGlyphName(gameState, bp.modifier)}` : '';
      nameEl.textContent = bp ? `${FORMS[bp.form].nameVi} - ${EFFECTS[bp.effect].nameVi}${extra}` : 'Trống';
    }
    const cdEl = slotEl.querySelector('.slot-cooldown');
    const waiting = gameState.pending.some(p => p.slot === idx);
    slotEl.classList.toggle('waiting', waiting);
    if (cdEl) {
      const { left, total } = getSlotCooldown(gameState, idx);
      cdEl.style.height = left > 0 ? `${(left / total) * 100}%` : '0%';
      slotEl.classList.toggle('cooling', left > 0);
      const timeText = waiting ? 'Bắn lại để nổ' : (left > 0 ? `${left.toFixed(1)}s` : '');
      const timeEl = slotEl.querySelector('.slot-time');
      if (timeEl.textContent !== timeText) timeEl.textContent = timeText;
    }
  });

  syncHints();

  const mirror = gameState.mirror;
  document.getElementById('tool-hud').hidden = !mirror.owned;
  if (mirror.owned) {
    setMarkup(document.getElementById('tool-icon'), iconMarkup(mirror.facing === '/' ? 'mirror-slash' : 'mirror-back'));
    document.getElementById('tool-status').textContent =
      mirror.held ? '(đang mang)' : mirror.x !== null ? '(đang đặt)' : '(trên giá)';
  }

  const logsList = document.getElementById('logs-list');
  if (logsList) {
    logsList.innerHTML = gameState.reactionLogs
      .slice(0, 5)
      .map(log => `<li><span class="log-time">[${log.time}]</span> ${log.text}</li>`)
      .join('');
  }
}

// The game starts once the renderer is up. It draws with WebGL only.
function showRendererError() {
  const message = document.createElement('p');
  message.id = 'renderer-error';
  message.setAttribute('role', 'alert');
  message.textContent = 'Không vẽ được trò chơi vì trình duyệt không chạy được WebGL. ' +
    'Hãy bật tăng tốc phần cứng, hoặc mở bằng Chrome, Edge hay Firefox bản mới.';
  message.style.cssText = 'position: absolute; max-width: 34em; margin: 0; padding: 20px; text-align: center; ' +
    'color: #fff1cf; background: #1f1812; border: 2px solid #a98452; border-radius: 8px;';
  canvas.parentElement.append(message);
}

createRenderer(canvas).then(created => {
  renderer = created;
  lastTime = performance.now();
  requestAnimationFrame(loop);
}, error => {
  console.warn(error);
  showRendererError();
});
