// Khung chung cho màn hình ngoài ứng dụng (đăng nhập, đổi mật khẩu bắt buộc): bên trái là panel thương hiệu (chỉ hiện từ màn lớn),
// bên phải là form. Màu chỉ dùng token Astryx nên sáng/tối đều đúng.
import { Heading } from '@astryxdesign/core/Heading';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { BarChart3, ListChecks, ShieldCheck } from 'lucide-react';
import whiteLogo from '../assets/mtdd-wordmark-mono-white.svg';
import Logo from './Logo.jsx';

// Ba điểm nổi bật hiện ở panel thương hiệu
const FEATURES = [
  { icon: BarChart3, text: 'Theo dõi tiến độ từng task mỗi ngày' },
  { icon: ListChecks, text: 'Checklist chuẩn cho mọi task' },
  { icon: ShieldCheck, text: 'Phân quyền rõ ràng cho quản trị viên và thành viên' },
];

export default function AuthLayout({ title, subtitle, icon, children }) {
  return (
    <div className="grid min-h-screen bg-(--color-background-body) lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Panel thương hiệu (ẩn trên màn nhỏ) */}
      <aside className="relative hidden overflow-hidden bg-(--color-accent) text-(--color-on-accent) lg:flex lg:flex-col lg:p-12">
        <span aria-hidden className="absolute -right-32 -top-32 size-96 rounded-full bg-[color-mix(in_srgb,var(--color-on-accent)_10%,transparent)]" />
        <span aria-hidden className="absolute -bottom-40 -left-24 size-[28rem] rounded-full bg-[color-mix(in_srgb,var(--color-on-accent)_8%,transparent)]" />
        <img src={whiteLogo} alt="MTDD" className="relative -ml-6 h-24 w-auto self-start" />
        <div className="relative my-auto flex flex-col gap-6">
          <h2 className="text-4xl font-semibold leading-tight text-(--color-on-accent)">Quản lý task gọn gàng cho cá nhân</h2>
          <ul className="flex flex-col gap-4">
            {FEATURES.map(({ icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-on-accent)_16%,transparent)]"><Icon icon={icon} /></span>
                <span className="text-base text-(--color-on-accent)">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center bg-(--color-background-surface) p-6">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <div className="lg:hidden"><Logo height={44} /></div>
          <div className="flex flex-col gap-2">
            {icon && <span className="flex size-12 items-center justify-center rounded-[14px] bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] text-(--color-accent)"><Icon icon={icon} size="lg" /></span>}
            <Heading level={1}>{title}</Heading>
            {subtitle && <Text color="secondary">{subtitle}</Text>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
