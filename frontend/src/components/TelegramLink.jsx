// Khối "Thông báo Telegram" ở trang Tài khoản: liên kết bot, gửi thử, hủy liên kết (mỗi người tự liên kết tài khoản của mình).
import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import { createTelegramLink, getTelegramStatus, setTelegramSettings, testTelegram, unlinkTelegram } from '../api.js';
import { useAuth } from './AuthContext.jsx';
import { useDialog } from './DialogContext.jsx';
import { ErrorBox, Loading } from './StateMessage.jsx';
import { useToast } from './Toast.jsx';

export default function TelegramLink() {
  const toast = useToast();
  const { user } = useAuth();
  const dialog = useDialog();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null); // mã liên kết đang chờ người dùng nhắn cho bot
  const [busy, setBusy] = useState(false);

  // Tải trạng thái liên kết
  const load = useCallback(() => {
    getTelegramStatus().then((data) => { setStatus(data); setError(''); }).catch((err) => setError(err.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  // Đang chờ liên kết: hỏi lại trạng thái mỗi 3 giây, xong thì báo và đóng khung mã
  useEffect(() => {
    if (!pending) return undefined;
    const timer = setInterval(() => {
      getTelegramStatus().then((data) => {
        setStatus(data);
        if (data.linked) { setPending(null); toast.success('Đã liên kết Telegram'); }
      }).catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [pending, toast]);

  // Tạo mã liên kết mới
  const startLink = async () => {
    setBusy(true);
    try { setPending(await createTelegramLink()); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };

  // Gửi tin thử
  const sendTest = async () => {
    setBusy(true);
    try { await testTelegram(); toast.success('Đã gửi tin thử, hãy kiểm tra Telegram'); } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };

  // Admin bật/tắt báo Telegram cho chính mình mỗi khi tạo task
  const toggleNotifyCreate = async (enabled) => {
    try { setStatus(await setTelegramSettings({ bao_task_moi: enabled })); } catch (err) { toast.error(err.message); }
  };

  // Hủy liên kết sau khi xác nhận
  const remove = async () => {
    const ok = await dialog.confirm({ title: 'Hủy liên kết Telegram', message: 'Bạn sẽ không nhận thông báo qua Telegram nữa. Có thể liên kết lại bất cứ lúc nào.', confirmLabel: 'Hủy liên kết', danger: true });
    if (!ok) return;
    try { await unlinkTelegram(); toast.success('Đã hủy liên kết'); setPending(null); load(); } catch (err) { toast.error(err.message); }
  };

  return (
    <Card>
      <div className="flex max-w-xl flex-col gap-3">
        <div className="flex items-center gap-2">
          <Heading level={2}>Thông báo Telegram</Heading>
          {status?.configured && <Badge variant={status.linked ? 'success' : 'neutral'} label={status.linked ? 'Đã liên kết' : 'Chưa liên kết'} />}
        </div>
        <ErrorBox message={error} onRetry={load} />
        {!status && !error && <Loading />}
        {status && !status.configured && <Text color="secondary">Máy chủ chưa cấu hình bot Telegram (cần biến môi trường TELEGRAM_BOT_TOKEN).</Text>}
        {status?.configured && (
          <>
            <Text color="secondary">Nhận qua Telegram: nhắc cập nhật tiến độ lúc 16:30 (thứ Hai đến thứ Sáu), nhắc task hết hạn hoặc quá hạn lúc 08:30, và báo khi bạn được giao task. Admin còn nhận tin khi có người tạo task mới, đổi trạng thái task hoặc thêm vấn đề QnA; PIC nhận khi người khác đổi trạng thái task hoặc thêm vấn đề QnA của mình.</Text>
            {pending && (
              <div className="flex flex-col gap-2 rounded-lg border border-(--color-border) p-3">
                <Text>Bấm vào liên kết dưới đây, rồi bấm <b>Start</b> trong Telegram (mã hết hạn sau 10 phút):</Text>
                {pending.link ? <Link href={pending.link} isExternalLink>{pending.link}</Link> : null}
                <Text color="secondary">Hoặc mở bot {pending.bot_username ? `@${pending.bot_username}` : ''} và gửi: <b>/start {pending.code}</b></Text>
              </div>
            )}
            {user.vai_tro === 'admin' && status.linked && (
              <CheckboxInput label="Báo cho tôi khi tôi tạo task" description="Gửi tin Telegram xác nhận mỗi lần bạn tạo task mới." value={status.bao_task_moi} onChange={toggleNotifyCreate} />
            )}
            <div className="flex flex-wrap gap-2">
              {!status.linked && <Button label={pending ? 'Tạo mã mới' : 'Liên kết Telegram'} variant="primary" isDisabled={busy} onClick={startLink} />}
              {status.linked && <Button label="Gửi tin thử" isDisabled={busy} onClick={sendTest} />}
              {status.linked && <Button label="Hủy liên kết" variant="destructive" onClick={remove} />}
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
