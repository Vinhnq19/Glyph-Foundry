"use strict";
// rooms.js

// Wall inscriptions from spec section 5, keyed by room number (index + 1).
const INSCRIPTIONS = {
  1: 'Gửi người đến sau: đừng học thuộc. Hãy nói thử, và nghe thế giới trả lời.',
  3: 'Hai câu khác nhau có thể cùng một nghĩa.',
  4: 'Đừng ghét họ. Tôi đã bảo họ đứng đó.',
  5: 'Ánh sáng không cãi lời tấm gương. Tôi thì có.',
  7: 'Có những lời nên để một lúc sau mới nói.',
  9: 'Nếu bạn qua được đây, tôi đã dạy quá giỏi. Tôi xin lỗi.',
  10: 'Tôi không đánh mất ngôn ngữ này. Tôi đã bẻ gãy nó.'
};

function createRooms() {
  return [
    {
      id: 0,
      titleVi: 'Khu 1: Xưởng Thử Nghiệm',
      objectiveVi: 'Nhấn E để khắc phép đầu tiên, rồi dùng Hỏa Viêm đốt rào gỗ chắn cổng phía đông. Thử thêm: đẩy khối đá xuống vũng nước (R lấy lại), rồi đóng băng và đẩy lại.',
      hints: [
        'Nhìn cổng phía đông: thứ đang chắn lối là một rào gỗ.',
        'Gỗ cháy được. Nhấn E để khắc một phép mang Hỏa Viêm.',
        'Khắc Đạn Thần + Hỏa Viêm, đứng ngang khe cổng phía đông rồi bắn vào rào gỗ.'
      ],
      playerSpawn: { x: 160, y: 360 },
      walls: [
        { id: 'w_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w_bench_1', x: 300, y: 120, width: 24, height: 160 },
        { id: 'w_bench_2', x: 300, y: 440, width: 24, height: 160 },
        { id: 'w_exit_top', x: 1040, y: 64, width: 24, height: 236 },
        { id: 'w_exit_bottom', x: 1040, y: 420, width: 24, height: 236 }
      ],
      dummy: { id: 'dummy_1', x: 480, y: 200, radius: 18, hitCount: 0 },
      crates: [
        { id: 'crate_sandbox', x: 688, y: 464, width: 40, height: 40 }
      ],
      woods: [
        { id: 'wood_sandbox', x: 740, y: 200, width: 44, height: 50, hp: 1, destroyed: false },
        { id: 'wood_exit', x: 1040, y: 300, width: 24, height: 120, hp: 1, destroyed: false }
      ],
      waters: [
        { id: 'water_s1', x: 740, y: 460, width: 48, height: 48, isFrozen: false },
        { id: 'water_s2', x: 788, y: 460, width: 48, height: 48, isFrozen: false }
      ],
      plates: [],
      gates: [],
      spikes: [],
      enemy: null,
      inscription: { x: 84, y: 360, text: INSCRIPTIONS[1] },
      exit: { id: 'exit_0', x: 1140, y: 320, width: 36, height: 80, targetRoom: 1, isOpen: true }
    },
    {
      id: 1,
      titleVi: 'Khu 2: Đẩy Khối Đá',
      objectiveVi: 'Khối đá nằm bên kia mặt nước. Có hình thái bay qua được nước, có hình thái bị nước chặn lại. Đưa đá lên Đĩa Cảm Ứng để mở Cổng Đồng.',
      hints: [
        'Khối đá nằm trong một ngăn hẹp, và lối vào phía tây của ngăn ngập nước.',
        'Nước chặn Đạn Thần, còn Tia Năng Lượng lướt qua được. Băng Hàn làm nước đóng thành lối đi, nhưng băng sẽ tan.',
        'Đứng trước mặt nước ở miệng ngăn, bắn Tia Năng Lượng + Xung Lực về phía đông nhiều lần cho đá lên đĩa.'
      ],
      playerSpawn: { x: 140, y: 360 },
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
        { id: 'water_r1', x: 400, y: 304, width: 40, height: 112, isFrozen: false }
      ],
      plates: [
        { id: 'plate_r1', x: 700, y: 336, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_r1' }
      ],
      gates: [
        { id: 'gate_r1', x: 960, y: 300, width: 24, height: 120, isOpen: false, requires: ['plate'] }
      ],
      spikes: [],
      enemy: null,
      exit: { id: 'exit_1', x: 1130, y: 320, width: 36, height: 80, targetRoom: 2, isOpen: true }
    },
    // Two ways east. Above, a lane one cell high: the stone slides onto the plate only if all 7 tiles
    // of its canal are frozen at once. Below, a wooden door that every line reaches over a pool.
    {
      id: 2,
      titleVi: 'Khu 3: Vượt Dòng Nước',
      objectiveVi: 'Hai cánh cửa: một cổng đồng chờ khối đá, một rào gỗ sau hồ nước. Mở cửa nào cũng được.',
      hints: [
        'Có hai lối sang đông, lối nào cũng vướng nước. Hãy bắn thử và để ý thứ bạn bắn ra dừng lại ở đâu.',
        'Đạn Thần bị nước chặn, còn Tia Năng Lượng và Sóng Chấn Động lướt qua được.',
        'Lối trên: khối đá chỉ tới đĩa khi cả dòng nước đóng băng cùng một lúc; Tia đi xuyên được khối đá. Lối dưới: đốt rào gỗ qua hồ bằng Tia hoặc Sóng Lửa, rồi tìm cách đi qua mặt nước.'
      ],
      playerSpawn: { x: 140, y: 360 },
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
      titleVi: 'Khu 4: Lính gác',
      objectiveVi: 'Cổng đồng cần hai điều: khối đá nằm trên đĩa VÀ Lính gác bị hạ.',
      hints: [
        'Trước khi bắn gì, hãy đi qua đi lại và nhìn Lính gác: nó di chuyển theo bạn ra sao?',
        'Lính gác đi thẳng về phía bạn, kể cả lên mặt băng. Băng tan thì thứ còn đứng trên đó sẽ chìm.',
        'Đóng băng cả dòng bằng Tia Băng rồi đẩy đá. Lớp băng đó cũng là cầu của lính: hãy đứng sao cho tường chắn giữ nó trên cầu.'
      ],
      playerSpawn: { x: 140, y: 500 },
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
    {
      id: 4,
      titleVi: 'Khu 5: Chiếc Gương',
      objectiveVi: 'Mở một trong hai lối sang phía đông. Chiếc gương là của bạn.',
      hints: [
        'Nhìn đá đã nhích về đâu khi bạn đẩy, và xem chỗ nào bạn nhìn thấy mà không đứng được.',
        'Phép đi theo hướng gương bẻ nó, kể cả lực đẩy. Lửa bắn khi đang đứng trên băng sẽ làm tan chính chỗ đứng.',
        'Có hai cái hốc chỉ gương vào được. Một cái ở sau lưng tảng đá: đá còn cần gì để đi hết rãnh? Cái kia chỉ với tới được từ trên mặt hồ, nhưng không cần bắn từ đó.'
      ],
      playerSpawn: { x: 140, y: 500 },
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
        { id: 'w4_hall_top', x: 64, y: 440, width: 416, height: 24 },
        { id: 'w4_hall_bottom_west', x: 64, y: 560, width: 256, height: 24 },
        { id: 'w4_hall_bottom_east', x: 360, y: 560, width: 120, height: 24 },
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
      crates: [{ id: 'stone_r5', x: 704, y: 160, width: 40, height: 40 }],
      woods: [{ id: 'wood_r5', x: 920, y: 440, width: 24, height: 40, hp: 1, destroyed: false }],
      waters: [
        ...[0, 1, 2, 3, 4, 5, 6].map(i => ({ id: `canal_r5_${i}`, x: 440 + i * 40, y: 160, width: 40, height: 40, isFrozen: false })),
        ...[0, 1, 2].flatMap(i => [0, 1].map(j => ({ id: `pool_r5_${i}_${j}`, x: 800 + i * 40, y: 440 + j * 40, width: 40, height: 40, isFrozen: false })))
      ],
      plates: [{ id: 'plate_r5', x: 400, y: 160, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r5' }],
      gates: [{ id: 'gate_r5', x: 920, y: 260, width: 24, height: 120, isOpen: false, requires: ['plate'] }],
      spikes: [],
      enemy: null,
      mirrorPedestal: { x: 320, y: 480, facing: '\\' },
      inscription: { x: 200, y: 620, text: INSCRIPTIONS[5] },
      exit: { id: 'exit_4', x: 1140, y: 320, width: 36, height: 80, targetRoom: 5, isOpen: true }
    },
    // The fence can only be reached through two narrow openings, by way of the mirror in the niche
    // between them (cell 600, 360). The guard then walks onto the plate that lets it out. The
    // stone's own channel ends in a slit too, so the stone can always be pushed back.
    {
      id: 5,
      titleVi: 'Khu 6: Góc Khuất',
      objectiveVi: 'Rào gỗ khuất sau khe hẹp. Cổng đồng chỉ mở khi đĩa bị đè và Lính khiên đã thua.',
      hints: [
        'Rào gỗ nằm trên đầu một giếng hẹp. Hãy nhìn cái hốc dưới đáy giếng, có khe mở về phía tây.',
        'Gương đặt trong hốc bẻ phép lên trên. Khiên của Lính khiên luôn quay về bạn, nên phải đánh vào sườn nó.',
        'Đặt gương vào hốc qua khe tây, bắn Hỏa Viêm vào đốt rào, lấy lại gương. Dụ lính ra chỗ trống, đặt gương ngay trên cột nó đứng rồi bắn dọc hàng vào gương. Sau đó đẩy đá từ khe cuối rãnh lên đĩa.'
      ],
      playerSpawn: { x: 140, y: 380 },
      walls: [
        { id: 'w5_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w5_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w5_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w5_right', x: 1216, y: 40, width: 24, height: 640 },
        // The guard's pen and the passage below its fence, both well east of the niche. The fence
        // reaches west over the niche's shaft in a slot too low for the guard or the player.
        { id: 'w5_pen_block', x: 520, y: 126, width: 120, height: 130 },
        { id: 'w5_pen_top', x: 640, y: 126, width: 80, height: 24 },
        { id: 'w5_pen_east', x: 696, y: 150, width: 24, height: 106 },
        { id: 'w5_fence_end', x: 520, y: 256, width: 24, height: 24 },
        { id: 'w5_passage_top', x: 696, y: 256, width: 68, height: 24 },
        { id: 'w5_passage_floor', x: 632, y: 350, width: 132, height: 10 },
        // The niche: a slit to the west, a long shaft up to the fence.
        { id: 'w5_shaft_west', x: 520, y: 280, width: 88, height: 80 },
        { id: 'w5_shaft_east', x: 632, y: 280, width: 8, height: 70 },
        // A porch before the west slit: no shot can come in steeply enough to leave the mirror sideways.
        { id: 'w5_porch', x: 520, y: 400, width: 70, height: 10 },
        { id: 'w5_niche_west_top', x: 590, y: 360, width: 10, height: 8 },
        { id: 'w5_niche_west_bottom', x: 590, y: 392, width: 10, height: 18 },
        { id: 'w5_niche_east', x: 640, y: 360, width: 10, height: 50 },
        { id: 'w5_niche_bottom', x: 600, y: 400, width: 40, height: 10 },
        // A wall in the open. A guard east of it, chasing west, is held in the column beside it.
        { id: 'w5_guard_wall', x: 776, y: 400, width: 24, height: 160 },
        // The stone's channel and the stop behind its plate.
        { id: 'w5_channel_top', x: 200, y: 576, width: 216, height: 24 },
        { id: 'w5_channel_slit_top', x: 200, y: 600, width: 24, height: 16 },
        { id: 'w5_channel_slit_bottom', x: 200, y: 640, width: 24, height: 16 },
        { id: 'w5_crate_stop', x: 460, y: 520, width: 24, height: 136 },
        { id: 'w5_part_top', x: 960, y: 64, width: 24, height: 236 },
        { id: 'w5_part_bottom', x: 960, y: 420, width: 24, height: 236 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_r6', x: 260, y: 608, width: 40, height: 40 }
      ],
      woods: [
        { id: 'wood_r6', x: 544, y: 256, width: 152, height: 24, hp: 1, destroyed: false }
      ],
      waters: [],
      plates: [
        { id: 'plate_r6', x: 412, y: 604, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_r6' },
        { id: 'plate_r6_passage', x: 692, y: 291, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_r6_passage' }
      ],
      gates: [
        { id: 'gate_r6', x: 960, y: 300, width: 24, height: 120, isOpen: false, requires: ['plate', 'enemy'] },
        { id: 'gate_r6_passage', x: 740, y: 280, width: 24, height: 70, isOpen: false, requires: ['plate'] }
      ],
      spikes: [],
      enemy: {
        id: 'shield_r6',
        kind: 'shield',
        x: 668,
        y: 190,
        radius: 16,
        hp: CONFIG.ENEMIES.shield.hp,
        maxHp: CONFIG.ENEMIES.shield.hp,
        isFrozen: false,
        freezeTimer: 0,
        isDead: false
      },
      exit: { id: 'exit_5', x: 1140, y: 320, width: 36, height: 80, targetRoom: 6, isOpen: true }
    },
    // The delay glyph lies in the entrance corridor, where nothing can cover it. The plate is
    // behind a wall: from it there is no line into the gate, and it is a long way round from
    // anywhere that has one. The mirror stays on the rack.
    {
      id: 6,
      titleVi: 'Khu 7: Chữ Lạ',
      objectiveVi: 'Gương phải để lại trên giá. Cổng chỉ mở khi có người đứng trên đĩa, còn khối đá nằm sau cổng.',
      hints: [
        'Đĩa mở cổng nhỏ dẫn tới khối đá, nhưng đứng trên đĩa thì không ngắm được qua cổng.',
        'Chữ lạ vừa nhặt, gắn vào phép, sẽ neo phép tại chỗ bạn bấm và bắn sau 2 giây. Đủ để bạn đổi chỗ.',
        'Gắn chữ lạ vào Tia Năng Lượng + Xung Lực, đứng thẳng hàng trước cổng nhỏ, bắn về phía đông rồi chạy ngay tới đĩa.'
      ],
      playerSpawn: { x: 120, y: 360 },
      hasRack: true,
      rack: { x: 80, y: 280 },
      walls: [
        { id: 'w6_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w6_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w6_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w6_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w6_entry_top', x: 64, y: 262, width: 196, height: 68 },
        { id: 'w6_entry_bottom', x: 64, y: 390, width: 196, height: 50 },
        { id: 'w6_screen', x: 64, y: 440, width: 496, height: 24 },
        // The stone's channel: the gate is its only mouth.
        { id: 'w6_channel_top', x: 640, y: 316, width: 144, height: 24 },
        { id: 'w6_channel_bottom', x: 640, y: 380, width: 144, height: 24 },
        { id: 'w6_channel_stop', x: 760, y: 340, width: 24, height: 40 },
        { id: 'w6_part_top', x: 960, y: 64, width: 24, height: 236 },
        { id: 'w6_part_bottom', x: 960, y: 420, width: 24, height: 236 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_r7', x: 680, y: 340, width: 40, height: 40 }
      ],
      woods: [],
      waters: [],
      plates: [
        { id: 'plate_r7', x: 420, y: 500, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_r7' },
        { id: 'plate_r7_stone', x: 720, y: 340, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r7_exit' }
      ],
      gates: [
        { id: 'gate_r7', x: 640, y: 340, width: 24, height: 40, isOpen: false, requires: ['plate'] },
        { id: 'gate_r7_exit', x: 960, y: 300, width: 24, height: 120, isOpen: false, requires: ['plate'] }
      ],
      spikes: [],
      enemy: null,
      glyphPickup: { id: 'delay', x: 220, y: 360 },
      inscription: { x: 180, y: 316, text: INSCRIPTIONS[7] },
      exit: { id: 'exit_6', x: 1140, y: 320, width: 36, height: 80, targetRoom: 7, isOpen: true }
    },
    // The stone sits at the end of a lane whose only door is far to the west, so whoever can
    // shoot straight at it is too far from the plate. A 24 px slit under the lane (36 px deep, so
    // that nobody below can reach through it to set the mirror in the lane) lets a shot,
    // but not the player, in from beside the plate: a mirror above it (cell 600, 120) turns the
    // shot towards the stone.
    {
      id: 7,
      titleVi: 'Khu 8: Đồng Hồ Câm',
      objectiveVi: 'Khối đá chưa nằm đúng chỗ.',
      hints: [
        'Khối đá ở cuối một rãnh có cổng chắn, đĩa mở cổng nằm phía nam. Để ý khe nhỏ dưới rãnh.',
        'Phép lọt qua khe còn bạn thì không. Cần gương để bẻ phép trong rãnh và Trễ để bạn kịp tới đĩa.',
        'Vào rãnh từ đầu tây, đặt gương ngay trên khe. Ra đứng dưới khe, bắn Xung Lực + Trễ lên phía bắc rồi chạy tới đĩa.'
      ],
      playerSpawn: { x: 140, y: 380 },
      walls: [
        { id: 'w7_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w7_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w7_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w7_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w7_lane_north', x: 200, y: 64, width: 652, height: 52 },
        { id: 'w7_lane_south_west', x: 200, y: 164, width: 408, height: 36 },
        { id: 'w7_lane_south_east', x: 632, y: 164, width: 220, height: 36 },
        { id: 'w7_lane_stop', x: 828, y: 116, width: 24, height: 48 },
        { id: 'w7_part_top', x: 960, y: 64, width: 24, height: 236 },
        { id: 'w7_part_bottom', x: 960, y: 420, width: 24, height: 236 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_r8', x: 748, y: 120, width: 40, height: 40 }
      ],
      woods: [],
      waters: [],
      plates: [
        { id: 'plate_r8', x: 826, y: 236, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_r8' },
        { id: 'plate_r8_stone', x: 788, y: 120, width: 40, height: 40, isPressed: false, linkedGateId: 'gate_r8_exit' }
      ],
      gates: [
        { id: 'gate_r8', x: 720, y: 116, width: 24, height: 48, isOpen: false, requires: ['plate'] },
        { id: 'gate_r8_exit', x: 960, y: 300, width: 24, height: 120, isOpen: false, requires: ['plate'] }
      ],
      spikes: [],
      enemy: null,
      exit: { id: 'exit_7', x: 1140, y: 320, width: 36, height: 80, targetRoom: 8, isOpen: true }
    },
    // The boss. Four pillars in an open hall: loops to run, cover, and floor for the mirror. It
    // finds its way round them, and no gap is too narrow for it, so it cannot be held anywhere.
    {
      id: 8,
      titleVi: 'Khu 9: Người Gác Đền',
      objectiveVi: 'Khiên của Người Gác Đền luôn hướng về bạn. Lời đã nói không nhất thiết phải đến từ chỗ bạn đang đứng.',
      hints: [
        'Khiên của Người Gác Đền luôn quay về phía bạn, nên bắn trực diện không ăn thua.',
        'Hãy để phép đến từ nơi bạn không đứng: Trễ giữ phép chờ lại, hoặc gương bẻ phép vào sườn nó.',
        'Khắc Sóng Chấn Động + Hỏa Viêm + Trễ, thi triển khi nó áp sát rồi chạy ra xa: lúc phép nổ, lưng nó hở. Lặp lại.'
      ],
      playerSpawn: { x: 140, y: 360 },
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
        isDead: false,
        isDefeated: false
      },
      inscription: { x: 100, y: 300, text: INSCRIPTIONS[9] },
      exit: { id: 'exit_8', x: 1140, y: 320, width: 36, height: 80, targetRoom: 9, isOpen: true }
    },
    // The end of Khu 1: nothing to beat, only the last words and the door.
    {
      id: 9,
      titleVi: 'Khu 10: Cánh Cửa',
      objectiveVi: 'Cánh cửa đang hé.',
      playerSpawn: { x: 140, y: 360 },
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
      exit: { id: 'exit_9', x: 1150, y: 300, width: 66, height: 120, targetRoom: null, isOpen: true, isDoor: true }
    }
  ];
}
