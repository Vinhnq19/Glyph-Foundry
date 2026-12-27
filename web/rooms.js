"use strict";
// rooms.js

// Wall inscriptions from the Khu 1 story design (section 3), keyed by room number (index + 1).
const INSCRIPTIONS = {
  1: 'Gửi người đến sau: Chớ chỉ ghi nhớ lời tiền nhân. Hãy tự mình vấn thế, lắng nghe vạn vật hồi âm.',
  2: 'Thủy giữ được đá, nhưng chẳng thể giữ nổi ánh sáng.',
  3: 'Vạn dòng phân nhánh, chung một cội nguồn.',
  4: 'Đá vốn vô tri, nay lại đứng canh lối về.',
  5: 'Gương không sinh quang, chỉ dẫn quang sang lối khác.',
  6: 'Cửa mở khi có người ở lại. Bạn ta đã chọn ở lại nơi này.',
  7: 'Gieo lời nơi đây, đơm hoa nơi khác.',
  8: 'Đơn đăng rồi tắt, quần đăng nhớ nhau.',
  9: 'Nó không giữ báu vật, mà canh giữ vết thương của thế gian.',
  10: 'Hỏa, Băng, Lực, vốn đồng nhất thể. Vậy những mảnh còn lại đang ở phương nào?'
};

function createRooms() {
  return [
    {
      id: 0,
      key: 'd1',
      titleVi: 'Đoạn 1: Cửa Di Tích',
      objectiveVi: 'Nước sâu chắn lối đông. Qua nước, đưa tảng đá lên đĩa, rồi đốt lối ra.',
      hints: [
        'Nước không có cầu. Lời nào làm nước đứng lại?',
        'Ở bàn khắc, đổi một hình thái sang Băng Hàn rồi đóng cả hai cột nước.',
        'Ở bàn tại mốc, đổi thêm một hình thái sang Xung Lực, đẩy đá hai lần; đốt rào bằng hình thái còn giữ Hỏa Viêm.'
      ],
      playerSpawn: { x: 140, y: 360 },
      craftSpots: [{ id: 'craft_r1_in', x: 140, y: 360 }, { id: 'craft_r1_mark', x: 520, y: 360 }],
      walls: [
        { id: 'w_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w_right', x: 1216, y: 40, width: 24, height: 640 },
        // The stone's lane: two sides, a stop at the east end and two nubs that keep the player out.
        { id: 'w_lane_top', x: 720, y: 456, width: 200, height: 24 },
        { id: 'w_lane_bottom', x: 720, y: 520, width: 200, height: 24 },
        { id: 'w_lane_end', x: 900, y: 480, width: 20, height: 40 },
        { id: 'w_lane_nub_top', x: 716, y: 480, width: 4, height: 8 },
        { id: 'w_lane_nub_bottom', x: 716, y: 512, width: 4, height: 8 },
        // A screen before the lane's mouth: without it a Push from the ice or the west bank reaches the stone.
        { id: 'w_lane_screen', x: 560, y: 440, width: 24, height: 120 },
        { id: 'w_gate_top', x: 920, y: 64, width: 24, height: 236 },
        { id: 'w_gate_bottom', x: 920, y: 420, width: 24, height: 236 },
        { id: 'w_exit_top', x: 1040, y: 64, width: 24, height: 236 },
        { id: 'w_exit_bottom', x: 1040, y: 420, width: 24, height: 236 }
      ],
      dummy: null,
      crates: [{ id: 'stone_r1', x: 780, y: 480, width: 40, height: 40 }],
      woods: [{ id: 'wood_exit', x: 1040, y: 300, width: 24, height: 120, hp: 1, destroyed: false }],
      waters: [
        { id: 'water_s1', x: 400, y: 64, width: 40, height: 592, isFrozen: false },
        { id: 'water_s2', x: 440, y: 64, width: 40, height: 592, isFrozen: false }
      ],
      plates: [{ id: 'plate_r1d', x: 860, y: 480, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r1d' }],
      gates: [{ id: 'gate_r1d', x: 920, y: 300, width: 24, height: 120, isOpen: false, requires: ['plate'] }],
      spikes: [],
      enemy: null,
      checkpoint: { x: 488, y: 64, width: 8, height: 592, spawn: { x: 520, y: 360 } },
      pickups: [{ id: 'glyph_push', x: 600, y: 300, grant: { effects: ['push'] } }],
      inscription: { x: 250, y: 560, text: INSCRIPTIONS[1] },
      exit: { id: 'exit_0', x: 1140, y: 320, width: 36, height: 80, targetRoom: 1, isOpen: true }
    },
    {
      id: 1,
      titleVi: 'Đoạn 2: Khe Suối',
      objectiveVi: 'Tảng đá ngủ bên kia mặt nước. Có lời bị nước nuốt mất, có lời lướt qua được. Đánh thức nó, đưa nó lên đĩa, và cổng đồng sẽ nghe. Sau cổng còn một dòng suối không cầu.',
      hints: [
        'Khối đá nằm trong một ngăn hẹp, và lối vào phía tây của ngăn ngập nước. Sau cổng, dòng suối không có cầu: nhớ xem lời nào từng làm nước đứng yên.',
        'Nước chặn Đạn Thần, còn Tia Năng Lượng lướt qua được. Băng Hàn làm nước đóng thành lối đi, nhưng băng sẽ tan. Trên suối, Đạn Thần chỉ đóng phần nước nó chạm trước.',
        'Đứng trước mặt nước ở miệng ngăn, bắn Tia Năng Lượng + Xung Lực về phía đông nhiều lần cho đá lên đĩa. Ra tới suối, khắc lại ở bàn bên bờ nếu cần, đứng sẵn ở bờ, làm đóng băng cả bề ngang suối rồi mới bước.'
      ],
      playerSpawn: { x: 140, y: 360 },
      craftSpots: [{ id: 'craft_r2_in', x: 140, y: 360 }, { id: 'craft_r2_mark', x: 1008, y: 360 }],
      walls: [
        { id: 'w1_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w1_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w1_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w1_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w1_part_top', x: 960, y: 40, width: 24, height: 260 },
        { id: 'w1_part_bottom', x: 960, y: 420, width: 24, height: 260 },
        { id: 'w1_cell_top', x: 400, y: 280, width: 384, height: 24 },
        { id: 'w1_cell_bottom', x: 400, y: 416, width: 384, height: 24 },
        { id: 'w1_cell_end', x: 760, y: 304, width: 24, height: 112 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_r1', x: 560, y: 340, width: 40, height: 40 }
      ],
      woods: [],
      waters: [
        { id: 'water_r1', x: 400, y: 304, width: 40, height: 112, isFrozen: false },
        // The stream across the eastern hall, two tiles wide. Each column is one piece from wall to wall,
        // so there is no line where a beam freezes under one foot and not under the other.
        { id: 'water_stream_0', x: 1032, y: 64, width: 40, height: 592, isFrozen: false },
        { id: 'water_stream_1', x: 1072, y: 64, width: 40, height: 592, isFrozen: false }
      ],
      plates: [
        { id: 'plate_r1', x: 700, y: 336, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_r1' }
      ],
      gates: [
        { id: 'gate_r1', x: 960, y: 300, width: 24, height: 120, isOpen: false, requires: ['plate'] }
      ],
      spikes: [],
      enemy: null,
      inscription: { x: 84, y: 360, text: INSCRIPTIONS[2] },
      // Between the gate and the stream: a fall into it comes back to the bank.
      checkpoint: { x: 1000, y: 64, width: 8, height: 592, spawn: { x: 1008, y: 360 } },
      exit: { id: 'exit_1', x: 1130, y: 320, width: 36, height: 80, targetRoom: 2, isOpen: true }
    },
    // Two ways east. Above, a lane one cell high: the stone slides onto the plate only if all 7 tiles
    // of its canal are frozen at once. Below, a wooden door that every line reaches over a pool.
    {
      id: 2,
      titleVi: 'Đoạn 3: Ngã Ba Suối',
      objectiveVi: 'Hai cánh cửa, một dòng nước. Cổng đồng đợi sức nặng của đá, rào gỗ đợi lửa. Cửa nào mở, lối ấy là đúng.',
      hints: [
        'Có hai lối sang đông, lối nào cũng vướng nước. Hãy bắn thử và để ý thứ bạn bắn ra dừng lại ở đâu.',
        'Đạn Thần bị nước chặn, còn Tia Năng Lượng và Sóng Chấn Động lướt qua được.',
        'Lối trên: khối đá chỉ tới đĩa khi cả dòng nước đóng băng cùng một lúc; Tia đi xuyên được khối đá. Lối dưới: đốt rào gỗ qua hồ bằng Tia hoặc Sóng Lửa, rồi tìm cách đi qua mặt nước.'
      ],
      playerSpawn: { x: 140, y: 360 },
      craftSpots: [{ id: 'craft_r3_in', x: 140, y: 360 }],
      walls: [
        { id: 'w2_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w2_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w2_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w2_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w2_part_top', x: 960, y: 64, width: 24, height: 76 },
        { id: 'w2_part_middle', x: 960, y: 220, width: 24, height: 220 },
        { id: 'w2_part_bottom', x: 960, y: 560, width: 24, height: 96 },
        // The stone's lane and the stop behind its plate.
        { id: 'w2_lane_top', x: 360, y: 128, width: 400, height: 24 },
        { id: 'w2_lane_bottom', x: 360, y: 208, width: 400, height: 24 },
        { id: 'w2_lane_stop', x: 760, y: 128, width: 24, height: 104 },
        // The stone's seat: a push aimed steeply cannot nudge it off its row.
        { id: 'w2_seat_top', x: 400, y: 152, width: 40, height: 8 },
        { id: 'w2_seat_bottom', x: 400, y: 200, width: 40, height: 8 },
        // The pocket around the pool.
        { id: 'w2_pool_top', x: 840, y: 416, width: 120, height: 24 },
        { id: 'w2_pool_bottom', x: 840, y: 560, width: 120, height: 24 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_r3', x: 400, y: 160, width: 40, height: 40 }
      ],
      woods: [
        { id: 'wood_r3', x: 960, y: 440, width: 24, height: 120, hp: 1, destroyed: false }
      ],
      waters: [
        { id: 'canal_r3_1', x: 440, y: 160, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r3_2', x: 480, y: 160, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r3_3', x: 520, y: 160, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r3_4', x: 560, y: 160, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r3_5', x: 600, y: 160, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r3_6', x: 640, y: 160, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r3_7', x: 680, y: 160, width: 40, height: 40, isFrozen: false },
        { id: 'pool_r3_1', x: 840, y: 440, width: 40, height: 120, isFrozen: false },
        { id: 'pool_r3_2', x: 880, y: 440, width: 40, height: 120, isFrozen: false },
        { id: 'pool_r3_3', x: 920, y: 440, width: 40, height: 120, isFrozen: false }
      ],
      plates: [
        { id: 'plate_r3', x: 720, y: 160, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r3' }
      ],
      gates: [
        { id: 'gate_r3', x: 960, y: 140, width: 24, height: 80, isOpen: false, requires: ['plate'] }
      ],
      spikes: [],
      enemy: null,
      inscription: { x: 236, y: 360, text: INSCRIPTIONS[3] },
      exit: { id: 'exit_2', x: 1140, y: 320, width: 36, height: 80, targetRoom: 3, isOpen: true }
    },
    // One canal does both jobs. The stone slides west along it onto the plate, and the guard's room
    // opens nowhere else: frozen, the canal is its bridge too. The wall south of the canal holds a
    // guard that walks at a player behind it on the ice, so where the player stands decides whether
    // it is still there at the thaw.
    {
      id: 3,
      titleVi: 'Đoạn 4: Trạm Gác Cũ',
      objectiveVi: 'Cổng đồng đòi đủ hai điều mới chịu mở: đá nằm yên trên đĩa, và Lính Đá Rêu đã đổ xuống.',
      hints: [
        'Trước khi bắn gì, hãy đi qua đi lại và nhìn Lính Đá Rêu: nó di chuyển theo bạn ra sao?',
        'Lính Đá Rêu đi thẳng về phía bạn, kể cả lên mặt băng. Băng tan thì thứ còn đứng trên đó sẽ chìm.',
        'Đóng băng cả dòng bằng Tia Băng rồi đẩy đá. Lớp băng đó cũng là cầu của lính: hãy đứng sao cho tường chắn giữ nó trên cầu.'
      ],
      playerSpawn: { x: 140, y: 500 },
      craftSpots: [{ id: 'craft_r4_in', x: 140, y: 500 }],
      walls: [
        { id: 'w3_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w3_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w3_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w3_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w3_part_top', x: 980, y: 40, width: 24, height: 250 },
        { id: 'w3_part_bot', x: 980, y: 430, width: 24, height: 250 },
        // The solid north around the guard's room.
        { id: 'w3_north_west', x: 64, y: 64, width: 376, height: 256 },
        { id: 'w3_north_back', x: 440, y: 64, width: 280, height: 96 },
        { id: 'w3_north_east', x: 720, y: 64, width: 260, height: 256 },
        // A 6 px step under it: a player in the nook then stands low enough for the guard to get
        // round the corner at (720, 320) and off the ice.
        { id: 'w3_nook_step', x: 760, y: 320, width: 114, height: 6 },
        { id: 'w3_plate_stop', x: 376, y: 320, width: 24, height: 40 },
        { id: 'w3_breakwater', x: 400, y: 360, width: 380, height: 40 },
        // Ends the stone's nook: from anywhere in it a beam reaches the far end of the canal.
        { id: 'w3_nook_end', x: 874, y: 320, width: 106, height: 40 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_guardian', x: 720, y: 320, width: 40, height: 40 }
      ],
      woods: [],
      waters: [
        { id: 'canal_r4_1', x: 440, y: 320, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r4_2', x: 480, y: 320, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r4_3', x: 520, y: 320, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r4_4', x: 560, y: 320, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r4_5', x: 600, y: 320, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r4_6', x: 640, y: 320, width: 40, height: 40, isFrozen: false },
        { id: 'canal_r4_7', x: 680, y: 320, width: 40, height: 40, isFrozen: false }
      ],
      plates: [
        { id: 'plate_guardian', x: 400, y: 320, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_guardian' }
      ],
      gates: [
        { id: 'gate_guardian', x: 980, y: 290, width: 24, height: 140, isOpen: false, requires: ['plate', 'enemy'] }
      ],
      spikes: [
        { id: 'spike_1', x: 780, y: 450, width: 100, height: 60 }
      ],
      enemy: {
        id: 'guardian_enemy',
        kind: 'guard',
        x: 580,
        y: 200,
        radius: 16,
        hp: CONFIG.ENEMIES.guard.hp,
        maxHp: CONFIG.ENEMIES.guard.hp,
        isFrozen: false,
        freezeTimer: 0,
        isDead: false
      },
      inscription: { x: 84, y: 500, text: INSCRIPTIONS[4] },
      exit: { id: 'exit_3', x: 1140, y: 320, width: 36, height: 80, targetRoom: 4, isOpen: true }
    },
    // A stone canal runs along the north, behind walls with a slit: the plate is at its near end, the
    // stone at its far end, so a push from anywhere the player can stand drives the stone away.
    // Only the mirror in the pocket behind the stone sends a push towards the player. The other way
    // out is a wooden door behind a pool: a second pocket faces it across the water, too far from
    // any dry floor to reach, so the mirror goes in from the ice and the fire is fired from outside.
    // A first bronze gate shuts the corridor's east end: its stone is held by roots that only fire
    // turned by the mirror can reach, so the mirror is taught there before the two ways out.
    {
      id: 4,
      titleVi: 'Đoạn 5: Hang Gương',
      objectiveVi: 'Chiếc gương nay là của bạn. Rễ già đang giữ khối đá của cánh cổng đầu tiên. Qua cổng, phía đông có hai lối khép kín; soi đúng chỗ, một lối sẽ mở.',
      hints: [
        'Khối đá sau bức tường bị thứ gì giữ lại, và thứ đó còn thông với đâu? Qua cổng, nhìn đá đã nhích về đâu khi bạn đẩy, và xem chỗ nào bạn nhìn thấy mà không đứng được.',
        'Phép đi theo hướng gương bẻ nó, kể cả lực đẩy, và gương đặt được vào chỗ bạn không đứng được. Lửa bắn khi đang đứng trên băng sẽ làm tan chính chỗ đứng.',
        'Khối đá đầu tiên: đặt gương vào cái hốc ngay trên đám rễ, rồi tìm chỗ bắn để lửa rẽ xuống. Qua cổng còn hai cái hốc chỉ gương vào được. Một cái ở sau lưng tảng đá: đá còn cần gì để đi hết rãnh? Cái kia chỉ với tới được từ trên mặt hồ, nhưng không cần bắn từ đó.'
      ],
      playerSpawn: { x: 140, y: 500 },
      craftSpots: [{ id: 'craft_r5_in', x: 140, y: 500 }, { id: 'craft_r5_mark', x: 520, y: 512 }],
      walls: [
        { id: 'w4_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w4_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w4_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w4_right', x: 1216, y: 40, width: 24, height: 640 },
        // The canal's strip: the narrow windows at both ends let a shot and sight in, never a body.
        { id: 'w4_north', x: 376, y: 64, width: 544, height: 96 },
        { id: 'w4_canal_end', x: 800, y: 160, width: 120, height: 40 },
        { id: 'w4_near_a', x: 396, y: 160, width: 4, height: 8 },
        { id: 'w4_near_b', x: 396, y: 192, width: 4, height: 8 },
        // Jambs a direct push drives the stone against, 10 px from where it lies.
        { id: 'w4_stop_a', x: 756, y: 160, width: 4, height: 8 },
        { id: 'w4_stop_b', x: 756, y: 192, width: 4, height: 8 },
        { id: 'w4_band_a', x: 400, y: 200, width: 368, height: 16 },
        { id: 'w4_band_e', x: 792, y: 200, width: 128, height: 16 },
        { id: 'w4_post', x: 724, y: 200, width: 24, height: 40 },
        // The corridor from the entry to the mirror's pedestal.
        { id: 'w4_hall_top', x: 120, y: 440, width: 360, height: 24 },
        { id: 'w4_hall_bottom_west', x: 64, y: 560, width: 264, height: 24 },
        { id: 'w4_hall_bottom_east', x: 352, y: 560, width: 128, height: 24 },
        // The first mirror lesson, above the corridor: a closed stone lane (y 400-440) with a long
        // slit at its west end, and a pocket with a window, straight above the roots that hold the stone.
        { id: 'w4b_north', x: 64, y: 296, width: 400, height: 16 },
        { id: 'w4b_east', x: 440, y: 296, width: 24, height: 144 },
        { id: 'w4b_pocket_top', x: 356, y: 312, width: 84, height: 8 },
        { id: 'w4b_window_n', x: 356, y: 320, width: 4, height: 8 },
        { id: 'w4b_window_s', x: 356, y: 352, width: 4, height: 8 },
        { id: 'w4b_pocket_end', x: 400, y: 320, width: 40, height: 40 },
        { id: 'w4b_shaft_w', x: 356, y: 360, width: 14, height: 12 },
        { id: 'w4b_shaft_e', x: 390, y: 360, width: 50, height: 12 },
        { id: 'w4b_alcove_w', x: 356, y: 372, width: 4, height: 28 },
        { id: 'w4b_alcove_e', x: 400, y: 372, width: 40, height: 28 },
        { id: 'w4b_mass', x: 120, y: 360, width: 236, height: 40 },
        { id: 'w4b_slit_n', x: 160, y: 400, width: 120, height: 7 },
        { id: 'w4b_slit_s', x: 160, y: 433, width: 120, height: 7 },
        // The pocket before the pool, its slit to the south.
        { id: 'w4_fire_top', x: 720, y: 400, width: 200, height: 40 },
        { id: 'w4_fire_end', x: 720, y: 440, width: 40, height: 40 },
        { id: 'w4_fire_slit_w', x: 720, y: 480, width: 44, height: 80 },
        { id: 'w4_fire_slit_e', x: 788, y: 480, width: 4, height: 80 },
        { id: 'w4_jamb_a', x: 800, y: 440, width: 4, height: 16 },
        { id: 'w4_fire_nub', x: 856, y: 500, width: 4, height: 20 },
        { id: 'w4_fire_south', x: 860, y: 520, width: 60, height: 80 },
        // The partition, with the bronze gate and the wooden door.
        { id: 'w4_part_top', x: 920, y: 64, width: 24, height: 196 },
        { id: 'w4_part_mid', x: 920, y: 380, width: 24, height: 60 },
        { id: 'w4_part_bottom', x: 920, y: 480, width: 24, height: 176 }
      ],
      dummy: { id: 'dummy_r5', x: 340, y: 615, radius: CONFIG.DUMMY_RADIUS, hitCount: 0 },
      crates: [
        { id: 'stone_r5', x: 704, y: 160, width: 40, height: 40 },
        // This stone never serves the main gate, so it does not count as weight left in the room.
        { id: 'stone_r5b', x: 280, y: 400, width: 40, height: 40, noPlateFrom: 0 }
      ],
      woods: [
        { id: 'wood_r5', x: 920, y: 440, width: 24, height: 40, hp: 1, destroyed: false },
        { id: 'roots_r5b', x: 360, y: 372, width: 40, height: 40, hp: 1, destroyed: false }
      ],
      waters: [
        ...[0, 1, 2, 3, 4, 5, 6].map(i => ({ id: `canal_r5_${i}`, x: 440 + i * 40, y: 160, width: 40, height: 40, isFrozen: false })),
        ...[0, 1, 2].flatMap(i => [0, 1].map(j => ({ id: `pool_r5_${i}_${j}`, x: 800 + i * 40, y: 440 + j * 40, width: 40, height: 40, isFrozen: false })))
      ],
      plates: [
        { id: 'plate_r5', x: 400, y: 160, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r5' },
        { id: 'plate_r5b', x: 400, y: 400, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r5b' }
      ],
      gates: [
        { id: 'gate_r5', x: 920, y: 260, width: 24, height: 120, isOpen: false, requires: ['plate'] },
        { id: 'gate_r5b', x: 456, y: 464, width: 24, height: 96, isOpen: false, requires: ['plate'] }
      ],
      checkpoint: { x: 488, y: 464, width: 8, height: 96, spawn: { x: 520, y: 512 } },
      spikes: [],
      enemy: null,
      mirrorPedestal: { x: 320, y: 480, facing: '\\' },
      inscription: { x: 200, y: 620, text: INSCRIPTIONS[5] },
      exit: { id: 'exit_4', x: 1140, y: 320, width: 36, height: 80, targetRoom: 5, isOpen: true }
    },
    // The gate wants only the plate, and the room has one thing that can stay on it: the shield
    // guard. It does not have to be beaten, it has to stand in the right place. It walks west to
    // the player over the frozen gallery, and is kept there by the mirror in the gallery's only
    // way out (cell 360, 400), or by ice the mirror turns into its side.
    {
      id: 5,
      titleVi: 'Đoạn 6: Lối Canh',
      needsMirror: true,
      objectiveVi: 'Cổng đồng không tin lời hứa: nó chỉ mở chừng nào trên đĩa trong hành lang còn có sức nặng. Qua cổng, rễ già chắn lối ra bên kia hồ.',
      hints: [
        'Bước lên đĩa rồi bước ra, và nhìn cổng. Qua cổng, nhìn xem khối đá đang nằm cạnh cái gì.',
        'Lính đi thẳng về phía bạn, kể cả trên băng. Chỗ bạn đứng quyết định nó ở trên băng bao lâu, và băng tan khi nó chưa qua hết thì nó chìm. Ở bến: lửa làm băng tan, còn đá đã chìm thì ở lại.',
        'Đóng băng cả dòng, đứng ở phía tây cho Lính Mang Cửa đi hết lớp băng lên đĩa. Rồi giữ nó ở đó: gương chặn lối ra, hoặc Băng đi vòng qua gương vào sườn nó. Ở bến: cho đá xuống hồ, rồi để lời lửa xuất phát hoặc đổi hướng ngay chỗ đó.'
      ],
      playerSpawn: { x: 200, y: 520 },
      craftSpots: [{ id: 'craft_r6_in', x: 200, y: 520 }, { id: 'craft_r6_mark', x: 724, y: 580 }],
      walls: [
        { id: 'w5_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w5_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w5_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w5_right', x: 1216, y: 40, width: 24, height: 640 },
        // The floor is kept narrow. A player waiting far south draws the guard along the gallery
        // so slowly that it drowns; one far west cannot reach the gate before the ice in its side
        // lets it go.
        { id: 'w5_west_fill', x: 64, y: 64, width: 116, height: 496 },
        { id: 'w5_south_fill', x: 64, y: 560, width: 600, height: 96 },
        // The gallery: one cell high, the plate at its west end, the guard at its east end.
        { id: 'w5_gallery_north', x: 320, y: 64, width: 384, height: 296 },
        { id: 'w5_gallery_west', x: 320, y: 360, width: 40, height: 40 },
        { id: 'w5_gallery_east', x: 680, y: 360, width: 24, height: 40 },
        { id: 'w5_gallery_south', x: 400, y: 400, width: 304, height: 40 },
        { id: 'w5_part_bottom', x: 664, y: 530, width: 24, height: 126 },
        // The dock beyond the gate: a closed pond, reached only through a slot one cell high.
        { id: 'w5_dock_nw', x: 704, y: 64, width: 56, height: 336 },
        { id: 'w5_dock_n', x: 760, y: 64, width: 80, height: 416 },
        { id: 'w5_dock_s', x: 760, y: 520, width: 80, height: 136 },
        { id: 'w5_dock_e', x: 1000, y: 64, width: 216, height: 592 },
        { id: 'w5_dock_floor', x: 840, y: 640, width: 160, height: 16 }
      ],
      dummy: null,
      // noPlateFrom: from this x east the stone is no weight for a plate; pushed back west it is.
      crates: [{ id: 'stone_r6', x: 760, y: 480, width: 40, height: 40, noPlateFrom: 704 }],
      woods: [{ id: 'root_r6', x: 840, y: 240, width: 160, height: 40, hp: 1, destroyed: false }],
      waters: [
        { id: 'water_r6_1', x: 400, y: 360, width: 40, height: 40, isFrozen: false },
        { id: 'water_r6_2', x: 440, y: 360, width: 40, height: 40, isFrozen: false },
        { id: 'water_r6_3', x: 480, y: 360, width: 40, height: 40, isFrozen: false },
        { id: 'water_r6_4', x: 520, y: 360, width: 40, height: 40, isFrozen: false },
        { id: 'water_r6_5', x: 560, y: 360, width: 40, height: 40, isFrozen: false },
        { id: 'water_r6_6', x: 600, y: 360, width: 40, height: 40, isFrozen: false },
        // The pond, 4 columns by 9 rows, after the gallery's six.
        ...Array.from({ length: 36 }, (_, i) => ({
          id: `water_r6_p${i % 4}_${Math.floor(i / 4)}`,
          x: 840 + 40 * (i % 4), y: 280 + 40 * Math.floor(i / 4), width: 40, height: 40, isFrozen: false
        }))
      ],
      plates: [{ id: 'plate_r6', x: 360, y: 360, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r6' }],
      gates: [{ id: 'gate_r6', x: 664, y: 440, width: 24, height: 90, isOpen: false, requires: ['plate'] }],
      spikes: [],
      enemy: {
        id: 'shield_r6', kind: 'shield', x: 656, y: 380, radius: 16,
        hp: CONFIG.ENEMIES.shield.hp, maxHp: CONFIG.ENEMIES.shield.hp,
        isFrozen: false, freezeTimer: 0, isDead: false
      },
      inscription: { x: 260, y: 540, text: INSCRIPTIONS[6] },
      // Just past the gate: a fall into the pond comes back here, the stone as it was.
      checkpoint: { x: 720, y: 400, width: 8, height: 256, spawn: { x: 724, y: 580 } },
      exit: { id: 'exit_5', x: 902, y: 110, width: 36, height: 80, targetRoom: 6, isOpen: true }
    },
    // Room 7, the delay: be in two places at once. North: the stone lies in an alcove behind a
    // small gate that only the player's own plate holds open, and the plate is not seen into from
    // the plate. A second stone, clamped fast, stands before it: it stops every bolt. South east:
    // a tall wooden door at the end of a blind pool, seen only from on the water, so fire has to
    // be left on the ice and the caster be ashore when it goes off.
    {
      id: 6,
      titleVi: 'Đoạn 7: Hồ Cụt',
      objectiveVi: 'Hai lối sang đông: một cổng đồng, một cửa gỗ cuối hồ cụt. Gương phải ở lại trên giá; ở đây, bạn chỉ có lời của mình.',
      hints: [
        'Đứng trên đĩa thì không ngắm được vào ngách; đứng trên bờ thì không thấy cửa gỗ.',
        'Lửa làm tan băng đúng lúc nó nổ. Chữ lạ neo phép ngay chỗ bạn bấm; bắn lại ô đó thì phép mới nổ, dù lúc ấy bạn đã đi nơi khác. Đạn dừng ở vật đầu tiên, Tia thì xuyên qua.',
        'Nói ở một nơi rồi đứng ở nơi khác: Xung Lực nhìn dọc ngách trong lúc bạn giữ đĩa, hoặc Lửa xuất phát từ mặt băng trong lúc bạn đã lên bờ.'
      ],
      playerSpawn: { x: 120, y: 360 },
      craftSpots: [{ id: 'craft_r7_in', x: 120, y: 360 }],
      hasRack: true,
      rack: { x: 80, y: 280 },
      walls: [
        { id: 'w6_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w6_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w6_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w6_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w6_entry_top', x: 64, y: 262, width: 196, height: 68 },
        { id: 'w6_entry_bottom', x: 64, y: 390, width: 196, height: 50 },
        { id: 'w6_alcove_north', x: 520, y: 160, width: 176, height: 40 },
        { id: 'w6_alcove_south', x: 520, y: 240, width: 176, height: 40 },
        { id: 'w6_alcove_stop', x: 672, y: 200, width: 24, height: 40 },
        // The clamps: small iron jaws on the corners of the first stone. `grip` points into it.
        { id: 'w6_clamp_wn', x: 544, y: 200, width: 4, height: 4, grip: [1, 1] },
        { id: 'w6_clamp_ws', x: 544, y: 236, width: 4, height: 4, grip: [1, -1] },
        { id: 'w6_clamp_en', x: 588, y: 200, width: 4, height: 4, grip: [-1, 1] },
        { id: 'w6_clamp_es', x: 588, y: 236, width: 4, height: 4, grip: [-1, -1] },
        // The pool's neck is deep enough that no dry spot sees the door.
        { id: 'w6_neck_west', x: 720, y: 420, width: 40, height: 120 },
        { id: 'w6_neck_east', x: 840, y: 420, width: 80, height: 80 },
        { id: 'w6_pool_south', x: 720, y: 540, width: 200, height: 40 },
        { id: 'w6_part_top', x: 920, y: 64, width: 24, height: 236 },
        { id: 'w6_part_mid', x: 920, y: 420, width: 24, height: 40 },
        { id: 'w6_part_bottom', x: 920, y: 540, width: 24, height: 116 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_r7_wedged', x: 548, y: 200, width: 40, height: 40 },
        { id: 'crate_r7', x: 592, y: 200, width: 40, height: 40 }
      ],
      woods: [
        { id: 'wood_r7', x: 920, y: 460, width: 24, height: 80, hp: 1, destroyed: false }
      ],
      waters: [
        { id: 'water_r7_a', x: 760, y: 460, width: 40, height: 40, isFrozen: false },
        { id: 'water_r7_b', x: 800, y: 460, width: 40, height: 40, isFrozen: false },
        { id: 'water_r7_c', x: 760, y: 500, width: 40, height: 40, isFrozen: false },
        { id: 'water_r7_d', x: 800, y: 500, width: 40, height: 40, isFrozen: false },
        { id: 'water_r7_e', x: 840, y: 500, width: 40, height: 40, isFrozen: false },
        { id: 'water_r7_f', x: 880, y: 500, width: 40, height: 40, isFrozen: false }
      ],
      plates: [
        { id: 'plate_r7', x: 400, y: 340, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_r7' },
        { id: 'plate_r7_stone', x: 632, y: 200, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r7_exit' }
      ],
      gates: [
        { id: 'gate_r7', x: 520, y: 200, width: 24, height: 40, isOpen: false, requires: ['plate'] },
        { id: 'gate_r7_exit', x: 920, y: 300, width: 24, height: 120, isOpen: false, requires: ['plate'] }
      ],
      spikes: [],
      enemy: null,
      glyphPickup: { id: 'delay', x: 220, y: 360 },
      inscription: { x: 180, y: 316, text: INSCRIPTIONS[7] },
      exit: { id: 'exit_6', x: 1140, y: 320, width: 36, height: 80, targetRoom: 7, isOpen: true }
    },
    // Room 8, the lamps: one place, one word, every direction. Three lamps on one cord stand too
    // far apart for a line to take all three, so it has to be the wave, from between them; that is
    // over the pool, where fire takes the ice from underfoot, so the wave is left there to go off.
    // The north lamp is in a niche whose shutter a plate holds up: the player's weight or the
    // stone's. The two lamps at the entrance teach that lamps on one cord light together.
    {
      id: 7,
      titleVi: 'Đoạn 8: Sân Đèn',
      objectiveVi: 'Những ngọn đèn chung một sợi dây chỉ chịu bén lửa khi cùng nghe một lời.',
      hints: [
        'Xem sợi dây nối những đèn nào, và con số hiện lên khi đèn tắt. Có chỗ nào gần cả ba ngọn như nhau không?',
        'Một lời đi theo một đường không tới được cả ba: cần lời tỏa ra mọi phía từ một chỗ. Chữ lạ giữ lời ở lại chỗ đó khi bạn đã đi.',
        'Để Sóng Lửa chờ giữa ba đèn, rồi tính xem lúc nó nổ ai đang giữ cánh cửa trước ngọn đèn thứ ba.'
      ],
      playerSpawn: { x: 140, y: 360 },
      craftSpots: [{ id: 'craft_r8_in', x: 140, y: 360 }],
      walls: [
        { id: 'w7_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w7_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w7_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w7_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w7_entry_top', x: 320, y: 64, width: 24, height: 256 },
        { id: 'w7_entry_bottom', x: 320, y: 400, width: 24, height: 256 },
        { id: 'w7_niche_top', x: 616, y: 176, width: 88, height: 24 },
        { id: 'w7_niche_w', x: 616, y: 200, width: 24, height: 80 },
        { id: 'w7_niche_e', x: 680, y: 200, width: 24, height: 80 },
        { id: 'w7_part_top', x: 960, y: 64, width: 24, height: 236 },
        { id: 'w7_part_bottom', x: 960, y: 420, width: 24, height: 236 }
      ],
      dummy: null,
      crates: [{ id: 'crate_r8', x: 780, y: 280, width: 40, height: 40 }],
      woods: [],
      waters: [
        { id: 'water_r8_a', x: 620, y: 320, width: 40, height: 40, isFrozen: false },
        { id: 'water_r8_b', x: 660, y: 320, width: 40, height: 40, isFrozen: false },
        { id: 'water_r8_c', x: 620, y: 360, width: 40, height: 40, isFrozen: false },
        { id: 'water_r8_d', x: 660, y: 360, width: 40, height: 40, isFrozen: false }
      ],
      lamps: [
        { id: 'lamp_in_a', x: 200, y: 140, width: 40, height: 40, linkedGateId: 'gate_r8_in', isLit: false },
        { id: 'lamp_in_b', x: 200, y: 220, width: 40, height: 40, linkedGateId: 'gate_r8_in', isLit: false },
        { id: 'lamp_n', x: 640, y: 200, width: 40, height: 40, linkedGateId: 'gate_r8_exit', isLit: false },
        { id: 'lamp_sw', x: 520, y: 400, width: 40, height: 40, linkedGateId: 'gate_r8_exit', isLit: false },
        { id: 'lamp_se', x: 760, y: 400, width: 40, height: 40, linkedGateId: 'gate_r8_exit', isLit: false }
      ],
      plates: [
        { id: 'plate_r8', x: 780, y: 240, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r8_shutter' }
      ],
      gates: [
        { id: 'gate_r8_in', x: 320, y: 320, width: 24, height: 80, isOpen: false, requires: ['lamps'] },
        // byHand: the player on the plate serves as well as a stone, so losing the stone is no dead end.
        { id: 'gate_r8_shutter', x: 640, y: 264, width: 40, height: 16, isOpen: false, requires: ['plate'], byHand: true },
        { id: 'gate_r8_exit', x: 960, y: 300, width: 24, height: 120, isOpen: false, requires: ['lamps'] }
      ],
      spikes: [],
      enemy: null,
      inscription: { x: 84, y: 360, text: INSCRIPTIONS[8] },
      exit: { id: 'exit_7', x: 1140, y: 320, width: 36, height: 80, targetRoom: 8, isOpen: true }
    },
    // The boss. Four pillars in an open hall: loops to run, cover, and floor for the mirror. It
    // finds its way round them, and no gap is too narrow for it, so it cannot be held anywhere.
    {
      id: 8,
      titleVi: 'Đoạn 9: Vết Nứt',
      objectiveVi: 'Kẻ Giữ Vết Nứt không đau hai lần liền vì cùng một đòn. Muốn đi qua, hãy đổi lối.',
      hints: [
        'Để ý xem Kẻ Giữ Vết Nứt phản ứng ra sao khi bạn lặp lại đúng điều vừa làm nó đau.',
        'Khiên chỉ che phía trước. Hơn một lần bạn đã cho phép tới từ chỗ mình không đứng, và mỗi kiểu như thế là một lối riêng.',
        'Cần hai lối và luân phiên chúng. Lửa + Trễ là một. Lối kia: bẻ Tia Lửa qua gương, hoặc đóng băng nó bằng Băng + Trễ rồi tự tìm chỗ đứng mà bắn.'
      ],
      playerSpawn: { x: 140, y: 360 },
      craftSpots: [{ id: 'craft_r9_in', x: 140, y: 360 }],
      walls: [
        { id: 'w8_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w8_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w8_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w8_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w8_pillar_nw', x: 280, y: 200, width: 80, height: 80 },
        { id: 'w8_pillar_sw', x: 280, y: 440, width: 80, height: 80 },
        { id: 'w8_pillar_ne', x: 640, y: 200, width: 80, height: 80 },
        { id: 'w8_pillar_se', x: 640, y: 440, width: 80, height: 80 },
        { id: 'w8_part_top', x: 960, y: 64, width: 24, height: 236 },
        { id: 'w8_part_bottom', x: 960, y: 420, width: 24, height: 236 }
      ],
      dummy: null,
      crates: [],
      woods: [],
      waters: [],
      plates: [],
      gates: [
        { id: 'gate_r9', x: 960, y: 300, width: 24, height: 120, isOpen: false, requires: ['enemy'] }
      ],
      spikes: [],
      enemy: {
        id: 'boss_r9',
        kind: 'boss',
        x: 780,
        y: 360,
        radius: 22,
        hp: CONFIG.ENEMIES.boss.hp,
        maxHp: CONFIG.ENEMIES.boss.hp,
        isFrozen: false,
        freezeTimer: 0,
        immuneTimer: 0,
        stunTimer: 0,
        lastWound: null,
        isDead: false,
        isDefeated: false
      },
      inscription: { x: 100, y: 300, text: INSCRIPTIONS[9] },
      exit: { id: 'exit_8', x: 1140, y: 320, width: 36, height: 80, targetRoom: 9, isOpen: true }
    },
    // The end of Khu 1: nothing to beat, only the last words and the door.
    {
      id: 9,
      titleVi: 'Đoạn 10: Điều Được Giấu',
      objectiveVi: 'Vết nứt đã mở. Hãy lại gần xem nó canh giữ điều gì.',
      playerSpawn: { x: 140, y: 360 },
      craftSpots: [{ id: 'craft_r10_in', x: 140, y: 360 }],
      walls: [
        { id: 'w9_top', x: 40, y: 216, width: 1200, height: 24 },
        { id: 'w9_bottom', x: 40, y: 480, width: 1200, height: 24 },
        { id: 'w9_left', x: 40, y: 240, width: 24, height: 240 },
        { id: 'w9_right', x: 1216, y: 240, width: 24, height: 240 }
      ],
      dummy: null,
      crates: [],
      woods: [],
      waters: [],
      plates: [],
      gates: [],
      spikes: [],
      enemy: null,
      inscription: { x: 640, y: 300, text: INSCRIPTIONS[10] },
      // Floor relief of the three pieces; drawing only, nothing collides with it.
      mural: { x: 640, y: 390, radius: 70 },
      exit: { id: 'exit_9', x: 1150, y: 300, width: 66, height: 120, targetRoom: null, isOpen: true, isDoor: true }
    },
    // The prologue, indices 10-13. It runs before segment 1, but sits here so rooms 0-9 keep their numbers.
    {
      id: 10, key: 'p1', label: 'Mở đầu 1', titleVi: 'Tỉnh dậy', objectiveVi: '', dark: true,
      playerSpawn: { x: 200, y: 360 },
      craftSpots: [],
      walls: [
        { id: 'p1_north', x: 40, y: 40, width: 1200, height: 200 },
        { id: 'p1_south', x: 40, y: 480, width: 1200, height: 200 },
        { id: 'p1_west', x: 40, y: 240, width: 24, height: 240 },
        { id: 'p1_east', x: 1216, y: 240, width: 24, height: 240 },
        { id: 'p1_part_top', x: 960, y: 240, width: 24, height: 80 },
        { id: 'p1_part_bottom', x: 960, y: 400, width: 24, height: 80 }
      ],
      dummy: null, crates: [], plates: [], spikes: [], enemy: null,
      waters: [], gates: [],
      woods: [{ id: 'straw_p1', x: 960, y: 320, width: 24, height: 80, hp: 1, destroyed: false, straw: true }],
      pickups: [{ id: 'wand', x: 640, y: 440, grant: { casting: true, forms: ['projectile'], effects: ['fire'], slots: 1, spells: [[0, 'projectile', 'fire']] } }],
      exit: { id: 'exit_p1', x: 1100, y: 320, width: 36, height: 80, targetRoom: 11, isOpen: true }
    },
    {
      id: 11, key: 'p2', label: 'Mở đầu 2', titleVi: 'Đèn bên kia nước', objectiveVi: '',
      hints: [
        'Để ý xem lửa tắt ở đâu, và ngọn đèn nằm bên kia cái gì.',
        'Đạn bị mặt nước nuốt mất; có một chữ soi thẳng qua nước được.',
        'Ở bàn khắc ghép Tia với Lửa, rồi đứng ngay dưới đèn mà chiếu lên.'
      ],
      playerSpawn: { x: 140, y: 480 },
      craftSpots: [{ id: 'craft_p2_in', x: 140, y: 480 }],
      walls: [
        { id: 'p2_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'p2_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'p2_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'p2_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'p2_gate_top', x: 920, y: 64, width: 24, height: 356 },
        { id: 'p2_gate_bottom', x: 920, y: 540, width: 24, height: 116 }
      ],
      dummy: null, crates: [], plates: [], spikes: [], enemy: null,
      woods: [],
      waters: [{ id: 'water_p2', x: 64, y: 200, width: 856, height: 80, isFrozen: false }],
      lamps: [
        { id: 'lamp_p2', x: 500, y: 100, width: 40, height: 40, linkedGateId: 'gate_p2', isLit: false }
      ],
      gates: [{ id: 'gate_p2', x: 920, y: 420, width: 24, height: 120, isOpen: false, requires: ['lamps'] }],
      pickups: [{ id: 'glyph_beam', x: 360, y: 480, grant: { forms: ['beam'], slots: 2 } }],
      exit: { id: 'exit_p2', x: 1100, y: 440, width: 36, height: 80, targetRoom: 12, isOpen: true }
    },
    {
      id: 12, key: 'p3', label: 'Mở đầu 3', titleVi: 'Ba ngọn đèn', objectiveVi: '',
      hints: [
        'Đếm số đèn sáng mỗi lần: chúng tắt vì chưa cùng sáng.',
        'Ba đèn chung dây phải bén lửa trong cùng một lần thi triển.',
        'Ở bàn khắc ghép Sóng với Lửa, đứng giữa ba đèn rồi thi triển một lần.'
      ],
      playerSpawn: { x: 480, y: 360 },
      craftSpots: [{ id: 'craft_p3_in', x: 480, y: 360 }],
      walls: [
        { id: 'p3_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'p3_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'p3_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'p3_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'p3_gate_top', x: 920, y: 64, width: 24, height: 236 },
        { id: 'p3_gate_bottom', x: 920, y: 420, width: 24, height: 236 }
      ],
      dummy: null, crates: [], plates: [], spikes: [], enemy: null,
      woods: [], waters: [],
      lamps: [
        { id: 'lamp_p3_n', x: 460, y: 240, width: 40, height: 40, linkedGateId: 'gate_p3', isLit: false },
        { id: 'lamp_p3_sw', x: 373, y: 390, width: 40, height: 40, linkedGateId: 'gate_p3', isLit: false },
        { id: 'lamp_p3_se', x: 547, y: 390, width: 40, height: 40, linkedGateId: 'gate_p3', isLit: false }
      ],
      gates: [{ id: 'gate_p3', x: 920, y: 300, width: 24, height: 120, isOpen: false, requires: ['lamps'] }],
      pickups: [{ id: 'glyph_area', x: 720, y: 360, grant: { forms: ['area'], slots: 3 } }],
      exit: { id: 'exit_p3', x: 1100, y: 320, width: 36, height: 80, targetRoom: 13, isOpen: true }
    },
    {
      id: 13, key: 'p4', label: 'Mở đầu 4', titleVi: 'Chỗ đứng', objectiveVi: '',
      hints: [
        'Bụi rơm kia chẳng chắn đường nào cả, nó đang chiếm chỗ gì?',
        'Đèn hai đầu cách nhau xa; chỉ lời tỏa tròn từ đúng giữa mới với hết.',
        'Đốt rơm từ phía dưới, đứng vào chỗ rơm vừa cháy rồi gọi Sóng Lửa.'
      ],
      playerSpawn: { x: 140, y: 560 },
      craftSpots: [{ id: 'craft_p4_in', x: 140, y: 560 }],
      walls: [
        { id: 'p4_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'p4_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'p4_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'p4_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'p4_block_e', x: 780, y: 280, width: 100, height: 160 },
        { id: 'p4_block_w', x: 340, y: 300, width: 80, height: 120 },
        { id: 'p4_gate_top', x: 920, y: 64, width: 24, height: 236 },
        { id: 'p4_gate_bottom', x: 920, y: 420, width: 24, height: 236 }
      ],
      dummy: null, crates: [], plates: [], spikes: [], enemy: null,
      waters: [],
      woods: [{ id: 'straw_p4_mid', x: 570, y: 300, width: 60, height: 120, hp: 1, destroyed: false, straw: true }],
      lamps: [
        { id: 'lamp_p4_w', x: 430, y: 340, width: 40, height: 40, linkedGateId: 'gate_p4', isLit: false },
        { id: 'lamp_p4_m', x: 655, y: 340, width: 40, height: 40, linkedGateId: 'gate_p4', isLit: false },
        { id: 'lamp_p4_e', x: 730, y: 340, width: 40, height: 40, linkedGateId: 'gate_p4', isLit: false }
      ],
      gates: [{ id: 'gate_p4', x: 920, y: 300, width: 24, height: 120, isOpen: false, requires: ['lamps'] }],
      pickups: [{ id: 'glyph_ice', x: 1040, y: 360, grant: { effects: ['ice'] } }],
      exit: { id: 'exit_p4', x: 1100, y: 320, width: 36, height: 80, targetRoom: 0, isOpen: true }
    }
  ];
}
