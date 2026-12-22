# Glyph Foundry — One Sheet Document (CV-ready)
Tài liệu tổng quan thiết kế, định hướng nghệ thuật và kiến trúc hệ thống phục vụ hồ sơ năng lực (Portfolio/CV) cho vị trí Unity Game Developer.
# 1. Tóm tắt GDD
| Hạng mục | Thông tin chi tiết |
| :---- | :---- |
| Working Title | Glyph Foundry |
| High Concept | Game giải đố hành động 2D: ghép glyph thành phép, dùng phép và dụng cụ để giải từng phòng. Bản phát hành đầu tiên là Khu 1 “Xưởng cũ”, 10 phòng, kết thúc bằng một trận boss. |
| Narrative / Story Hook | Thợ rèn cổ ngữ học lại một ngôn ngữ đã bị bẻ gãy qua những căn phòng người thợ cũ để lại, và dần nghi ngờ rằng lính gác đang bảo vệ thế giới khỏi chính thứ mình ghép lại. |
| Design Pillars | Phép là câu nói; Thế giới trả lời nhất quán; Khám phá là phần thưởng; Thử nhanh, sai rẻ; Mỗi phép đều đã tay. USP: giải mã một ngôn ngữ đã mất bằng cách dùng nó; phép và dụng cụ là đồ nghề giải đố; một phòng, nhiều câu trả lời. |
| Core Loop | Ghép phép (Form + Effect) vào 3 slot (trống lúc đầu) → Thi triển & tương tác môi trường/kẻ địch → Đọc phản hồi (log, floating text) / reset phòng nhanh (R) → Mở cổng sang khu kế tiếp. |
| Win / Lose & Controls | Win: qua phòng 10 (bản chơi được hiện thắng sau phòng 4; bắt buộc phải ghép phép). Lose: hết máu hoặc rơi xuống nước (reset phòng). Controls: WASD/mũi tên, chuột trái, 1–3, E, R, M, Esc; thiết kế mới thêm F, Q (gương), N (sổ tay), H (gợi ý). |
| Must-Haves (v1 / MVP) | Đã chơi được (bản web): 9 tổ hợp Form × Effect, bảng ghép phép tạm dừng, phòng 1–4, chống trùng hit (castId), hook window.glyphDebug.snapshot(). Cần thêm cho Khu 1: gương đồng, glyph Trễ, Lính khiên, boss, phòng 5–10, sổ tay, gợi ý, test lời giải. |
| Nice-to-Haves (Later) | Sau Khu 1: các khu mới, bổ nghĩa khác (nảy tường, xuyên, chia đạn), mana (chỉ khi playtest thấy một phép bị lạm dụng), đốt theo thời gian, địch tuần tra, export/import blueprint JSON. |
| Out of Scope (Non-Goals) | Khu 2–4, mana, bổ nghĩa khác ngoài Trễ, nối hai nguyên tố trong một phép, địch tuần tra, multiplayer, tăng cấp, cutscene, hội thoại dài, open world. |
| Art & Audio Direction | Top-down 2D Pixel Art sạch, ưu tiên readability; không khí xưởng cổ ngữ trầm ấm tương phản với VFX nguyên tố rõ màu. Tham chiếu: *Mages of Mystralia* (ghép phép), *Noita* (tương tác luật môi trường), *Opus Magnum* (thử nghiệm/tối ưu). Pixel art làm bằng LumaSprite Studio; SFX đơn giản tạo bằng AI, còn lại dùng file free có giấy phép. |
| Target Audience & Platforms | Người chơi thích giải đố hành động và ghép phép. Phát hành trên itch.io, chơi trên trình duyệt trước; làm web trước, port sang Unity 6 sau. |
| Milestones & "Done" | (1) Web: 10 phòng Khu 1; 3–5 người mới chơi, ít nhất 3 người xong không cần giúp → (2) Port sang Unity 6, lời giải cho kết quả như bản web → (3) Pixel art và âm thanh → (4) Phát hành trên itch.io, người lạ chơi hết trên trình duyệt. |
## Bối cảnh & Cốt truyện (CV-ready)
* Premise: Các phòng là bài học do người thợ cũ để lại. Sự thật: người thợ đã bẻ gãy ngôn ngữ, và lính gác đang bảo vệ thế giới khỏi thứ người chơi ghép lại. Khu 1 chỉ gieo nghi ngờ.
* Nhân vật & Mục tiêu: Thợ rèn cổ ngữ đi qua 10 phòng của xưởng cũ, giải mã ngôn ngữ bằng cách dùng nó.
* Phạm vi truyện: Kể bằng dòng khắc ngắn trên tường, không dừng game, không cutscene hay hội thoại dài.
# 2. Concept Art & Pixel
* Định hướng kỹ thuật Pixel Art đề xuất: Dùng lưới tile thống nhất 32×32 px trong Unity (web prototype vẽ 1 cell = 40 px), giới hạn palette theo cụm màu chức năng, ưu tiên silhouette rõ ràng cho từng loại vật thể tương tác (đĩa cảm ứng, cổng đồng, gỗ, nước, đá, kẻ địch) và chỉ bổ sung hiệu ứng hạt/ánh sáng sau khi đã khóa readability.
# 3. Art Director (Chốt sơ bộ & Nguyên tắc chỉ đạo nghệ thuật)
* Vai trò & hướng nhận diện: Do chính tác giả đảm nhận trong phạm vi prototype/portfolio; giữ tinh thần "Xưởng khắc cổ ngữ" tinh gọn, đồng bộ ngôn ngữ thị giác giữa HUD và màn chơi.
* Nguyên tắc chỉ đạo nghệ thuật:
  * Ưu tiên Readability: Luôn đặt tốc độ nhận diện tình huống gameplay lên trên chi tiết trang trí thừa.
  * Silhouette không trùng lặp: Mỗi cơ quan và thực thể tương tác có hình dáng nhận biết riêng ngay cả khi thu nhỏ.
  * Phân tách phân tầng (Foreground / Midground / Background): Dùng độ tương phản sáng–tối để tách nền tĩnh khỏi nhân vật, đạn, bẫy và vật thể đẩy được.
  * Bảng màu nguyên tố nhất quán: Fire (cam đỏ ấm), Ice (xanh lam sáng lạnh), Push (tím/oải hương), đi kèm kiểm soát mật độ VFX để không che khuất bẫy, công tắc hay đường đi.
# 4. Thiết kế & Kỹ thuật
## Công thức chế tạo phép (Form × Effect = 9 tổ hợp)
Hệ thống kết hợp ma pháp dựa trên phép nhân tổ hợp ma trận giữa Hình thái thi triển và Thuộc tính nguyên tố:
| Phân loại | Thành phần | Cơ chế & Tác động kỹ thuật |
| :---- | :---- | :---- |
| Form (Hình thái) | Projectile | Đạn bay theo hướng ngắm, chính xác, chỉ trúng mục tiêu đầu tiên; bị nước lỏng chặn, bay qua băng (riêng Fire làm tan băng). |
| Form (Hình thái) | Beam | Tia quét tức thì xuyên thấu, sử dụng kiểm tra đường ngắm thẳng (line-of-sight); bay qua nước, bị tường chặn. |
| Form (Hình thái) | Area | Sóng chấn động hình cầu bao quanh nhân vật, tác động mọi thứ xung quanh trong bán kính cố định, kể cả thứ không muốn đẩy. |
| Effect (Nguyên tố) | Fire | Thiêu đốt mục tiêu, gây 1 sát thương/đòn (hệ duy nhất gây sát thương) và triệt tiêu vật thể dễ cháy. |
| Effect (Nguyên tố) | Ice | Làm đông cứng kẻ địch trong 3 giây (0 sát thương), biến đổi trạng thái bề mặt nước thành mặt sàn cứng. |
| Effect (Nguyên tố) | Push | Tác động lực đẩy dịch chuyển cơ học lên vật thể (đá 1 cell) và đẩy lùi kẻ địch (2.5 cell), 0 sát thương. |
Bổ nghĩa (Modifier) “Trễ”, thiết kế mới chưa có trong bản chơi được: nhặt ở phòng 7, cho phép hẹn giờ một phép.
## Core Loop
* Ghép phép: Nhấn E để kích hoạt giao diện chế tạo tạm dừng thời gian (pause-craft) → Gán các cặp Form + Effect vào 3 ô kỹ năng linh hoạt (Slot 1–3, trống lúc đầu; cooldown riêng từng slot, đổi phép không xóa).
* Hành động & Phản hồi: Thi triển phép vào thế giới trò chơi → Tương tác động lực học với vật thể, địa hình và kẻ địch → Nhận phản hồi tức thì qua chỉ số floating text và hệ thống nhật ký tác động (impact log).
* Tiến trình: Người chơi có thể dùng phím R để reset phòng nhanh khi rơi vào ngõ cụt → Giải quyết các câu đố cơ quan để kích hoạt mở cổng sang khu vực kế tiếp.
## Đã chơi được: phòng 1–4 của Khu 1 (bản web)
* Phòng 1 — Xưởng Thử Nghiệm: Sandbox làm quen tương tác nguyên tố trên bù nhìn, khối đá và nước; rào gỗ chắn lối ra, phải khắc phép Fire đầu tiên để đốt.
* Phòng 2 — Đẩy Khối Đá: Đá và đĩa cảm ứng nằm trong buồng sau vùng nước: dùng Beam + Push qua nước, hoặc đóng băng nước rồi đẩy bằng Form bất kỳ, để mở cổng đồng.
* Phòng 3 — Vượt Dòng Nước: Hai đường đi: dùng Ice đóng băng nước để qua, hoặc dùng Fire đốt rào gỗ rồi đẩy đá khỏi hành lang.
* Phòng 4 — Lính gác: Thử thách phối hợp đa kỹ năng: cổng chỉ mở khi đá đè đĩa cảm ứng và Lính gác bị hạ (3 đòn Fire hoặc đẩy vào bẫy gai); đóng băng chỉ câu giờ.
* Đang lên kế hoạch, chưa chơi được: phòng 5–10, hoàn chỉnh Khu 1 “Xưởng cũ” (khoảng 15–25 phút, ước lượng).
* Gương đồng: dụng cụ đặt xuống và xoay để bẻ góc Projectile và Beam.
* Glyph Trễ: phép neo tại chỗ và bắn sau một khoảng chờ.
* Ba loại địch: Lính gác (phòng 4, đã có), Lính khiên (phòng 6), boss Người Gác Đền (phòng 9).
## Kiến trúc hệ thống & Điểm nhấn kỹ thuật
### Data-driven Spell Blueprint
* Cấu trúc phép được chuẩn hóa và tuần tự hóa theo lược đồ dữ liệu gồm version, form, và effect.
* Tích hợp hàm thẩm định (validation logic) độc lập và hệ thống mô tả hiệu ứng tập trung, cho phép dễ dàng tích hợp thêm các rune hoặc modifier bổ trợ mà không làm thay đổi core engine.
* Thiết kế mới, chưa làm: blueprint version 2 thêm trường modifier cho glyph Trễ; dữ liệu version 1 vẫn đọc được.
### World & State Interaction
Cơ chế tương tác môi trường được phân tách rành mạch theo từng thực thể mục tiêu:
* Wood: Nhận diện thuộc tính nhiệt từ Fire để kích hoạt trạng thái thiêu rụi và xóa bỏ va chạm.
* Water: Chuyển đổi trạng thái bề mặt thành sàn đi được khi nhận Ice; rã đông trở lại dạng lỏng khi gặp Fire (tích hợp kèm hệ thống kiểm tra rơi xuống nước gây reset phòng).
* Crate: Chịu lực tác động từ Push theo từng bước dịch chuyển nhỏ, kết hợp thuật toán kiểm tra va chạm (clipping detection) chống lỗi xuyên tường và kẹt địa hình.
* Enemy: Tiếp nhận máy trạng thái chịu đòn: mất 1 HP mỗi đòn Fire, khóa di chuyển 3 giây bởi Ice, hoặc bị trượt lùi vào bẫy gai môi trường khi trúng Push.
### Chống lỗi & Kiểm soát vòng đời
* Chống trùng sát thương: Ngăn chặn việc một nguồn phép kích hoạt nhiều lần trên cùng một mục tiêu trong một lần thi triển bằng cách định danh castId duy nhất và tra cứu thông qua cấu trúc dữ liệu Set.
* Kiểm soát tầm quét: Kiểm soát độ vươn của tia phép thông qua kiểm tra tầm nhìn raycast/line-of-sight, xử lý ngắt quãng chuẩn xác khi gặp vật cản kiên cố.
* Vòng đời & Giám sát: Quản lý thời gian hồi chiêu (cooldown) nghiêm ngặt; tích hợp hook debug runtime window.glyphDebug.snapshot() phục vụ việc xuất trạng thái cho QA kiểm thử.
### UX & Điều khiển
* Triển khai hệ thống phím tắt thuận tiện: E mở bảng khắc phép (pause-craft), 1–3 chọn slot, Chuột trái thi triển, R reset phòng, Esc đóng modal/tạm dừng.
* Quản lý focus modal chặt chẽ giúp tránh xung đột nhận lệnh điều khiển nhân vật và hiển thị thanh hồi chiêu trực quan trên giao diện HUD.
## Lộ trình phát triển (Roadmap / Tiềm năng mở rộng)
* Bốn giai đoạn (đã chốt): (1) Web: 10 phòng Khu 1 trong index.html; (2) Unity 6: port luật đã chốt; (3) Hình và tiếng; (4) Phát hành bản WebGL và Windows trên itch.io.
* Mở rộng hệ thống phép: Thiết kế thêm tầng lớp Modifier (ưu tiên nảy phản xạ qua bề mặt cứng, sau đó xuyên thấu nhiều mục tiêu, chia tách đạn chùm); chỉ thêm ngân sách mana nếu playtest thấy một phép bị lạm dụng.
* Mở rộng gameplay & công cụ: Xây dựng thêm các phòng giải đố phi tuyến tính với đa dạng phương án giải quyết; sau đó nâng cấp AI kẻ địch với các trạng thái tuần tra (Patrol), phát hiện và tấn công (Combat); hỗ trợ công cụ Import/Export cấu trúc ma pháp qua định dạng JSON.
* Chuyển thể sang Unity 6 (Portfolio Milestone):
  * Tái cấu trúc SpellBlueprint sang định dạng ScriptableObject phục vụ quản lý dữ liệu trực quan trên Unity Editor.
  * Tối ưu hóa hiệu năng cấp phát bộ nhớ bằng mô hình Object Pooling cho toàn bộ đạn bay, tia năng lượng và hiệu ứng hạt (particle VFX).
  * Tách biệt hoàn toàn lớp mô phỏng logic (Simulation) khỏi tầng hiển thị (View), tạo tiền đề triển khai kiểm thử tự động (Unit Test / Integration Test).
## Mẫu gạch đầu dòng đưa vào CV
Glyph Foundry — *2D Action-Puzzle Spell Crafting Prototype* | [Link demo / GitHub]
* Thiết kế và triển khai hệ thống ghép phép Form × Effect (9 tổ hợp: đạn, tia, vùng × lửa, băng, đẩy) có validate blueprint và bảng khắc phép tạm dừng thời gian.
* Xây dựng 4 phòng tương tác (đĩa cảm ứng/cổng, nước đóng băng–tan chảy, đẩy khối đá có clipping chống kẹt, địch bị đóng băng/bẫy gai), chống trùng hit theo castId và hook debug snapshot cho QA.
