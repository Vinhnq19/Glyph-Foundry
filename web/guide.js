"use strict";
// guide.js — unlock state, pickups, prologue start/skip, guide lines, room intro and craft guidance.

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
    keys: [],
    keysLeft: 0,
    toTry: [], // glyph ids just gained and not yet put in a slot
    tried: false, // one of them was slotted while the panel is open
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
  'p2.water': ['Đạn lửa chạm mặt nước là tắt ngấm, phải tìm chữ khác đưa lửa qua thôi.'],
  'p2.beam': ['Đây là chữ Tia, nó soi thẳng qua mặt nước chứ không bị nuốt như Đạn.'],
  'p2.craft': ['Ngươi lại bàn khắc ghép Tia với Lửa xem, hai chữ sẽ thành một phép mới.', ['E']],
  'p2.lit': ['Đèn sáng lại rồi, cổng đồng nghe thấy nên cũng chịu mở cho ngươi.'],
  'p3.enter': ['Mấy ngọn đèn này nằm rải quanh đây, ngươi thử thắp hết lên xem.'],
  'p3.out': ['Chúng quen sáng cùng nhau, thắp lẻ từng ngọn thì lại tắt thôi.'],
  'p3.area': ['Đây là chữ Sóng, nó tỏa ra khắp xung quanh chỗ ngươi đứng.', ['E']],
  'p3.craft': ['Ngươi trở lại bàn khắc, trao Lửa cho nó rồi thử xem.', ['E']],
  'p3.solved': ['Ta nhớ ngày trước chỗ này đêm nào cũng sáng như vậy.'],
  'p4.enter': ['Chỗ này ta không chỉ nữa, ngươi cứ thong thả mà nghĩ.'],
  'p4.keys': ['Cần đổi phép thì ngươi bấm 1, 2 hoặc 3, đũa sẽ nghe theo.'],
  'p4.stuck1': ['Đứng chỗ nào cũng sót một ngọn, ngươi có thấy lạ không?'],
  'p4.stuck2': ['Ta nhớ có một chỗ đứng với tới được hết mọi ngọn đèn.'],
  'p4.stuck3': ['Hình như chỗ ấy có ai ngồi sẵn, à không, chỉ là bụi rơm thôi.'],
  'p4.solved': ['Lần này ta có giúp gì đâu, là ngươi tự tìm ra đấy.'],
  'p4.ice': ['Chữ Băng đây mà, ta cứ tưởng nó đã mất từ lâu rồi.'],
  'p4.craft': ['Phòng kế có bàn khắc, sang đó ngươi hẵng ghép thử chữ này.'],
  'd1.water': ['Nước ở đây sâu lắm, phải làm nó đông lại thì mới qua được.'],
  'd1.slots': ['Đạn, Tia, Sóng đều mang Lửa cả rồi, ngươi phải đổi một chữ sang Băng.', ['E']],
  'd1.frozen': ['Băng chỉ giữ được một lúc, nhưng khi ngươi còn đứng trên thì nó không tan.'],
  'd1.fall': ['Không sao đâu, nước ở đây chỉ đưa ngươi về chỗ cũ thôi.'],
  'd1.push': ['Còn đây là chữ Đẩy, đá nặng mấy gặp nó cũng phải nhích.', ['E']],
  'd1.craft': ['Ngươi lại bàn khắc gần đây lấy chữ Đẩy, nhớ chừa lại một phép Lửa nhé.', ['E']],
  'd1.plate': ['Cái đĩa kia cần có vật nặng đè lên thì cổng mới mở.'],
  'd1.exit': ['Từ đây ta sẽ ít nói hơn, ngươi nhớ đọc những lời khắc trên đá.'],
  's5.mirror': ['Tấm gương này kén chỗ đặt lắm, ngươi thử xoay nó vài hướng xem.', ['F', 'Q']],
  's7.delay': ['Chữ này thì ta chịu, ngươi dùng thử rồi kể lại cho ta nghe.'],
  's7.craft': ['Cứ đem nó lại bàn khắc, gắn vào một phép ngươi đang có.', ['E']],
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
  { id: 'p1.name', when: (s, r, g) => guideRoomKey(s, r) === 'p1' && !s.unlocks.casting && g.said.includes('p1.wake') && !g.line },
  { id: 'p1.follow', when: (s, r, g) => guideRoomKey(s, r) === 'p1' && !s.unlocks.casting && g.said.includes('p1.name') && !g.line },
  { id: 'p1.idle', when: (s, r, g) => guideRoomKey(s, r) === 'p1' && g.idle >= 6 && !s.unlocks.casting },
  { id: 'p1.wand', goal: 'Nhặt cây đũa', trail: [[420, 360], [640, 440]], when: (s, r) => guideRoomKey(s, r) === 'p1' && !s.unlocks.casting && guideNearWand(s, r, 120) },
  { id: 'p1.fire', goal: 'Đốt bụi rơm chắn lối', trail: [[640, 440], [900, 360]], when: (s, r) => guideRoomKey(s, r) === 'p1' && s.unlocks.casting },
  { id: 'p1.straw', when: (s, r, g) => guideRoomKey(s, r) === 'p1' && s.unlocks.casting && g.said.includes('p1.fire') && !g.line && guideStrawStanding(r) },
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
  { id: 'p3.craft', when: (s, r, g) => guideRoomKey(s, r) === 'p3' && s.unlocks.forms.includes('area') && g.said.includes('p3.area') && !g.line && !guideHolds(s, 'area') },
  { id: 'p3.solved', trail: [[880, 360], [1118, 360]], when: (s, r) => guideRoomKey(s, r) === 'p3' && guideGateOpen(r) },
  { id: 'p4.enter', goal: 'Thắp ba đèn một lượt', trail: null, when: (s, r) => guideRoomKey(s, r) === 'p4' },
  { id: 'p4.keys', when: (s, r, g) => guideRoomKey(s, r) === 'p4' && g.said.includes('p4.enter') && !g.line },
  { id: 'p4.solved', trail: [[900, 360], [1040, 360]], when: (s, r, g) => guideRoomKey(s, r) === 'p4' && guideGateOpen(r) && g.stuck === 0 },
  { id: 'p4.ice', trail: [[1040, 360], [1118, 360]], when: (s, r) => guideRoomKey(s, r) === 'p4' && s.unlocks.effects.includes('ice') },
  { id: 'p4.craft', when: (s, r, g) => guideRoomKey(s, r) === 'p4' && s.unlocks.effects.includes('ice') && g.said.includes('p4.ice') && !g.line && !guideHolds(s, 'ice') },
  { id: 'd1.water', goal: 'Qua dòng nước', trail: [[140, 360], [380, 360]], when: (s, r) => guideRoomKey(s, r) === 'd1' && s.player.x >= 300 && s.player.x < 400 },
  { id: 'd1.slots', when: (s, r) => guideRoomKey(s, r) === 'd1' && s.unlocks.effects.includes('ice') && s.spellSlots.length === 3 && s.spellSlots.every(sl => sl && sl.effect === 'fire') },
  { id: 'd1.frozen', trail: [[520, 360], [600, 300]], when: (s, r) => guideRoomKey(s, r) === 'd1' && (r.waters || []).every(w => w.isFrozen) },
  { id: 'd1.fall', when: (s, r, g) => guideRoomKey(s, r) === 'd1' && Boolean(g.noted.fall) },
  { id: 'd1.push', goal: 'Đưa đá lên đĩa', trail: [[600, 300], [660, 500]], when: (s, r) => guideRoomKey(s, r) === 'd1' && s.unlocks.effects.includes('push') },
  { id: 'd1.craft', when: (s, r, g) => guideRoomKey(s, r) === 'd1' && s.unlocks.effects.includes('push') && g.said.includes('d1.push') && !g.line && !guideHolds(s, 'push') },
  { id: 'd1.plate', when: (s, r) => guideRoomKey(s, r) === 'd1' && guideDist(s, 880, 500) <= 220 },
  { id: 'd1.exit', goal: 'Đốt lối ra', trail: [[980, 360], [1158, 360]], when: (s, r) => guideRoomKey(s, r) === 'd1' && guideGateOpen(r) && s.player.x >= 940 },
  { id: 's5.mirror', when: (s, r) => guideRoomKey(s, r) === 's5' && Boolean(s.mirror && s.mirror.owned) },
  { id: 's7.delay', when: (s, r) => guideRoomKey(s, r) === 's7' && Boolean(s.glyphs && s.glyphs.delay && s.glyphs.delay.owned) },
  { id: 's7.craft', when: (s, r, g) => guideRoomKey(s, r) === 's7' && Boolean(s.glyphs && s.glyphs.delay && s.glyphs.delay.owned) && g.said.includes('s7.delay') && !g.line && !guideHolds(s, 'delay') },
  { id: 's9.enter', when: (s, r) => guideRoomKey(s, r) === 's9' },
  { id: 's10.relief', when: (s, r) => {
    if (guideRoomKey(s, r) !== 's10') return false;
    const m = r.mural || r.inscription;
    return Boolean(m && guideDist(s, m.x, m.y) <= 160);
  } }
];

// True when some slot carries the glyph, as its form, element or modifier.
function guideHolds(state, id) {
  return state.spellSlots.some(sl => sl && [sl.form, sl.effect, sl.modifier].includes(id));
}

function isGuideTalking(state) {
  return Boolean(state.guide && state.guide.on && state.guide.line);
}

// A line or a room intro is on screen: play stands still.
function isStoryUp(state) {
  return Boolean(state.intro) || isGuideTalking(state);
}

function skipIntro(state) {
  state.intro = null;
}

// Called by initRoom: no line outlives its room, and a newly entered main room shows its inscription.
function enterGuideRoom(state, room, roomIndex) {
  const g = state.guide;
  state.intro = null;
  if (!g) return;
  g.line = null;
  g.waiting = null;
  g.keys = [];
  g.keysLeft = 0;
  if (!g.on) return;
  if (room.inscription && state.introRoom !== roomIndex) {
    const { text } = room.inscription;
    const t = Math.min(6, Math.max(3.5, text.trim().split(/\s+/).length * 0.3));
    state.intro = { title: room.titleVi, text, left: t, total: t };
    if (!state.readInscriptions.includes(roomIndex + 1)) state.readInscriptions.push(roomIndex + 1);
  }
  state.introRoom = roomIndex;
}

// The first glyph still to be tried, and the nearest crafting table here; null when there is none to lead to.
// P4 is left out: the next room's table is closer.
function getCraftTask(state) {
  const g = state.guide;
  if (!g || !g.on || !g.toTry.length || !canCraft(state)) return null;
  const room = state.rooms[state.currentRoomIndex];
  if (guideRoomKey(state, room) === 'p4') return null;
  // The nearest table, but never across water while there is one on this side.
  const water = (room.waters || []).filter(w => !w.isFrozen);
  const p = state.player;
  const wet = s => (hasLineOfSight(p.x, p.y, s.x, s.y, water) ? 0 : 1);
  const [spot] = [...(room.craftSpots || [])].sort((a, b) =>
    wet(a) - wet(b) || guideDist(state, a.x, a.y) - guideDist(state, b.x, b.y));
  return spot ? { id: g.toTry[0], spot: { x: spot.x, y: spot.y } } : null;
}

// Which button of the open crafting panel to press next.
function getCraftArrow(state) {
  if (!state.isCraftingOpen || !state.guide || !state.guide.on) return null;
  const task = getCraftTask(state);
  if (!task) return state.guide.tried ? { form: null, pick: 'close' } : null;
  const { id } = task;
  const u = state.unlocks;
  // Ice goes on the beam first: it freezes a whole stream at once, a projectile only one tile.
  const order = id === 'ice' ? ['beam', 'projectile', 'area'] : Object.keys(FORMS);
  const forms = order.filter(f => u.forms.includes(f));
  const held = form => state.spellSlots.find(sl => sl && sl.form === form);
  if (id === 'delay') {
    const spell = state.spellSlots[state.selectedSlot] || state.spellSlots.find(Boolean);
    return spell ? { form: spell.form, pick: id } : null;
  }
  if (forms.includes(id)) return { form: id, pick: u.effects[0] };
  // An element: give up a doubled one first, then fill an empty form.
  const doubled = forms.find(f => held(f) && forms.some(o => o !== f && held(o)?.effect === held(f).effect));
  return { form: doubled || forms.find(f => !held(f)) || forms.at(-1), pick: id };
}

// The light trail to draw: to the crafting table while there is a glyph to try, else the step's own.
function getGuideTrail(state) {
  const task = getCraftTask(state);
  if (task) {
    const { x, y } = task.spot;
    return guideDist(state, x, y) > CONFIG.CRAFT_RANGE ? [[state.player.x, state.player.y], [x, y]] : null;
  }
  return isTrailVisible(state) ? state.guide.trail : null;
}

const CRAFT_GOAL_NAMES = { beam: 'Tia', area: 'Sóng', ice: 'Băng', push: 'Đẩy', delay: 'lạ' };

function getGuideGoal(state) {
  const task = getCraftTask(state);
  if (task) return { text: `Lại bàn khắc thử chữ ${CRAFT_GOAL_NAMES[task.id]}`, sticky: true };
  return { text: state.guide.goal, sticky: false };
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
  g.line = { id, text, keys: keys ? [...keys] : [] };
  g.keys = [...g.line.keys];
  g.keysLeft = 0;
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

function scanGuideSteps(state, room, g) {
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
}

// The player has read the line: show the next one of the conversation, if any.
function continueGuide(state) {
  if (!isGuideTalking(state)) return;
  const g = state.guide;
  const room = state.rooms[state.currentRoomIndex];
  g.line = null;
  g.keysLeft = g.keys.length ? 5 : 0;
  const w = g.waiting;
  g.waiting = null;
  if (w && (!w.when || w.when(state, room, g))) showGuideLine(g, w.id, w.track !== false);
  scanGuideSteps(state, room, g);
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

  if (!g.line && g.keysLeft > 0) {
    g.keysLeft -= dt;
    if (g.keysLeft <= 0) g.keys = [];
  }

  scanGuideSteps(state, room, g);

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

  // The trail to the crafting table stands in for the step's own, which waits.
  if (getCraftTask(state)) return;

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
  // The wand's own glyphs need no lesson at the table.
  const lead = state.guide.on && u.casting;
  const gain = (list, id) => {
    if (list.includes(id)) return;
    list.push(id);
    if (lead) state.guide.toTry.push(id);
  };
  if (grant.casting) u.casting = true;
  for (const f of grant.forms || []) gain(u.forms, f);
  for (const e of grant.effects || []) gain(u.effects, e);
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
  state.introRoom = null;
  state.intro = null;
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
  if (state.guide.on) state.guide.toTry = ['ice'];
  initRoom(state, 0);
}
