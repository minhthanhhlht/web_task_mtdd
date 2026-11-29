// Màn hình ép đổi mật khẩu lần đầu: thay cho toàn bộ ứng dụng (không có menu).
import { useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { Text } from '@astryxdesign/core/Text';
import { Circle, CircleCheck, KeyRound } from 'lucide-react';
import { changePassword } from '../api.js';
import { useAuth } from '../components/AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import PasswordField from '../components/PasswordField.jsx';
import UserChip from '../components/UserChip.jsx';

export default function ForceChangePassword() {
  const { user, reload, logout } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Kiểm tra rồi đổi mật khẩu; thành công thì nạp lại để vào ứng dụng
  const submit = async (event) => {
    event.preventDefault();
    const found = {};
    if (!oldPassword) found.old = 'Vui lòng nhập mật khẩu hiện tại';
    if (newPassword.length < 8) found.new = 'Mật khẩu mới tối thiểu 8 ký tự';
    else if (newPassword === oldPassword) found.new = 'Mật khẩu mới phải khác mật khẩu hiện tại';
    if (confirm !== newPassword) found.confirm = 'Mật khẩu nhập lại không khớp';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await changePassword({ mat_khau_cu: oldPassword, mat_khau_moi: newPassword });
      await reload();
    } catch (error) {
      setErrors({ form: error.message });
    } finally {
      setSaving(false);
    }
  };

  // Điều kiện mật khẩu mới, đạt điều kiện nào thì dấu tick xanh lên ngay khi gõ
  const rules = [
    { ok: newPassword.length >= 8, text: 'Tối thiểu 8 ký tự' },
    { ok: newPassword.length > 0 && newPassword !== oldPassword, text: 'Khác mật khẩu hiện tại' },
    { ok: confirm.length > 0 && confirm === newPassword, text: 'Nhập lại khớp với mật khẩu mới' },
  ];

  const status = (key) => (errors[key] ? { type: 'error', message: errors[key] } : undefined);

  return (
    <AuthLayout
      title="Bạn cần đổi mật khẩu"
      icon={KeyRound}
      subtitle="Tài khoản này đang dùng mật khẩu mặc định/do quản trị viên đặt. Hãy đặt mật khẩu mới để tiếp tục."
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="flex items-center gap-2"><Text color="secondary">Tài khoản:</Text><UserChip name={user?.ten_dang_nhap ?? ''} /></div>
        <input type="text" name="username" autoComplete="username" value={user?.ten_dang_nhap ?? ''} readOnly hidden />
        <PasswordField label="Mật khẩu hiện tại" htmlName="mat_khau_old" autoComplete="current-password" size="lg" value={oldPassword} onChange={(v) => { setOldPassword(v); setErrors({}); }} status={status('old')} />
        <PasswordField label="Mật khẩu mới" htmlName="mat_khau_new" autoComplete="new-password" size="lg" value={newPassword} onChange={(v) => { setNewPassword(v); setErrors({}); }} status={status('new')} />
        <PasswordField label="Nhập lại mật khẩu mới" htmlName="mat_khau_confirm" autoComplete="new-password" size="lg" value={confirm} onChange={(v) => { setConfirm(v); setErrors({}); }} status={status('confirm')} />
        <ul className="flex flex-col gap-1.5">
          {rules.map((rule) => (
            <li key={rule.text} className="flex items-center gap-2">
              <span className={rule.ok ? 'text-(--color-text-success)' : 'text-(--color-text-secondary)'}><Icon icon={rule.ok ? CircleCheck : Circle} size="sm" /></span>
              <Text color={rule.ok ? 'primary' : 'secondary'}>{rule.text}</Text>
            </li>
          ))}
        </ul>
        {errors.form && <Banner status="error" title={errors.form} />}
        <div className="flex gap-2">
          <Button type="submit" variant="primary" size="lg" label={saving ? 'Đang lưu...' : 'Đổi mật khẩu'} isDisabled={saving} />
          <Button size="lg" label="Đăng xuất" onClick={logout} />
        </div>
      </form>
    </AuthLayout>
  );
}
