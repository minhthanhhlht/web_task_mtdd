// Trang "Chấm công": ghi giờ vào/ra công ty, lịch chấm công theo tháng và các lượt đã ghi (API key để hệ thống bên ngoài tự ghi giờ nằm ở trang Cài đặt).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { DateInput } from '@astryxdesign/core/DateInput';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Selector } from '@astryxdesign/core/Selector';
import { pixel, proportional, useTableSelection, useTableSelectionState } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { LogIn, LogOut, X } from 'lucide-react';
import {
  addAttendance, deleteAttendance, deleteAttendanceMany, deleteLeaveDay, getAttendanceStatus, listAttendance, listLeaveDays, saveLeaveDay,
} from '../api.js';
import AttendanceCalendar, { LEAVE_LABELS } from '../components/AttendanceCalendar.jsx';
import DataTable from '../components/DataTable.jsx';
import { useDialog } from '../components/DialogContext.jsx';
import Pagination from '../components/Pagination.jsx';
import RowMenu from '../components/RowMenu.jsx';
import { ErrorBox, Loading } from '../components/StateMessage.jsx';
import { DateTimeField } from '../components/TaskForm.jsx';
import { useToast } from '../components/Toast.jsx';
import { fromInputDateTime, getNow } from '../constants.js';
import usePageSize from '../usePageSize.js';

// 'YYYY-MM-DD HH:mm:ss' → 'HH:mm'
const timeOf = (value) => (value ? String(value).slice(11, 19) : '—');
// 'YYYY-MM-DD' → 'dd/mm/yyyy'
const dayOf = (value) => `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`;

// Thẻ trạng thái + hai nút Vào / Ra
function StatusCard({ status, busy, onPunch }) {
  const last = status?.lan_cuoi;
  const inside = status?.dang_o_cong_ty;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-[8px] border border-(--color-border) bg-(--color-background-surface) p-4">
      <div className="flex items-center gap-3">
        <span className={`size-3 shrink-0 rounded-full ${inside ? 'bg-(--color-success)' : 'bg-(--color-border-emphasized)'}`} />
        <div>
          <Text weight="semibold" display="block">{!last ? 'Chưa có lượt chấm công nào' : inside ? 'Đang ở công ty' : 'Đang ở ngoài công ty'}</Text>
          {last && <Text color="secondary" display="block">{inside ? 'Vào lúc' : 'Ra lúc'} {timeOf(last.thoi_gian)} ngày {dayOf(last.thoi_gian.slice(0, 10))}</Text>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button label="Vào công ty" variant={inside ? 'secondary' : 'primary'} size="lg" icon={<Icon icon={LogIn} />} isDisabled={busy} onClick={() => onPunch('vao')} />
        <Button label="Ra khỏi công ty" variant={inside ? 'primary' : 'secondary'} size="lg" icon={<Icon icon={LogOut} />} isDisabled={busy} onClick={() => onPunch('ra')} />
      </div>
    </div>
  );
}

// Khối ghi bù một lượt đã quên bấm
function BackfillForm({ onAdded }) {
  const toast = useToast();
  const [when, setWhen] = useState(getNow().replace(' ', 'T'));
  const [type, setType] = useState('vao');
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!when) { toast.error('Vui lòng chọn thời điểm'); return; }
    setSaving(true);
    try {
      const record = await addAttendance({ loai: type, thoi_gian: fromInputDateTime(when) });
      toast.success('Đã ghi bù lượt chấm công');
      onAdded(record.thoi_gian.slice(0, 10));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,260px)_160px_auto]">
      <DateTimeField label="Thời điểm" value={when} onChange={setWhen} />
      <Selector label="Loại" value={type} options={[{ value: 'vao', label: 'Vào công ty' }, { value: 'ra', label: 'Ra khỏi công ty' }]} onChange={(v) => setType(v ?? 'vao')} />
      <div className="sm:mt-[26px]"><Button label={saving ? 'Đang lưu...' : 'Thêm lượt'} isDisabled={saving} onClick={submit} /></div>
    </div>
  );
}

// Khối ghi ngày nghỉ phép (nghỉ cả ngày, buổi sáng hoặc buổi chiều) và danh sách ngày nghỉ đã ghi
const LEAVE_OPTIONS = [
  { value: 'ca_ngay', label: 'Nghỉ cả ngày' },
  { value: 'sang', label: 'Nghỉ buổi sáng (chỉ làm chiều, cần 4 giờ)' },
  { value: 'chieu', label: 'Nghỉ buổi chiều (chỉ làm sáng, cần 4 giờ)' },
];
function LeaveForm({ onChanged }) {
  const toast = useToast();
  const dialog = useDialog();
  const [day, setDay] = useState(new Date().toLocaleDateString('sv-SE'));
  const [type, setType] = useState('ca_ngay');
  const [saving, setSaving] = useState(false);
  const [leaves, setLeaves] = useState([]);
  const [error, setError] = useState('');
  const reload = useCallback(() => listLeaveDays().then((data) => { setLeaves(data.items); setError(''); }).catch((err) => setError(err.message)), []);
  useEffect(() => { reload(); }, [reload]);

  const submit = async () => {
    if (!day) { toast.error('Vui lòng chọn ngày nghỉ'); return; }
    setSaving(true);
    try {
      await saveLeaveDay({ ngay: day, loai: type });
      toast.success(`Đã ghi ${LEAVE_LABELS[type].toLowerCase()} ngày ${dayOf(day)}`);
      await reload();
      onChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };
  const remove = async (leave) => {
    const ok = await dialog.confirm({ title: 'Xóa ngày nghỉ', message: `Xóa "${LEAVE_LABELS[leave.loai]}" ngày ${dayOf(leave.ngay)}? Ngày đó sẽ tính lại như ngày làm bình thường.`, confirmLabel: 'Xóa', danger: true });
    if (!ok) return;
    try { await deleteLeaveDay(leave.id); toast.success('Đã xóa ngày nghỉ'); await reload(); onChanged(); } catch (err) { toast.error(err.message); }
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[minmax(0,220px)_minmax(0,320px)_auto]">
        <DateInput label="Ngày nghỉ" value={day || undefined} onChange={(next) => setDay(next ?? '')} weekStartsOn="mon" presentation="popover" isRequired />
        <Selector label="Loại nghỉ" value={type} options={LEAVE_OPTIONS} onChange={(v) => setType(v ?? 'ca_ngay')} />
        <div className="sm:mt-[26px]"><Button label={saving ? 'Đang lưu...' : 'Lưu ngày nghỉ'} isDisabled={saving} onClick={submit} /></div>
      </div>
      <ErrorBox message={error} onRetry={reload} />
      {leaves.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {leaves.slice(0, 12).map((leave) => (
            <span key={leave.id} className="inline-flex items-center gap-2 rounded-[8px] border border-(--color-border) bg-(--color-background-surface) py-1 pl-3 pr-1 text-sm">
              <span className="tabular-nums">{dayOf(leave.ngay)}</span>
              <Badge variant="neutral" label={LEAVE_LABELS[leave.loai]} />
              <Button label={`Xóa ngày nghỉ ${dayOf(leave.ngay)}`} isIconOnly variant="ghost" size="sm" icon={<Icon icon={X} />} onClick={() => remove(leave)} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Attendance() {
  const toast = useToast();
  const dialog = useDialog();
  const [limit, changeLimit] = usePageSize();
  const [page, setPage] = useState(1);
  const [selectedDay, setSelectedDay] = useState(() => getNow().slice(0, 10)); // ngày đang chọn trên lịch ('' = xem tất cả)
  const [status, setStatus] = useState(null);
  const [reloadKey, setReloadKey] = useState(0); // đổi giá trị này thì lịch tháng tải lại
  const [records, setRecords] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set()); // id các lượt đang tick để xóa nhiều

  // Tải trạng thái và danh sách lượt (lọc theo ngày đang chọn nếu có; lịch tháng tự tải lại theo reloadKey)
  const load = useCallback(() => {
    setLoading(true);
    setReloadKey((k) => k + 1);
    const filter = selectedDay ? { from: selectedDay, to: selectedDay } : {};
    Promise.all([getAttendanceStatus(), listAttendance({ ...filter, page, limit })])
      .then(([st, list]) => { setStatus(st); setRecords(list); setError(''); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [selectedDay, page, limit]);
  useEffect(() => { load(); }, [load]);

  // Đổi ngày chọn trên lịch: lọc bảng theo ngày đó và quay về trang 1
  const selectDay = useCallback((day) => {
    setSelectedDay(day);
    setPage(1);
  }, []);

  // Bấm Vào/Ra: ghi ngay với giờ hiện tại
  const punch = async (type) => {
    setBusy(true);
    try {
      const record = await addAttendance({ loai: type });
      toast.success(`${type === 'vao' ? 'Đã ghi vào công ty' : 'Đã ghi ra khỏi công ty'} lúc ${timeOf(record.thoi_gian)}`);
      const recordDay = record.thoi_gian.slice(0, 10);
      if (selectedDay && selectedDay !== recordDay) { setSelectedDay(recordDay); setPage(1); }
      else if (page !== 1) setPage(1);
      else load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = useCallback(async (record) => {
    const ok = await dialog.confirm({ title: 'Xóa lượt chấm công', message: `Xóa lượt ${record.loai === 'vao' ? 'vào' : 'ra'} lúc ${record.thoi_gian.slice(0, 19)}?`, confirmLabel: 'Xóa', danger: true });
    if (!ok) return;
    try { await deleteAttendance(record.id); toast.success('Đã xóa lượt chấm công'); load(); } catch (err) { toast.error(err.message); }
  }, [dialog, toast, load]);

  // Hộp chọn từng dòng; đổi trang/số dòng thì bỏ chọn để không xóa nhầm lượt đang không nhìn thấy
  const { selectionConfig, selectionState } = useTableSelectionState({ data: records.items, idKey: (r) => String(r.id), selectedKeys, setSelectedKeys });
  const selectionPlugin = useTableSelection({ ...selectionConfig, getRowLabel: (r) => `${r.loai === 'vao' ? 'Vào' : 'Ra'} ${String(r.thoi_gian).slice(0, 19)}` });
  useEffect(() => { setSelectedKeys(new Set()); }, [selectedDay, page, limit]);

  // Xóa các lượt đang chọn sau khi xác nhận
  const removeSelected = async () => {
    const ids = [...selectedKeys].map(Number);
    const ok = await dialog.confirm({ title: `Xóa ${ids.length} lượt chấm công`, message: `Xóa ${ids.length} lượt đã chọn? Không thể hoàn tác.`, confirmLabel: 'Xóa', danger: true });
    if (!ok) return;
    try {
      const result = await deleteAttendanceMany(ids);
      toast.success(`Đã xóa ${result.deleted} lượt chấm công`);
      setSelectedKeys(new Set());
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const recordColumns = useMemo(() => [
    { key: 'thoi_gian', header: 'Thời gian', width: pixel(200), renderCell: (r) => <span className="whitespace-nowrap tabular-nums">{String(r.thoi_gian).slice(0, 19)}</span> },
    { key: 'loai', header: 'Loại', width: pixel(140), renderCell: (r) => <Badge variant={r.loai === 'vao' ? 'success' : 'error'} label={r.loai === 'vao' ? 'Vào' : 'Ra'} /> },
    { key: 'nguon', header: 'Nguồn', width: pixel(120), renderCell: (r) => <span>{r.nguon === 'api' ? 'API' : 'Web'}</span> },
    { key: 'ghi_chu', header: 'Ghi chú', width: proportional(1, { minWidth: 120 }), renderCell: (r) => <span className="block truncate" title={r.ghi_chu}>{r.ghi_chu || '—'}</span> },
    { key: 'thao_tac', header: '', width: pixel(70), renderCell: (r) => <RowMenu items={[{ label: 'Xóa lượt', icon: 'trash', danger: true, onClick: () => remove(r) }]} /> },
  ], [remove]);

  return (
    <div className="flex flex-col gap-6">
      <Heading level={1}>Chấm công</Heading>
      <ErrorBox message={error} onRetry={load} />
      {loading && !status && <Loading />}
      {status && <StatusCard status={status} busy={busy} onPunch={punch} />}

      <div className="flex flex-col gap-3">
        <Heading level={2}>Ghi bù một lượt đã quên</Heading>
        <BackfillForm onAdded={(addedDay) => {
          if (selectedDay && addedDay && selectedDay !== addedDay) { setSelectedDay(addedDay); setPage(1); }
          else if (page !== 1) setPage(1);
          else load();
        }} />
      </div>

      <div className="flex flex-col gap-3">
        <Heading level={2}>Ghi ngày nghỉ phép</Heading>
        <Text color="secondary">Nghỉ cả ngày thì không bị tính thiếu giờ. Nghỉ nửa ngày thì chỉ cần đủ 4 giờ: nghỉ chiều tính giờ ra dự kiến từ giờ vào cộng 4 giờ, nghỉ sáng tính từ 13:00 cộng 4 giờ (17:00).</Text>
        <LeaveForm onChanged={() => setReloadKey((k) => k + 1)} />
      </div>

      <div className="flex flex-col gap-3">
        <AttendanceCalendar reloadKey={reloadKey} selectedDay={selectedDay} onSelectDay={selectDay} />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Heading level={2}>Các lượt vào/ra{selectedDay ? ` — ${dayOf(selectedDay)}` : ''}</Heading>
          {selectedDay
            ? <Button label="Xem tất cả" variant="ghost" size="sm" onClick={() => selectDay('')} />
            : <Button label="Lọc hôm nay" variant="ghost" size="sm" onClick={() => selectDay(getNow().slice(0, 10))} />}
        </div>
        {selectionState.hasSelection && (
          <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-(--color-border) bg-(--color-background-muted) px-3 py-2">
            <Text weight="medium">Đã chọn {selectionState.selectedCount} lượt</Text>
            <Button label={`Xóa ${selectionState.selectedCount} lượt`} variant="destructive" size="sm" onClick={removeSelected} />
            <Button label="Bỏ chọn" variant="ghost" size="sm" onClick={selectionState.clearSelection} />
          </div>
        )}
        <DataTable minWidth={760} data={records.items} columns={recordColumns} idKey="id" density="compact" plugins={{ selection: selectionPlugin }} isLoading={loading} emptyState={loading ? false : <EmptyState title={selectedDay ? `Không có lượt nào trong ngày ${dayOf(selectedDay)}.` : 'Chưa có lượt nào.'} isCompact />} />
        <Pagination total={records.total} page={page} limit={limit} unit="lượt" onChangePage={setPage} onChangeLimit={(v) => { changeLimit(v); setPage(1); }} />
      </div>

    </div>
  );
}
