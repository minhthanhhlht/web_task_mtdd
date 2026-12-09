// Trang "Chấm công": ghi giờ vào/ra công ty, lịch chấm công theo tháng và các lượt đã ghi (API key để hệ thống bên ngoài tự ghi giờ nằm ở trang Cài đặt).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Selector } from '@astryxdesign/core/Selector';
import { pixel, proportional, useTableSelection, useTableSelectionState } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { LogIn, LogOut } from 'lucide-react';
import {
  addAttendance, deleteAttendance, deleteAttendanceMany, getAttendanceStatus, listAttendance,
} from '../api.js';
import AttendanceCalendar from '../components/AttendanceCalendar.jsx';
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
const timeOf = (value) => (value ? String(value).slice(11, 16) : '—');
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
      await addAttendance({ loai: type, thoi_gian: fromInputDateTime(when) });
      toast.success('Đã ghi bù lượt chấm công');
      onAdded();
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

export default function Attendance() {
  const toast = useToast();
  const dialog = useDialog();
  const [limit, changeLimit] = usePageSize();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState(null);
  const [reloadKey, setReloadKey] = useState(0); // đổi giá trị này thì lịch tháng tải lại
  const [records, setRecords] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set()); // id các lượt đang tick để xóa nhiều

  // Tải trạng thái và danh sách lượt (lịch tháng tự tải lại theo reloadKey)
  const load = useCallback(() => {
    setLoading(true);
    setReloadKey((k) => k + 1);
    Promise.all([getAttendanceStatus(), listAttendance({ page, limit })])
      .then(([st, list]) => { setStatus(st); setRecords(list); setError(''); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [page, limit]);
  useEffect(() => { load(); }, [load]);

  // Bấm Vào/Ra: ghi ngay với giờ hiện tại
  const punch = async (type) => {
    setBusy(true);
    try {
      const record = await addAttendance({ loai: type });
      toast.success(`${type === 'vao' ? 'Đã ghi vào công ty' : 'Đã ghi ra khỏi công ty'} lúc ${timeOf(record.thoi_gian)}`);
      if (page !== 1) setPage(1); else load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = useCallback(async (record) => {
    const ok = await dialog.confirm({ title: 'Xóa lượt chấm công', message: `Xóa lượt ${record.loai === 'vao' ? 'vào' : 'ra'} lúc ${record.thoi_gian.slice(0, 16)}?`, confirmLabel: 'Xóa', danger: true });
    if (!ok) return;
    try { await deleteAttendance(record.id); toast.success('Đã xóa lượt chấm công'); load(); } catch (err) { toast.error(err.message); }
  }, [dialog, toast, load]);

  // Hộp chọn từng dòng; đổi trang/số dòng thì bỏ chọn để không xóa nhầm lượt đang không nhìn thấy
  const { selectionConfig, selectionState } = useTableSelectionState({ data: records.items, idKey: (r) => String(r.id), selectedKeys, setSelectedKeys });
  const selectionPlugin = useTableSelection({ ...selectionConfig, getRowLabel: (r) => `${r.loai === 'vao' ? 'Vào' : 'Ra'} ${String(r.thoi_gian).slice(0, 16)}` });
  useEffect(() => { setSelectedKeys(new Set()); }, [page, limit]);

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
        <BackfillForm onAdded={() => { if (page !== 1) setPage(1); else load(); }} />
      </div>

      <div className="flex flex-col gap-3">
        <AttendanceCalendar reloadKey={reloadKey} />
      </div>

      <div className="flex flex-col gap-3">
        <Heading level={2}>Các lượt vào/ra</Heading>
        {selectionState.hasSelection && (
          <div className="flex flex-wrap items-center gap-3 rounded-[8px] border border-(--color-border) bg-(--color-background-muted) px-3 py-2">
            <Text weight="medium">Đã chọn {selectionState.selectedCount} lượt</Text>
            <Button label={`Xóa ${selectionState.selectedCount} lượt`} variant="destructive" size="sm" onClick={removeSelected} />
            <Button label="Bỏ chọn" variant="ghost" size="sm" onClick={selectionState.clearSelection} />
          </div>
        )}
        <DataTable minWidth={760} data={records.items} columns={recordColumns} idKey="id" density="compact" plugins={{ selection: selectionPlugin }} isLoading={loading} emptyState={loading ? false : <EmptyState title="Chưa có lượt nào." isCompact />} />
        <Pagination total={records.total} page={page} limit={limit} unit="lượt" onChangePage={setPage} onChangeLimit={(v) => { changeLimit(v); setPage(1); }} />
      </div>

    </div>
  );
}
