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

// Quy định công ty: mỗi ngày đủ 8 giờ trong văn phòng (không tính nghỉ trưa 12:00-13:00) thì xanh; vào muộn (sau 08:30) thì đỏ; chưa đủ 8 giờ thì vàng cam (hôm nay còn đang bù giờ thì xanh dương)

// Màu từng loại ngày (chỉ dùng token Astryx): phần đầu ô và phần thân ô
const TONES = {
  done: { label: 'Đủ 8 giờ trong văn phòng', head: 'bg-(--color-success) text-(--color-on-success)', body: 'bg-(--color-success-muted) text-(--color-on-success-muted)' },
  short: { label: 'Vào muộn (sau 08:30)', head: 'bg-(--color-error) text-(--color-on-error)', body: 'bg-(--color-error-muted) text-(--color-on-error-muted)' },
  leave: { label: 'Nghỉ cả ngày', head: 'bg-(--color-border-emphasized) text-(--color-text-primary)', body: 'bg-(--color-background-muted) text-(--color-text-primary)' },
  warn: { label: 'Chưa đủ 8 giờ', head: 'bg-(--color-warning) text-(--color-on-warning)', body: 'bg-(--color-warning-muted) text-(--color-on-warning-muted)' },
  inside: { label: 'Hôm nay chưa đủ giờ (đang ở công ty hoặc chưa tới 16:30)', head: 'bg-(--color-accent) text-(--color-on-accent)', body: 'bg-(--color-background-surface) text-(--color-text-primary)' },
};

// Nhãn loại nghỉ phép
export const LEAVE_LABELS = { ca_ngay: 'Nghỉ cả ngày', sang: 'Nghỉ buổi sáng', chieu: 'Nghỉ buổi chiều' };

const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (year, month, day) => `${year}-${pad2(month + 1)}-${pad2(day)}`;
// 'YYYY-MM-DD HH:mm:ss' → 'HH:mm:ss'
const hms = (value) => (value ? String(value).slice(11, 19) : '--:--:--');

// 125 phút → "2 giờ 05 phút"
function formatMinutes(total) {
  if (!total) return '0 phút';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours === 0) return `${minutes} phút`;
  return minutes === 0 ? `${hours} giờ` : `${hours} giờ ${pad2(minutes)} phút`;
}

// In đậm riêng phần số giờ giấc trong một câu ("Thiếu 7 giờ 31 phút" → chỉ "7 giờ 31 phút" đậm; "Vào muộn 22:43:32" → chỉ "22:43:32" đậm)
const TIME_PART = /(\d+(?::\d+)+|\d+ giờ(?: \d+ phút)?|\d+ phút)/g;
function BoldTimes({ text }) {
  return String(text).split(TIME_PART).map((part, index) => (index % 2 === 1 ? <b key={index} className="font-bold">{part}</b> : part));
}

// 405 phút → "6g45" (dùng cho ô gọn trên điện thoại)
const shortMinutes = (total) => (total >= 60 ? `${Math.floor(total / 60)}g${pad2(total % 60)}` : `${total}p`);

// Loại của một ngày: vào muộn thì đỏ; đủ 8 giờ thì xanh; chưa đủ thì vàng cam (riêng hôm nay đang ở công ty, hoặc chưa tới 16:30, thì xanh dương vì còn đang bù giờ)
function toneOf(entry) {
  if (entry.nghi === 'ca_ngay') return 'leave';
  if (entry.sai_khung) return 'short';
  if (entry.du_gio) return 'done';
  return entry.dang_o_cong_ty || entry.chua_den_han ? 'inside' : 'warn';
}

// Chữ so với 8 giờ: dư bao nhiêu phút, đủ đúng 8 giờ, hoặc thiếu bao nhiêu phút
function overtimeText(entry) {
  if (entry.du_phut > 0) return `Dư: ${formatMinutes(entry.du_phut)}`;
  if (entry.du_gio) return `Đủ ${formatMinutes(entry.yeu_cau_phut)}`;
  return `Thiếu: ${formatMinutes(entry.thieu_phut)}`;
}

// Chữ giờ ra về dự kiến cho hôm nay: giờ sớm nhất ra để đủ 8 giờ (không có khung giờ ra muộn nhất); đang ra ngoài thì tính như vào lại ngay bây giờ
function leaveHintText(entry) {
  if (entry.co_the_ra_ngay) return 'Có thể ra về ngay';
  const text = `Dự kiến ra: ${String(entry.ra_som_nhat).slice(11, 19)}`;
  return entry.dang_o_cong_ty ? text : `Vào lại ngay, ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

// Nội dung hộp gợi ý khi rê chuột: chỉ thứ ngày và các giờ vào/ra trong ngày (thông tin còn lại hiện ngay trong ô)
function DayTooltip({ entry, title }) {
  return (
    <div className="flex flex-col gap-0.5 py-0.5">
      <div className="font-medium">{title}</div>
      {entry.nghi && <div>{LEAVE_LABELS[entry.nghi]}</div>}
      {entry.luot.map((r) => (
        <div key={`${r.loai}-${r.thoi_gian}`} className="flex gap-2 tabular-nums">
          <span className="w-8">{r.loai === 'vao' ? 'Vào' : 'Ra'}</span>
          <span>{String(r.thoi_gian).slice(11, 19)}</span>
          {r.lap && <span className="opacity-70">(quẹt lặp, không tính)</span>}
        </div>
      ))}
      {entry.ra_tu_dong && <div className="flex gap-2 tabular-nums opacity-80"><span className="w-8">Ra</span><span>{String(entry.ra_tu_dong).slice(11, 19)}</span><span>(tự tính, quên quẹt)</span></div>}
    </div>
  );
}

// Một ô ngày có dữ liệu
function DayCell({ entry, day, month, year, isToday, title, selected = false, onSelect }) {
  const tone = TONES[toneOf(entry)];
  return (
    <Tooltip content={<DayTooltip entry={entry} title={title} />} placement="above" delay={100}>
      <div
        tabIndex={0}
        role={onSelect ? 'button' : undefined}
        aria-pressed={onSelect ? selected : undefined}
        onClick={onSelect}
        onKeyDown={onSelect ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); } } : undefined}
        className={`flex min-h-[92px] ${onSelect ? 'cursor-pointer' : 'cursor-default'} flex-col overflow-hidden rounded-[8px] border border-(--color-border) outline-none focus-visible:ring-2 focus-visible:ring-(--color-accent) ${isToday || selected ? 'ring-2 ring-(--color-accent)' : ''}`}
        aria-label={`${title}: ${entry.luot.length} lượt`}
      >
        <div className={`flex items-center justify-between gap-1 px-2 py-1 text-xs font-medium tabular-nums ${tone.head}`}>
          <span>{pad2(day)}/{pad2(month + 1)}</span>
          <span>{entry.nghi === 'ca_ngay' && !entry.vao_dau ? 'Nghỉ' : `${hms(entry.vao_dau)} – ${entry.dang_o_cong_ty ? '--:--:--' : hms(entry.ra_tu_dong ?? entry.ra_cuoi)}`}</span>
        </div>
        <div className={`flex flex-1 items-start gap-2 px-2 py-2 ${tone.body}`}>
          {entry.nghi === 'ca_ngay' && entry.so_lan_vao === 0 ? (
            <div className="text-xs font-bold">Nghỉ cả ngày</div>
          ) : (
            <>
              <div className="flex w-10 shrink-0 flex-col items-center leading-tight">
                <span className="text-xl font-semibold tabular-nums">{entry.so_lan_vao}</span>
                <span className="whitespace-nowrap text-[11px]">lần vào</span>
              </div>
              <div className="min-w-0 text-xs leading-tight">
                {entry.nghi && <div className="font-bold">{LEAVE_LABELS[entry.nghi]} (cần {formatMinutes(entry.yeu_cau_phut)})</div>}
                <div className="whitespace-nowrap tabular-nums">Trong văn phòng: <BoldTimes text={formatMinutes(entry.tong_phut)} /></div>
                <div className="whitespace-nowrap tabular-nums"><BoldTimes text={overtimeText(entry)} /></div>
                {entry.ra_som_nhat && <div className="whitespace-nowrap font-bold tabular-nums">{leaveHintText(entry)}</div>}
                {entry.canh_bao.map((note) => <div key={note} className="whitespace-nowrap tabular-nums"><BoldTimes text={note} /></div>)}
              </div>
            </>
          )}
        </div>
      </div>
    </Tooltip>
  );
}

// Ô gọn cho màn hẹp: chỉ số ngày + tổng giờ, tô màu theo loại; chạm/bấm để mở tooltip lượt vào/ra và xem thẻ chi tiết bên dưới
function CompactCell({ entry, day, title, isToday, selected, tooltipOpen, onSelect, onTooltipChange }) {
  const tone = TONES[toneOf(entry)];
  return (
    <Tooltip
      content={<DayTooltip entry={entry} title={title} />}
      placement="above"
      touchTrigger="none"
      focusTrigger="never"
      delay={0}
      isOpen={tooltipOpen}
      onOpenChange={onTooltipChange}
    >
      <button
        type="button"
        onClick={() => {
          onSelect();
          onTooltipChange(!tooltipOpen);
        }}
        aria-label={`Ngày ${pad2(day)}, ${formatMinutes(entry.tong_phut)}`}
        aria-pressed={selected}
        className={`flex min-h-[56px] w-full flex-col overflow-hidden rounded-[6px] border border-(--color-border) p-0 outline-none focus-visible:ring-2 focus-visible:ring-(--color-accent) ${isToday || selected ? 'ring-2 ring-(--color-accent)' : ''}`}
      >
        <span className={`px-1 py-0.5 text-center text-[11px] font-medium tabular-nums ${tone.head}`}>{pad2(day)}</span>
        <span className={`flex flex-1 items-center justify-center px-0.5 text-[11px] font-medium tabular-nums ${tone.body}`}>{entry.nghi === 'ca_ngay' && entry.so_lan_vao === 0 ? 'Nghỉ' : shortMinutes(entry.tong_phut)}</span>
      </button>
    </Tooltip>
  );
}

// Ô ngày không có dữ liệu (hoặc ngày của tháng khác); ngày trong tháng vẫn bấm chọn được để xem "chưa có lượt nào"
function EmptyCell({ day, faded, isToday, selected, onSelect }) {
  const className = `flex min-h-[56px] w-full flex-col rounded-[6px] border border-(--color-border) bg-(--color-background-muted) px-1 py-0.5 text-left text-[11px] md:min-h-[92px] md:rounded-[8px] md:px-2 md:py-1 md:text-xs tabular-nums ${isToday || selected ? 'ring-2 ring-(--color-accent)' : ''} ${faded ? 'opacity-50' : ''}`;
  if (!onSelect) return <div className={className}><span className="text-(--color-text-secondary)">{day}</span></div>;
  return (
    <button type="button" onClick={onSelect} aria-pressed={selected} aria-label={`Ngày ${day}, chưa có lượt`} className={`${className} cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-(--color-accent)`}>
      <span className="text-(--color-text-secondary)">{day}</span>
    </button>
  );
}

// reloadKey đổi thì tải lại dữ liệu của tháng đang xem (sau khi ghi/xóa lượt); selectedDay/onSelectDay đồng bộ ngày đang chọn với bảng lượt bên dưới
export default function AttendanceCalendar({ reloadKey, selectedDay, onSelectDay }) {
  const now = getNow();
  const todayKey = now.slice(0, 10);
  const [view, setView] = useState({ year: Number(now.slice(0, 4)), month: Number(now.slice(5, 7)) - 1 });
  const [items, setItems] = useState([]);
  const [internalSelected, setInternalSelected] = useState(todayKey);
  const isControlled = onSelectDay !== undefined;
  const selected = isControlled ? (selectedDay ?? '') : internalSelected;
  const selectDay = isControlled ? onSelectDay : setInternalSelected;
  const [tooltipDay, setTooltipDay] = useState(null);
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
  const counted = items.filter((entry) => !(entry.nghi === 'ca_ngay' && entry.so_lan_vao === 0));
  const totalMinutes = items.reduce((sum, entry) => sum + entry.tong_phut, 0);
  const enough = counted.filter((entry) => entry.du_gio && !entry.sai_khung).length;
  const short = counted.length - enough;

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
        <Text color="secondary" className="md:ml-auto">{enough} ngày đạt quy định · {short} ngày chưa đạt · Tổng {formatMinutes(totalMinutes)}</Text>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {Object.entries(TONES).map(([key, tone]) => (
          <span key={key} className="inline-flex items-center gap-1.5 text-sm">
            <span className={`size-3 rounded-[3px] ${tone.head}`} />
            <Text color="secondary" display="inline">{tone.label}</Text>
          </span>
        ))}
        <Text color="secondary" display="inline">Giờ trong văn phòng = các khoảng vào→ra, trừ nghỉ trưa 12:00–13:00. Máy tính: rê chuột vào ngày để xem từng lượt vào/ra; điện thoại: chạm vào ngày để xem.</Text>
      </div>

      <ErrorBox message={error} />
      <div className={loading ? 'opacity-60' : ''}>
        <div className="grid grid-cols-7 gap-1 md:gap-2">
          {WEEKDAYS.map((name) => <div key={name} className="py-1 text-center text-[10px] font-medium text-(--color-text-secondary) md:text-xs">{name}</div>)}
          {Array.from({ length: cellCount }, (_, index) => {
            const day = index - offset + 1;
            if (day < 1 || day > daysInMonth) return <EmptyCell key={index} day="" faded />;
            const key = dayKey(year, month, day);
            const entry = byDay.get(key);
            const weekday = WEEKDAYS[index % 7];
            const title = `${weekday}, ${pad2(day)}/${pad2(month + 1)}/${year}`;
            if (!entry) return <EmptyCell key={key} day={pad2(day)} isToday={key === todayKey} selected={selected === key} onSelect={() => { selectDay(key); setTooltipDay(null); }} />;
            return (
              <div key={key} className="min-w-0">
                {/* Màn rộng: ô đầy đủ có tooltip, bấm để xem chi tiết; màn hẹp: ô gọn chạm để hiện tooltip và xem thẻ chi tiết */}
                <div className="hidden md:block"><DayCell entry={entry} day={day} month={month} year={year} isToday={key === todayKey} title={title} selected={selected === key} onSelect={() => selectDay(key)} /></div>
                <div className="md:hidden">
                  <CompactCell
                    entry={entry}
                    day={day}
                    title={title}
                    isToday={key === todayKey}
                    selected={selected === key}
                    tooltipOpen={tooltipDay === key}
                    onSelect={() => selectDay(key)}
                    onTooltipChange={(open) => setTooltipDay(open ? key : null)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* Chi tiết ngày đang chọn (tóm tắt trong ngày, không liệt kê lại từng lượt vào/ra); chỉ hiện khi ngày đó thuộc tháng đang xem */}
      {selected.startsWith(`${year}-${pad2(month + 1)}-`) && (
        <div className="md:max-w-md">
          {byDay.get(selected)
            ? <DayCell entry={byDay.get(selected)} day={Number(selected.slice(8, 10))} month={month} year={year} isToday={selected === todayKey} title={`${WEEKDAYS[(offset + Number(selected.slice(8, 10)) - 1) % 7]}, ${selected.slice(8, 10)}/${selected.slice(5, 7)}/${selected.slice(0, 4)}`} />
            : <Text color="secondary">Ngày {selected.slice(8, 10)}/{selected.slice(5, 7)}/{selected.slice(0, 4)} chưa có lượt chấm công nào.</Text>}
        </div>
      )}
    </div>
  );
}
