# Glyph Foundry — One Sheet Document (CV-ready)
Tài liệu tổng quan thiết kế, định hướng nghệ thuật và kiến trúc hệ thống phục vụ hồ sơ năng lực (Portfolio/CV) cho vị trí Unity Game Developer.
# 1. Tóm tắt GDD
| Hạng mục | Thông tin chi tiết |
| :---- | :---- |
| Working Title | Glyph Foundry |
| High Concept | Game giải đố hành động 2D: ghép glyph thành phép, dùng phép và dụng cụ để giải từng phòng, đi tìm vì sao thế giới có phép thuật. Bản phát hành đầu tiên là Khu 1 “Di Tích Ngập Nước”, phần mở đầu 4 phòng ngắn và 10 phòng, kết thúc bằng một trận boss. |
| Narrative / Story Hook | Khám phá một di tích ngập nước để tìm câu trả lời: vì sao thế giới có phép thuật, vì sao các nguyên tố ghép được với nhau. Cuối khu, một boss canh giữ bí ẩn: lửa, băng và lực từng là một. |
| Design Pillars | Phép là câu nói; Thế giới trả lời nhất quán; Khám phá là phần thưởng; Thử nhanh, sai rẻ; Mỗi phép đều đã tay. USP: khám phá vì sao thế giới có phép thuật bằng cách ghép các mảnh của nó; phép và dụng cụ là đồ nghề giải đố; một phòng, nhiều câu trả lời. |
| Core Loop | Khắc phép (Form + Effect) ở bàn khắc, mỗi Form chỉ mang một Effect nên phải chọn và đánh đổi → Thi triển & tương tác môi trường/kẻ địch → Đọc phản hồi (floating text) / reset phòng nhanh (R) → Mở cổng sang đoạn kế tiếp. |
| Win / Lose & Controls | Win: qua phòng 10 (bắt buộc phải ghép phép). Lose: hết máu hoặc rơi xuống nước (reset phòng). Controls: WASD/mũi tên di chuyển, chuột trái thi triển, 1–3 chọn ô phép, E khắc phép khi đứng cạnh bàn khắc, F đặt hoặc nhặt gương, Q xoay gương, N sổ tay, H gợi ý, R làm lại đoạn, M âm thanh, Esc đóng bảng hoặc mở menu. |
| Must-Haves (v1 / MVP) | Đã chơi được (bản web): phần mở đầu có linh hồn dẫn đường, 9 tổ hợp Form × Effect, bàn khắc phép, 10 phòng, gương đồng, glyph Trễ, Lính Mang Cửa, sổ tay, gợi ý, chống trùng hit, test lời giải. Cần thêm: playtest người mới. |
| Nice-to-Haves (Later) | Sau Khu 1: các khu mới, bổ nghĩa khác (nảy tường, xuyên, chia đạn), mana (chỉ khi playtest thấy một phép bị lạm dụng), đốt theo thời gian, địch tuần tra, export/import blueprint JSON. |
| Out of Scope (Non-Goals) | Khu 2–4, mana, bổ nghĩa khác ngoài Trễ, nối hai nguyên tố trong một phép, địch tuần tra, multiplayer, tăng cấp, cutscene, hội thoại dài, open world. |
| Art & Audio Direction | Top-down 2D Pixel Art sạch, ưu tiên readability; không khí di tích ngập nước trầm ấm tương phản với VFX nguyên tố rõ màu. Tham chiếu: *Mages of Mystralia* (ghép phép), *Noita* (tương tác luật môi trường), *Opus Magnum* (thử nghiệm/tối ưu). Pixel art làm bằng LumaSprite Studio; SFX đơn giản tạo bằng AI, còn lại dùng file free có giấy phép. |
| Target Audience & Platforms | Người chơi thích giải đố hành động và ghép phép. Phát hành trên itch.io, chơi trên trình duyệt trước; làm web trước, port sang Unity 6 sau. |
| Milestones & "Done" | (1) Web: 10 phòng Khu 1; 3–5 người mới chơi, ít nhất 3 người xong không cần giúp → (2) Port sang Unity 6, lời giải cho kết quả như bản web → (3) Pixel art và âm thanh → (4) Phát hành trên itch.io, người lạ chơi hết trên trình duyệt. |
## Bối cảnh & Cốt truyện (CV-ready)
* Premise: Thế giới từng là một khối rồi vỡ thành nhiều mảnh; các mảnh vẫn nhớ nhau nên ghép lại được: đó là phép thuật. Khu 1 chỉ cho thấy lửa, băng, lực từng là một và có kẻ dựng lính đá để chúng không nhập lại.
* Nhân vật & Mục tiêu: Người chơi đi qua 10 đoạn đường của Di Tích Ngập Nước, tìm vì sao thế giới có phép thuật và vì sao các nguyên tố ghép được.
* Phạm vi truyện: Kể bằng dòng khắc của một người đi trước, lời của linh hồn dẫn đường và hình ảnh khi boss quỳ; mỗi câu ngắn, bấm chuột để đọc tiếp, không cutscene hay hội thoại dài. Qua nhiều khu mới phá đảo.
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
| Form (Hình thái) | Projectile | Đạn bay theo hướng ngắm, chính xác, chỉ trúng mục tiêu đầu tiên; bị nước lỏng chặn, bay qua băng (riêng Fire làm tan ô băng đầu tiên rồi mất). |
| Form (Hình thái) | Beam | Tia quét tức thì xuyên thấu, sử dụng kiểm tra đường ngắm thẳng (line-of-sight); bay qua nước, bị tường chặn. |
| Form (Hình thái) | Area | Sóng chấn động hình cầu bao quanh nhân vật, tác động mọi thứ xung quanh trong bán kính cố định, kể cả thứ không muốn đẩy. |
| Effect (Nguyên tố) | Fire | Thiêu đốt mục tiêu, gây 1 sát thương/đòn (hệ duy nhất gây sát thương) và triệt tiêu vật thể dễ cháy. |
| Effect (Nguyên tố) | Ice | Làm đông cứng kẻ địch trong 5 giây (0 sát thương), biến đổi trạng thái bề mặt nước thành mặt sàn cứng, tan sau 7 giây nhưng không tan khi người chơi đang đứng trên. |
| Effect (Nguyên tố) | Push | Tác động lực đẩy dịch chuyển cơ học lên vật thể (đá 1 cell) và đẩy lùi kẻ địch (2.5 cell), 0 sát thương. |
Bổ nghĩa (Modifier) “Trễ”: nhặt ở phòng 7, cho phép để một phép lại rồi cho nổ từ xa.
## Core Loop
* Ghép phép: Nhấn E cạnh bàn khắc để mở giao diện chế tạo tạm dừng thời gian (pause-craft) → Mỗi Form giữ một ô (1 Đạn, 2 Tia, 3 Sóng) và chỉ mang một Effect (cooldown riêng từng ô, khắc lại không xóa).
* Hành động & Phản hồi: Thi triển phép vào thế giới trò chơi → Tương tác động lực học với vật thể, địa hình và kẻ địch → Nhận phản hồi tức thì qua chỉ số floating text ngay tại chỗ phép trúng.
* Tiến trình: Người chơi có thể dùng phím R để reset phòng nhanh khi rơi vào ngõ cụt → Giải quyết các câu đố cơ quan để kích hoạt mở cổng sang đoạn kế tiếp.
## Đã chơi được: phần mở đầu và 10 phòng của Khu 1
* Phòng 1 — Cửa Di Tích: Sau phần mở đầu (nhặt đũa, học Đạn, Tia và Sóng Lửa), phòng này dạy Băng rồi Đẩy: đóng băng suối để qua, đẩy đá lên đĩa, đốt rào gỗ. Ba nguyên tố phải chia cho ba hình thái.
* Phòng 2 — Khe Suối: (a) Tia Xung Lực qua nước. (b) Đóng băng nước rồi đẩy đá trước khi băng tan.
* Phòng 3 — Ngã Ba Suối: (a) Đóng băng cả rãnh bằng Tia Băng rồi đẩy một phát, đá trượt lên đĩa. (b) Đốt rào gỗ qua hồ bằng Tia hoặc Sóng Lửa, đóng băng hồ rồi đi qua.
* Phòng 4 — Trạm Gác Cũ: Đá trượt qua rãnh băng lên đĩa và hạ Lính Đá Rêu. Hạ bằng: để nó chìm khi băng tan hoặc bị lửa làm tan, đẩy vào gai, hoặc đốt. Có thể dùng một lớp băng cho cả đá và lính, hoặc hai lớp lần lượt.
* Gương đồng: dụng cụ đặt xuống và xoay để bẻ góc Projectile và Beam.
* Glyph Trễ: phép neo tại chỗ và nổ khi người chơi thi triển lại ô đó.
* Ba loại địch: Lính Đá Rêu (phòng 4), Lính Mang Cửa (phòng 6), boss Kẻ Giữ Vết Nứt (phòng 9).
## Kiến trúc hệ thống & Điểm nhấn kỹ thuật
### Data-driven Spell Blueprint
* Cấu trúc phép được chuẩn hóa và tuần tự hóa theo lược đồ dữ liệu gồm version, form, effect và modifier.
* Tích hợp hàm thẩm định (validation logic) độc lập và hệ thống mô tả hiệu ứng tập trung, cho phép dễ dàng tích hợp thêm các rune hoặc modifier bổ trợ mà không làm thay đổi core engine.
* Version 2 thêm trường modifier cho glyph Trễ; dữ liệu version 1 vẫn đọc được.
### World & State Interaction
Cơ chế tương tác môi trường được phân tách rành mạch theo từng thực thể mục tiêu:
* Wood: Nhận diện thuộc tính nhiệt từ Fire để kích hoạt trạng thái thiêu rụi và xóa bỏ va chạm.
* Water: Chuyển đổi trạng thái bề mặt thành sàn đi được khi nhận Ice; rã đông khi gặp Fire hoặc sau 7 giây (tích hợp kèm hệ thống kiểm tra rơi xuống nước gây reset phòng).
* Crate: Chịu lực tác động từ Push theo từng bước dịch chuyển nhỏ (4 hướng; trượt trên băng; chìm xuống nước thành sàn), kết hợp thuật toán kiểm tra va chạm (clipping detection) chống lỗi xuyên tường và kẹt địa hình.
* Enemy: Tiếp nhận máy trạng thái chịu đòn: mất 1 HP mỗi đòn Fire, khóa di chuyển 5 giây bởi Ice, hoặc bị trượt lùi vào bẫy gai môi trường khi trúng Push; chết đuối khi băng dưới chân tan (trừ boss).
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
* Xây dựng 10 phòng giải đố (đĩa/cổng, băng tan theo giờ, đá trượt và chìm, gương, phép trễ, đèn), chống trùng hit theo castId và test lời giải headless.
