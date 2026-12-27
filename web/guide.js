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
  return {
    on: Boolean(on),
    room: null,
    said: [],
    noted: {},
    line: null,
    waiting: null,
    goal: '',
    trail: null,
    trailLeft: 0,
    idle: 0,
    walked: 0,
    stall: 0,
    best: Infinity,
    stuck: 0,
    step: -1
  };
}

const GUIDE_LINES = {
  'p1.wake': ['Ngươi tỉnh rồi à, đã lâu lắm ta mới lại thấy có người tới đây.'],
  'p1.follow': ['Cứ đi theo đốm sáng này, ta sẽ dẫn đường cho ngươi.', ['WASD']],
  'p1.idle': ['Đá ở đây đứng yên cả nghìn năm rồi, ngươi đừng bắt chước chúng.', ['WASD']],
  'p1.name': ['Cứ gọi ta là Vọng, còn tên thật thì lâu quá ta quên mất rồi.'],
  'p1.wand': ['Cây đũa nằm kia vẫn còn ấm, ngươi lại nhặt lên đi.'],
  'p1.fire': ['Trong đũa có chữ Lửa, chữ đầu tiên mà ta còn nhớ được.'],
  'p1.straw': ['Rơm khô chắn mất lối rồi, ngươi chỉ đũa vào đó mà gọi lửa ra.', ['mouse']],
  'p1.short': ['Lửa bay tới đó là tắt, ngươi lại gần thêm chút nữa xem.'],
  'p1.burnt': ['Ngần ấy năm trôi qua mà lửa vẫn còn chịu nghe lời người.'],
  'p2.enter': ['Bên kia nước có ngọn đèn, thắp được nó thì cổng sẽ mở.'],
  'p2.water': ['Lửa bay ngang mặt nước là bị nuốt mất, phải tìm cách khác thôi.'],
  'p2.beam': ['Đây là chữ Tia, nó soi thẳng một mạch chứ không bay như Đạn.'],
  'p2.craft': ['Ngươi lại bàn khắc ghép Tia với Lửa xem, hai chữ sẽ thành một phép mới.', ['E']],
  'p2.lit': ['Đèn sáng lại rồi, cổng đồng nghe thấy nên cũng chịu mở cho ngươi.'],
  'p3.enter': ['Mấy ngọn đèn này nằm rải quanh đây, ngươi thử thắp hết lên xem.'],
  'p3.out': ['Chúng quen sáng cùng nhau, thắp lẻ từng ngọn thì lại tắt thôi.'],
  'p3.area': ['Đây là chữ Sóng, nó tỏa ra khắp xung quanh chỗ ngươi đứng.', ['E']],
  'p3.solved': ['Ta nhớ ngày trước chỗ này đêm nào cũng sáng như vậy.'],
  'p4.enter': ['Chỗ này ta không chỉ nữa, ngươi cứ thong thả mà nghĩ.'],
  'p4.stuck1': ['Đứng chỗ nào cũng sót một ngọn, ngươi có thấy lạ không?'],
  'p4.stuck2': ['Ta nhớ có một chỗ đứng với tới được hết mọi ngọn đèn.'],
  'p4.stuck3': ['Hình như chỗ ấy có ai ngồi sẵn, à không, chỉ là bụi rơm thôi.'],
  'p4.solved': ['Lần này ta có giúp gì đâu, là ngươi tự tìm ra đấy.'],
  'p4.ice': ['Chữ Băng đây mà, ta cứ tưởng nó đã mất từ lâu rồi.'],
  'd1.water': ['Nước ở đây sâu lắm, phải làm nó đông lại thì mới qua được.'],
  'd1.slots': ['Đạn, Tia, Sóng đều mang Lửa cả rồi, ngươi phải đổi một chữ sang Băng.', ['E']],
  'd1.frozen': ['Băng dưới chân ngươi không tan đâu, cứ thong thả mà qua.'],
  'd1.fall': ['Không sao đâu, nước ở đây chỉ đưa ngươi về chỗ cũ thôi.'],
  'd1.push': ['Còn đây là chữ Đẩy, đá nặng mấy gặp nó cũng phải nhích.', ['E']],
  'd1.plate': ['Cái đĩa kia cần có vật nặng đè lên thì cổng mới mở.'],
  'd1.exit': ['Từ đây ta sẽ ít nói hơn, ngươi nhớ đọc những lời khắc trên đá.'],
  's5.mirror': ['Tấm gương này kén chỗ đặt lắm, ngươi thử xoay nó vài hướng xem.', ['F', 'Q']],
  's7.delay': ['Chữ này thì ta chịu, ngươi dùng thử rồi kể lại cho ta nghe.'],
  's9.enter': ['Chỗ này làm ta thấy sợ, ngươi nhớ cẩn thận nhé.'],
  's10.relief': ['Cái ô trống kia trông quen lắm, mà ta không nhớ ra vì sao.']
};

function guideRoomKey(state, room) {
  return room.key ?? 's' + (state.currentRoomIndex + 1);
}

function guideGateOpen(room) {
  return (room.gates || []).some(gate => gate.isOpen);
}

function guideStrawStanding(room) {
  const straw = (room.woods || [])[0];
  return Boolean(straw && !straw.destroyed);
}

function guideStrawDestroyed(room) {
  const straw = (room.woods || [])[0];
  return Boolean(straw && straw.destroyed);
}

function guideDist(state, x, y) {
  return Math.hypot(state.player.x - x, state.player.y - y);
}

function guideNearWand(state, room, reach) {
  const wand = (room.pickups || []).find(pk => pk.grant && pk.grant.casting);
  return Boolean(wand && guideDist(state, wand.x, wand.y) <= reach);
}

const GUIDE_STEPS = [
  { id: 'p1.wake', goal: 'Đi tới chỗ sáng', trail: [[200, 360], [420, 360]], when: (s, r) => guideRoomKey(s, r) === 'p1' },
  { id: 'p1.follow', when: (s, r, g) => guideRoomKey(s, r) === 'p1' && !s.unlocks.casting && g.said.includes('p1.wake') && !g.line },
  { id: 'p1.idle', when: (s, r, g) => guideRoomKey(s, r) === 'p1' && g.idle >= 6 && !s.unlocks.casting },
  { id: 'p1.name', when: (s, r) => guideRoomKey(s, r) === 'p1' && s.player.x >= 310 && !s.unlocks.casting },
  { id: 'p1.wand', goal: 'Nhặt cây đũa', trail: [[420, 360], [640, 440]], when: (s, r) => guideRoomKey(s, r) === 'p1' && !s.unlocks.casting && guideNearWand(s, r, 120) },
  { id: 'p1.fire', goal: 'Đốt bụi rơm chắn lối', trail: [[640, 440], [900, 360]], when: (s, r) => guideRoomKey(s, r) === 'p1' && s.unlocks.casting },
  { id: 'p1.straw', when: (s, r) => guideRoomKey(s, r) === 'p1' && s.unlocks.casting && guideStrawStanding(r) && guideDist(s, 972, 360) <= 300 },
  { id: 'p1.short', when: (s, r, g) => guideRoomKey(s, r) === 'p1' && Boolean(g.noted.shortShot) && guideStrawStanding(r) },
  { id: 'p1.burnt', trail: [[900, 360], [1118, 360]], when: (s, r) => guideRoomKey(s, r) === 'p1' && guideStrawDestroyed(r) },
  { id: 'p2.enter', goal: 'Thắp đèn bên kia nước', trail: [[140, 480], [360, 480]], when: (s, r) => guideRoomKey(s, r) === 'p2' },
  { id: 'p2.water', when: (s, r, g) => guideRoomKey(s, r) === 'p2' && Boolean(g.noted.waterShot) && !guideGateOpen(r) },
  { id: 'p2.beam', trail: [[360, 480], [520, 320]], when: (s, r) => guideRoomKey(s, r) === 'p2' && s.unlocks.forms.includes('beam') },
  { id: 'p2.craft', when: (s, r, g) => guideRoomKey(s, r) === 'p2' && g.said.includes('p2.beam') && !g.line && !s.spellSlots.some(sl => sl && sl.form === 'beam') },
  { id: 'p2.lit', trail: [[880, 480], [1118, 480]], when: (s, r) => guideRoomKey(s, r) === 'p2' && guideGateOpen(r) },
  { id: 'p3.enter', goal: 'Thắp ba đèn cùng lúc', trail: [[480, 360], [720, 360]], when: (s, r) => guideRoomKey(s, r) === 'p3' },
  { id: 'p3.out', when: (s, r, g) => guideRoomKey(s, r) === 'p3' && Boolean(g.noted.lampOut) && !guideGateOpen(r) },
  { id: 'p3.area', trail: [[720, 360], [480, 360]], when: (s, r) => guideRoomKey(s, r) === 'p3' && s.unlocks.forms.includes('area') },
  { id: 'p3.solved', trail: [[880, 360], [1118, 360]], when: (s, r) => guideRoomKey(s, r) === 'p3' && guideGateOpen(r) },
  { id: 'p4.enter', goal: 'Thắp ba đèn một lượt', trail: null, when: (s, r) => guideRoomKey(s, r) === 'p4' },
  { id: 'p4.solved', trail: [[900, 360], [1040, 360]], when: (s, r, g) => guideRoomKey(s, r) === 'p4' && guideGateOpen(r) && g.stuck === 0 },
  { id: 'p4.ice', trail: [[1040, 360], [1118, 360]], when: (s, r) => guideRoomKey(s, r) === 'p4' && s.unlocks.effects.includes('ice') },
  { id: 'd1.water', goal: 'Qua dòng nước', trail: [[140, 360], [380, 360]], when: (s, r) => guideRoomKey(s, r) === 'd1' && s.player.x >= 300 && s.player.x < 400 },
  { id: 'd1.slots', when: (s, r) => guideRoomKey(s, r) === 'd1' && s.unlocks.effects.includes('ice') && s.spellSlots.length === 3 && s.spellSlots.every(sl => sl && sl.effect === 'fire') },
  { id: 'd1.frozen', trail: [[520, 360], [600, 300]], when: (s, r) => guideRoomKey(s, r) === 'd1' && (r.waters || []).some(w => w.isFrozen) },
  { id: 'd1.fall', when: (s, r, g) => guideRoomKey(s, r) === 'd1' && Boolean(g.noted.fall) },
  { id: 'd1.push', goal: 'Đưa đá lên đĩa', trail: [[600, 300], [660, 500]], when: (s, r) => guideRoomKey(s, r) === 'd1' && s.unlocks.effects.includes('push') },
  { id: 'd1.plate', when: (s, r) => guideRoomKey(s, r) === 'd1' && guideDist(s, 880, 500) <= 220 },
  { id: 'd1.exit', goal: 'Đốt lối ra', trail: [[980, 360], [1158, 360]], when: (s, r) => guideRoomKey(s, r) === 'd1' && guideGateOpen(r) && s.player.x >= 940 },
  { id: 's5.mirror', when: (s, r) => guideRoomKey(s, r) === 's5' && Boolean(s.mirror && s.mirror.owned) },
  { id: 's7.delay', when: (s, r) => guideRoomKey(s, r) === 's7' && Boolean(s.glyphs && s.glyphs.delay && s.glyphs.delay.owned) },
  { id: 's9.enter', when: (s, r) => guideRoomKey(s, r) === 's9' },
  { id: 's10.relief', when: (s, r) => {
    if (guideRoomKey(s, r) !== 's10') return false;
    const m = r.mural || r.inscription;
    return Boolean(m && guideDist(s, m.x, m.y) <= 160);
  } }
];

function lineSeconds(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(6, Math.max(4, words * 0.35));
}

function noteGuide(state, name) {
  const g = state.guide;
  if (!g || !g.on) return;
  g.noted[name] = true;
}

function isTrailVisible(state) {
  const g = state.guide;
  if (!g || !g.on || !g.trail || g.trail.length < 2) return false;
  return g.trailLeft > 0 || g.stall >= 6;
}

function setGuideTrail(g, trail) {
  const same = JSON.stringify(trail) === JSON.stringify(g.trail);
  if (same) return;
  g.trail = trail ? trail.map(([x, y]) => [x, y]) : null;
  g.trailLeft = g.trail ? 4 : 0;
  g.stall = 0;
  g.best = Infinity;
}

function showGuideLine(g, id, track = true) {
  const [text, keys] = GUIDE_LINES[id];
  g.line = { id, text, keys: keys ? [...keys] : [], left: lineSeconds(text) };
  if (track && !g.said.includes(id)) g.said.push(id);
}

function queueGuideStep(g, step, index, track = true) {
  if (index > g.step) {
    if (step.goal !== undefined) g.goal = step.goal;
    if (step.trail !== undefined) setGuideTrail(g, step.trail);
    if (step.goal !== undefined || step.trail !== undefined) g.step = index;
  }
  if (!g.line) {
    showGuideLine(g, step.id, track);
  } else if (!g.waiting || index > g.waiting.index) {
    g.waiting = { id: step.id, index, when: step.when, track };
  }
}

function updateGuide(state, room, dt, moved) {
  const g = state.guide;
  if (!g || !g.on) return;

  if (g.room !== state.currentRoomIndex) {
    g.room = state.currentRoomIndex;
    g.line = null;
    g.waiting = null;
    g.goal = '';
    g.trail = null;
    g.trailLeft = 0;
    g.stall = 0;
    g.best = Infinity;
    g.stuck = 0;
    g.step = -1;
    g.noted = {};
    g.idle = 0;
    g.walked = 0;
  }

  if (moved) {
    g.idle = 0;
    g.walked += CONFIG.PLAYER_SPEED * dt;
  } else {
    g.idle += dt;
  }

  if (g.line) {
    g.line.left -= dt;
    if (g.line.left <= 0) {
      g.line = null;
      if (g.waiting) {
        const w = g.waiting;
        g.waiting = null;
        if (!w.when || w.when(state, room, g)) {
          showGuideLine(g, w.id, w.track !== false);
        }
      }
    }
  }

  for (let i = 0; i < GUIDE_STEPS.length; i++) {
    const s = GUIDE_STEPS[i];
    if (
      g.said.includes(s.id) ||
      (g.line && g.line.id === s.id) ||
      (g.waiting && g.waiting.id === s.id) ||
      !s.when(state, room, g)
    ) continue;
    queueGuideStep(g, s, i, true);
  }

  if (guideRoomKey(state, room) === 'p4' && !guideGateOpen(room)) {
    const t = state.roomLog.at(-1)?.time || 0;
    const n = t < 135 ? Math.floor(t / 45) : 3 + Math.floor((t - 135) / 60);
    if (n > g.stuck) {
      g.stuck = n;
      const idx = (n - 1) % 3 + 1;
      if (idx === 2 || guideStrawStanding(room)) {
        const id = `p4.stuck${idx}`;
        const stuckIndex = GUIDE_STEPS.findIndex(s => s.id === 'p4.enter') + 0.5;
        queueGuideStep(g, {
          id,
          when: (_s, r) => !guideGateOpen(r) && (idx === 2 || guideStrawStanding(r))
        }, stuckIndex, false);
      }
    }
  }

  if (g.trailLeft > 0) {
    g.trailLeft = Math.max(0, g.trailLeft - dt);
  }
  if (g.trail && g.trail.length >= 2) {
    const [tx, ty] = g.trail[g.trail.length - 1];
    const dist = Math.hypot(state.player.x - tx, state.player.y - ty);
    if (dist < g.best - 1e-6) {
      g.best = dist;
      g.stall = 0;
    } else {
      g.stall += dt;
    }
  } else {
    g.stall = 0;
    g.best = Infinity;
  }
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
  state.isMenuOpen = false;
  state.startRoom = PROLOGUE_ROOM;
  state.unlocks = noUnlocks();
  state.guide = createGuide(true);
  state.spellSlots = [null, null, null];
  state.selectedSlot = 0;
  state.stats = { time: 0, resets: 0, casts: 0, hints: 0 };
  state.firsts = { move: null, cast: null, craft: null };
  state.lastResetReason = null;
  state.roomLog = [];
  state.reactionLogs = [];
  state.events = [];
  initRoom(state, PROLOGUE_ROOM);
}

function skipPrologue(state) {
  state.isMenuOpen = false;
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
