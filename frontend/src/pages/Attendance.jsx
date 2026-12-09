// Trang "Chấm công": ghi giờ vào/ra công ty, xem tổng hợp theo ngày, các lượt đã ghi và quản lý API key để hệ thống bên ngoài tự ghi giờ.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Selector } from '@astryxdesign/core/Selector';
import { pixel, proportional, useTableSelection, useTableSelectionState } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Copy, Eye, EyeOff, LogIn, LogOut } from 'lucide-react';
import {
  addAttendance, createApiKey, deleteApiKey, deleteAttendance, deleteAttendanceMany, getAttendanceStatus, getAttendanceSummary, listAllApiKeys, listApiKeys, listAttendance,
} from '../api.js';
import { useAuth } from '../components/AuthContext.jsx';
import DataTable from '../components/DataTable.jsx';
import { useDialog } from '../components/DialogContext.jsx';
import Pagination from '../components/Pagination.jsx';
import RowMenu from '../components/RowMenu.jsx';
import { ErrorBox, Loading } from '../components/StateMessage.jsx';
import { DateTimeField } from '../components/TaskForm.jsx';
import { useToast } from '../components/Toast.jsx';
import { fromInputDateTime, getNow } from '../constants.js';
import usePageSize from '../usePageSize.js';

// 125 phút → "2 giờ 05 phút"
function formatMinutes(total) {
  if (!total) return '0 phút';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return hours > 0 ? `${hours} giờ ${String(minutes).padStart(2, '0')} phút` : `${minutes} phút`;
}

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

// Khối API key cho hệ thống bên ngoài
function ApiKeysPanel() {
  const toast = useToast();
  const dialog = useDialog();
  const { user } = useAuth();
  const isAdmin = user.vai_tro === 'admin';
  const [revealed, setRevealed] = useState(() => new Set()); // id key đang hiện khóa đầy đủ (chỉ admin)
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [created, setCreated] = useState(null); // key vừa tạo (chỉ hiện một lần)
  const endpoint = `${window.location.origin}/api/external/attendance`;

  const load = useCallback(() => {
    setLoading(true);
    (isAdmin ? listAllApiKeys : listApiKeys)().then((data) => { setKeys(data.items); setError(''); }).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [isAdmin]);
  useEffect(() => { load(); }, [load]);

  const create = async () => {
    try {
      setCreated(await createApiKey(name));
      setName('');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const copy = async (text, message) => {
    try { await navigator.clipboard.writeText(text); toast.success(message); } catch { toast.error('Không sao chép được, hãy chép tay'); }
  };

  const remove = useCallback(async (item) => {
    const ok = await dialog.confirm({ title: 'Xóa API key', message: `Xóa key "${item.ten}"? Hệ thống đang dùng key này sẽ bị từ chối ngay.`, confirmLabel: 'Xóa', danger: true });
    if (!ok) return;
    try { await deleteApiKey(item.id); toast.success('Đã xóa API key'); load(); } catch (err) { toast.error(err.message); }
  }, [dialog, toast, load]);

  // Ẩn/hiện khóa đầy đủ của một key (admin)
  const toggleReveal = (id) => setRevealed((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const columns = useMemo(() => [
    ...(isAdmin ? [{ key: 'chu_so_huu', header: 'Chủ key', width: pixel(130), renderCell: (k) => <span className="block truncate" title={k.chu_so_huu}>{k.chu_so_huu}</span> }] : []),
    { key: 'ten', header: 'Tên', width: proportional(1, { minWidth: 140 }), renderCell: (k) => <span className="block truncate" title={k.ten}>{k.ten}</span> },
    {
      key: 'khoa', header: 'Khóa', width: pixel(isAdmin ? 520 : 170),
      renderCell: (k) => {
        if (!isAdmin) return <span className="whitespace-nowrap font-mono">{k.tien_to}…</span>;
        if (!k.khoa) return <span className="whitespace-nowrap"><span className="font-mono">{k.tien_to}…</span> <Text color="secondary" display="inline">(không xem lại được: key tạo trước khi có tính năng này)</Text></span>;
        const shown = revealed.has(k.id);
        return (
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="font-mono">{shown ? k.khoa : `${k.tien_to}…`}</span>
            <Button label={shown ? 'Ẩn khóa' : 'Hiện khóa'} size="sm" variant="ghost" isIconOnly icon={<Icon icon={shown ? EyeOff : Eye} />} onClick={() => toggleReveal(k.id)} />
            <Button label="Sao chép khóa" size="sm" variant="ghost" isIconOnly icon={<Icon icon={Copy} />} onClick={() => copy(k.khoa, 'Đã sao chép API key')} />
          </span>
        );
      },
    },
    { key: 'tao_luc', header: 'Tạo lúc', width: pixel(190), renderCell: (k) => <span className="whitespace-nowrap tabular-nums">{k.tao_luc}</span> },
    { key: 'dung_lan_cuoi', header: 'Dùng lần cuối', width: pixel(190), renderCell: (k) => <span className="whitespace-nowrap tabular-nums">{k.dung_lan_cuoi ?? 'Chưa dùng'}</span> },
    {
      key: 'thao_tac', header: '', width: pixel(70),
      // Mỗi người chỉ xóa được key của chính mình
      renderCell: (k) => (isAdmin && k.chu_so_huu !== user.ten_dang_nhap ? null : <RowMenu items={[{ label: 'Xóa key', icon: 'trash', danger: true, onClick: () => remove(k) }]} />),
    },
  ], [remove, isAdmin, revealed, user.ten_dang_nhap]); // eslint-disable-line react-hooks/exhaustive-deps

  const curl = `curl -X POST ${endpoint} \\\n  -H "Authorization: Bearer <API key>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"loai":"vao"}'`;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Heading level={2}>Kết nối từ bên ngoài (API)</Heading>
        <Text color="secondary">Tạo API key rồi dùng nó để điện thoại, máy chấm công hay script tự gửi giờ vào/ra lên web này. Mỗi key gắn với tài khoản của bạn. {isAdmin ? 'Là quản trị viên, bạn xem lại được khóa đầy đủ của mọi tài khoản ở bảng bên dưới.' : 'Khóa đầy đủ chỉ hiện một lần lúc tạo, mất thì hãy tạo key mới.'}</Text>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 max-w-sm flex-1"><TextInput label="Tên key" placeholder="Ví dụ: Điện thoại, Cổng công ty" value={name} onChange={setName} htmlName="ten_api_key" onEnter={create} /></div>
        <Button label="Tạo API key" variant="primary" onClick={create} />
      </div>

      {created && (
        <Banner
          status="success"
          collapsible={false}
          title="Đã tạo API key. Hãy sao chép ngay, khóa này chỉ hiện một lần."
          endContent={<Button label="Đóng" variant="ghost" onClick={() => setCreated(null)} />}
        >
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code className="break-all rounded-[8px] bg-(--color-background-muted) px-2 py-1 font-mono">{created.khoa}</code>
            <Button label="Sao chép khóa" size="sm" icon={<Icon icon={Copy} />} onClick={() => copy(created.khoa, 'Đã sao chép API key')} />
          </div>
        </Banner>
      )}

      <ErrorBox message={error} onRetry={load} />
      {loading && keys.length === 0 && <Loading />}
      <DataTable minWidth={isAdmin ? 1250 : 760} data={keys} columns={columns} idKey="id" density="compact" isLoading={loading} emptyState={loading ? false : <EmptyState title="Chưa có API key nào." isCompact />} />

      <div className="flex flex-col gap-2 rounded-[8px] border border-(--color-border) bg-(--color-background-muted) p-4">
        <Text weight="semibold">Cách gọi</Text>
        <Text color="secondary">Gửi <b>POST</b> tới địa chỉ dưới đây kèm header <code className="font-mono">Authorization: Bearer &lt;API key&gt;</code>. Thời gian có múi giờ thì được đổi sang giờ Việt Nam, không có múi giờ thì tính là giờ Việt Nam; bỏ trống thì lấy giờ lúc nhận.</Text>
        <div className="flex flex-wrap items-center gap-2">
          <code className="break-all font-mono">{endpoint}</code>
          <Button label="Sao chép địa chỉ" size="sm" icon={<Icon icon={Copy} />} onClick={() => copy(endpoint, 'Đã sao chép địa chỉ')} />
        </div>
        <ul className="list-disc pl-5">
          <li><Text color="secondary">Body JSON (tùy chọn): <code className="font-mono">loai</code> = <code className="font-mono">vao</code> hoặc <code className="font-mono">ra</code> (bỏ trống thì tự đảo so với lượt trước), <code className="font-mono">thoi_gian</code> theo ISO 8601 (ví dụ <code className="font-mono">2026-12-09T08:30:00+07:00</code>, kiểu "ISO 8601" của Phím tắt iPhone dùng được luôn), <code className="font-mono">ghi_chu</code>.</Text></li>
          <li><Text color="secondary">Gọn hơn, không cần body: <code className="font-mono">POST {endpoint}/vao</code>, <code className="font-mono">/ra</code> hoặc <code className="font-mono">/toggle</code>.</Text></li>
          <li><Text color="secondary">Xem trạng thái: <code className="font-mono">GET {endpoint}/status</code>.</Text></li>
        </ul>
        <pre className="overflow-x-auto rounded-[8px] border border-(--color-border) bg-(--color-background-surface) p-3 font-mono text-sm">{curl}</pre>
        <div><Button label="Sao chép lệnh mẫu" size="sm" icon={<Icon icon={Copy} />} onClick={() => copy(curl, 'Đã sao chép lệnh mẫu')} /></div>
      </div>
    </div>
  );
}

export default function Attendance() {
  const toast = useToast();
  const dialog = useDialog();
  const [limit, changeLimit] = usePageSize();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState(null);
  const [summary, setSummary] = useState([]);
  const [records, setRecords] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState(() => new Set()); // id các lượt đang tick để xóa nhiều

  // Tải trạng thái, tổng hợp theo ngày và danh sách lượt
  const load = useCallback(() => {
    setLoading(true);
    Promise.all([getAttendanceStatus(), getAttendanceSummary(), listAttendance({ page, limit })])
      .then(([st, sum, list]) => { setStatus(st); setSummary(sum.items); setRecords(list); setError(''); })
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

  const summaryColumns = useMemo(() => [
    { key: 'ngay', header: 'Ngày', width: proportional(1, { minWidth: 120 }), renderCell: (d) => <span className="whitespace-nowrap tabular-nums">{dayOf(d.ngay)}</span> },
    { key: 'vao_dau', header: 'Vào đầu tiên', width: pixel(150), renderCell: (d) => <span className="tabular-nums">{timeOf(d.vao_dau)}</span> },
    { key: 'ra_cuoi', header: 'Ra cuối cùng', width: pixel(150), renderCell: (d) => <span className="tabular-nums">{d.dang_o_cong_ty ? 'Đang ở công ty' : timeOf(d.ra_cuoi)}</span> },
    { key: 'tong_phut', header: 'Tổng thời gian', width: pixel(180), renderCell: (d) => <span className="whitespace-nowrap tabular-nums">{formatMinutes(d.tong_phut)}</span> },
    { key: 'so_lan_vao', header: 'Số lần vào', align: 'center', width: pixel(120), renderCell: (d) => <span className="tabular-nums">{d.so_lan_vao}</span> },
  ], []);

  const recordColumns = useMemo(() => [
    { key: 'thoi_gian', header: 'Thời gian', width: pixel(200), renderCell: (r) => <span className="whitespace-nowrap tabular-nums">{String(r.thoi_gian).slice(0, 19)}</span> },
    { key: 'loai', header: 'Loại', width: pixel(140), renderCell: (r) => <Badge variant={r.loai === 'vao' ? 'success' : 'neutral'} label={r.loai === 'vao' ? 'Vào' : 'Ra'} /> },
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
        <Heading level={2}>Tổng hợp theo ngày (31 ngày gần nhất)</Heading>
        <DataTable minWidth={720} data={summary} columns={summaryColumns} idKey="ngay" density="compact" isLoading={loading} emptyState={loading ? false : <EmptyState title="Chưa có dữ liệu chấm công." isCompact />} />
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

      <ApiKeysPanel />
    </div>
  );
}
