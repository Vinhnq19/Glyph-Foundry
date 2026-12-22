# Glyph Foundry — One Sheet Document (CV-ready)
Tài liệu tổng quan thiết kế, định hướng nghệ thuật và kiến trúc hệ thống phục vụ hồ sơ năng lực (Portfolio / CV) cho vị trí Unity Game Developer.
# 1. Tóm tắt GDD
| Hạng mục | Thông tin chi tiết |
| :---- | :---- |
| Working Title | Glyph Foundry |
| High Concept | Người chơi là thợ rèn cổ ngữ, ghép các hình thái và nguyên tố để tạo phép thuật và vượt qua các phòng thử thách cơ quan/kẻ địch trong xưởng. |
| Narrative / Story Hook | Thợ rèn cổ ngữ tiếp quản xưởng bỏ hoang sau khi ngôn ngữ cổ bị phân tách thành các Glyph; người chơi giải mã qua từng phòng thử thách để khôi phục xưởng và mở lối thoát, không sa đà vào lore dài hay nhánh rẽ. |
| Design Pillars | Readable (rõ ràng, dễ đọc trạng thái), Systemic (tương tác vật thể theo luật nhất quán), Fast-Iteration (thử – sai – reset nhanh). |
| Core Loop | Ghép phép (Form + Effect) vào 3 slot (trống lúc đầu) → Thi triển & tương tác môi trường/kẻ địch → Đọc phản hồi (log, floating text) / reset phòng nhanh (R) → Mở cổng sang khu kế tiếp. |
| Win / Lose & Controls | Win: Vượt qua cổng thoát Khu 4 (bắt buộc phải khắc phép). Lose: Hết máu hoặc rơi xuống nước tan chảy (reset phòng). Controls: WASD/Arrows di chuyển, Chuột trái thi triển, 1–3 chọn phép, E mở bảng khắc phép (pause-craft), R reset phòng, Esc đóng modal. |
| Must-Haves (v1 / MVP) | 3 Form × 3 Effect (9 tổ hợp), bảng khắc phép pause-craft, 4 phòng thử thách (sandbox/đốt rào gỗ, đẩy đá/đĩa cảm ứng sau nước, vượt nước hoặc đốt gỗ + đẩy đá, hạ địch + đĩa cảm ứng), ít nhất 2 phòng có 2 lời giải, màn thắng và SFX synth cơ bản, chống trùng hit (castId), hook QA (window.glyphDebug.snapshot()). |
| Nice-to-Haves (Later) | Tầng Modifier (xuyên mục tiêu, nảy tường, chia đạn), mana budget (chỉ khi playtest thấy 1 phép bị lạm dụng), đốt theo thời gian, AI địch có Patrol/Combat, export/import blueprint JSON. |
| Out of Scope (Non-Goals) | Open world, multiplayer, skill tree lớn, physics từng pixel, lore/cốt truyện dài dòng. |
| Art & Audio Direction | Top-down 2D Pixel Art sạch, ưu tiên readability; không khí xưởng cổ ngữ trầm ấm tương phản với VFX nguyên tố rõ màu. Tham chiếu: *Mages of Mystralia* (ghép phép), *Noita* (tương tác luật môi trường), *Opus Magnum* (thử nghiệm/tối ưu). |
| Target Audience & Platforms | Người chơi yêu thích action-puzzle & sáng tạo build; Iteration 1 làm và playtest trên web (index.html, HTML5 Canvas); Iteration 2 port luật đã playtest sang Unity 6. |
| Milestones & "Done" | (1) Chốt 3×3 tổ hợp & tương tác vật thể → (2) Hoàn thiện 4 phòng playable trên web + reset/log, màn thắng, SFX; playtest 3–5 người mới → (3) Port sang Unity 6, nâng cấp Pixel Art/VFX (ScriptableObject, Object Pooling, tách Simulation/View) → (4) Playtest, fix bug & đóng gói demo kèm link GitHub cho CV. |
## Bối cảnh & Cốt truyện (CV-ready)
* Premise: Ngôn ngữ cổ từng lập trình tự nhiên bị vỡ thành các Glyph rời rạc sau một biến cố.
* Nhân vật & Mục tiêu: Thợ rèn cổ ngữ vận hành xưởng thử nghiệm và vượt 4 khu (từ bù nhìn, đẩy đá, băng/lửa đến Người Gác Đền) để mở cổng thoát.
* Phạm vi truyện: Chỉ đóng vai trò khung dẫn dắt cơ chế chế tạo phép, tránh cutscene dài hay hội thoại rườm rà.
# 2. Concept Art & Pixel
* Tự đánh giá thẳng thắn: Bản prototype hiện tại có độ đọc hiểu (readability) tốt nhờ tách màu theo nguyên tố và loại thực thể rõ ràng, nhưng vẫn đang là placeholder canvas hình học thuần — chưa có texture/shading pixel art, chưa có animation frame hay ánh sáng phân tầng. Nếu đưa thẳng hình ảnh hiện tại vào portfolio mà không có quy chuẩn art, dễ tạo cảm giác bản nháp thô.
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
## Core Loop
* Ghép phép: Nhấn E để kích hoạt giao diện chế tạo tạm dừng thời gian (pause-craft) → Gán các cặp Form + Effect vào 3 ô kỹ năng linh hoạt (Slot 1–3, trống lúc đầu; cooldown riêng từng slot, đổi phép không xóa).
* Hành động & Phản hồi: Thi triển phép vào thế giới trò chơi → Tương tác động lực học với vật thể, địa hình và kẻ địch → Nhận phản hồi tức thì qua chỉ số floating text và hệ thống nhật ký tác động (impact log).
* Tiến trình: Người chơi có thể dùng phím R để reset phòng nhanh khi rơi vào ngõ cụt → Giải quyết các câu đố cơ quan để kích hoạt mở cổng sang khu vực kế tiếp.
## Nội dung Prototype hiện có (4 phòng thử thách)
* Khu 1 — Xưởng Thử Nghiệm: Sandbox làm quen tương tác nguyên tố trên bù nhìn, khối đá và nước; rào gỗ chắn lối ra, phải khắc phép Fire đầu tiên để đốt.
* Khu 2 — Đẩy Khối Đá: Đá và đĩa cảm ứng nằm trong buồng sau vùng nước: dùng Beam + Push qua nước, hoặc đóng băng nước rồi đẩy bằng Form bất kỳ, để mở cổng đồng.
* Khu 3 — Vượt Dòng Nước: Hai đường đi: dùng Ice đóng băng nước để qua, hoặc dùng Fire đốt rào gỗ rồi đẩy đá khỏi hành lang.
* Khu 4 — Người Gác Đền: Thử thách phối hợp đa kỹ năng: cổng chỉ mở khi đá đè đĩa cảm ứng và Người Gác Đền bị hạ (3 đòn Fire hoặc đẩy vào bẫy gai); đóng băng chỉ câu giờ.
## Kiến trúc hệ thống & Điểm nhấn kỹ thuật
### Data-driven Spell Blueprint
* Cấu trúc phép được chuẩn hóa và tuần tự hóa theo lược đồ dữ liệu gồm version, form, và effect.
* Tích hợp hàm thẩm định (validation logic) độc lập và hệ thống mô tả hiệu ứng tập trung, cho phép dễ dàng tích hợp thêm các rune hoặc modifier bổ trợ mà không làm thay đổi core engine.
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
