# Công thức tính giờ – Office Check-in v1.6

Nguồn: phân tích mã decompile của `office-checkin-v1.6.apk` (package `com.haibui.officecheckin`).
Các lớp liên quan (đã bị R8 đổi tên): `z91` (cài đặt), `rc1` (khung nghỉ trưa), `lc1` (lần ra ngoài),
`wm` (bản ghi check-in), `ht`, `eu`, `v21`, `q22`, `hc`.

Chưa kiểm chứng bằng cách chạy app thật.

## 1. Giá trị mặc định (`OfficeSettings` – `z91`)

| Tham số | Giá trị | Ý nghĩa |
|---|---|---|
| `scanStartMinutes` | 450 | 07:30 – mốc làm tròn giờ vào |
| `scanEndMinutes` | 510 | 08:30 – hết khung quét (không cắt giờ vào) |
| `requiredPresenceMinutes` | 545 | 9 giờ 05 phút có mặt |
| `standardMinutes` | 540 | 9 giờ – mốc chuẩn để so sánh |
| `workdays` | Thứ 2 – Thứ 6 | |
| `outingExclusion.enabled` | true | |
| `outingExclusion.startMinutes` | 720 | 12:00 |
| `outingExclusion.endMinutes` | 780 | 13:00 |
| `leaveNotificationEnabled` | true | |

## 2. Các bước tính

### Bước 1 – Làm tròn giờ vào (`v21.D`)
```
nếu hôm nay thuộc workdays VÀ giờ_vào < 00:00 + scanStartMinutes (07:30):
    giờ_vào = 07:30
ngược lại: giữ nguyên giờ_vào
```
Vào muộn sau 08:30 vẫn dùng giờ thật.

### Bước 2 – Giờ về gốc (`hc.j`, lúc tạo bản ghi)
```
expectedLeaveAt = giờ_vào + requiredPresenceMinutes
```
Bản ghi lưu `requiredPresenceMinutes` riêng, nên đổi cài đặt không ảnh hưởng ngày cũ.

### Bước 3 – Phút của một lần ra ngoài (`lc1.b`)
```
kết_thúc = giờ_quay_lại, nếu chưa quay lại thì "mốc hiện tại"
phút = max(0, kết_thúc − giờ_ra)
nếu lần ra ngoài đã kết thúc và phút < 1: phút = 1
```
"Mốc hiện tại" là giờ check-out thực tế nếu đã check-out, ngược lại là giờ hiện tại (đã bỏ giây).

### Bước 4 – Phút trùng giờ nghỉ trưa (`lc1.a`)
```
nếu outingExclusion.enabled:
    khung = [ngày_ra + 720 phút, ngày_ra + 780 phút]
    nếu phút_ra_ngoài == 0: trùng = 0
    nếu lần ra ngoài nằm hoàn toàn trong khung: trùng = phút_ra_ngoài
    ngược lại:
        bắt_đầu = max(giờ_ra, đầu_khung)
        kết_thúc = min(giờ_về, cuối_khung)
        trùng = max(0, kết_thúc − bắt_đầu), tối đa bằng phút_ra_ngoài
ngược lại: trùng = 0
```

### Bước 5 – Tổng phút bị cộng vào giờ về (`ht.c0`)
```
phút_trừ = Σ trên mọi lần ra ngoài ( phút_ra_ngoài − phút_trùng_nghỉ_trưa )
```
Ra ngoài trong 12:00–13:00 thì không bị tính. Ngoài khung này mỗi phút đẩy giờ về lùi thêm một phút.

### Bước 6 – Giờ về hiệu lực và giờ về chuẩn (`eu.e0`)
```
giờ_về_hiệu_lực = expectedLeaveAt + phút_trừ
giờ_về_chuẩn    = giờ_vào + standardMinutes (540) + phút_trừ
```
`giờ_về_hiệu_lực` là giờ hiển thị chính (`leaveLabel`). `expectedLeaveAt` hiển thị là `baseLeaveLabel`.

### Bước 7 – Số phút đã làm (`q22.j`, chỉ khi đã check-out thủ công)
```
phút_đã_làm = max(0, (giờ_check_out − giờ_vào) − phút_trừ)
```

### Bước 8 – Chênh lệch hiển thị (`v21.v`)
```
chênh = giờ_về_hiệu_lực − giờ_về_chuẩn   (phút)
chênh > 0  → "Đủ giờ từ <giờ_chuẩn>, về muộn hơn <chênh>"
chênh < 0  → "Đủ giờ lúc <giờ_chuẩn>, về sớm hơn <|chênh|>"
chênh = 0  → "Về đúng lúc đủ giờ (<giờ_chuẩn>)"
```

## 3. Ví dụ
Vào 07:10, ra ngoài 11:50–13:10, cài đặt mặc định:
- Giờ vào làm tròn: 07:30
- Giờ về gốc: 07:30 + 9h05 = **16:35**
- Ra ngoài 80 phút, trùng 12:00–13:00 là 60 phút, nên phút_trừ = 20
- Giờ về hiệu lực: **16:55**
- Giờ về chuẩn: 07:30 + 9h00 + 20 phút = 16:50
- Chênh: +5 phút

## 4. Quy tắc phụ
- Sửa bản ghi thủ công đặt `isEdited = 1` và có thể đổi `expectedLeaveAt`, `requiredPresenceMinutes`.
  Nếu `checkoutSource = 'AUTO_DEFAULT'` thì giờ check-out tự đi theo giờ về mới.
- Không cho tạo check-in ở tương lai (`hc.j` so sánh ngày với hiện tại).
- Nhắc giờ về dùng `AlarmManager`, action `LEAVE_REMINDER`, theo `expectedLeaveEpochMillis` của bản ghi.

## 5. Mã tham chiếu (Python)
```python
from datetime import datetime, timedelta

SCAN_START = 450
REQUIRED = 545
STANDARD = 540
LUNCH = (720, 780)
WORKDAYS = {0, 1, 2, 3, 4}  # Thứ 2 – Thứ 6

def clamp_checkin(t):
    start = t.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(minutes=SCAN_START)
    return start if t.weekday() in WORKDAYS and t < start else t

def outing_minutes(start, end, now):
    end = end or now
    return max(0, int((end - start).total_seconds() // 60)) or (1 if end is not now else 0)

def lunch_overlap(start, end, now, minutes):
    day0 = start.replace(hour=0, minute=0, second=0, microsecond=0)
    lo, hi = day0 + timedelta(minutes=LUNCH[0]), day0 + timedelta(minutes=LUNCH[1])
    e = end or now
    a, b = max(start, lo), min(e, hi)
    return min(minutes, max(0, int((b - a).total_seconds() // 60))) if minutes else 0

def compute(check_in, outings, now, required=REQUIRED, standard=STANDARD):
    ci = clamp_checkin(check_in)
    base = ci + timedelta(minutes=required)
    deducted = 0
    for s, e in outings:
        m = outing_minutes(s, e, now)
        deducted += m - lunch_overlap(s, e, now, m)
    effective = base + timedelta(minutes=deducted)
    standard_leave = ci + timedelta(minutes=standard + deducted)
    return base, effective, standard_leave, deducted

if __name__ == "__main__":
    d = datetime(2026, 12, 7)  # Thứ 2
    print(compute(d.replace(hour=7, minute=10),
                  [(d.replace(hour=11, minute=50), d.replace(hour=13, minute=10))],
                  d.replace(hour=15)))
```
