# Phần mở đầu Khu 1: thiết kế

Ngày: 2026-12-27. Trạng thái: **đã dựng vào game web (`khu-1-web`), chủ dự án đã chơi, chưa người mới nào chơi; lời của Vọng chờ chủ dự án duyệt**. Kế hoạch làm: `docs/superpowers/plans/2026-12-27-mo-dau.md`.

Nhãn: **[CDA]** chủ dự án đã quyết 2026-12-27. **[Đề xuất của Claude]** chưa duyệt, sửa được.

## Khớp với luật đánh đổi và nhịp

Phần mở đầu dựng sau kế hoạch `2026-12-27-danh-doi-va-nhip`, theo luật của kế hoạch đó:

- Ô gắn với hình thái (Đạn, Tia, Sóng), mỗi hình thái một nguyên tố. Khắc phép chỉ làm được ở bàn khắc; phím E chỉ hiện khi đứng cạnh bàn.
- P1 không có bàn (đũa cho sẵn Đạn Lửa). P2, P3, P4 và Đoạn 1 có một bàn ở chỗ vào; Đoạn 1 có thêm một bàn ở mốc (520,360).
- Đoạn 1: tới nơi với Lửa ở cả ba hình thái → ở bàn chỗ vào đổi một hình thái sang Băng → đóng băng rồi qua → lấy chữ Đẩy → ở bàn tại mốc đổi một hình thái khác sang Đẩy → đẩy đá hai lần → đốt rào bằng hình thái còn giữ Lửa. Không phải khắc lại Lửa.
- **Đã đo trên game thật (2026-12-27):** cả 6 cách chia Băng, Đẩy, Lửa cho ba hình thái đều qua được Đoạn 1.

## 1. Quyết định đã có [CDA]

- Thêm phần mở đầu trước Đoạn 1; các đoạn sau giữ nguyên.
- Đũa phép cho sẵn Đạn Lửa. Bảng khắc phép chỉ mở khi đã có lựa chọn thứ hai.
- Dẫn đường bằng lời thì thầm và vệt sáng.
- Sau phần Lửa: Băng rồi Đẩy. Đoạn 1 làm lại để dạy hai nguyên tố này, có mốc ở giữa.
- Thử thách Lửa khó ở suy luận, không ở chiến đấu (một lần thi triển thắp hết đèn, dễ hơn phòng 8).
- Mở đầu tối, chỉ sáng quanh người chơi; không bao giờ khóa phím.
- HUD thường trực chỉ có ô phép và tim (tim chỉ khi có nguy hiểm). Bỏ nhật ký tác động, thanh tiêu đề, dòng phím. Mục tiêu hiện khi vào rồi mờ đi. Nút phụ vào menu Esc.

## 2. Phản hồi và cách giải quyết

| Phản hồi | Giải quyết |
|---|---|
| Vài giây đầu quá nhiều thông tin | Màn tối, không HUD, một câu thì thầm, một đốm sáng |
| Toast nên ở giữa, thấp xíu, đọc trước | Đã đổi 2026-12-27: lời Vọng ở hộp thoại dưới màn, dòng khắc ở lớp đen khi vào đoạn (mục 3) |
| UI rối | Chỉ ô phép và tim; phần còn lại vào menu Esc |
| Không biết là đi được ("tưởng là đứng im chưởng quái") | Việc đầu tiên là đi; phím WASD hiện cạnh nhân vật khi đứng yên 1,5 s; chưa có phép nào để bắn |
| Gán chiêu ngay từ đầu | Đũa cho sẵn Đạn Lửa; bảng khắc chỉ xuất hiện ở P2, khi có Tia và có bàn khắc |
| Đi → nhặt đũa → bắn → tập Lửa → màn khó nhẹ → nguyên tố mới | P1 → P2 → P3 → P4 → chữ Băng → Đoạn 1 (Băng, rồi Đẩy) |
| Mỗi màn một mục tiêu ngắn hạn | Mỗi phòng có 1-3 mục tiêu ngắn, hiện rồi mờ |
| Thấy vấn đề → giải → nhận phản hồi | Rơm chắn lối, đèn tắt kèm "1/3", nổ khi cháy, cổng mở, chữ mới bay vào ô phép, phần thưởng to nhất sau P4 |

## 3. Cách dạy chung [Đề xuất của Claude]

- **Lời Vọng** (đổi 2026-12-27 sau khi chủ dự án chơi): một câu liền mạch tối đa 18 từ, trong hộp thoại ở dải dưới màn, không che phòng. Game dừng tới khi bấm chuột trái, Space hoặc Enter (bỏ qua 250 ms đầu). Lời mới thay lời đang chờ.
- **Vào đoạn chính:** lớp đen mờ ghi tên đoạn và dòng khắc, 3,5-6 s, game dừng, bỏ qua được. Dòng khắc cạnh bia là một dòng mảnh dưới phòng.
- **Sau khi nhặt chữ:** vệt sáng và mục tiêu dẫn tới bàn khắc (trừ P4), bảng khắc có mũi tên chỉ nút cần bấm.
- **Vệt sáng:** đốm sáng trôi qua các điểm mốc lưu trong dữ liệu, không tìm đường. Hiện khi có mục tiêu mới và sau khoảng 6 s không tiến triển. Chỉ ở phần mở đầu và Đoạn 1. Ở P4 tắt cho tới khi giải xong.
- **Phím:** hiện thành hình phím (WASD, chuột trái, E), không nằm trong lời thoại.
- **Ô phép:** P1 hàng Đạn, P2 thêm hàng Tia, P3 thêm hàng Sóng. Trước khi có đũa không có HUD.
- **Vật nhặt:** chưa nhặt thì không qua được lối ra, để không ai bỏ sót chữ mới (nhất là chữ Băng sau P4, đi vòng qua được).
- **Menu Esc:** Tiếp tục, Làm lại đoạn, Âm thanh, Sổ tay, Gợi ý, Phím điều khiển, Sao chép nhật ký, Bỏ qua phần mở đầu (chỉ trong phần mở đầu; cấp đủ thứ phần mở đầu cho rồi vào Đoạn 1). Phím cũ vẫn chạy.
- **Đo playtest:** thời điểm đi, bắn, khắc phép lần đầu. Mục tiêu: đi dưới 5 s, bắn dưới 45 s, phần mở đầu 3-5 phút, 3 trên 3-5 người mới tự qua.
- **Mốc dừng:** làm xong P1, HUD mới và toast thì dừng cho chủ dự án chơi thử rồi mới làm tiếp.

## 4. Bố cục và phiếu thiết kế

Toạ độ canvas 1280×720; tường ghi `x, y, rộng, cao`; người chơi, đũa, chữ ghi tâm; đèn, đĩa, đá, lối ra ghi góc trên trái. "Khung" là bốn tường viền `40,40,1200,24` · `40,656,1200,24` · `40,40,24,640` · `1216,40,24,640`. Lối ra cỡ 36×80, đèn 40×40. [Đề xuất của Claude]

### P1 · Tỉnh dậy (chỉ số phòng 10)

- **Mục tiêu lần lượt:** đi tới chỗ sáng (420,360) → nhặt đũa (640,440) → đốt bụi rơm chắn lối.
- **Tường:** `40,40,1200,200` · `40,480,1200,200` · `40,240,24,240` · `1216,240,24,240` · `960,240,24,80` · `960,400,24,80`.
- Người chơi (200,360). Bụi rơm `960,320,24,80`. Lối ra `1100,320`.
- Tối đến khi nhặt đũa, rồi sáng dần. Đũa cho Đạn Lửa vào ô 1.
- **Aha:** "Mình đi được, và đũa này đốt được thứ chắn đường."

### P2 · Đèn bên kia nước (11)

- **Tường:** khung; `920,64,24,356` · `920,540,24,116`.
- Nước `64,200,856,80`. Đèn `500,100`. Cổng `920,420,24,120` (đòi đèn). Người chơi (140,480). Chữ Tia (360,480). Lối ra `1100,440`.

| Trường | Nội dung |
|---|---|
| Ràng buộc | Đạn không qua nước lỏng; không thể qua phòng nếu không khắc phép |
| Đã biết | Đi (P1), Đạn Lửa đốt (P1) |
| Hiểu lầm | Bắn Đạn vào đèn là đủ; Đạn tắt ngay trên mặt nước |
| Aha | "Tia không bay, nó soi qua được nước." |
| Chuỗi suy luận | Đèn tối, cổng có dây nối tới đèn → Đạn tắt ở nước → chữ Tia nằm bên mình → E, ghép Tia + Hỏa |
| Lời giải | Tia Lửa |
| Cách lách | Đạn, Sóng từ mọi điểm ảnh đi tới được: 0 đèn |
| So với phòng bên | Một suy luận, hơn P1 (không có), kém P3 |
| Sai thì sao | Mất một phát đạn, học được nước nuốt đạn |

### P3 · Ba ngọn đèn (12)

- **Tường:** khung; `920,64,24,236` · `920,420,24,236`.
- Đèn `460,240` · `373,390` · `547,390`. Người chơi (480,360), đứng giữa ba đèn. Chữ Sóng (720,360). Cổng `920,300,24,120`. Lối ra `1100,320`.

| Trường | Nội dung |
|---|---|
| Ràng buộc | Đèn chung dây phải bén lửa trong cùng một lần thi triển |
| Đã biết | Đạn, Tia, đèn (P2) |
| Hiểu lầm | Thắp từng ngọn một; ngọn trước tắt, hiện "TẮT — MỚI 1/3" |
| Aha | "Đèn thắp riêng thì tắt; cần một lời tỏa ra cùng lúc." |
| Chuỗi suy luận | Con số 1/3 → Tia được 2/3 → chữ Sóng tỏa tròn → đứng giữa |
| Lời giải | Sóng Lửa từ quanh tâm (480,360) |
| Cách lách | Đạn tối đa 1/3, Tia tối đa 2/3 |
| So với phòng bên | Thêm luật "một lần" cho P4 |
| Sai thì sao | Đèn tắt sau 0,8 s, thử lại ngay |

### P4 · Chỗ đứng (13), thử thách

- **Tường:** khung; khối đá `780,280,100,160` · `340,300,80,120`; `920,64,24,236` · `920,420,24,236`.
- Một bụi rơm `570,300,60,120`. Đèn `430,340` · `655,340` · `730,340`. Người chơi (140,560). Cổng `920,300,24,120`. Chữ Băng (1040,360). Lối ra `1100,320`.

| Trường | Nội dung |
|---|---|
| Ràng buộc | Một lần thi triển; không địch, không chữ Trễ; dễ hơn phòng 8 |
| Đã biết | Rơm cháy (P1), Tia xuyên thẳng (P2), Sóng tỏa tròn và đèn "một lần" (P3) |
| Hiểu lầm | Rơm là thứ chắn đường, mà nó chẳng chắn đường nào; đứng chỗ khác chỉ được 2/3 |
| Aha | "Bụi rơm không chặn đường, nó đang chiếm đúng chỗ mình phải đứng." |
| Chuỗi suy luận | 2/3 → đèn hai đầu cách nhau quá xa → chỉ đứng giữa (Sóng) mới gần cả ba → chỗ giữa đang là rơm → đốt rồi đứng vào |
| Lời giải | Một lối: đốt rơm từ phía dưới, đứng (600,360), Sóng Lửa |
| Cách lách | Rơm còn: Đạn 1/3, Tia 2/3, Sóng 2/3. Bot bắn mò (20 hạt giống, 180 s game, đi ngẫu nhiên): chỉ Tia thắng 0/20, đổi phép ngẫu nhiên 2/20, chỉ Sóng 5/20 (trung vị 88 s). Phần còn lại, nói thật: bắn Sóng liên tục vẫn có thể thắng 5/20 |
| So với phòng bên | 3-4 suy luận; phòng 8 cần thêm Trễ và giữ cửa |
| Sai thì sao | Đèn tắt kèm số; rơm cháy rồi thì cháy, không kẹt |

Thưởng: cổng mở, chữ Băng lộ ra, hiệu ứng lớn nhất phần mở đầu.

### Đoạn 1 làm lại (0): Băng, rồi Đẩy

**Đã đo (2026-12-27):** cả 6 cách chia Băng, Đẩy, Lửa cho ba hình thái (Đạn, Tia, Sóng) đều giải được. Thêm một bức tường chắn so với bản thiết kế: khi suối đã đóng băng, Đẩy từ bờ tây làm đá nhúc nhích.

- **Tường:** khung; rãnh đá `720,456,200,24` · `720,520,200,24`; chặn cuối `900,480,20,40`; hai ngàm `716,480,4,8` · `716,512,4,8`; `920,64,24,236` · `920,420,24,236`; `1040,64,24,236` · `1040,420,24,236`; tường chắn `w_lane_screen` `560,440,24,120`.
- Suối hai cột `400,64,40,592` · `440,64,40,592`. Mốc `488,64,8,592`, về (520,360). Chữ Đẩy (600,300). Đá `780,480`. Đĩa `860,480`. Cổng đồng `920,300,24,120`. Rào gỗ `1040,300,24,120`. Lối ra `1140,320`. Dòng khắc (250,560). Người chơi (140,360).

| Trường | Nội dung |
|---|---|
| Ràng buộc | Không qua được nếu thiếu Băng và thiếu Đẩy; mỗi hình thái một nguyên tố, khắc lại chỉ ở bàn (chỗ vào và mốc) |
| Đã biết | Khắc phép (P2), 3 hình thái, Hỏa; vừa nhận chữ Băng |
| Hiểu lầm | Ba ô Lửa vẫn đủ; suối không qua được |
| Aha | "Muốn nguyên tố mới thì một hình thái phải bỏ nguyên tố cũ." |
| Chuỗi suy luận | Nước → Băng → ở bàn đổi một hình thái sang Băng → qua → chữ Đẩy → ở bàn tại mốc đổi một hình thái khác → đĩa đợi đá → đẩy → rào gỗ đốt bằng hình thái còn giữ Lửa |
| Lời giải | Bàn chỗ vào: một hình thái sang Băng · đóng suối, qua · bàn tại mốc: một hình thái khác sang Đẩy · đẩy hai nhịp từ đầu rãnh phía tây · đốt rào bằng hình thái còn giữ Lửa |
| Cách lách | Đẩy từ bờ tây (sau khi đã có chữ Đẩy và nhấn R): không tới đá |
| So với phòng bên | Đoạn 2 đòi cả Băng lẫn Đẩy: vừa dạy xong |
| Sai thì sao | Rơi trước mốc: làm lại đoạn (mất vài giây). Đá không rơi, không ra khỏi rãnh được |

Mục tiêu: "Nước sâu chắn lối đông. Qua nước, đưa tảng đá lên đĩa, rồi đốt lối ra." Gợi ý: (1) "Nước không có cầu. Lời nào làm nước đứng lại?" (2) "Ở bàn khắc, đổi một hình thái sang Băng Hàn rồi đóng cả hai cột nước." (3) "Ở bàn tại mốc, đổi thêm một hình thái sang Xung Lực, đẩy đá hai lần; đốt rào bằng hình thái còn giữ Hỏa Viêm."

## 5. Đã kiểm chứng tới đâu

Các kết quả dưới đây đo trước khi có luật đánh đổi và nhịp.

Dựng thử trên bản sao code (ngoài repo), chạy headless bằng `tests/web/harness.cjs`. Phép được cấp thẳng cho bot: **luật mở khóa và vật nhặt chưa tồn tại nên chưa thử**.

| Phòng | Cách kiểm | Kết quả |
|---|---|---|
| P1-P4, Đoạn 1 | Bot đi từ chỗ xuất phát theo lời giải | Đều sang phòng kế |
| P1 | `reachablePoints` lưới 5 px, rơm còn | 7482 điểm, x lớn nhất 945; không tới lối ra |
| P2 | `lampReach` mọi điểm ảnh | Đạn 0, Sóng 0, Tia 1/1 |
| P3 | `lampReach` mọi điểm ảnh | Đạn 1/3, Tia 2/3, Sóng 3/3 |
| P4 rơm còn | `lampReach` mọi điểm ảnh | Đạn 1, Tia 2, Sóng 2 |
| P4 rơm đã cháy | như trên | Đạn 1, Tia 2, Sóng 3 |
| P4 bắn mò | 20 hạt giống, 180 s game, đi ngẫu nhiên | Chỉ Tia 0/20, phép ngẫu nhiên 2/20, chỉ Sóng 5/20 |
| Đoạn 1 không Băng | 6 phép Lửa/Đẩy, điểm lưới 20 px, mỗi 5° (Sóng một lần) | 0 phát làm đá nhúc nhích hay cháy rào |
| Đoạn 1 không Đẩy | 6 phép Lửa/Băng, đã đứng bờ đông, cổng đóng, cùng lưới | 0 phát; đi tới x ≤ 900, không qua cổng |

Bộ test hiện có chạy trên bản dựng thử (bố cục mới, chưa có luật khóa): 593/608 đạt. 15 test hỏng vì Đoạn 1 đổi bố cục và vì danh sách phòng dài hơn 10; kế hoạch đã ghi chỗ sửa. Bộ test trên repo thật không bị đụng.

**Đã đổi bố cục khi kiểm:**
- Đoạn 1: đá ban đầu ở x=640 bị **Tia Xung Lực bắn từ bờ tây** đẩy được (33 phát). Dời đá sang 780, đĩa sang 860, rãnh bắt đầu ở 720.
- P3: chỗ xuất phát dời từ (140,360) vào giữa ba đèn (480,360) để lời dẫn "đèn nằm rải quanh đây" đúng.
- P4: ban đầu có thêm một bụi rơm ở `340,300,80,120` mở một lối Tia. Bot bắn mò thắng quá dễ khi có cả hai bụi (Tia nhắm đèn ngẫu nhiên 13/20, trung vị 52 s; phép ngẫu nhiên 10/20; chỉ Sóng 6/20), nên ô đó thành khối đá. Lối Sóng vẫn mở cổng và sang Đoạn 1. Đạn bắn từ phía tây không tới được rơm (đèn chắn): đốt từ phía dưới.

**Chưa kiểm tra:** điểm nằm giữa lưới của các quét theo góc; vệt sáng có xuyên tường không; hình, độ tối, cỡ chữ (câu dài nhất có vừa một dòng không); thời lượng; chưa người nào chơi.

## 6. Kịch bản dẫn đường

Trạng thái lời thoại: **chờ chủ dự án duyệt**.

**Vọng** [hình dạng là Đề xuất của Claude]: một đốm sáng nhỏ, cũng là nguồn của vệt sáng. Một tiếng vọng già hơn cả di tích, đã quên tên thật. Xưng "ta", gọi người chơi là "ngươi". Căn cứ truyện: thẻ Cốt truyện #6 "Vẫn còn những mảnh khác". Vọng không nói lửa, băng, lực từng là một; không nhắc thế giới vỡ, ai dựng lính đá, boss giữ gì hay đánh thế nào; không gọi tên phím (phím hiện bằng hình). Mỗi lần một câu, game dừng tới khi bấm tiếp, mỗi câu một lần mỗi lượt chơi (trừ câu khi bí).

Đây là kênh kể chuyện mới: thẻ Cốt truyện #9 trên bản Google cần chủ dự án đồng ý.

| Khi nào | Lời | Phím |
|---|---|---|
| P1 bắt đầu | Ngươi tỉnh rồi à, đã lâu lắm ta mới lại thấy có người tới đây. | - |
| P1 ngay sau đó | Cứ đi theo đốm sáng này, ta sẽ dẫn đường cho ngươi. | WASD |
| P1 đứng yên 6 s | Đá ở đây đứng yên cả nghìn năm rồi, ngươi đừng bắt chước chúng. | WASD |
| P1 sau câu chào | Cứ gọi ta là Vọng, còn tên thật thì lâu quá ta quên mất rồi. | - |
| P1 gần đũa | Cây đũa nằm kia vẫn còn ấm, ngươi lại nhặt lên đi. | - |
| P1 đã nhặt đũa | Trong đũa có chữ Lửa, chữ đầu tiên mà ta còn nhớ được. | - |
| P1 gần rơm | Rơm khô chắn mất lối rồi, ngươi chỉ đũa vào đó mà gọi lửa ra. | chuột trái |
| P1 đạn hết tầm | Lửa bay tới đó là tắt, ngươi lại gần thêm chút nữa xem. | - |
| P1 rơm cháy | Ngần ấy năm trôi qua mà lửa vẫn còn chịu nghe lời người. | - |
| P2 vào phòng | Bên kia nước có ngọn đèn, thắp được nó thì cổng sẽ mở. | - |
| P2 đạn tắt trên nước | Đạn lửa chạm mặt nước là tắt ngấm, phải tìm chữ khác đưa lửa qua thôi. | - |
| P2 nhặt chữ Tia | Đây là chữ Tia, nó soi thẳng qua mặt nước chứ không bị nuốt như Đạn. | - |
| P2 ngay sau đó | Ngươi lại bàn khắc ghép Tia với Lửa xem, hai chữ sẽ thành một phép mới. | E |
| P2 đèn sáng | Đèn sáng lại rồi, cổng đồng nghe thấy nên cũng chịu mở cho ngươi. | - |
| P3 vào phòng | Mấy ngọn đèn này nằm rải quanh đây, ngươi thử thắp hết lên xem. | - |
| P3 có đèn tắt | Chúng quen sáng cùng nhau, thắp lẻ từng ngọn thì lại tắt thôi. | - |
| P3 nhặt chữ Sóng | Đây là chữ Sóng, nó tỏa ra khắp xung quanh chỗ ngươi đứng. | E |
| P3 giải xong | Ta nhớ ngày trước chỗ này đêm nào cũng sáng như vậy. | - |
| P4 vào phòng | Chỗ này ta không chỉ nữa, ngươi cứ thong thả mà nghĩ. | - |
| P4 bí 1 | Đứng chỗ nào cũng sót một ngọn, ngươi có thấy lạ không? | - |
| P4 bí 2 | Ta nhớ có một chỗ đứng với tới được hết mọi ngọn đèn. | - |
| P4 bí 3 | Hình như chỗ ấy có ai ngồi sẵn, à không, chỉ là bụi rơm thôi. | - |
| P4 giải xong (chỉ khi chưa nói câu bí nào) | Lần này ta có giúp gì đâu, là ngươi tự tìm ra đấy. | - |
| P4 nhặt chữ Băng | Chữ Băng đây mà, ta cứ tưởng nó đã mất từ lâu rồi. | - |
| Đoạn 1 tới mép nước | Nước ở đây sâu lắm, phải làm nó đông lại thì mới qua được. | - |
| Đoạn 1 có Băng, chưa ô nào khắc Băng | Đạn, Tia, Sóng đều mang Lửa cả rồi, ngươi phải đổi một chữ sang Băng. | E |
| Đoạn 1 nước đóng băng | Băng chỉ giữ được một lúc, nhưng khi ngươi còn đứng trên thì nó không tan. | - |
| Đoạn 1 rơi nước | Không sao đâu, nước ở đây chỉ đưa ngươi về chỗ cũ thôi. | - |
| Đoạn 1 nhặt chữ Đẩy | Còn đây là chữ Đẩy, đá nặng mấy gặp nó cũng phải nhích. | E |
| Đoạn 1 gần đĩa | Cái đĩa kia cần có vật nặng đè lên thì cổng mới mở. | - |
| Đoạn 1 trước lối ra | Từ đây ta sẽ ít nói hơn, ngươi nhớ đọc những lời khắc trên đá. | - |
| Đoạn 5 nhặt gương | Tấm gương này kén chỗ đặt lắm, ngươi thử xoay nó vài hướng xem. | F, Q |
| Đoạn 7 nhặt chữ Trễ | Chữ này thì ta chịu, ngươi dùng thử rồi kể lại cho ta nghe. | - |
| Đoạn 9 vào phòng | Chỗ này làm ta thấy sợ, ngươi nhớ cẩn thận nhé. | - |
| Đoạn 10 ở phù điêu | Cái ô trống kia trông quen lắm, mà ta không nhớ ra vì sao. | - |
| P3 sau chữ Sóng, chưa gắn | Ngươi trở lại bàn khắc, trao Lửa cho nó rồi thử xem. | E |
| P4 sau câu vào phòng | Cần đổi phép thì ngươi bấm 1, 2 hoặc 3, đũa sẽ nghe theo. | 1, 2, 3 |
| P4 sau chữ Băng | Phòng kế có bàn khắc, sang đó ngươi hẵng ghép thử chữ này. | - |
| Đoạn 1 sau chữ Đẩy, chưa gắn | Ngươi lại bàn khắc gần đây lấy chữ Đẩy, nhớ chừa lại một phép Lửa nhé. | E |
| Đoạn 7 sau chữ Trễ, chưa gắn | Cứ đem nó lại bàn khắc, gắn vào một phép ngươi đang có. | E |

Mốc "bí" ở P4 [Đề xuất của Claude]: 45, 90, 135 s trong phòng mà cổng còn đóng, sau đó lặp mỗi 60 s.

## 7. Điểm còn ngỏ

- Câu bí 1 và 3 chỉ đúng khi rơm còn: đốt rồi thì có chỗ không còn "sót một ngọn", và "bụi rơm ngồi sẵn" không còn. Đề xuất: chỉ nói hai câu đó khi rơm còn.
- **Cần chủ dự án biết:** P4 nay chỉ có một lời giải, trong khi chủ dự án thích mỗi phòng có vài cách. Lý do: đây là thử thách của phần mở đầu, và lối thứ hai bị bắn mò là qua.
- "Đạn, Tia, Sóng đều mang Lửa cả rồi" chỉ đúng khi cả ba hình thái đang mang Lửa; nếu không thì không hiện.
- "Lửa bay tới đó là tắt" hiếm khi gặp vì đũa nằm đã đủ gần rơm.
- Chơi lại từ đầu có bắt qua phần mở đầu không: hiện đề xuất có, kèm nút "Bỏ qua phần mở đầu".
