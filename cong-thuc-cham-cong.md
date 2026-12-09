# Công thức tính giờ chấm công của dự án

Mô tả cách trang **Chấm công** (`/cham-cong`) tính giờ, tô màu và dự kiến giờ ra. Nguồn: hàm `summarize` và các hàm kèm theo trong `backend/attendance.js` (trạng thái tại 2026-12-10). Khi sửa công thức trong code thì cập nhật file này cùng lúc.

Công thức mô phỏng theo app Office Check-in (phân tích ở `cong-thuc-tinh-gio.md`, chưa kiểm chứng bằng app thật) cộng với quy định riêng của công ty. Mục 9 ghi rõ chỗ giống và chỗ khác.

## 1. Quy định công ty và hằng số

| Hằng số | Giá trị | Ý nghĩa |
| --- | --- | --- |
| `REQUIRED_MINUTES` | 480 (8 giờ) | Số phút phải ở trong văn phòng mỗi ngày, **không tính giờ nghỉ trưa** |
| Nghỉ trưa | 12:00–13:00 | Phần giờ ở văn phòng trùng khung này không được tính |
| Nửa ngày nghỉ | 240 (4 giờ) | Số phút cần khi nghỉ buổi sáng hoặc buổi chiều |
| `COUNT_FROM` | 07:30:00 | Vào sớm hơn mốc này (thứ Hai–thứ Sáu) thì tính giờ làm từ 07:30 |
| Khung giờ vào | 07:30–08:30 | Vào sau 08:30 là "Vào muộn" (đỏ) |
| Mốc ra sớm | 16:30 | Ra trước 16:30 chỉ có chú thích "Ra sớm", không tô đỏ |
| `LEAVE_BUFFER_MINUTES` | 3 | Đệm cộng vào giờ ra dự kiến (app gốc cộng 5) |
| `AFTERNOON_START` | 13:00:00 | Mốc bắt đầu tính khi nghỉ buổi sáng (chỉ làm chiều) |

Ra ngoài bao lâu thì phải ở lại bù bấy lâu, nên chỉ cần **tổng thời gian trong văn phòng** đạt đủ số phút cần.

Không có khung giờ ra muộn nhất (app gốc cũng không có): đủ giờ là ra được.

## 2. Gom lượt theo ngày

- Mỗi lượt có `loai` (`vao` hoặc `ra`) và `thoi_gian` giờ local của máy chủ (`YYYY-MM-DD HH:mm:ss`). Mỗi ngày tính riêng, theo ngày của `thoi_gian`.
- **Quẹt liên tiếp cùng loại** (ví dụ quẹt qua nhiều cửa):
  - Chuỗi "vào" chỉ tính lần **đầu** (các lần sau đánh dấu `lap: true`, tooltip ghi "quẹt lặp, không tính").
  - Chuỗi "ra" chỉ tính lần **cuối**.
- `so_lan_vao` đếm số chuỗi "vào", không đếm từng lần quẹt.
- `vao_dau` là giờ vào thật đầu tiên trong ngày, `ra_cuoi` là giờ ra cuối cùng. Cả hai giữ nguyên giờ thật để hiển thị.

## 3. Giờ bắt đầu tính của một lượt vào

Giờ vào thật được đổi thành "giờ bắt đầu tính" (`countedStart`):

- **Nghỉ buổi sáng (chỉ làm chiều):** `max(giờ vào, 13:00:00)`.
- **Các ngày khác, thứ Hai–thứ Sáu:** nếu giờ vào < 07:30:00 thì tính từ 07:30:00, ngược lại giữ nguyên.
- **Thứ Bảy, Chủ nhật:** giữ giờ vào thật (không làm tròn).

Vào muộn (sau 08:30) vẫn dùng giờ thật, không cắt.

## 4. Số phút ở văn phòng của một khoảng vào→ra

```
phút = làm_tròn_gần_nhất( (ra − vào_tính) tính bằng phút )
       − phút_trùng(vào_tính..ra, 12:00..13:00)
phút ≥ 0
```

- Làm tròn đến phút gần nhất (app gốc làm tròn xuống, nên có thể lệch dưới 1 phút).
- Phần trùng với 12:00–13:00 bị trừ **dù bạn ở trong văn phòng lúc đó**. Ra ngoài đúng trong giờ trưa thì không bị trừ thêm.

`tong_phut` của ngày = tổng các khoảng vào→ra. Nếu có nhiều lần "ra" liên tiếp, khoảng cuối được kéo dài đến lần ra cuối.

## 5. Tổng thời gian trong ngày

- **Ngày đã qua:** `tong_phut` như trên. Nếu có "vào" mà không có "ra" thì xem mục 6.
- **Hôm nay đang ở công ty** (lượt cuối là "vào"): cộng thêm khoảng từ lần vào đến **bây giờ**.
- **Hôm nay đang ra ngoài:** chỉ tính các khoảng đã khép lại.

Số phút cần của ngày (`yeu_cau_phut`):

| Loại ngày | Cần |
| --- | --- |
| Ngày thường | 480 |
| Nghỉ buổi sáng hoặc buổi chiều | 240 |
| Nghỉ cả ngày | 0 |

```
thieu_phut = max(0, cần − tổng)
du_phut    = max(0, tổng − cần)
du_gio     = tổng ≥ cần
```

## 6. Quên quẹt ra (ngày đã qua)

Giống `AUTO_DEFAULT` của app: ngày **trước hôm nay** có "vào" mà không có "ra" thì tự coi là ra đúng lúc vừa đủ số phút cần, **không có đệm**.

```
giờ_ra_tự_tính = leaveTimeFor8h(vào_tính, tổng_trước_đó, cần)    (nếu đã đủ từ trước thì = vào_tính)
tổng           = tổng_trước_đó + phút(vào_tính → giờ_ra_tự_tính)
```

Kết quả là ngày đó đủ giờ (xanh), ô hiện giờ ra tự tính và chú thích "Quên quẹt ra, tự tính ra HH:mm:ss". Trường API: `ra_tu_dong`. Hôm nay không áp dụng vì vẫn đang chờ ra.

## 7. Giờ ra dự kiến (`leaveTimeFor8h`)

Giờ sớm nhất ra về để đủ số phút cần, khi đang ở văn phòng từ `open` (giờ bắt đầu tính) và đã tích lũy `committed` phút ở các khoảng trước:

```
còn_thiếu = cần − committed            (≤ 0 thì đã đủ, trả null)
kết_thúc  = open + còn_thiếu
lặp tối đa 3 lần:                      (cộng bù phần trùng nghỉ trưa)
    kết_thúc = open + còn_thiếu + (phút thật open..kết_thúc − phút_ở_văn_phòng open..kết_thúc)
```

Giờ hiển thị:

```
ra_som_nhat = kết_thúc + 3 phút đệm          (nếu đã đủ giờ rồi thì = bây giờ)
co_the_ra_ngay = đang ở công ty và ra_som_nhat ≤ bây giờ
```

- **Không có mốc sàn 16:30**: giờ ra chỉ tính từ giờ vào của bạn. Vì vào sớm đã tính từ 07:30 nên ngày thường 07:30 + 9 giờ = 16:30, kết quả trùng khớp.
- **Đang ra ngoài giữa ngày mà chưa đủ giờ** (lượt cuối là "ra", hôm nay): tính như thể vào lại **ngay bây giờ**, `open = bây giờ`, `committed = tổng hiện tại`. Giờ dự kiến lùi dần theo thời gian ở ngoài. Ô hiện "Vào lại ngay: Dự kiến ra HH:mm:ss".
- **Nghỉ cả ngày:** không có giờ ra dự kiến.

Hiển thị trong ô ngày: "Dự kiến ra HH:mm:ss" (in đậm), hoặc "Có thể ra về ngay" khi đã đủ.

## 8. Màu ô ngày và chú thích

Thứ tự ưu tiên của màu (`toneOf` ở `AttendanceCalendar.jsx`):

| Thứ tự | Điều kiện | Màu |
| --- | --- | --- |
| 1 | Nghỉ cả ngày | Xám, nhãn "Nghỉ" |
| 2 | Vào sau 08:30 (`sai_khung`) | **Đỏ** |
| 3 | Đủ giờ (`du_gio`) | **Xanh lá** |
| 4 | Hôm nay đang ở công ty, hoặc hôm nay chưa tới 16:30 mà chưa đủ giờ | Xanh dương |
| 5 | Còn lại (chưa đủ giờ) | **Vàng cam** |

Đỏ chỉ còn dùng cho "Vào muộn". Ngày chưa đủ giờ, kể cả ngày đã qua, là vàng cam.

Chú thích trong ô (`canh_bao`):

| Chú thích | Khi nào |
| --- | --- |
| "Vào muộn HH:mm:ss" | Vào đầu sau 08:30. Không xét khi nghỉ buổi sáng hoặc nghỉ cả ngày |
| "Ra sớm HH:mm:ss" | Lượt cuối là "ra" trước 16:30. Chỉ là chữ, không tô đỏ. Không ghi hôm nay trước 16:30, và không ghi khi nghỉ nửa ngày |
| "Thiếu lượt vào" / "Thiếu lượt ra" | Dữ liệu thiếu, trừ ngày đang diễn ra hoặc đã tự tính giờ ra |
| "Quên quẹt ra, tự tính ra HH:mm:ss" | Mục 6 |

Vào sớm trước 07:30 và ra muộn sau 17:30 **không** bị báo gì.

## 9. Nghỉ phép

Ghi ở form "Ghi ngày nghỉ phép" (bảng `ngay_nghi`, `GET/POST/DELETE /api/attendance/leave`):

| Loại | Cần | Bắt đầu tính | Giờ ra dự kiến | Chú thích |
| --- | --- | --- | --- | --- |
| Nghỉ cả ngày | 0 | không | không có | không có; không tính vào "ngày đạt / chưa đạt" |
| Nghỉ buổi chiều (làm sáng) | 240 | giờ vào (vẫn tròn 07:30) | vào + 4 giờ + 3 phút | vẫn "Vào muộn"; không "Ra sớm" |
| Nghỉ buổi sáng (làm chiều) | 240 | `max(giờ vào, 13:00)` | 13:00 + 4 giờ + 3 phút = 17:03 | không "Vào muộn", không "Ra sớm" |

"Buổi sáng/chiều" ở đây là buổi **đi làm** của bạn.

## 10. Ví dụ đã chạy kiểm tra

Tất cả tính trong một ngày thứ Tư, đồng hồ giả (đệm 3 phút). Số trong cột "App chuẩn" là kết quả mã Python mẫu trong `cong-thuc-tinh-gio.md` (mốc 540 phút, chưa cộng đệm 5 phút của app).

| Tình huống | Lúc | App chuẩn | Hệ thống (đã cộng 3 phút) |
| --- | --- | --- | --- |
| Vào 07:10, ra 11:50, vào lại 13:10 | 15:00 | 16:50 | 16:53:00 |
| Vào 07:45, không ra ngoài | 10:00 | 16:45 | 16:48:00 |
| Vào 08:40, ra ngoài 12:10–12:40 (trong giờ trưa) | 14:00 | 17:40 | 17:43:00 |
| Vào 07:00, ra 14:00 và đang ở ngoài | 15:00 | 17:30 | 17:33:00 |
| Vào 07:45, ra ngoài đúng 12:00–13:00 | 14:00 | 16:45 | 16:48:00 |

Các ví dụ khác:

| Tình huống | Kết quả |
| --- | --- |
| Vào 07:45, lúc 15:00 | Tổng 375 phút (435 phút thực − 60 phút trưa); dự kiến ra 16:48:00 |
| Vào 07:45, ra 14:00 (đang ở ngoài), lúc 15:00 | Tổng 315 phút; "Vào lại ngay: Dự kiến ra 17:48:00" |
| Ngày đã qua: chỉ có vào 07:45, quên quẹt ra | Tổng 480; tự tính ra 16:45:00; xanh |
| Ngày đã qua: vào 07:45, ra 11:00, vào lại 13:00, quên quẹt ra | Tự tính ra 17:45:00; xanh |
| Nghỉ chiều, vào 07:45, lúc 15:00 | Cần 240; đã đủ; dự kiến ra 11:48:00; "Có thể ra về ngay" |
| Nghỉ sáng, vào 07:45, lúc 15:00 | Tính từ 13:00 nên tổng 120; dự kiến ra 17:03:00 |
| Vào 07:00, ra 17:45 (thứ Tư) | Tổng 555 (tính từ 07:30, trừ trưa); xanh, không chú thích |
| Vào 08:40, ra 17:40 | Tổng 480; **đỏ** "Vào muộn 08:40:00" |
| Vào 08:00, ra 16:00 | Tổng 420; **vàng cam**, "Ra sớm 16:00:00" |

## 11. So với app Office Check-in

| Mục | App | Dự án |
| --- | --- | --- |
| Làm tròn giờ vào lên 07:30 (thứ Hai–thứ Sáu) | Có | Có (giờ vào thật vẫn hiển thị) |
| Giờ ra chuẩn | vào + 540 phút + thời gian ra ngoài (trừ phần trùng trưa) | Tương đương, đã đối chiếu 5 tình huống |
| Đệm giờ ra | +5 phút | +3 phút |
| Ra ngoài giữa ngày | Cộng dồn đến hiện tại | Tương đương |
| Quên check out | `AUTO_DEFAULT`: tự đặt giờ ra | Tương đương (mục 6), áp dụng cho ngày đã qua |
| Khung giờ ra | Không có | Không có; chỉ chú thích "Ra sớm" trước 16:30 |
| Báo đỏ | Không tô màu | Đỏ chỉ khi vào sau 08:30 (quy định riêng của công ty) |
| Số giờ "đã làm" | Gồm cả giờ trưa (ví dụ 540) | Trừ giờ trưa (480) |
| Giây | Bỏ giây, làm tròn xuống | Giữ giây để hiển thị, làm tròn gần nhất khi cộng phút |
| Lần ra ngoài dưới 1 phút | Tính tối thiểu 1 phút | Tính theo phút làm tròn |
| Nghỉ phép | Không có | Có (mục 9) |

## 12. Giới hạn đã biết

- Chưa có lịch ngày lễ. Ngày lễ phải ghi bằng "Nghỉ cả ngày".
- Thứ Bảy, Chủ nhật không làm tròn giờ vào 07:30 và vẫn tính như ngày thường (cần 8 giờ nếu có quẹt). Ngày không quẹt thì để trống.
- Một ngày tính theo ngày của `thoi_gian` theo giờ máy chủ (`TZ=Asia/Ho_Chi_Minh`); không xử lý ca qua nửa đêm.
- Công thức của app là suy ra từ mã decompile, chưa kiểm chứng bằng app thật.
