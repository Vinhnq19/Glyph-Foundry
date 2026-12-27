"use strict";
// guide.js — unlock state, pickups, prologue start/skip, and guide state.

const PROLOGUE_ROOM = 10;

function allUnlocks() {
  return {
    casting: true,
    forms: ['projectile', 'beam', 'area'],
    effects: ['fire', 'ice', 'push'],
    slots: 3
  };
}

function noUnlocks() {
  return { casting: false, forms: [], effects: [], slots: 0 };
}

function canCraft(state) {
  return state.unlocks.forms.length * state.unlocks.effects.length > 1;
}

function createGuide(on) {
  return { on: Boolean(on) };
}

function hasGrant(state, grant) {
  const u = state.unlocks;
  if (grant.casting && !u.casting) return false;
  if (grant.forms && !grant.forms.every(f => u.forms.includes(f))) return false;
  if (grant.effects && !grant.effects.every(e => u.effects.includes(e))) return false;
  if (grant.slots !== undefined && u.slots < grant.slots) return false;
  return true;
}

function dropTakenPickups(state, room) {
  if (!room.pickups) return;
  room.pickups = room.pickups.filter(pk => !hasGrant(state, pk.grant));
}

function applyGrant(state, grant) {
  const u = state.unlocks;
  if (grant.casting) u.casting = true;
  for (const f of grant.forms || []) {
    if (!u.forms.includes(f)) u.forms.push(f);
  }
  for (const e of grant.effects || []) {
    if (!u.effects.includes(e)) u.effects.push(e);
  }
  if (grant.slots !== undefined && grant.slots > u.slots) u.slots = grant.slots;
  for (const [slot, form, effect] of grant.spells || []) {
    if (!state.spellSlots[slot]) {
      assignSpellSlot(state, slot, { version: 2, form, effect, modifier: null });
    }
  }
}

function pickUpUnlock(state, room) {
  if (!room.pickups || !room.pickups.length) return;
  const p = state.player;
  const reach = p.radius + CONFIG.GLYPH_RADIUS;
  for (let i = room.pickups.length - 1; i >= 0; i--) {
    const pk = room.pickups[i];
    if (Math.hypot(pk.x - p.x, pk.y - p.y) > reach) continue;
    applyGrant(state, pk.grant);
    room.pickups.splice(i, 1);
    pushEvent(state, 'glyph');
  }
}

function startPrologue(state) {
  state.isCompleted = false;
  state.startRoom = PROLOGUE_ROOM;
  state.unlocks = noUnlocks();
  state.guide = createGuide(true);
  state.spellSlots = [null, null, null];
  state.selectedSlot = 0;
  state.stats = { time: 0, resets: 0, casts: 0, hints: 0 };
  state.lastResetReason = null;
  state.roomLog = [];
  state.reactionLogs = [];
  state.events = [];
  initRoom(state, PROLOGUE_ROOM);
}

function skipPrologue(state) {
  state.unlocks = {
    casting: true,
    forms: ['projectile', 'beam', 'area'],
    effects: ['fire', 'ice'],
    slots: 3
  };
  state.spellSlots = [null, null, null];
  assignSpellSlot(state, 0, { version: 2, form: 'projectile', effect: 'fire', modifier: null });
  assignSpellSlot(state, 1, { version: 2, form: 'beam', effect: 'fire', modifier: null });
  assignSpellSlot(state, 2, { version: 2, form: 'area', effect: 'fire', modifier: null });
  initRoom(state, 0);
}
