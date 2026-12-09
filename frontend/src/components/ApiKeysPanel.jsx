// Khối "Kết nối từ bên ngoài (API)": tạo/xóa API key cá nhân (admin xem lại được khóa của mọi tài khoản) và hướng dẫn gọi API ghi giờ vào/ra. Hiện ở trang Cài đặt.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { pixel, proportional } from '@astryxdesign/core/Table';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Copy, Eye, EyeOff } from 'lucide-react';
import { createApiKey, deleteApiKey, listAllApiKeys, listApiKeys } from '../api.js';
import usePageSize from '../usePageSize.js';
import { useAuth } from './AuthContext.jsx';
import DataTable from './DataTable.jsx';
import { useDialog } from './DialogContext.jsx';
import Pagination from './Pagination.jsx';
import RowMenu from './RowMenu.jsx';
import { ErrorBox, Loading } from './StateMessage.jsx';
import { useToast } from './Toast.jsx';

export default function ApiKeysPanel() {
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
  const [limit, changeLimit] = usePageSize();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(''); // từ khóa tìm theo tên key, tiền tố khóa, chủ key
  const endpoint = `${window.location.origin}/api/external/attendance`;

  const load = useCallback(() => {
    setLoading(true);
    (isAdmin ? listAllApiKeys : listApiKeys)().then((data) => { setKeys(data.items); setError(''); }).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [isAdmin]);
  useEffect(() => { load(); }, [load]);

  // API trả hết danh sách nên phân trang ở trình duyệt; xóa bớt làm hết trang cuối thì lùi về trang cuối còn dữ liệu
  const keyword = search.trim().toLowerCase();
  const filtered = useMemo(
    () => (keyword ? keys.filter((k) => [k.ten, k.tien_to, k.chu_so_huu].some((value) => String(value ?? '').toLowerCase().includes(keyword))) : keys),
    [keys, keyword],
  );
  const lastPage = Math.max(1, Math.ceil(filtered.length / limit));
  useEffect(() => { if (page > lastPage) setPage(lastPage); }, [page, lastPage]);
  const pageKeys = filtered.slice((page - 1) * limit, page * limit);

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

      <div className="min-w-48 sm:max-w-sm">
        <TextInput label="Tìm key" isLabelHidden placeholder={isAdmin ? 'Tìm theo tên key, tiền tố khóa, chủ key' : 'Tìm theo tên key, tiền tố khóa'} startIcon="search" hasClear value={search} onChange={(value) => { setSearch(value); setPage(1); }} htmlName="tim_api_key" />
      </div>
      <ErrorBox message={error} onRetry={load} />
      {loading && keys.length === 0 && <Loading />}
      <DataTable minWidth={isAdmin ? 1250 : 760} data={pageKeys} columns={columns} idKey="id" density="compact" isLoading={loading} emptyState={loading ? false : <EmptyState title={keyword ? 'Không tìm thấy key nào.' : 'Chưa có API key nào.'} isCompact />} />
      <Pagination total={filtered.length} page={page} limit={limit} unit="key" onChangePage={setPage} onChangeLimit={(v) => { changeLimit(v); setPage(1); }} />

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
