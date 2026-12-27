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
startPrologue(gameState);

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
  if (gameState.isCraftingOpen || gameState.isNotebookOpen || gameState.isMenuOpen || gameState.isCompleted) return;
  if (!isHintAvailable(gameState) || getTalk()) return;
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
function getPlaytestLogText() {
  return formatRoomLog(gameState, {
    favourite: document.getElementById('reflect-fav-spell').value,
    rating: document.getElementById('reflect-rating').value
  });
}
function showLogBox(box = logBox, status = logStatus) {
  box.hidden = false;
  box.select();
  status.textContent = 'Không chép tự động được. Hãy nhấn Ctrl+C để sao chép khung bên dưới.';
}
function copyPlaytestLog(box, status, okText) {
  box.value = getPlaytestLogText();
  if (!navigator.clipboard) return showLogBox(box, status);
  navigator.clipboard.writeText(box.value).then(() => {
    box.hidden = true;
    status.textContent = okText;
  }, () => showLogBox(box, status));
}
document.getElementById('btn-copy-log').addEventListener('click', () => {
  copyPlaytestLog(logBox, logStatus, 'Đã sao chép nhật ký.');
});

const menuMuteBtn = document.getElementById('menu-mute-btn');
function syncMuteButton() {
  menuMuteBtn.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
  menuMuteBtn.querySelector('.btn-label').textContent = isMuted ? 'Âm thanh: Tắt [M]' : 'Âm thanh: Bật [M]';
}
function toggleMute() {
  isMuted = !isMuted;
  syncMuteButton();
}
menuMuteBtn.addEventListener('click', toggleMute);

window.addEventListener('mousemove', (e) => {
  const p = getCanvasPointer(e);
  mouseScreenX = p.x;
  mouseScreenY = p.y;
});

// A room's intro or a line of Vọng stops the game until the player has read it.
function getTalk() {
  return gameState.intro || (isGuideTalking(gameState) ? gameState.guide.line : null);
}
let shownTalk = null;
let talkSince = 0;
// Notes when a new one appears, so that someone busy firing does not skip it unread.
function watchTalk() {
  const talk = getTalk();
  if (talk !== shownTalk) {
    shownTalk = talk;
    talkSince = performance.now();
  }
  return talk;
}
function advanceTalk() {
  if (!watchTalk() || performance.now() - talkSince < 250) return;
  if (gameState.intro) skipIntro(gameState);
  else continueGuide(gameState);
  watchTalk();
}

window.addEventListener('mousedown', (e) => {
  if (watchTalk()) {
    if (e.button === 0 && !gameState.isMenuOpen && e.target.closest('#app-container')) advanceTalk();
    return;
  }
  if (e.target === canvas && e.button === 0 && !gameState.isMenuOpen) {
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
  // button. With the notebook or menu open the arrows work normally and Space presses its button.
  if (!gameState.isNotebookOpen && !gameState.isMenuOpen &&
      (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) ||
      (e.code === 'Space' && e.target.tagName !== 'BUTTON'))) {
    e.preventDefault();
  }
  if (!gameState.isMenuOpen && e.code in keys) {
    keys[e.code] = true;
  }
  const isContinueKey = ['Space', 'Enter', 'NumpadEnter'].includes(e.code);
  // Nor may they press a focused button, not even by auto-repeat.
  if (isContinueKey && !gameState.isMenuOpen && getTalk()) e.preventDefault();
  // Leave browser shortcuts alone (Ctrl+R, Ctrl+F...).
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  // Behind the pause menu only Esc and M work.
  if (gameState.isMenuOpen) {
    if (e.code === 'Escape') toggleMenuModal(false);
    if (e.code === 'KeyM') toggleMute();
    return;
  }
  // While there is something to read, only continuing, Esc and M work.
  if (watchTalk()) {
    if (isContinueKey) advanceTalk();
    if (e.code === 'Escape') toggleMenuModal(true);
    if (e.code === 'KeyM') toggleMute();
    return;
  }
  if (e.code === 'KeyN') toggleNotebook();
  // Behind the notebook only sound can be switched.
  if (gameState.isNotebookOpen) {
    if (e.code === 'Escape') toggleNotebook(false);
    if (e.code === 'KeyM') toggleMute();
    return;
  }
  if (e.code === 'KeyE') {
    if (canCraft(gameState)) toggleCraftingModal();
  }
  // Not while a panel is open.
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
    else if (!hintPanel.hidden) closeHints();
    else toggleMenuModal(true);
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
  const { forms, effects } = gameState.unlocks;
  const { owned, known } = gameState.glyphs.delay;
  if (!forms.includes(CRAFT_FORMS[craftFocus])) {
    const firstIdx = CRAFT_FORMS.findIndex(f => forms.includes(f));
    if (firstIdx !== -1) craftFocus = firstIdx;
  }
  craftModal.querySelectorAll('.craft-row').forEach((row, rowIdx) => {
    const form = CRAFT_FORMS[rowIdx];
    row.hidden = !forms.includes(form);
    const { slot } = getCraftRowSlot(rowIdx);
    const currentEffect = slot ? slot.effect : 'none';
    row.querySelectorAll('.craft-pick').forEach(btn => {
      const effect = btn.dataset.effect;
      btn.hidden = effect !== 'none' && !effects.includes(effect);
      const active = effect === currentEffect;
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

  craftModal.querySelector('.craft-target')?.classList.remove('craft-target');
  const arrow = getCraftArrow(gameState);
  if (arrow) {
    let target = document.getElementById('close-craft-btn');
    if (arrow.pick !== 'close') {
      const row = craftModal.querySelector(`.craft-row[data-form="${arrow.form}"]`);
      target = row.querySelector(arrow.pick === 'delay' ? '.craft-delay' : `.craft-pick[data-effect="${arrow.pick}"]`);
    }
    target.classList.add('craft-target');
  }
}

function toggleCraftingModal(open) {
  const willOpen = (open !== undefined) ? open : !gameState.isCraftingOpen;
  if (willOpen && (gameState.isCompleted || gameState.isNotebookOpen || gameState.isMenuOpen || !canCraft(gameState))) return;
  if (willOpen) {
    if (!openCrafting(gameState)) return;
  } else {
    setCraftingOpen(gameState, false);
  }
  craftModal.classList.toggle('hidden', !willOpen);
  if (willOpen) {
    previousActiveElement = document.activeElement;
    updateCraftUI();
    const firstActive = craftModal.querySelector('.craft-target') ||
      craftModal.querySelector('.craft-row:not([hidden]) .craft-pick.active:not([hidden])') ||
      craftModal.querySelector('.craft-row:not([hidden]) .craft-pick:not([hidden])') ||
      document.getElementById('close-craft-btn');
    if (firstActive) firstActive.focus();
  } else {
    if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
      previousActiveElement.focus();
    }
  }
}

craftModal.addEventListener('keydown', (e) => {
  if (e.code !== 'Tab') return;
  const focusables = [...craftModal.querySelectorAll('button:not([disabled])')]
    .filter(el => !el.hidden && !el.closest('[hidden]'));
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
  if (willOpen && gameState.isMenuOpen) return;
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

// Pause menu modal
const menuModal = document.getElementById('menu-modal');
const menuControlsBtn = document.getElementById('menu-controls-btn');
const menuControlsList = document.getElementById('menu-controls-list');
const menuHintBtn = document.getElementById('menu-hint-btn');
const menuSkipBtn = document.getElementById('menu-skip-prologue-btn');
const menuLogBox = document.getElementById('menu-log-text');
const menuLogStatus = document.getElementById('menu-log-status');
let focusBeforeMenu = null;

function isInPrologueRoom() {
  return gameState.currentRoomIndex >= PROLOGUE_ROOM && gameState.currentRoomIndex < PROLOGUE_ROOM + 4;
}

function updateMenuControlsList() {
  const items = [
    'WASD / Mũi tên: Di chuyển',
    'Chuột trái: Thi triển',
    '1 2 3: Chọn phép'
  ];
  if (canCraft(gameState)) items.push('E: Khắc phép ở bàn khắc');
  if (gameState.mirror.owned) {
    items.push('F: Đặt / nhặt gương', 'Q: Xoay gương');
  }
  items.push(
    'R: Làm lại đoạn',
    'N: Sổ tay',
    'H: Gợi ý',
    'M: Âm thanh',
    'Esc: Menu'
  );
  menuControlsList.replaceChildren(...items.map(text => {
    const li = document.createElement('li');
    li.textContent = text;
    return li;
  }));
}

function updateMenuUI() {
  const room = gameState.rooms[gameState.currentRoomIndex];
  document.getElementById('menu-room-title').textContent = room.titleVi;
  syncMuteButton();
  menuHintBtn.disabled = Boolean(getTalk()) || !isHintAvailable(gameState);
  document.getElementById('menu-notebook-btn').disabled = Boolean(getTalk());
  menuSkipBtn.hidden = !isInPrologueRoom();
  if (!menuControlsList.hidden) updateMenuControlsList();
}

function toggleMenuModal(open) {
  const willOpen = (open !== undefined) ? open : !gameState.isMenuOpen;
  if (willOpen === gameState.isMenuOpen) return;
  setMenuOpen(gameState, willOpen);
  if (gameState.isMenuOpen !== willOpen) return;
  menuModal.classList.toggle('hidden', !willOpen);
  if (!willOpen) {
    focusBeforeMenu?.focus?.();
    return;
  }
  for (const k in keys) keys[k] = false;
  isMouseDown = false;
  focusBeforeMenu = document.activeElement;
  menuControlsList.hidden = true;
  menuControlsBtn.setAttribute('aria-expanded', 'false');
  menuLogBox.hidden = true;
  menuLogStatus.textContent = '';
  updateMenuUI();
  document.getElementById('menu-resume-btn').focus();
}

menuModal.addEventListener('keydown', (e) => {
  if (e.code !== 'Tab') return;
  const focusables = [...menuModal.querySelectorAll('button:not([disabled]), textarea')]
    .filter(el => !el.hidden && !el.closest('[hidden]'));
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

document.getElementById('menu-resume-btn').addEventListener('click', () => toggleMenuModal(false));
document.getElementById('menu-reset-btn').addEventListener('click', () => {
  toggleMenuModal(false);
  resetCurrentRoom(gameState, 'Người chơi nhấn R', { full: true });
});
document.getElementById('menu-notebook-btn').addEventListener('click', () => {
  toggleMenuModal(false);
  toggleNotebook(true);
});
menuHintBtn.addEventListener('click', () => {
  if (!isHintAvailable(gameState)) return;
  toggleMenuModal(false);
  showHint();
});
menuControlsBtn.addEventListener('click', () => {
  const show = menuControlsList.hidden;
  menuControlsList.hidden = !show;
  menuControlsBtn.setAttribute('aria-expanded', show ? 'true' : 'false');
  if (show) updateMenuControlsList();
});
document.getElementById('menu-copy-log-btn').addEventListener('click', () => {
  copyPlaytestLog(menuLogBox, menuLogStatus, 'Đã chép');
});
menuSkipBtn.addEventListener('click', () => {
  toggleMenuModal(false);
  skipPrologue(gameState);
});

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
  syncDOM(now);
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

const objectiveEl = document.getElementById('room-objective');
let objectiveKey = null;
let objectiveUntil = 0;

function syncObjective(room, now) {
  // Hidden while there is something to read; its time starts afterwards.
  if (getTalk()) {
    objectiveEl.hidden = true;
    objectiveKey = null;
    return;
  }
  const goal = gameState.guide?.on ? getGuideGoal(gameState) : null;
  const isPrologueKey = Boolean(room.key && room.key.startsWith('p'));
  const text = goal?.text || (goal && isPrologueKey ? '' : (room.objectiveVi || ''));
  const key = `${gameState.currentRoomIndex}\0${text}`;
  if (key !== objectiveKey) {
    objectiveKey = key;
    if (text) {
      objectiveEl.textContent = text;
      objectiveUntil = now + (text.length > 60 ? 7000 : 4000);
      objectiveEl.hidden = false;
      objectiveEl.classList.remove('fading');
    } else {
      objectiveEl.textContent = '';
      objectiveEl.hidden = true;
      objectiveEl.classList.remove('fading');
      objectiveUntil = 0;
    }
    return;
  }
  if (!text || goal?.sticky) return;
  if (now >= objectiveUntil) objectiveEl.classList.add('fading');
}

const dialogueEl = document.getElementById('guide-dialogue');
const dialogueText = document.getElementById('guide-text');
let dialogueLine = null;

function syncDialogue() {
  const talk = watchTalk();
  const line = talk && !gameState.intro ? talk : null;
  if (line === dialogueLine) return;
  dialogueLine = line;
  dialogueEl.hidden = !line;
  if (line) dialogueText.textContent = line.text;
}

function syncDOM(now = performance.now()) {
  syncDialogue();
  const room = gameState.rooms[gameState.currentRoomIndex];
  syncObjective(room, now);

  const heartsContainer = document.getElementById('player-hp');
  const hp = Math.max(0, gameState.player.hp);
  const maxHp = gameState.player.maxHp;
  const showHp = Boolean((room.enemy && !isOut(room.enemy)) || hp < maxHp);
  heartsContainer.hidden = !showHp;
  if (showHp) {
    setMarkup(heartsContainer, iconMarkup('heart', 'full').repeat(hp) +
      iconMarkup('heart', 'empty').repeat(Math.max(0, maxHp - hp)));
    heartsContainer.setAttribute('aria-label', `${hp} trên ${maxHp}`);
  }

  const unlocks = gameState.unlocks;
  document.getElementById('game-footer').classList.toggle('no-wand', unlocks.slots === 0);

  [0, 1, 2].forEach(idx => {
    const slotEl = document.getElementById(`spell-slot-${idx + 1}`);
    slotEl.hidden = (idx + 1) > unlocks.slots;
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
  document.getElementById('tool-slot').hidden = !mirror.owned;
  document.getElementById('tool-hud').hidden = !mirror.owned;
  if (mirror.owned) {
    setMarkup(document.getElementById('tool-icon'), iconMarkup(mirror.facing === '/' ? 'mirror-slash' : 'mirror-back'));
    document.getElementById('tool-status').textContent =
      mirror.held ? '(đang mang)' : mirror.x !== null ? '(đang đặt)' : '(trên giá)';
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
