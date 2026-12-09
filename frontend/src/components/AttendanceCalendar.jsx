// Lịch chấm công theo tháng: mỗi ô là một ngày (giờ vào đầu – ra cuối, số lần vào, tổng thời gian); rê chuột vào ngày để xem từng lượt vào/ra.
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { Tooltip } from '@astryxdesign/core/Tooltip';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getAttendanceSummary } from '../api.js';
import { getNow } from '../constants.js';
import { ErrorBox } from './StateMessage.jsx';

const WEEKDAYS = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'];

// Quy định công ty: giờ vào hợp lệ 07:30-08:30, giờ ra hợp lệ 16:30-17:30; mỗi ngày đủ 8 giờ trong văn phòng (không tính nghỉ trưa 12:00-13:00) thì xanh; chưa đủ hoặc vào/ra ngoài khung giờ thì đỏ (backend tính sẵn du_gio, sai_khung, canh_bao)

// Màu từng loại ngày (chỉ dùng token Astryx): phần đầu ô và phần thân ô
const TONES = {
  done: { label: 'Đủ 8 giờ trong văn phòng', head: 'bg-(--color-success) text-(--color-on-success)', body: 'bg-(--color-success-muted) text-(--color-on-success-muted)' },
  short: { label: 'Chưa đủ 8 giờ hoặc chấm công ngoài khung giờ', head: 'bg-(--color-error) text-(--color-on-error)', body: 'bg-(--color-error-muted) text-(--color-on-error-muted)' },
  inside: { label: 'Đang ở công ty, chưa đủ giờ', head: 'bg-(--color-accent) text-(--color-on-accent)', body: 'bg-(--color-background-surface) text-(--color-text-primary)' },
};

const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (year, month, day) => `${year}-${pad2(month + 1)}-${pad2(day)}`;
// 'YYYY-MM-DD HH:mm:ss' → 'HH:mm'
const hm = (value) => (value ? String(value).slice(11, 16) : '--:--');

// 125 phút → "2 giờ 05 phút"
function formatMinutes(total) {
  if (!total) return '0 phút';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes} phút`;
  return minutes === 0 ? `${hours} giờ` : `${hours} giờ ${pad2(minutes)} phút`;
}

// Loại của một ngày: vào/ra ngoài khung giờ thì đỏ; đủ 8 giờ thì xanh; chưa đủ thì đỏ (riêng hôm nay đang ở công ty thì xanh dương vì còn đang bù giờ)
function toneOf(entry) {
  if (entry.sai_khung) return 'short';
  if (entry.du_gio) return 'done';
  return entry.dang_o_cong_ty ? 'inside' : 'short';
}

// Chữ so với 8 giờ: dư bao nhiêu phút, đủ đúng 8 giờ, hoặc thiếu bao nhiêu phút (long=true dùng trong tooltip)
function overtimeText(entry, long = false) {
  if (entry.du_phut > 0) return `Dư ${formatMinutes(entry.du_phut)}`;
  if (entry.du_gio) return 'Đủ 8 giờ';
  return `${long ? 'Còn thiếu' : 'Thiếu'} ${formatMinutes(entry.thieu_phut)}`;
}

// Gợi ý giờ ra về cho hôm nay (đang ở công ty): giờ sớm nhất ra để đủ 8 giờ và vẫn trong khung ra 16:30-17:30
function LeaveHint({ entry }) {
  const hmOf = (value) => String(value).slice(11, 16);
  return (
    <div className="mt-0.5 flex flex-col gap-0.5 border-t border-current/30 pt-1 font-medium">
      {entry.co_the_ra_ngay
        ? <div>Có thể ra về ngay: đã đủ 8 giờ, trong khung giờ ra</div>
        : !entry.ra_qua_han && <div>Ra từ {hmOf(entry.ra_som_nhat)} là đủ 8 giờ</div>}
      {entry.ra_qua_han && <div>{entry.ra_som_nhat && hmOf(entry.ra_som_nhat) > '17:30' ? `Cần ở đến ${hmOf(entry.ra_som_nhat)} mới đủ 8 giờ` : 'Đã quá 17:30'}: ra về sẽ ngoài khung giờ (báo đỏ)</div>}
    </div>
  );
}

// Nội dung hộp gợi ý khi rê chuột: từng lượt vào/ra trong ngày
function DayTooltip({ entry, title }) {
  return (
    <div className="flex flex-col gap-0.5 py-0.5">
      <div className="font-medium">{title}</div>
      {entry.luot.map((r) => (
        <div key={`${r.loai}-${r.thoi_gian}`} className="flex gap-2 tabular-nums">
          <span className="w-8">{r.loai === 'vao' ? 'Vào' : 'Ra'}</span>
          <span>{String(r.thoi_gian).slice(11, 19)}</span>
          {r.lap && <span className="opacity-70">(quẹt lặp, không tính)</span>}
        </div>
      ))}
      <div className="tabular-nums">Trong văn phòng: {formatMinutes(entry.tong_phut)}</div>
      <div className="tabular-nums">{overtimeText(entry, true)}</div>
      {entry.dang_o_cong_ty && <LeaveHint entry={entry} />}
      {entry.canh_bao.map((note) => <div key={note} className="font-medium">Lưu ý: {note}</div>)}
      <div className="opacity-70">Khung giờ: vào 07:30–08:30, ra 16:30–17:30</div>
      <div className="opacity-70">Nghỉ trưa 12:00–13:00 không tính</div>
    </div>
  );
}

// Một ô ngày có dữ liệu
function DayCell({ entry, day, month, year, isToday, title }) {
  const tone = TONES[toneOf(entry)];
  return (
    <Tooltip content={<DayTooltip entry={entry} title={title} />} placement="above" delay={100}>
      <div
        tabIndex={0}
        className={`flex min-h-[92px] cursor-default flex-col overflow-hidden rounded-[8px] border border-(--color-border) outline-none focus-visible:ring-2 focus-visible:ring-(--color-accent) ${isToday ? 'ring-2 ring-(--color-accent)' : ''}`}
        aria-label={`${title}: ${entry.luot.length} lượt`}
      >
        <div className={`flex items-center justify-between gap-1 px-2 py-1 text-xs font-medium tabular-nums ${tone.head}`}>
          <span>{pad2(day)}/{pad2(month + 1)}</span>
          <span>{hm(entry.vao_dau)} – {entry.dang_o_cong_ty ? '--:--' : hm(entry.ra_cuoi)}</span>
        </div>
        <div className={`flex flex-1 items-center gap-3 px-2 py-2 ${tone.body}`}>
          <div className="flex flex-col items-center leading-tight">
            <span className="text-xl font-semibold tabular-nums">{entry.so_lan_vao}</span>
            <span className="text-[11px]">lần vào</span>
          </div>
          <div className="min-w-0 text-xs leading-tight">
            <div className="font-medium tabular-nums">{formatMinutes(entry.tong_phut)}</div>
            <div className="tabular-nums">{overtimeText(entry)}</div>
            {entry.canh_bao.length > 0 && <div className="font-medium">{entry.canh_bao.join(' · ')}</div>}
          </div>
        </div>
      </div>
    </Tooltip>
  );
}

// Ô ngày không có dữ liệu (hoặc ngày của tháng khác)
function EmptyCell({ day, faded, isToday }) {
  return (
    <div className={`flex min-h-[92px] flex-col rounded-[8px] border border-(--color-border) bg-(--color-background-muted) px-2 py-1 text-xs tabular-nums ${isToday ? 'ring-2 ring-(--color-accent)' : ''} ${faded ? 'opacity-50' : ''}`}>
      <span className="text-(--color-text-secondary)">{day}</span>
    </div>
  );
}

// reloadKey đổi thì tải lại dữ liệu của tháng đang xem (sau khi ghi/xóa lượt)
export default function AttendanceCalendar({ reloadKey }) {
  const now = getNow();
  const todayKey = now.slice(0, 10);
  const [view, setView] = useState({ year: Number(now.slice(0, 4)), month: Number(now.slice(5, 7)) - 1 });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { year, month } = view;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Tải tổng hợp của cả tháng đang xem
  useEffect(() => {
    setLoading(true);
    getAttendanceSummary({ from: dayKey(year, month, 1), to: dayKey(year, month, daysInMonth) })
      .then((data) => { setItems(data.items); setError(''); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [year, month, daysInMonth, reloadKey]);

  const byDay = useMemo(() => new Map(items.map((entry) => [entry.ngay, entry])), [items]);
  const totalMinutes = items.reduce((sum, entry) => sum + entry.tong_phut, 0);
  const enough = items.filter((entry) => entry.du_gio && !entry.sai_khung).length;
  const short = items.length - enough;

  // Lưới các tuần (bắt đầu thứ Hai): ô trước/sau tháng để trống
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  const shiftMonth = (delta) => setView(({ year: y, month: m }) => { const d = new Date(y, m + delta, 1); return { year: d.getFullYear(), month: d.getMonth() }; });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button label="Tháng trước" isIconOnly variant="secondary" size="sm" icon={<Icon icon={ChevronLeft} />} onClick={() => shiftMonth(-1)} />
        <Heading level={2}>Tháng {pad2(month + 1)}/{year}</Heading>
        <Button label="Tháng sau" isIconOnly variant="secondary" size="sm" icon={<Icon icon={ChevronRight} />} onClick={() => shiftMonth(1)} />
        <Button label="Tháng này" variant="ghost" size="sm" onClick={() => setView({ year: Number(todayKey.slice(0, 4)), month: Number(todayKey.slice(5, 7)) - 1 })} />
        <Text color="secondary" className="ml-auto">{enough} ngày đạt quy định · {short} ngày chưa đạt · Tổng {formatMinutes(totalMinutes)}</Text>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {Object.entries(TONES).map(([key, tone]) => (
          <span key={key} className="inline-flex items-center gap-1.5 text-sm">
            <span className={`size-3 rounded-[3px] ${tone.head}`} />
            <Text color="secondary" display="inline">{tone.label}</Text>
          </span>
        ))}
        <Text color="secondary" display="inline">Giờ trong văn phòng = các khoảng vào→ra, trừ nghỉ trưa 12:00–13:00. Rê chuột vào ngày để xem từng lượt.</Text>
      </div>

      <ErrorBox message={error} />
      <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
        <div className="grid min-w-[760px] grid-cols-7 gap-2">
          {WEEKDAYS.map((name) => <div key={name} className="py-1 text-center text-xs font-medium text-(--color-text-secondary)">{name}</div>)}
          {Array.from({ length: cellCount }, (_, index) => {
            const day = index - offset + 1;
            if (day < 1 || day > daysInMonth) return <EmptyCell key={index} day="" faded />;
            const key = dayKey(year, month, day);
            const entry = byDay.get(key);
            const weekday = WEEKDAYS[index % 7];
            const title = `${weekday}, ${pad2(day)}/${pad2(month + 1)}/${year}`;
            return entry
              ? <DayCell key={key} entry={entry} day={day} month={month} year={year} isToday={key === todayKey} title={title} />
              : <EmptyCell key={key} day={pad2(day)} isToday={key === todayKey} />;
          })}
        </div>
      </div>
    </div>
  );
}
