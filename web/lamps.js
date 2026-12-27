"use strict";
// lamps.js: lamps of one gate (the same linkedGateId) stay lit only when one cast lights them all.
// A lamp is { id, x, y, width, height, linkedGateId }; play adds isLit, flare (seconds left),
// litBy (the last cast that reached it) and count (how many of its group that cast reached).

const getLampGroup = (room, gateId) => room.lamps.filter(lamp => lamp.linkedGateId === gateId);

function hitLamp(state, room, castId, effect, lamp) {
  if (lamp.isLit) return;
  if (effect !== 'fire') {
    const notice = 'Đèn chỉ bắt lửa.';
    if (state.reactionLogs[0]?.text !== notice) addLog(state, notice);
    return;
  }
  lamp.litBy = castId;
  lamp.flare = CONFIG.LAMP_FLARE;
  pushEvent(state, 'lamp');
  const group = getLampGroup(room, lamp.linkedGateId);
  const reached = group.filter(other => other.litBy === castId);
  for (const other of reached) other.count = reached.length;
  if (reached.length < group.length) return;
  for (const other of group) Object.assign(other, { isLit: true, flare: 0 });
  pushEvent(state, 'lampsLit');
  addFloatingText(state, 'CÙNG SÁNG!', lamp.x + lamp.width / 2, lamp.y - 8, '#ffdf7a', 2);
  addLog(state, 'Cả bộ đèn bén lửa trong cùng một lần và cháy mãi.');
}

// A lamp whose group was not all reached by one cast dies, and says how many that cast reached:
// once for each cast and group.
function updateLamps(state, room, dt) {
  const said = new Set();
  for (const lamp of room.lamps) {
    if (!(lamp.flare > 0)) continue;
    lamp.flare -= dt;
    if (lamp.flare > 1e-9) continue;
    lamp.flare = 0;
    const key = `${lamp.linkedGateId}:${lamp.litBy}`;
    if (said.has(key)) continue;
    said.add(key);
    const count = `${lamp.count}/${getLampGroup(room, lamp.linkedGateId).length}`;
    pushEvent(state, 'lampOut');
    noteGuide(state, 'lampOut');
    addFloatingText(state, `TẮT — MỚI ${count}`, lamp.x + lamp.width / 2, lamp.y - 8, '#e8e0c8', 1.6);
    addLog(state, `Một lần thi triển mới chạm ${count} đèn cùng dây: đèn tắt.`);
  }
}
