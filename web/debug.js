"use strict";
// debug.js: what the debug panel does to the state. A release build leaves this file out.

// A mirror handed out here faces as normal play leaves it: as `facing`, or as its pedestal has it.
function debugSetMirror(state, owned, facing) {
  if (!owned) {
    state.mirror = createMirror();
    return;
  }
  const mirror = state.mirror;
  if (facing || !mirror.owned) {
    mirror.facing = facing || createRooms().find(room => room.mirrorPedestal).mirrorPedestal.facing;
    state.mirrorEntryFacing = mirror.facing;
  }
  mirror.owned = true;
  mirror.held = !state.rooms[state.currentRoomIndex].hasRack;
  mirror.x = mirror.y = null;
}

// Without the glyph no spell may keep the delay.
function debugSetDelay(state, owned) {
  state.glyphs.delay = { owned, known: owned };
  if (owned) return;
  state.spellSlots = state.spellSlots.map(spell => (spell && spell.modifier === 'delay' ? { ...spell, modifier: null } : spell));
  state.pending = [];
}

// Room `number` as a player normally enters it: the mirror from room 6 on, the delay from room 8.
// A prologue room (after PROLOGUE_ROOM) has only what the earlier prologue rooms hand out.
function debugJumpToRoom(state, number) {
  if (!Number.isInteger(number) || number < 1 || number > state.rooms.length) return false;
  state.isCompleted = false;
  const turned = state.mirror.owned ? state.mirror.facing : null;
  const prologue = number > PROLOGUE_ROOM;
  debugSetDelay(state, !prologue && number >= 8);
  debugSetMirror(state, false);
  if (prologue) {
    state.unlocks = noUnlocks();
    state.spellSlots = [null, null, null];
    state.selectedSlot = 0;
    for (const room of createRooms().slice(PROLOGUE_ROOM, number - 1)) {
      for (const pickup of room.pickups) applyGrant(state, pickup.grant);
    }
  } else {
    state.unlocks = allUnlocks();
  }
  initRoom(state, number - 1);
  if (!prologue && number >= 6) debugSetMirror(state, true, turned);
  return true;
}

// Each spell is "form-effect" or "form-effect-delay"; an empty one leaves its slot empty.
// False, with nothing changed, when one of them is not a spell.
function debugFillSlots(state, spells) {
  const slots = [0, 1, 2].map(i => {
    if (!spells[i]) return null;
    const [form, effect, modifier] = spells[i].split('-');
    return { version: 2, form, effect, modifier: modifier || null };
  });
  if (!slots.every(spell => !spell || validateBlueprint(spell))) return false;
  if (slots.some(spell => spell && spell.modifier)) debugSetDelay(state, true);
  state.spellSlots = slots.map((spell, i) => (spell && slots.slice(i + 1).some(o => o && o.form === spell.form) ? null : spell));
  return true;
}

function debugApplyCheats(state) {
  if (!state.debug || !state.debug.noCooldown) return;
  for (const cooldown of state.slotCooldowns) cooldown.left = 0;
  state.spellCooldowns = {};
}

// The simulation steps for a frame of dt seconds under { speed, paused, step }. A step asked
// for is used up.
function debugSteps(control, dt) {
  if (control.paused) {
    const step = control.step;
    control.step = false;
    return step ? [1 / 60] : [];
  }
  if (control.speed <= 1) return [dt * control.speed];
  // The slack keeps rounding from adding a step.
  const count = Math.ceil(dt * control.speed * 60 - 1e-6);
  return Array(count).fill(dt * control.speed / count);
}

// Mean and 95th percentile (nearest rank) of the samples, or null without any.
function debugDrawStats(samples) {
  if (!samples.length) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    mean: sorted.reduce((sum, ms) => sum + ms, 0) / sorted.length,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1]
  };
}
