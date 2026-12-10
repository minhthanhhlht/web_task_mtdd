# WORKLOG

Nhật ký phát triển (mới nhất ở trên).

## 2026-12-10 17:19 — Lọc danh sách "Các lượt vào/ra" theo ngày đang chọn trên lịch

- `frontend/src/api.js`: `listAttendance` hỗ trợ tham số `from` và `to` gửi lên `GET /api/attendance`.
- `AttendanceCalendar.jsx`: hỗ trợ prop `selectedDay` và `onSelectDay` để đồng bộ ngày đang chọn với trang `Attendance.jsx`.
- `Attendance.jsx`: mặc định lọc bảng "Các lượt vào/ra" theo ngày đang chọn trên lịch (khi bấm ngày khác thì bảng cập nhật đúng ngày đó và về trang 1); thêm nút "Xem tất cả" / "Lọc hôm nay" cạnh tiêu đề.

## 2026-12-10 16:58 — Lịch chấm công điện thoại: hiện tooltip khi chạm ngày, bỏ danh sách vào/ra trong thẻ chi tiết

- `AttendanceCalendar.jsx`: bọc `CompactCell` (màn hẹp `md:hidden`) bằng `<Tooltip content={<DayTooltip ... />} placement="above" touchTrigger="none" focusTrigger="never" isOpen={tooltipOpen} onOpenChange={...}>` điều khiển trực tiếp khi bấm/chạm vào ô ngày để mở tooltip từng lượt vào/ra giống trên PC.
- Bỏ prop `showRuns` ở `DayCell` và thẻ chi tiết ngày đang chọn bên dưới lịch để không lặp lại danh sách vào/ra trong thẻ.
- Ghi chú kiểm tra: `vite build` trong môi trường sandbox bị giới hạn bộ nhớ (`memory allocation failed`), cần build/deploy qua Coolify và test trực tiếp trên `https://task.mtdd.io.vn`.

## 2026-12-10 — Ô ngày chấm công: mỗi dòng một hàng, thêm dấu hai chấm

- "Trong văn phòng: <giờ>" nay nằm trên một dòng (không xuống dòng), các dòng khác cũng `whitespace-nowrap`; thêm dấu `:` cho "Dư:", "Thiếu:", "Dự kiến ra:", "Vào muộn:", "Ra sớm:", "Quên quẹt ra, tự tính ra:" (chuỗi `canh_bao` ở `backend/attendance.js`). Mỗi chú thích là một dòng riêng (bỏ nối bằng " · "). Công thức không đổi.

## 2026-12-10 — Bấm chọn ngày trên lịch chấm công để xem từng lượt vào/ra

- `AttendanceCalendar.jsx`: ô ngày ở màn lớn (trước chỉ rê chuột mới thấy Tooltip) giờ bấm được (`role="button"`, `aria-pressed`, Enter/Space, viền nổi khi chọn); ô ngày trống cũng bấm được. Chi tiết ngày được chọn hiện dưới lịch ở mọi cỡ màn (ngày không có dữ liệu: "Ngày dd/mm/yyyy chưa có lượt chấm công nào."). Không đổi công thức tính giờ.
- Chạy thử bằng harness cục bộ: bấm ngày 02/12 hiện đủ 4 lượt vào/ra, ngày trống hiện câu báo; build đạt.

## 2026-12-10 — Thêm file công thức tính giờ chấm công

- Thêm `cong-thuc-cham-cong.md`: mô tả đầy đủ công thức tính giờ của dự án (hằng số, làm tròn từ 07:30, trừ nghỉ trưa, quên quẹt ra, giờ ra dự kiến, màu ô, nghỉ phép, ví dụ đã chạy, so sánh với app Office Check-in, giới hạn). Chỉ thêm tài liệu, không đổi mã nên không cần deploy. File `cong-thuc-tinh-gio.md` (phân tích app của người dùng) không đưa vào git.

## 2026-12-10 — Ghi ngày nghỉ phép (cả ngày / buổi sáng / buổi chiều)

- Hệ thống trước đây không biết ngày nghỉ nên nghỉ nửa ngày bị tô vàng cam/đỏ và tự tính giờ ra sai. Thêm bảng `ngay_nghi` (`schema.sql`), API `GET/POST /api/attendance/leave`, `DELETE /api/attendance/leave/:id`, và form "Ghi ngày nghỉ phép" ở trang Chấm công. Theo quy định người dùng đưa: nghỉ nửa ngày chỉ cần 4 giờ; nghỉ chiều (làm sáng) giờ ra dự kiến = giờ vào + 4 giờ; nghỉ sáng (làm chiều) = 13:00 + 4 giờ; nghỉ cả ngày không bị tính thiếu giờ. `summarize` dùng `yeu_cau_phut` thay hằng 480, trả thêm `nghi`, `yeu_cau_phut`; ngày nghỉ không có lượt vẫn hiện trên lịch.
- Diễn giải "buổi sáng/buổi chiều" là buổi **đi làm** (nghỉ chiều = làm buổi sáng); nếu người dùng muốn ngược lại cần đổi.
- File đổi: `backend/schema.sql`, `backend/attendance.js`, `frontend/src/api.js`, `AttendanceCalendar.jsx`, `Attendance.jsx`, `PROJECT_SPEC.md`. Thử bằng server tạm: nghỉ chiều ra 11:48:00, nghỉ sáng ra 17:03:00, nghỉ cả ngày không thiếu giờ; lưu/xóa trên giao diện chạy được.

## 2026-12-09 — Bỏ mốc 17:30 của giờ ra (theo app gốc)

- App Office Check-in không có khung giờ ra, nên bỏ "Đã quá 17:30", "(quá 17:30)" và trường `ra_qua_han`; "Có thể ra về ngay" không còn giới hạn muộn nhất. Chú thích "Ra sớm" (trước 16:30) giữ như người dùng chọn trước đó. File đổi: `backend/attendance.js`, `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Quên quẹt ra: tự tính ra đúng giờ dự kiến (như AUTO_DEFAULT của app)

- Ngày đã qua có "vào" mà không có "ra" trước đây tính 0 phút và báo "Thiếu lượt ra". Nay giống app: tự coi là ra đúng lúc vừa đủ 8 giờ (không đệm), tổng 8 giờ, ô xanh; giờ vào→ra tự tính hiện trên ô, thêm chú thích "Quên quẹt ra, tự tính ra HH:mm:ss" và dòng "Ra … (tự tính, quên quẹt)" ở tooltip/thẻ chi tiết. Trường API mới `ra_tu_dong`. Hôm nay không áp dụng (còn đang chờ ra). File đổi: `backend/attendance.js`, `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Giờ ra dự kiến bỏ mốc sàn 16:30

- Theo yêu cầu: giờ ra dự kiến chỉ tính từ giờ vào (cộng thời gian ra ngoài, đệm 3 phút), không bị nâng lên 16:30. Đã đủ 8 giờ thì mốc là bây giờ ("Có thể ra về ngay"). Với ngày thường vào sớm đã được tính từ 07:30 nên kết quả gần như không đổi; khác ở ngày không làm tròn (thứ Bảy, Chủ nhật). File đổi: `backend/attendance.js`, `PROJECT_SPEC.md`.

## 2026-12-09 — Chấm công: chỉ "Vào muộn" mới đỏ, thiếu giờ thì vàng cam

- Theo yêu cầu (app gốc cũng không báo đỏ theo giờ ra): bỏ đỏ khi chưa đủ 8 giờ và khi ra sớm. Đỏ chỉ còn khi vào sau 08:30; ngày chưa đủ 8 giờ (kể cả ngày đã qua) hiện vàng cam (token `warning`); "Ra sớm HH:mm:ss" giữ làm chú thích thường. Chú giải màu thêm "Chưa đủ 8 giờ". File đổi: `backend/attendance.js`, `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Chấm công: hôm nay chưa tới 16:30 thì chưa tính là về sớm / chưa đủ giờ

- Trước 16:30 một lần ra ngoài giữa ngày không còn báo "Ra sớm" và ô hôm nay chưa đỏ khi chưa đủ 8 giờ (xanh dương, trường mới `chua_den_han`); quá 16:30 mà vẫn chưa đủ 8 giờ mới đỏ. Ngày đã qua giữ nguyên. File đổi: `backend/attendance.js`, `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Chấm công: chỉ vào muộn và ra sớm mới báo đỏ

- Theo yêu cầu: sau 08:30 mới vào là "đến muộn", trước 16:30 đã ra là "về sớm" thì ngày đó đỏ kèm chú thích. Vào sớm trước 07:30 và ra muộn sau 17:30 không còn đỏ (giờ làm vẫn tính từ 07:30). Chú giải màu đỏ đổi tương ứng. Dòng "Đã quá 17:30" của giờ ra dự kiến giữ nguyên (chỉ là thông tin). File đổi: `backend/attendance.js`, `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Chấm công: tính từ 07:30, đệm 3 phút, giờ ra dự kiến cả khi đang ra ngoài

- So với công thức của app Office Check-in (file `cong-thuc-tinh-gio.md`, chưa kiểm chứng) và theo lựa chọn của người dùng: (1) vào sớm hơn 07:30 vào thứ Hai–thứ Sáu thì thời gian ở văn phòng tính từ 07:30 (giờ vào thật vẫn hiển thị và vẫn báo đỏ "Vào sớm"); (2) giờ ra dự kiến cộng thêm 3 phút đệm (`LEAVE_BUFFER_MINUTES`, app gốc là 5), không đổi ngưỡng 8 giờ để tính dư/thiếu; (3) hôm nay đang ra ngoài giữa ngày mà chưa đủ 8 giờ thì vẫn hiện giờ dự kiến, tính như vào lại ngay bây giờ nên lùi dần theo thời gian ở ngoài ("Vào lại ngay: Dự kiến ra HH:mm:ss"). File đổi: `backend/attendance.js` (`countedStart`, `awayToday`), `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.
- Thử bằng server tạm có đồng hồ giả: ví dụ của app (vào 07:10, ra ngoài 11:50–13:10, lúc 15:00) ra 16:53:00 (app: 16:50 chuẩn); đang ở ngoài từ 14:00 lúc 15:00 ra 17:48:00 (quá 17:30).

## 2026-12-09 — Dòng "Dự kiến ra" in đậm cả dòng

- Dòng giờ ra dự kiến ("Dự kiến ra HH:mm:ss", "Có thể ra về ngay", "Đã quá 17:30") in đậm toàn dòng theo yêu cầu; các dòng khác vẫn chỉ đậm phần số giờ giấc. File đổi: `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — In đậm riêng phần số giờ giấc ở ô ngày chấm công

- Ô ngày (và thẻ chi tiết trên điện thoại): chỉ phần số giờ/phút/giờ:phút:giây được in đậm (component `BoldTimes`), còn chữ như "Thiếu", "Dư", "Dự kiến ra", "Vào muộn", "Đã quá" và nhãn "Trong văn phòng" để thường (bản đầu in đậm cả dòng, người dùng chỉnh lại). File đổi: `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Bấm logo ở menu bên về trang chủ

- Logo và chữ "Quản lý task" ở đầu menu bên trước đây không bấm được; nay là liên kết (`Link` của react-router, `aria-label` "Về trang chủ (Đang xử lý)") dẫn về `/`. File đổi: `App.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Lịch chấm công dùng được trên điện thoại

- Lưới lịch 7 cột bị ép nhỏ trên màn hẹp. Người dùng muốn giữ lịch theo tháng nên dưới 768px (`md`) vẫn là lưới 7 cột nhưng ô gọn (số ngày + tổng giờ dạng `6g45`, tô màu như cũ); bấm vào một ngày thì chi tiết ngày đó (có từng lượt vào/ra, vì điện thoại không rê chuột được) hiện ngay dưới lịch, mặc định là hôm nay. Từ 768px trở lên vẫn là ô đầy đủ có tooltip. File đổi: `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`. Thử ở khung 390px (giả lập điện thoại), không tràn ngang, bấm ngày hiện đúng chi tiết.

## 2026-12-09 — Thêm nhãn "Trong văn phòng" cho tổng thời gian ở ô ngày

- Ô ngày của lịch chấm công trước đây chỉ ghi số (ví dụ "6 giờ 45 phút") không có chú thích; nay có dòng nhãn "Trong văn phòng" phía trên. File đổi: `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`. Thử bằng server tạm có đồng hồ giả (4 kịch bản giờ dự kiến ra).

## 2026-12-09 — Mọi giờ trong chấm công hiện đủ giờ:phút:giây

- Ô ngày của lịch (giờ vào đầu – ra cuối), dòng "Dự kiến ra", chú thích "Vào/Ra sớm/muộn", thẻ trạng thái, toast và hộp xác nhận xóa đều hiện `HH:mm:ss` (tooltip và bảng lượt đã có giây từ trước). Việc so với khung giờ 07:30–08:30 / 16:30–17:30 vẫn theo giờ:phút. File đổi: `backend/attendance.js`, `AttendanceCalendar.jsx`, `Attendance.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Thêm ô tìm kiếm cho danh sách API key

- `ApiKeysPanel.jsx`: ô tìm lọc theo tên key, tiền tố khóa và chủ key (admin), lọc ở trình duyệt trước khi phân trang; đổi từ khóa thì về trang 1; không khớp thì báo "Không tìm thấy key nào.". Cập nhật mục 7.5 PROJECT_SPEC.md.

## 2026-12-09 — Phân trang danh sách API key

- `ApiKeysPanel.jsx`: bảng API key dùng `Pagination` (đơn vị "key", mặc định 10, chọn số dòng) phân trang ở trình duyệt vì API trả hết; xóa key làm hết trang cuối thì tự lùi trang. Cập nhật mục 7.5 PROJECT_SPEC.md.

## 2026-12-09 — Phân trang danh sách sao lưu ở trang Cài đặt

- `Settings.jsx`: bảng bản sao lưu dùng `Pagination` (đơn vị "bản", chọn số dòng, mặc định 10) phân trang ở trình duyệt vì `GET /api/backups` trả hết; xóa bớt làm hết trang cuối thì tự lùi trang. Cập nhật mục 7.5 PROJECT_SPEC.md.

## 2026-12-09 — Chuyển khối "Kết nối từ bên ngoài (API)" sang Cài đặt, sửa ô "lần vào" bị lệch

- Tách `ApiKeysPanel` thành `frontend/src/components/ApiKeysPanel.jsx` và đặt ở trang Cài đặt. Vì user thường cũng tự tạo API key của mình, trang Cài đặt giờ mở cho mọi tài khoản (menu không còn chỉ admin, route bỏ `RequireAdmin`); khối "Sao lưu dữ liệu" chỉ hiện với admin (API sao lưu vẫn 403 với user thường).
- Lịch chấm công: cột "N lần vào" trước đây bị bóp hẹp nên chữ "lần vào" xuống dòng và lệch; nay cột cố định `w-10 shrink-0`, chữ không xuống dòng, hai cột căn lên trên.
- Thử bằng server tạm (trang Chấm công và Cài đặt).

## 2026-12-09 — Tooltip chỉ còn thứ ngày và giờ vào/ra

- Tooltip bỏ "Trong văn phòng", "Dư/Còn thiếu", "Lưu ý" (các thông tin này đã có trong ô ngày), và hai dòng khung giờ/nghỉ trưa. Chỉ còn thứ ngày và các giờ vào/ra. File đổi: `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Giờ ra dự kiến hiện thẳng trong ô, gọn tooltip

- Giờ ra dự kiến của hôm nay chuyển từ tooltip ra thẳng ô ngày ("Dự kiến ra HH:mm" / "Có thể ra về ngay" / "Đã quá 17:30"). Tooltip bỏ hai dòng "Khung giờ: vào 07:30–08:30, ra 16:30–17:30" và "Nghỉ trưa 12:00–13:00 không tính". File đổi: `AttendanceCalendar.jsx`, `PROJECT_SPEC.md`.

## 2026-12-09 — Gợi ý giờ ra về để đủ 8 giờ trong tooltip hôm nay

- Khi rê chuột vào ô hôm nay (đang ở công ty), tooltip thêm "Ra từ HH:mm là đủ 8 giờ" / "Có thể ra về ngay…" / cảnh báo nếu phải ở quá 17:30 hoặc đã quá 17:30. Giờ dự kiến = giờ vào hiện tại + số phút còn thiếu, cộng phần trùng nghỉ trưa 12:00-13:00, không sớm hơn 16:30 (khung ra).
- Backend `attendance.js`: hàm `leaveTimeFor8h` (xuất ra để thử) và thêm `ra_som_nhat`, `ra_qua_han`, `co_the_ra_ngay` vào tổng hợp ngày hôm nay. Thử 6 ca đơn vị (vào 07:45 → 16:45; còn thiếu 6 phút từ 15:15 → 15:21; qua nghỉ trưa; đã đủ → null) đều đúng; kiểm tra tooltip ngày hôm nay trên giao diện (nhánh "đã quá 17:30").

## 2026-12-09 — Hiển thị cả thời gian dư so với 8 giờ

- `summarize` trả thêm `du_phut`; ô ngày và tooltip ghi "Dư N phút" khi tổng trên 8 giờ, "Đủ 8 giờ" khi đúng 8 giờ, "Thiếu N phút" khi thiếu. Thử với ví dụ người dùng (vào 07:45/07:47, ra 14:00, vào 14:01/14:30, ra 15:00, vào 15:15, ra 17:00/17:05) → 484 phút, dư 4 phút, 3 lần vào, ra cuối 17:05.

## 2026-12-09 — Chuỗi quẹt lặp: lấy lần vào đầu và lần ra cuối

- Làm rõ quy tắc: quẹt nhiều lần vào rồi nhiều lần ra thì giờ trong văn phòng đo từ lần **vào đầu** tới lần **ra cuối** của chuỗi (trước đó chỉ lấy lần ra đầu). `summarize` kéo dài khoảng vào→ra theo từng lần ra trong chuỗi (vẫn trừ nghỉ trưa); `ra_cuoi` và xét khung giờ ra dùng lần ra cuối; lượt `lap` = vào không phải đầu chuỗi, ra không phải cuối chuỗi.
- Thử bằng server tạm: vào 08:00/08:02/08:05, ra 17:30/17:33 → 08:00–17:33 = 513 phút, ra cuối 17:33 ("Ra muộn 17:33"); ngày có nghỉ trưa kèm quẹt lặp → 500 phút; các ngày không lặp giữ nguyên kết quả cũ.

## 2026-12-09 — Quẹt lặp liên tiếp chỉ tính lần quẹt đầu

- `summarize` (`attendance.js`): các lượt cùng loại liên tiếp (quẹt qua nhiều cửa) chỉ lấy lần đầu của chuỗi cho giờ vào đầu, giờ ra cuối, tổng giờ trong văn phòng và số lần vào; các lượt sau có `lap: true`, tooltip ghi "(quẹt lặp, không tính)". Trước đây giờ ra cuối lấy lần quẹt ra sau cùng.
- Thử bằng server tạm: vào 08:00/08:02/08:05, ra 17:30/17:33 → vào 08:00, ra 17:30, 1 lần vào, 510 phút; ngày có nghỉ trưa với quẹt lặp ở cả ra và vào → 500 phút, 2 lần vào.

## 2026-12-09 — Chấm công ngoài khung giờ vào/ra thì báo đỏ kèm chú thích

- Vào đầu ngoài 07:30-08:30 hoặc ra cuối ngoài 16:30-17:30 thì ô ngày đỏ, dù đã đủ 8 giờ. Backend `summarize` trả thêm `sai_khung` và `canh_bao` ("Vào sớm/muộn HH:mm", "Ra sớm/muộn HH:mm", "Thiếu lượt vào/ra"); hôm nay đang ở công ty thì chưa xét giờ ra. Frontend: chú thích hiện trong ô và trong tooltip; dòng tổng đổi thành "N ngày đạt quy định · M ngày chưa đạt".
- Thử bằng server tạm: 08:00-17:45 (ra muộn 17:45) đỏ; 09:00-18:30 đỏ với hai chú thích; ngày chỉ có "ra" đỏ "Thiếu lượt vào"; ngày đủ giờ trong khung xanh.

## 2026-12-09 — Áp dụng quy định 8 giờ trong văn phòng vào lịch chấm công

- Quy định: vào 07:30-08:30, ra 16:30-17:30; đủ 8 giờ trong văn phòng, trừ nghỉ trưa 12:00-13:00; ra ngoài bao lâu phải ở lại bù bấy lâu (nên chỉ cần tổng vào→ra đủ 480 phút). Đủ thì ô xanh, chưa đủ thì đỏ (ghi "Thiếu …"), hôm nay đang ở công ty mà chưa đủ giờ thì xanh dương; ngoài khung giờ vào/ra chỉ nhắc trong tooltip.
- Backend `attendance.js`: `summarize` trừ phần trùng 12:00-13:00 (`officeMinutes`), thêm `thieu_phut`, `du_gio`. Frontend `AttendanceCalendar.jsx`: màu, ô, tooltip, dòng tổng "N ngày đủ giờ · M ngày chưa đủ".
- Thử bằng server tạm với DB tạm: 08:30-12:00 + 13:00-17:30 = 480 (xanh); 08:00-17:00 = 480 (xanh); 08:30-17:00 = 450 (đỏ, thiếu 30); 08:00-12:30 + 12:45-17:45 = 525; chỉ có "ra" = 0 (đỏ); hôm nay đang ở công ty tính tới hiện tại.

## 2026-12-09 — Lịch chấm công theo tháng, rê chuột xem từng lượt

- Thay bảng "Tổng hợp theo ngày" bằng lịch tháng (`frontend/src/components/AttendanceCalendar.jsx`) theo mẫu người dùng đưa: lưới thứ Hai → Chủ nhật, mỗi ngày hiện giờ vào đầu – ra cuối, số lần vào, tổng thời gian, tô xanh/cam/xanh dương theo trạng thái; rê chuột vào ngày hiện Tooltip các lượt Vào/Ra.
- Backend: `summarize` trả thêm `luot` (từng lượt trong ngày) cho tooltip; `getAttendanceSummary` ở `api.js` nhận `{ from, to }` để xem từng tháng.
- Thử bằng server tạm (cổng 6099, DB tạm, dữ liệu mẫu đủ/thiếu ra/thiếu vào/đang ở công ty): lưới đúng, tooltip đúng ngày, console không lỗi. Chưa có quy tắc "muộn/ca làm việc" như ảnh mẫu vì hệ thống không có lịch ca.

## 2026-12-09 — Nhãn "Ra" ở bảng lượt chấm công đổi sang màu đỏ

- `Attendance.jsx`: Badge loại "Ra" từ `neutral` (xám) sang `error` (đỏ), "Vào" giữ xanh; sửa mục 7.5 PROJECT_SPEC.md.

## 2026-12-09 — Xóa nhiều lượt chấm công cùng lúc

- Bảng "Các lượt vào/ra" có cột hộp chọn (chọn tất cả trên trang), thanh "Đã chọn N lượt" với nút "Xóa N lượt" (xác nhận kiểu danger) và "Bỏ chọn"; đổi trang/số dòng thì bỏ chọn.
- Backend: `POST /api/attendance/delete` `{ ids }` (1-500 id nguyên dương, loại trùng, chỉ lượt của chính mình; có id không phải của mình thì 404 và không xóa gì) trả `{ deleted }`. Thử bằng app Express nhỏ gắn `attendanceRouter` với DB tạm: id rỗng/chuỗi → 400, id của người khác → 404 và không xóa, id trùng được gộp, dữ liệu người khác nguyên vẹn.
- File đổi: `backend/attendance.js`, `frontend/src/api.js`, `frontend/src/pages/Attendance.jsx`, `PROJECT_SPEC.md` (mục 6.11, 7.5).

## 2026-12-09 — API chấm công nhận ISO 8601 có múi giờ

- `attendance.js` `normalizeTime`: `thoi_gian` nhận ISO 8601 kèm múi giờ (`Z`, `+07:00`, `+0700`, `+07`, có phần thập phân giây) và đổi sang giờ local của máy chủ; không múi giờ thì tính là giờ Việt Nam. Lý do: định dạng "ISO 8601" của Phím tắt iPhone luôn kèm múi giờ nên trước đó bị từ chối. Cập nhật hướng dẫn trong trang Chấm công, mục 6.11 PROJECT_SPEC.md. Thử bằng bản chạy máy cục bộ (+07:00, Z, -05:00, +0700, giây lẻ, giờ/ngày sai, độ lệch sai, tương lai).

## 2026-12-09 — Admin xem lại được API key của mọi tài khoản

- Theo yêu cầu: người dùng chỉ thấy khóa đầy đủ một lần lúc tạo; quản trị viên xem lại được khóa của mọi tài khoản. Cột `api_keys.khoa_ma_hoa` (AES-256-GCM, khóa mã hóa từ `API_KEY_SECRET` hoặc file `api-key.secret` cạnh database; migration `addColumnIfMissing`), API `GET /api/api-keys/all` (trong `ADMIN_ONLY_RULES`), bảng key của admin có cột Chủ key, nút ẩn/hiện và sao chép khóa. Key tạo trước thay đổi này không có bản mã hóa nên không xem lại được. Đánh đổi bảo mật: khóa không còn chỉ tồn tại dưới dạng băm một chiều, ai có cả database lẫn file `api-key.secret` đều đọc được khóa. Thử 10 tình huống API và giao diện (admin/user) trên bản chạy máy cục bộ.

## 2026-12-09 — Trang Chấm công và API ghi giờ từ bên ngoài

- Backend: `attendance.js` mới (bảng `cham_cong`, `api_keys` thêm vào `schema.sql`); router `/api/attendance` (ghi/xem/xóa lượt của chính mình, tổng hợp theo ngày), `/api/api-keys` (tạo/xem/xóa key, khóa đầy đủ chỉ hiện một lần, DB lưu SHA-256), `/api/external` (gắn trước `requireLogin`, xác thực API key, giới hạn 30 lần sai/15 phút/IP): `POST /api/external/attendance[/vao|ra|toggle]`, `GET /api/external/attendance/status`. Frontend: trang `/cham-cong` (`Attendance.jsx`), mục menu "Chấm công", `DateTimeField` được export để ghi bù. Mục 6.11 và 7.5 của PROJECT_SPEC.md.
- Thử bằng bản chạy máy cục bộ: 27 tình huống API đạt (401/429, key không lộ khóa, tự đảo vào/ra, ghi bù giờ, định dạng giờ sai/múi giờ/tương lai, ghi chú dài, tách dữ liệu giữa hai tài khoản, xóa key) và xem giao diện (tạo key, gọi API ngoài bằng key, tổng hợp 8 giờ 35 phút).

## 2026-11-30 — Kéo thả đổi vị trí mục mẫu checklist

- `ChecklistTemplateEditor.jsx`: mỗi mục có tay cầm kéo (icon GripVertical), kéo bằng chuột rồi thả lên mục khác để đổi vị trí (HTML5 drag-and-drop gốc, không thêm thư viện); mục đang kéo mờ đi, mục đích hiện nền nhạt; vẫn giữ nút Lên/Xuống. Sau khi kéo vẫn phải bấm Lưu mẫu. Đã thử bằng bản chạy máy cục bộ (kéo mục 1 xuống vị trí 3).

## 2026-11-29 — Làm đẹp màn Đổi mật khẩu bắt buộc, đổi câu giới thiệu

- `AuthLayout.jsx`: câu ở panel trái đổi thành "Quản lý task gọn gàng cho cá nhân"; thêm prop `icon` (ô icon màu nhạt phía trên tiêu đề). `ForceChangePassword.jsx`: icon chìa khóa, dòng "Tài khoản: <tên>", ba điều kiện mật khẩu có dấu tick xanh ngay khi gõ (tối thiểu 8 ký tự, khác mật khẩu hiện tại, nhập lại khớp). Đã xem thử trên bản chạy máy cục bộ.

## 2026-11-29 — Làm đẹp trang đăng nhập

- Thêm `components/AuthLayout.jsx` dùng chung cho Đăng nhập và Đổi mật khẩu bắt buộc: màn lớn chia hai cột (trái: panel màu chính với logo trắng, câu giới thiệu và 3 điểm nổi bật, vòng tròn trang trí; phải: form trên nền trắng, tiêu đề + lời chào, ô nhập và nút cỡ lớn); màn nhỏ chỉ có form với logo ở trên. Chỉ dùng token Astryx. Thêm `assets/mtdd-wordmark-mono-white.svg`. Đã xem thử trên bản chạy máy cục bộ (máy tính và điện thoại).

## 2026-11-29 — Bỏ màu nền tự điền của trình duyệt

- `index.css`: khối `input:-webkit-autofill` hoãn đổi màu nền (transition 600000s) và giữ màu chữ theo token, để ô tên đăng nhập/mật khẩu đã lưu không bị tô vàng/xanh. Chưa thử được hiệu ứng tự điền thật trên trình duyệt của tôi (không có mật khẩu đã lưu).

## 2026-11-29 — Giảm độ bo góc của bảng

- `DataTable.jsx` và thanh chọn của `TaskListView.jsx`: bo góc từ 28px (rounded-xl của Astryx) xuống 8px (`rounded-[8px]`).

## 2026-11-29 — Xóa nhiều task cùng lúc

- Backend: `POST /api/tasks/delete` + `deleteTasks` (một transaction, kiểm tra quyền từng task trước khi xóa). Frontend: cột hộp chọn ở bảng danh sách (`useTableSelection`), thanh `TableSelectionToolbar` với nút "Xóa N task" có xác nhận; bỏ chọn khi đổi trang/lọc/sắp xếp; `DataTable` không coi bấm ô hộp chọn là bấm dòng. Thu hẹp cột Tên/Người giao/Cập nhật để vẫn vừa màn 1920px. Mục 6.3 PROJECT_SPEC.md.

## 2026-11-29 — Chọn giờ (00-23) và phút (00-59) bằng danh sách riêng

- Theo yêu cầu, thay `DateTimeInput` (chỉ có danh sách mỗi 15 phút) bằng `DateTimeField` tự ghép: `DateInput` + hai `Selector` Giờ (00-23) và Phút (00-59) trong `TaskForm.jsx`. Cập nhật RULES.md và mục 7.4 PROJECT_SPEC.md. Bản có danh sách 15 phút bên dưới đã bị thay.

## 2026-11-29 — Ô giờ có danh sách chọn

- `TaskForm.jsx`: `DateTimeInput` thêm `timeOptionInterval={15}` nên ô giờ mở danh sách giờ mỗi 15 phút để bấm chọn (vẫn gõ tay được, ví dụ 16:22). Ghi vào RULES.md.

## 2026-11-29 — Cột Actual complete và luật màu Deadline

- Danh sách task thêm cột "Actual complete" (`dev_hoan_thanh_thuc_te`, sắp xếp được, backend thêm khóa sort). Deadline không còn đỏ/cam nếu đã có Actual complete trong hoặc trước ngày deadline (so theo ngày); Actual complete xanh nếu đúng hạn, đỏ nếu muộn. Thu hẹp một số cột để vẫn vừa màn 1920px không cuộn ngang (`minWidth` 1585 admin / 1465 user thường).

## 2026-11-29 — Gạch ngang mục checklist đã tick

- `ChecklistBox.jsx`: mục đã tick thì nhãn gạch ngang và chuyển màu phụ (selector `:has(input:checked)` bằng Tailwind, chỉ trong khung của mục checklist, không ảnh hưởng ô tick khác). Dùng cho trang chi tiết task và tab Tổng hợp theo task.

## 2026-11-29 — Sửa logo/tên app bị cắt trên điện thoại

- Trên màn hẹp, đầu menu hiện ở thanh trên cao ~40px nên logo 48px + chữ xếp dọc bị cắt mất "Quản lý task". Đổi `App.jsx`: logo cao 34px và chữ "Quản lý task" nằm cùng một hàng, dùng chung cho cả menu bên và thanh trên điện thoại.

## 2026-11-29 — Gỡ toàn bộ thông báo Telegram

- Theo yêu cầu, gỡ hết: `backend/telegram.js`, các route `/api/telegram*` và chỗ gọi thông báo trong `server.js`, luật admin trong `auth.js`, `TelegramLink.jsx`, hàm trong `api.js`, khối ở trang Tài khoản, mục 6.11 và cột/bảng trong `PROJECT_SPEC.md`, `schema.sql`. `db.js` có migration xóa cột `users.telegram_chat_id`, `users.telegram_bao_task_moi` và bảng `thong_bao_da_gui` nếu DB đã deploy còn. Biến môi trường `TELEGRAM_BOT_TOKEN` đã xóa khỏi Coolify. Mục bên dưới giữ lại làm lịch sử.

## 2026-11-29 — (đã gỡ) Thông báo Telegram

- Backend: `telegram.js` (liên kết bằng `/start <mã>` qua long polling, nhắc cập nhật tiến độ 16:30, nhắc deadline 08:30 thứ 2–6, báo khi được chuyển PIC), cột `users.telegram_chat_id`, bảng `thong_bao_da_gui`, API `/api/telegram*`. Frontend: `TelegramLink.jsx` trong trang Tài khoản. Token bot chỉ ở biến môi trường `TELEGRAM_BOT_TOKEN` trên Coolify. Mục 6.11 của `PROJECT_SPEC.md`.
- Bổ sung báo tức thời: task mới (admin khác + ô tùy chọn xác nhận cho chính admin), đổi trạng thái, vấn đề QnA mới (PIC + admin, trừ người thao tác). Thử bằng fetch giả 8 tình huống đạt.
- Thử bằng fetch giả: mã sai/đúng, gửi thử, báo được giao (thoát HTML), hủy liên kết; hai câu truy vấn nhắc giờ trên DB tạm.

## 2026-11-29 — Làm gọn ba thẻ số liệu đầu trang

- `TaskStats.jsx`: thẻ gọn một hàng (ô icon nền nhạt theo tông xanh dương / xanh lá, số lớn, nhãn nhỏ); thẻ "Cần cập nhật tiến độ" khi > 0 chuyển đỏ (icon, số, viền) cho nổi bật. Chỉ dùng token Astryx; rộng tối đa 3xl và canh giữa trang trên màn lớn.

## 2026-11-29 — Đổi font sang Be Vietnam Pro

- Font Figtree của theme neutral không có bộ chữ tiếng Việt nên chữ có dấu rơi về font hệ thống. Đổi sang Be Vietnam Pro (SIL OFL): 12 file woff2 (latin, latin-ext, vietnamese × 400/500/600/700) tự host ở `frontend/public/fonts/`, `@font-face` ở cuối `index.css`, ghi đè `--font-family-body/heading` trong khối accent của theme neutral. Không thêm thư viện.

## 2026-11-29 — Logo MTDD

- Đưa bộ logo từ `D:logomtdd-logo-set` vào giao diện: favicon, apple-touch-icon, manifest ở `frontend/public/`; chữ MTDD xanh (bản sáng/tối tự đổi theo chế độ) ở `frontend/src/assets/`, dùng qua `components/Logo.jsx` trên đầu menu bên, màn Đăng nhập và màn Đổi mật khẩu bắt buộc. `index.html` thêm các thẻ link icon. Đã deploy và thấy logo ở màn đăng nhập; menu bên chỉnh lại logo cao 48px, canh trái thẳng hàng với chữ.

## 2026-11-28 — CANCELED cũng được tiến độ 100%

- Luật 100% dựa trên cờ `la_hoan_thanh` (CLOSED, CANCELED) thay vì `yeu_cau_hoan_tat`: `db.js`, `TaskForm.jsx`, `EndOfDay.jsx`, mục 5.2 của `PROJECT_SPEC.md`. Thử DB tạm: CANCELED + 100% được; OPEN/IN PROGRESS + 100% vẫn bị chặn (thông báo "CLOSED / CANCELED"); CLOSED → REOPEN giữ 100% bị chặn.

## 2026-11-28 — Tiến độ 100% chỉ khi trạng thái CLOSED

- `db.js`: `assertFullProgressOnlyWhenClosed` dùng ở `PUT /api/tasks/:id` và `POST /api/eod` (chỉ khi tiến độ/trạng thái bị đổi). `TaskForm.jsx` báo lỗi ngay dưới ô Tiến độ; `EndOfDay.jsx` chặn khi Lưu tất cả. Mục 5.2 của `PROJECT_SPEC.md`.
- Thử bằng DB tạm 10/10 (PUT/EOD 100% khi OPEN, IN PROGRESS, CANCELED bị chặn; CLOSED kèm checklist đủ được; CLOSED → REOPEN giữ 100% bị chặn, kèm 90% được) và xem giao diện form báo lỗi.

## 2026-11-28 — Toast ở góc trên bên phải

- `Toast.jsx`: `LayerProvider toast={{ position: 'topEnd' }}` (trước là góc dưới phải theo mặc định Astryx).

## 2026-11-28 — Toast có màu theo loại

- Toast mặc định của Astryx là nền đen/trắng đảo màu. `Toast.jsx` thêm icon và `data-toast-kind`; `index.css` (layer components) tô: thành công xanh lá, thông tin xanh dương, lỗi đỏ, chữ trắng. Thử trên bản chạy thử: thành công rgb(25,129,0), lỗi rgb(201,48,58), thông tin xanh dương.

## 2026-11-28 — Sửa trang Cài đặt: bỏ thẻ lồng nhau

- `Settings.jsx`: bảng sao lưu không còn nằm trong `Card` (DataTable đã là khung thẻ nên bị hai lớp khung, tiêu đề xám lệch). Tiêu đề, mô tả, nút đứng trên bảng.

## 2026-11-28 — Trang Cài đặt: tạo, xem, tải, xóa bản sao lưu

- Backend: `backups.js` (tạo/liệt kê/đường dẫn/xóa, chặn tên file có đường dẫn), API `/api/backups` (GET, POST, GET /:ten tải về, DELETE /:ten), thêm vào `ADMIN_ONLY_RULES`; `backup.js` dùng lại `createBackup`.
- Frontend: trang `/cai-dat` (`Settings.jsx`, admin), menu Cài đặt, `RouterLink` cho `/api/` đi thẳng thẻ `<a>`.
- Thử bằng DB tạm 12/12: tạo, liệt kê, tải về đúng file SQLite có header attachment, tên chứa `../` bị 404, user thường bị 403 ở cả bốn API, admin xóa được.

## 2026-11-28 — Backup nhiều lần trong ngày

- `backend/backup.js`: tên file `tasks_<YYYY-MM-DD_HHmm>.db` (trước đây theo ngày nên lần sau ghi đè lần trước). Thử chạy với DB tạm: ra file `tasks_2026-11-28_2220.db`. Cập nhật mục 9 của `PROJECT_SPEC.md` kèm cách đặt lịch trên Coolify (12:30 và 17:30).

## 2026-11-28 — Bảng đẹp và mượt hơn

- `DataTable` đặt trong khung thẻ bo góc có viền; tiêu đề nền nhạt chữ phụ 13px; dòng thoáng hơn (padding dọc 10px, cao ~44px); hover chuyển màu mượt; dòng mới hiện dần (tắt khi người dùng chọn giảm chuyển động).
- Đang tải lại (đổi trang/lọc/sắp xếp) thì làm mờ nhẹ bảng và giữ dữ liệu cũ, chỉ hiện vòng quay khi chưa có dữ liệu nào (hết nháy trống).
- Các cột số/nhãn ngắn (Link Pwire, Checklist, Hoàn thành, Yêu cầu 100%, Số task) canh giữa.

## 2026-11-28 — Vòng quay Đang tải ở giữa

- `Loading` canh giữa; `Loading fullPage` (chiếm giữa vùng nội dung) dùng khi chờ tải trang chi tiết task; màn chờ `AuthGate` canh giữa màn hình.

## 2026-11-28 — Bấm vào dòng task để mở chi tiết

- `DataTable` thêm `onRowClick(item)` (bỏ qua bấm vào liên kết, nút, ô nhập, menu), con trỏ tay trên dòng. `TaskListView` (Đang xử lý và Đã hoàn thành) dùng để chuyển sang `/tasks/:id`.

## 2026-11-28 — Bảng vừa khít, mỗi ô một dòng, PIC hiện tên

- `DataTable`: khung bọc `-mx-4 px-4` bù phần Table Astryx tràn 16px mỗi bên (nguyên nhân thanh cuộn ngang thừa dù bảng đủ chỗ); `textOverflow="truncate"` nên mỗi ô một dòng, chữ dài bị cắt bằng …
- Danh sách task: PIC hiện tên, cột Cập nhật gộp nhãn + nút Không đổi một dòng; độ rộng cột chỉnh theo kiểu dữ liệu (đã tính cả padding 32px của ô; Tên/Người giao/Trạng thái co giãn, cột còn lại cố định đủ chứa dữ liệu). Task đã xóa, trạng thái, lịch sử cũng chỉnh cột. Cập nhật tiến độ: tách Task / Số Pwire / Cập nhật thành các cột một dòng.

## 2026-11-28 — Căn thẳng hàng các nút/ô trong form và thanh công cụ

- Form thêm trạng thái và thêm tài khoản: ô tick, nút, "Xem trước" bọc `h-8 flex items-center` để thẳng hàng với tâm ô nhập (trước canh đáy nên lệch). Thanh công cụ danh sách, cập nhật tiến độ, checklist, data đổi `items-end` → `items-center`.

## 2026-11-28 — Nút đổi sáng/tối dạng icon

- `App.jsx`: thay ô chọn "Giao diện" bằng nút icon vuông (Sun khi đang tối, Moon khi đang sáng, có tooltip và `label`) cạnh tên tài khoản; bấm đổi sáng ↔ tối. Giá trị `system` vẫn đọc được từ localStorage nhưng giao diện chỉ còn nút đổi hai chế độ.

## 2026-11-28 — Thêm chế độ tối (dark mode)

- `ThemeModeContext.jsx` (mới): `ThemeModeProvider` + `useThemeMode`, chế độ `light|dark|system` lưu `localStorage['themeMode']`, mặc định sáng; `main.jsx` dùng nó thay cho `<Theme mode="light">`.
- `App.jsx`: ô chọn "Giao diện" (Sáng / Tối / Theo hệ thống, icon Sun/Moon/Monitor) ở chân menu bên.
- Kiểm tra bản tối ở danh sách và chi tiết task: màu, bảng, nút, trình soạn ghi chú đều theo token. Cập nhật mục 7.1, 7.6 của `PROJECT_SPEC.md` và `RULES.md`.

## 2026-11-28 — Sửa huy hiệu số ở menu bên bị tô xanh

- `index.css`: quy tắc tô màu chính cho mục menu đang chọn loại trừ `.astryx-badge`, nên số task chưa cập nhật giữ chữ trắng trên nền đỏ khi đang ở trang Cập nhật tiến độ.

## 2026-11-28 — Làm đẹp menu bên

- `index.css` (layer components): mục menu cao 40px, cách nhau 4px (trước dính sát nên nền khi rê chuột chạm nhau), padding ngang 12px, mục đang chọn tô nhạt màu chính (12%) chữ xanh đậm, tiêu đề menu thẳng hàng với các mục.

## 2026-11-28 — Rà soát và sửa lỗi bố cục bảng sau khi chuyển Astryx

- Bảng của Astryx chia đều cột nên chữ bị cắt (Deadline, Số Pwire xuống dòng, cột Cập nhật ra ngoài màn): đặt độ rộng cột (`pixel`/`proportional`) cho danh sách task, task đã xóa, cập nhật tiến độ, trạng thái, data, tài khoản, lịch sử. Danh sách: PIC chỉ hiện ảnh đại diện (tên ở tooltip, cột 72px để tiêu đề không xuống dòng), Deadline bỏ giây, nhãn Cập nhật và nút Không đổi xếp dọc.
- Trang chi tiết: khối Lịch sử thay đổi trải hết hai cột (trước bị cuộn ngang trong khối hẹp).

## 2026-11-28 — Màu chính sang xanh dương

- `index.css`: ghi đè token accent của theme neutral (#0064E0) trong layer components; theme vẫn là neutral. Cập nhật mục 7.6 của `PROJECT_SPEC.md`.

## 2026-11-28 — Chuyển toàn bộ giao diện sang Astryx

- Thay evondevKit + component tự viết bằng Astryx (`@astryxdesign/core` 0.7.17, theme neutral, ngôn ngữ vi-VN, MIT). Giữ Tailwind cho bố cục qua cầu nối token. Icon `lucide-react`.
- Viết lại: App (AppShell + SideNav), Login, ForceChangePassword, TaskList/Archive (Table + sắp xếp phía backend), TaskNew/TaskDetail/TaskForm (TextInput, DateTimeInput, Selector, NumberInput), EndOfDay, Checklist (TabList, RadioList), StatusManager, DataManager, DeletedTasks, Accounts và các component dùng chung. `useToast`/`useDialog` giữ nguyên API, dựng trên Toast/AlertDialog/Dialog của Astryx. Thêm `DataTable`, `PasswordField`, `RouterLink`; bỏ `DateTimeInput`, `FieldError`, `MenuIcon`, `PasswordInput`, hằng class trong `constants.js`.
- `RichNoteEditor` giữ tự viết (HTML đã lọc, ảnh thu nhỏ), thanh công cụ dùng Button Astryx.
- Khác biệt hành vi giao diện: ô ngày giờ là hai ô (ngày, giờ); ô bắt buộc hiện "Bắt buộc" thay cho dấu `*`; menu bên tự thành ngăn kéo trên màn hẹp; theme đen–trắng thay màu nhấn xanh dương.
- Ô Ghi chú dùng nhãn `Text` thay `Field` (nhãn `for` trỏ vào `contentEditable` bị Chrome cảnh báo).
- Sửa `PROJECT_SPEC.md` (mục 1, 2, 3, 7.1, 7.4–7.6, 10, 11), `RULES.md` (mục 2, 4), `CLAUDE.md` (mục UI/UX).

## 2026-11-26 — Nút ẩn/hiện mật khẩu

- Thêm `PasswordInput.jsx` (ô mật khẩu + nút con mắt `aria-label`, icon `eye`/`eye-off` trong `MenuIcon`); dùng ở Đăng nhập (kể cả ô nhập lại), Đổi mật khẩu ở trang Tài khoản và màn hình ép đổi mật khẩu. Hộp đặt lại mật khẩu của admin vẫn ẩn.

## 2026-11-26 — id nội bộ của task = số sau PP000017-

- `db.js`: `taskIdFromCode`; tạo task đặt `id` = số Pwire; Số Pwire duy nhất toàn hệ thống (kể cả task đã xóa mềm); sửa Số Pwire thì đổi id và dời bảng con; bỏ kiểm tra trùng theo PIC ở khôi phục/chuyển PIC; migration `user_version 4` đổi id task cũ.
- `TaskDetail.jsx`: lưu mà id đổi thì chuyển sang `/tasks/<id mới>`.
- Thử bằng DB tạm (id cũ hoán đổi chéo, số trùng, mã sai mẫu): migration đúng, khóa ngoại sạch, trùng/0/đã xóa bị từ chối, đổi số giữ checklist và lịch sử.

## 2026-11-25 — Ô ghi chú cho viết dài hơn

- `RichNoteEditor.jsx`: vùng soạn `min-h-40 max-h-[80vh]` (trước `max-h-96` chặn cả việc kéo giãn), vẫn `resize-y` và cuộn dọc khi nội dung dài.

## 2026-11-25 — Dấu * bắt buộc màu đỏ

- `TaskForm.jsx`: dấu `*` ở nhãn Số Pwire, Tên task, Ngày giờ nhận, Người giao tách thành span `text-error-strong` (token lỗi), không đổi hành vi.

## 2026-11-25 — Mật khẩu admin đặt cho tài khoản mới tối thiểu 4 ký tự

- `validatePassword(password, minLength = 8)`; tạo tài khoản và đặt lại mật khẩu (admin) dùng 4. Đổi mật khẩu của người dùng, `.env`, `create-user.js` vẫn 8. Hộp đặt lại mật khẩu ở giao diện kiểm tra 4.

## 2026-11-25 — Hiện mật khẩu khi tạo tài khoản

- `Accounts.jsx`: ô mật khẩu ở form thêm tài khoản chuyển `type="text"` (hiện rõ), `autoComplete="off"`. Ô đổi mật khẩu của chính mình và hộp đặt lại mật khẩu vẫn ẩn.

## 2026-11-25 — Xóa vĩnh viễn trong "Task đã xóa"

- API admin `DELETE /api/deleted-tasks/:id` (xóa hẳn khỏi DB, cascade dữ liệu con; chỉ task đã xóa mềm). Giao diện: menu `…` ở mỗi dòng có "Xóa vĩnh viễn" với hộp xác nhận `danger`.

## 2026-11-25 — Xóa mềm task + trang admin "Task đã xóa" (khôi phục)

- DB: cột `tasks.xoa_luc`, `tasks.nguoi_xoa` (migration). `DELETE /api/tasks/:id` thành xóa mềm; task đã xóa bị loại khỏi danh sách, checklist, CSV, áp dụng mẫu, eod và mọi API theo id (404).
- API admin: `GET /api/deleted-tasks`, `POST /api/deleted-tasks/:id/restore` (chặn nếu trùng Số Pwire với task đang hoạt động). Nhật ký ghi `Xóa task` / `Khôi phục task` kèm người thực hiện.
- Giao diện: trang `/da-xoa` (menu "Task đã xóa", chỉ admin) theo khuôn bảng của danh sách task; sửa câu xác nhận xóa ở trang chi tiết.
- Kiểm thử local (server tạm, 18 kiểm tra): user xóa/ẩn/403, admin xem/tìm/khôi phục, trùng Số Pwire, lịch sử.
- Chưa làm: xóa vĩnh viễn (task đã xóa tích lũy mãi).

## 2026-11-25 — Đếm task chưa cập nhật ngay từ đầu ngày

- `useReportSummary`: `total` luôn = mọi task chưa cập nhật hôm nay (trước đây trước 16:30 chỉ đếm task bỏ sót). Ảnh hưởng ô "Cần cập nhật tiến độ", chấm đỏ menu, thanh nhắc. Cập nhật PROJECT_SPEC mục 7.5.

## 2026-11-25 — Hiện đủ ngày tháng năm giờ phút giây

- `formatDateTime` cắt 19 ký tự (có giây); cột Deadline/Cập nhật ở danh sách hiện `dd/mm/yyyy HH:mm:ss`; nhãn "Đã cập nhật lúc" có giây. Cập nhật PROJECT_SPEC mục 7.6.

## 2026-11-25 — Lịch sử thay đổi: thêm cột "Người thay đổi"

- DB: cột `task_history.nguoi_thay_doi` (migration `ALTER TABLE`). Backend: `actorStorage` (AsyncLocalStorage) đặt theo yêu cầu, `addHistory` và hai câu `INSERT … SELECT` (đổi tên trạng thái/Dev) ghi tên đăng nhập. API history trả thêm `nguoi_thay_doi`. Giao diện: cột "Người thay đổi" (UserChip) ở `TaskHistory`.
- Dòng lịch sử cũ không có người (hiện `—`).

## 2026-11-25 — Sửa múi giờ container (UTC → Asia/Ho_Chi_Minh)

- Phát hiện khi test đầy đủ trên task.mtdd.io.vn: task tạo lúc 02:01 giờ Việt Nam bị ghi `19:02` (ngày hôm trước) vì container chạy UTC.
- Sửa `Dockerfile`: `TZ=Asia/Ho_Chi_Minh` và cài `tzdata`. Database production lúc này chưa có task thật nên không phải chuyển dữ liệu cũ.
- Test trên production trước khi sửa: Quản lý data (15 Dev, 10 mục/trang), mẫu checklist 11 mục, tạo task, tick, vấn đề QnA, luật CLOSED (client + server), đóng task, xóa task, toast, hộp thoại; console sạch (400 là phản hồi đúng của luật CLOSED).

## 2026-11-25 — task.mtdd.io.vn vào được

- Nguyên nhân 502: Cloudflare Tunnel trỏ `task.mtdd.io.vn` tới `http://192.168.20.24:6021` (cổng trên máy chủ) nhưng ứng dụng chưa mở cổng ra máy chủ. Sửa: đặt `ports_mappings = 6021:6021` ở Coolify (giống app `video` dùng `6868:6868`) rồi deploy lại.
- Kiểm tra trên https://task.mtdd.io.vn: trả 200, đăng nhập `admin` thành công qua HTTPS, hiện màn ép đổi mật khẩu, console không lỗi. Chưa đổi mật khẩu admin (để người dùng tự đặt).
- Thêm quy tắc "Deploy và test" vào `CLAUDE.md`/`RULES.md`.

## 2026-11-25 — Deploy lên Coolify

- Đẩy mã lên GitHub `minhthanhhlht/web_task_mtdd` (nhánh `main`). Coolify (manage.mtdd.io.vn): project "Quan ly task", ứng dụng `quan-ly-task` (build pack Dockerfile, cổng 6021, domain `https://task.mtdd.io.vn`).
- Cấu hình: volume `/data` (database), file mount `seed-data.json`, biến môi trường `ADMIN_USERNAME`, `ADMIN_PASSWORD` (sinh riêng, không ghi vào repo), `SEED_FILE`.
- Kết quả: build xong, trạng thái `running:healthy`; log: tạo admin mặc định, nạp 15 Dev.
- Còn lại: tạo bản ghi DNS cho `task.mtdd.io.vn` (chưa phân giải), kiểm tra truy cập qua HTTPS, đổi mật khẩu admin ở lần đăng nhập đầu, thu hồi API token đã dùng.

## 2026-11-25 — Chuẩn bị triển khai Coolify (Docker)

- Thêm `Dockerfile`, `.dockerignore`; backend nhận `DB_PATH`, `SEED_FILE`, `TRUST_PROXY`; cookie phiên có `Secure` khi qua HTTPS; bộ giới hạn đăng nhập dùng IP khách thật (`req.ip`).
- Kiểm tra trên bản sao: DB và sao lưu ghi vào thư mục `DB_PATH`; qua proxy HTTPS cookie có `Secure`, 6 lần sai từ IP A bị 429 mà IP B vẫn đăng nhập được; healthcheck 200.
- Chưa build được image thật (máy này không có Docker) và chưa deploy: cần địa chỉ Coolify, cách đưa mã lên (Git repo) và domain.

## 2026-11-25 — Test ghi dữ liệu bằng Chrome DevTools MCP (task thử đã xóa)

- Tạo task thử `PP000017-999999` trên bản chạy thật rồi xóa sau khi test: tạo task (11 mục checklist mặc định), tick từng mục và "Chọn tất cả", thêm vấn đề QnA, đổi trạng thái vấn đề, menu `…`, luật CLOSED (client: "Chuyển sang CLOSED thì tiến độ phải là 100%"; server: "còn 10 mục checklist chưa tick"), đóng task (lên trang Đã hoàn thành, thẻ số liệu cập nhật), hộp thoại xóa, toast. Tất cả đúng như đặc tả.
- Sửa: nhãn nhóm trong lịch sử thay đổi ("Thông tin") bị xuống dòng → `whitespace-nowrap`.
- Hoàn tác Vivid, giữ Tinted + xanh dương.
- Ghi nhận chưa sửa: dòng bảng task chỉ bấm được bằng chuột (không focus được bằng bàn phím).

## 2026-11-25 — Hoàn tác Vivid, giữ Tinted với màu nhấn xanh dương

- Bỏ gradient (nút chính lại là nền đặc xanh, logo, thẻ hero, nhãn thành tích, vệt loang) và token `--color-accent-to` theo yêu cầu người dùng.

## 2026-11-25 — Màu nhấn xanh dương và thêm màu (sắc Tinted)

- Token: `--color-primary` #2563eb (hover #1d4ed8, nền nhạt `primary-light`), focus/vòng focus xanh, `--color-cat-1..3`.
- Giao diện: logo và mục chọn ở sidebar màu xanh, thẻ số liệu `TaskStats` (3 thẻ) ở "Đang xử lý", `UserChip` cho PIC/người dùng, deadline và checklist đổi màu theo mức, liên kết/tab màu xanh, viền checkbox đậm hơn.
- Đã xem trên bản chạy thật (danh sách, trạng thái): hiển thị đúng, console sạch. Chưa xem khi có task thật (cột deadline/checklist, chip PIC trong bảng).

## 2026-11-25 — Test bằng Chrome DevTools MCP trên bản đang chạy (cổng 6021)

- Đã duyệt: đăng nhập (sai mật khẩu), danh sách, thêm task (kiểm tra phía client), cập nhật tiến độ, checklist (mẫu 11 mục), trạng thái, data (15 Dev), đã hoàn thành, tài khoản, menu `…`, sidebar dạng lớp phủ ở màn hẹp. Chỉ đọc/bấm xem, không ghi dữ liệu.
- Sửa: nhãn không gắn với ô, thiếu `name`/`autocomplete` ở các form (đăng nhập, đổi mật khẩu, tài khoản, form task, ô tìm, ô trong dòng bảng, select phân trang); thêm ô tên ẩn cho form mật khẩu; dấu `…` của menu hàng to và rõ hơn. Console của các trang đã duyệt sạch.
- Chưa test: tạo/sửa/xóa task, tick checklist, vấn đề QnA, hộp thoại xác nhận, toast, ảnh dán vào ghi chú (cần cho phép ghi dữ liệu vào database thật).

## 2026-11-25 — Seed Dev và mẫu checklist từ file riêng

- Thêm `backend/seed.js`, `seed-data.example.json`, `seed-data.json` (gitignored, 15 Dev + 11 mục checklist theo ảnh người dùng), script `npm run seed`; server gọi `seedDevIfEmpty()` lúc khởi động.
- Kiểm tra trên bản sao backend với database riêng: DB mới tự nạp 15 Dev; `npm run seed -- --checklist` thay mẫu bằng 11 mục; chạy lại không thêm trùng. Chưa chạy trên `tasks.db` của người dùng.

## 2026-11-25 — Đổi mẫu checklist mặc định thành 11 mục

- `backend/db.js` (`DEFAULT_TEMPLATE_ITEMS`) và `PROJECT_SPEC.md` (mục 3, 4.2, 8, 10): 11 mục theo ảnh người dùng gửi. Chỉ áp dụng khi bảng `checklist_templates` còn trống (database mới); database đang có thì đổi qua giao diện admin (Checklist > Mẫu checklist).

## 2026-11-25 — Review UI bằng skill evon:ui-ux và sửa toàn bộ

**Đã làm** (theo bảng review 16 dòng):
- Màn hẹp: trang chi tiết hết tràn ngang (`min-w-0`), hàng nút/ô tìm không rớt dòng, menu `…` không tràn mép (đã kiểm ở 375px).
- Tương phản: placeholder, nhãn "Chưa cập nhật", ô ghi chú chỉ-đọc.
- Vùng bấm: tiêu đề cột 32px, link, checkbox tự vẽ 16px.
- Token: `<body>` dùng `bg-background`; thêm `--color-error-strong`, `--color-button-hover`.
- Bảng danh sách gọn (cột Link/Deadline/Cập nhật rút gọn) nên vừa khung ở 1440px; vấn đề QnA/Process đổi thành danh sách dòng.
- Mới: `RowMenu` (menu `…`), `Pagination` dạng ‹ 1 2 3 … ›, kiểu checkbox/radio, bỏ vòng focus của nút (kit I13).
- Hook nhắc UI/UX khi sửa `frontend/src` (`.claude/settings.json`, `.claude/hooks/ui-ux-reminder.mjs`).

**Kiểm tra:** build thành công; probe 62 mã → còn 10 mã, đều đã đối chiếu (checkbox 16px có nhãn bấm được; nền rê của link "Mở" theo token kit; menu `…` đã đo trong màn ở 375px; bảng ở archive cuộn ngang ≤1024px).

**Tồn đọng:** bảng danh sách vẫn cuộn ngang ở ≤1280px (không có mờ mép báo còn cột). Chưa soi lại màn đăng nhập, hộp thoại, toast, giao diện user thường.

## 2026-11-25 — Dựng toàn bộ ứng dụng theo PROJECT_SPEC.md

**Đã làm**
- Backend (`backend/`): `schema.sql`, `db.js` (migration, seed 18 trạng thái + 9 mục mẫu, mọi hàm truy vấn/ghi, nhật ký), `auth.js` (scrypt, phiên, phân quyền, giới hạn đăng nhập, quản lý tài khoản, ép đổi mật khẩu), `noteHtml.js`, `server.js` (toàn bộ API, CSV, phục vụ `frontend/dist`), `backup.js`, `create-user.js`.
- Tài khoản admin mặc định `admin` / `admin@123` đọc từ `backend/.env` (chỉ tạo khi bảng `users` rỗng), có cờ `bat_buoc_doi_mat_khau` → ép đổi mật khẩu lần đầu (backend chặn mọi API trừ đổi mật khẩu / me / logout).
- Frontend (`frontend/`): React 19 + Router 7 + Tailwind 4, đủ các trang (Đang xử lý, Thêm task, Chi tiết, Cập nhật tiến độ, Checklist, Quản lý trạng thái, Quản lý data, Đã hoàn thành, Tài khoản, Đăng nhập, Ép đổi mật khẩu) và component dùng chung.
- `start.bat`, `README.md`, `.gitignore`.

**Kiểm tra**
- `npm run build` (frontend) thành công.
- Chạy thử API bằng script (đăng nhập admin mặc định, bị chặn 403 khi chưa đổi mật khẩu, đổi mật khẩu trùng cũ → 400, tạo/sửa task, số Pwire sai/trùng, ngày không có thật, luật CLOSED (90% / còn checklist), tick tất cả, archive, progress_log, `/api/eod` giữ ghi chú, lọc ghi chú HTML, sort sai → 400, CSV có BOM, phân quyền user/admin, sai 6 lần → 429): đạt hết.
- Database thử nghiệm đã xóa; lần chạy thật sẽ tạo mới và seed lại.

**Chưa kiểm tra**
- Giao diện chưa được thao tác thử trên trình duyệt thật (mới build thành công). Cần chạy `start.bat` và đi qua bộ kiểm tra "Giao diện" ở mục 10 của `PROJECT_SPEC.md`.
- Chưa thử 5.000 task mẫu, chưa thử responsive dưới 1024px.

**Việc tiếp theo**
- Chạy thử giao diện thật, sửa lỗi hiển thị nếu có.
