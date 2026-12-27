"use strict";
// config.js

const CONFIG = {
  CANVAS_WIDTH: 1280,
  CANVAS_HEIGHT: 720,
  PLAYER_SPEED: 180,
  PLAYER_MAX_HP: 5,
  PLAYER_RADIUS: 14,
  PLAYER_GRACE_PERIOD: 1.0,
  SPELL_COOLDOWNS: {
    'projectile-fire': 1.2, 'projectile-ice': 1.8, 'projectile-push': 0.8,
    'beam-fire': 1.8, 'beam-ice': 1.5, 'beam-push': 1.2,
    'area-fire': 2.0, 'area-ice': 1.8, 'area-push': 1.5
  },
  PROJECTILE_RANGE: 480,
  PROJECTILE_SPEED: 500,
  PROJECTILE_RADIUS: 8,
  BEAM_RANGE: 400,
  BEAM_WIDTH: 16,
  BEAM_DURATION: 0.18,
  MAX_BENDS: 4,
  CRAFT_RANGE: 80, // px from the player to a crafting table
  ICE_DURATION: 7,
  ICE_WARNING: 1.5, // the last seconds of ICE_DURATION
  LAMP_FLARE: 0.8, // how long a lamp lit without the rest of its group stays alight
  GLYPH_RADIUS: 14,
  AREA_RADIUS: 140,
  AREA_DURATION: 0.22,
  CRATE_PUSH_DISTANCE: 40,
  // Speeds in px/s, push in px, boss times in seconds.
  ENEMIES: {
    guard: { name: 'Lính Đá Rêu', hp: 3, speed: 90, push: 100 },
    shield: { name: 'Lính Mang Cửa', hp: 1, speed: 55, push: 100 },
    boss: { name: 'Kẻ Giữ Vết Nứt', hp: 3, speeds: [80, 90, 100], push: 40, stun: 1.0, freezeImmunity: 5.0 }
  },
  SHIELD_HALF_ANGLE: Math.PI / 3,
  FIRE_DAMAGE: 1,
  FREEZE_DURATION: 5.0,
  STRIKE_WINDUP: 0.5, // seconds an enemy in contact stands and warns before the blow
  CRATE_SIZE: 40,
  DUMMY_RADIUS: 18,
  INSCRIPTION_RANGE: 80,
  INSCRIPTION_FADE: 0.4
};

const FORMS = {
  projectile: { id: 'projectile', nameVi: 'Đạn Thần', icon: '✦', tag: 'Bắn thẳng' },
  beam: { id: 'beam', nameVi: 'Tia Năng Lượng', icon: '━', tag: 'Xuyên thấu' },
  area: { id: 'area', nameVi: 'Sóng Chấn Động', icon: '◎', tag: 'Xung quanh' }
};

const EFFECTS = {
  fire: { id: 'fire', nameVi: 'Hỏa Viêm', icon: '🔥', color: '#ff7722', tag: 'Sát thương & Đốt' },
  ice: { id: 'ice', nameVi: 'Băng Hàn', icon: '❄', color: '#3cd7ff', tag: 'Đóng băng & Nước hóa đá' },
  push: { id: 'push', nameVi: 'Xung Lực', icon: '💨', color: '#c060ff', tag: 'Đẩy lùi vật thể' }
};

const MODIFIERS = {
  delay: { id: 'delay', nameVi: 'Trễ', icon: '⧖', desc: 'Trễ: phép neo tại chỗ và hướng lúc bấm. Bắn lại ô đó thì phép nổ từ chỗ đã neo.' }
};

function getSpellDescription(form, effect) {
  const descriptions = {
    'projectile-fire': 'Bắn một quả cầu lửa tầm xa (480 đơn vị). Gây 1 sát thương lửa lên mục tiêu đầu tiên, thiêu rụi gỗ hoặc làm tan băng.',
    'projectile-ice': 'Bắn một quả cầu băng tầm xa. Đóng băng mục tiêu đầu tiên: đóng băng kẻ địch 5 giây, biến nước thành băng để bước qua trong 7 giây.',
    'projectile-push': 'Bắn luồng xung lực tầm xa. Đẩy mục tiêu đầu tiên theo hướng bắn: khối đá lùi 1 ô theo 4 hướng thẳng (trên băng thì trượt), kẻ địch lùi 2,5 ô (trùm 1 ô).',
    'beam-fire': 'Phóng tia lửa xuyên thấu tầm trung (400 đơn vị). Gây sát thương lửa lên mọi mục tiêu trên đường truyền trước khi gặp tường chắn.',
    'beam-ice': 'Phóng tia băng giá tầm trung. Đóng băng tất cả kẻ địch và mặt nước (trong 7 giây) dọc theo tia truyền trước khi bị tường ngăn.',
    'beam-push': 'Phóng tia áp lực tầm trung. Đẩy mọi mục tiêu trên đường truyền theo hướng ngắm: khối đá 1 ô theo 4 hướng thẳng (trên băng thì trượt), kẻ địch 2,5 ô (trùm 1 ô).',
    'area-fire': 'Tỏa vòng lửa tròn (bán kính 140 đơn vị) quanh cơ thể. Gây sát thương lửa lên mọi mục tiêu không bị tường che khuất.',
    'area-ice': 'Tỏa sương băng cực lạnh quanh cơ thể (bán kính 140 đơn vị). Đóng băng nước (trong 7 giây) và kẻ địch xung quanh trong tầm nhìn.',
    'area-push': 'Bùng nổ sóng đẩy xung kích (bán kính 140 đơn vị). Đẩy mọi mục tiêu ra xa người thi triển: khối đá 1 ô theo 4 hướng thẳng (trên băng thì trượt), kẻ địch 2,5 ô (trùm 1 ô).'
  };
  return descriptions[`${form}-${effect}`] || 'Cổ ngữ chưa xác định.';
}

function validateBlueprint(bp) {
  if (!bp || typeof bp !== 'object') return false;
  if (bp.version !== 1 && bp.version !== 2) return false;
  if (bp.version === 2 && bp.modifier !== null && !Object.keys(MODIFIERS).includes(bp.modifier)) return false;
  if (!['projectile', 'beam', 'area'].includes(bp.form)) return false;
  if (!['fire', 'ice', 'push'].includes(bp.effect)) return false;
  return true;
}

// A valid blueprint in the version 2 shape. Version 1 had no modifier.
function normalizeBlueprint(bp) {
  return { version: 2, form: bp.form, effect: bp.effect, modifier: bp.version === 2 ? bp.modifier : null };
}
