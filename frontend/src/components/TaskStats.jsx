// Ba thẻ số liệu đầu trang "Đang xử lý": đang xử lý, cần cập nhật tiến độ, đã hoàn thành.
import { useEffect, useState } from 'react';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { CircleCheck, Clock, ListTodo } from 'lucide-react';
import { listTasks } from '../api.js';

// Màu theo tông: ô icon nền nhạt cùng màu, viền thẻ chỉ đậm lên khi cần chú ý (token Astryx, không màu thô)
const TONES = {
  info: { tile: 'bg-[color-mix(in_srgb,var(--color-info)_14%,transparent)] text-(--color-info)', num: '' },
  success: { tile: 'bg-[color-mix(in_srgb,var(--color-success)_14%,transparent)] text-(--color-success)', num: '' },
  error: { tile: 'bg-[color-mix(in_srgb,var(--color-error)_16%,transparent)] text-(--color-error)', num: 'text-(--color-text-error)' },
};

// Một thẻ gọn: ô icon màu + con số lớn + nhãn; số cần chú ý (alert) đổi sang đỏ và viền thẻ nổi lên
function StatCard({ icon, label, value, tone, alert }) {
  const t = TONES[alert ? 'error' : tone];
  return (
    <div className={`flex items-center gap-3 rounded-xl border bg-(--color-background-surface) px-3 py-2.5 ${alert ? 'border-[color-mix(in_srgb,var(--color-error)_45%,transparent)]' : 'border-(--color-border)'}`}>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${t.tile}`}><Icon icon={icon} size="lg" /></span>
      <div className="min-w-0">
        <div className={`text-2xl font-semibold leading-none tabular-nums ${t.num}`}>{value ?? '—'}</div>
        <Text type="supporting" color="secondary" display="block">{label}</Text>
      </div>
    </div>
  );
}

export default function TaskStats({ reportTotal }) {
  const [counts, setCounts] = useState({ active: null, done: null });

  // Đếm task đang xử lý và đã hoàn thành (không lọc), tải lại khi dữ liệu tiến độ đổi
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      Promise.all([listTasks({ page: 1, limit: 1 }), listTasks({ page: 1, limit: 1, archived: true })])
        .then(([active, done]) => { if (!cancelled) setCounts({ active: active.total, done: done.total }); })
        .catch(() => { if (!cancelled) setCounts({ active: null, done: null }); });
    };
    load();
    window.addEventListener('report-changed', load);
    return () => { cancelled = true; window.removeEventListener('report-changed', load); };
  }, []);

  return (
    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3 lg:mx-auto lg:max-w-3xl">
      <StatCard icon={ListTodo} label="Đang xử lý" value={counts.active} tone="info" />
      <StatCard icon={Clock} label="Cần cập nhật tiến độ" value={reportTotal} tone="success" alert={reportTotal > 0} />
      <StatCard icon={CircleCheck} label="Đã hoàn thành" value={counts.done} tone="success" />
    </div>
  );
}
