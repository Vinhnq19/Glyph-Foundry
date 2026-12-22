"use strict";
// rooms.js

function createRooms() {
  return [
    {
      id: 0,
      titleVi: 'Khu 1: Xưởng Thử Nghiệm',
      objectiveVi: 'Nhấn E để khắc phép đầu tiên, rồi dùng Hỏa Viêm đốt rào gỗ chắn cổng phía đông.',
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
        { id: 'crate_sandbox', x: 480, y: 480, width: 40, height: 40 }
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
      exit: { id: 'exit_0', x: 1140, y: 320, width: 36, height: 80, targetRoom: 1, isOpen: true }
    },
    {
      id: 1,
      titleVi: 'Khu 2: Đẩy Khối Đá',
      objectiveVi: 'Khối đá nằm bên kia mặt nước. Có hình thái bay qua được nước, có hình thái bị nước chặn lại. Đưa đá lên Đĩa Cảm Ứng để mở Cổng Đồng.',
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
    {
      id: 2,
      titleVi: 'Khu 3: Vượt Dòng Nước',
      objectiveVi: 'Có hai con đường sang phía đông. Hãy chọn cách của bạn.',
      playerSpawn: { x: 140, y: 360 },
      walls: [
        { id: 'w2_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w2_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w2_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w2_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w2_spine', x: 260, y: 340, width: 720, height: 40 },
        { id: 'w2_top_choke', x: 620, y: 64, width: 40, height: 96 },
        { id: 'w2_bot_choke', x: 620, y: 560, width: 40, height: 96 },
        { id: 'w2_corridor_top', x: 660, y: 380, width: 120, height: 60 },
        { id: 'w2_corridor_bottom', x: 660, y: 500, width: 120, height: 156 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_r2', x: 680, y: 450, width: 40, height: 40 }
      ],
      woods: [
        { id: 'wood_corridor', x: 620, y: 380, width: 40, height: 180, hp: 1, destroyed: false }
      ],
      waters: [
        { id: 'water_r2_1', x: 620, y: 160, width: 40, height: 60, isFrozen: false },
        { id: 'water_r2_2', x: 620, y: 220, width: 40, height: 60, isFrozen: false },
        { id: 'water_r2_3', x: 620, y: 280, width: 40, height: 60, isFrozen: false }
      ],
      plates: [],
      gates: [],
      spikes: [],
      enemy: null,
      exit: { id: 'exit_2', x: 1140, y: 320, width: 36, height: 80, targetRoom: 3, isOpen: true }
    },
    {
      id: 3,
      titleVi: 'Khu 4: Lính gác',
      objectiveVi: 'Đè đĩa cảm ứng VÀ hạ Lính gác (bằng lửa hoặc bẫy gai) thì cổng mới mở.',
      playerSpawn: { x: 140, y: 220 },
      walls: [
        { id: 'w3_top', x: 40, y: 40, width: 1200, height: 24 },
        { id: 'w3_bottom', x: 40, y: 656, width: 1200, height: 24 },
        { id: 'w3_left', x: 40, y: 40, width: 24, height: 640 },
        { id: 'w3_right', x: 1216, y: 40, width: 24, height: 640 },
        { id: 'w3_part_top', x: 980, y: 40, width: 24, height: 250 },
        { id: 'w3_part_bot', x: 980, y: 430, width: 24, height: 250 },
        { id: 'w3_crate_stop', x: 820, y: 200, width: 24, height: 80 }
      ],
      dummy: null,
      crates: [
        { id: 'crate_guardian', x: 580, y: 220, width: 40, height: 40 }
      ],
      woods: [],
      waters: [],
      plates: [
        { id: 'plate_guardian', x: 760, y: 216, width: 48, height: 48, isPressed: false, linkedGateId: 'gate_guardian' }
      ],
      gates: [
        { id: 'gate_guardian', x: 980, y: 290, width: 24, height: 140, isOpen: false, requires: ['plate', 'enemy'] }
      ],
      spikes: [
        { id: 'spike_1', x: 740, y: 520, width: 80, height: 60 }
      ],
      enemy: {
        id: 'guardian_enemy',
        kind: 'guard',
        x: 760,
        y: 400,
        radius: 16,
        hp: 3,
        maxHp: 3,
          speed: 120,
        isFrozen: false,
        freezeTimer: 0,
        isDead: false
      },
      exit: { id: 'exit_3', x: 1140, y: 320, width: 36, height: 80, targetRoom: null, isOpen: true }
    }
  ];
}
