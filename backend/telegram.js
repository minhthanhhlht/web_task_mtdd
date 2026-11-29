// Thông báo Telegram: liên kết tài khoản với bot (nhắn /start <mã>), gửi nhắc cập nhật tiến độ, nhắc deadline và báo khi được giao task.
// Chỉ bật khi có biến môi trường TELEGRAM_BOT_TOKEN; không có token thì mọi hàm gửi là no-op và giao diện báo "chưa cấu hình".
import crypto from 'node:crypto';
import { db } from './db.js';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const API = `https://api.telegram.org/bot${TOKEN}`;
const LINK_TTL_MS = 10 * 60 * 1000; // mã liên kết sống 10 phút
const REMINDER_MINUTES = 16 * 60 + 30; // nhắc cập nhật tiến độ lúc 16:30 (giờ chốt của ứng dụng), thứ Hai đến thứ Sáu
const DEADLINE_MINUTES = 8 * 60 + 30; // nhắc deadline lúc 08:30

let botUsername = '';
const linkCodes = new Map(); // mã -> { userId, expires }

export const isConfigured = () => Boolean(TOKEN);

// Gọi một phương thức của Telegram Bot API; lỗi trả về null (không làm hỏng luồng chính, không ghi token ra log)
async function call(method, payload, timeoutMs = 15000) {
  if (!TOKEN) return null;
  try {
    const response = await fetch(`${API}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload ?? {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return await response.json();
  } catch (error) {
    console.error('Telegram loi:', method, error.name);
    return null;
  }
}

// Thoát ký tự đặc biệt để chèn tên task vào tin nhắn HTML
const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Gửi tin nhắn tới một chat; trả true nếu Telegram nhận
export async function sendMessage(chatId, html) {
  const result = await call('sendMessage', { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true });
  return Boolean(result?.ok);
}

// Trạng thái liên kết của một tài khoản
export function getLinkStatus(userId) {
  const row = db.prepare('SELECT telegram_chat_id, telegram_bao_task_moi FROM users WHERE id = ?').get(userId);
  return { configured: isConfigured(), bot_username: botUsername, linked: Boolean(row?.telegram_chat_id), bao_task_moi: Boolean(row?.telegram_bao_task_moi) };
}

// Tạo mã liên kết cho tài khoản (mỗi tài khoản chỉ giữ một mã đang chờ)
export function createLinkCode(userId) {
  for (const [code, info] of linkCodes) if (info.userId === userId || info.expires < Date.now()) linkCodes.delete(code);
  const code = crypto.randomBytes(5).toString('hex').toUpperCase();
  linkCodes.set(code, { userId, expires: Date.now() + LINK_TTL_MS });
  return { code, bot_username: botUsername, link: botUsername ? `https://t.me/${botUsername}?start=${code}` : '' };
}

// Bật/tắt việc báo Telegram cho chính mình mỗi khi tạo task
export function setNotifyOnCreate(userId, enabled) {
  db.prepare('UPDATE users SET telegram_bao_task_moi = ? WHERE id = ?').run(enabled ? 1 : 0, userId);
}

// Danh sách chat nhận một sự kiện: PIC của task và mọi admin đã liên kết, trừ chính người thao tác
function eventChats(ownerId, actorId) {
  const rows = db.prepare("SELECT id, telegram_chat_id FROM users WHERE telegram_chat_id IS NOT NULL AND (vai_tro = 'admin' OR id = ?)").all(ownerId ?? -1);
  return [...new Set(rows.filter((r) => r.id !== actorId).map((r) => r.telegram_chat_id))];
}

// Gửi một tin tới nhiều chat, lỗi từng chat không chặn các chat khác
async function sendAll(chats, html) {
  await Promise.all(chats.map((chat) => sendMessage(chat, html)));
}

// Task mới: báo xác nhận cho người tạo (nếu họ bật tùy chọn) và báo cho các admin khác
export async function notifyCreated(actor, task) {
  const deadline = task.deadline ? `
Deadline: ${esc(task.deadline)}` : '';
  const detail = `<b>${esc(task.ma_task)}</b>
${esc(task.ten)}${deadline}`;
  const self = db.prepare('SELECT telegram_chat_id, telegram_bao_task_moi FROM users WHERE id = ?').get(actor.id);
  if (self?.telegram_chat_id && self.telegram_bao_task_moi) await sendMessage(self.telegram_chat_id, `Đã tạo task ${detail}`);
  await sendAll(eventChats(null, actor.id), `<b>${esc(actor.ten_dang_nhap)}</b> vừa tạo task ${detail}`);
}

// Đổi trạng thái task: báo PIC và admin (trừ người thao tác)
export async function notifyStatusChanged(actor, taskId, oldStatus, newStatus) {
  const task = db.prepare('SELECT ma_task, ten, nguoi_tao_id FROM tasks WHERE id = ?').get(taskId);
  if (!task || oldStatus === newStatus) return;
  await sendAll(eventChats(task.nguoi_tao_id, actor.id), `<b>${esc(actor.ten_dang_nhap)}</b> đổi trạng thái task <b>${esc(task.ma_task)}</b>
${esc(task.ten)}
${esc(oldStatus)} → <b>${esc(newStatus)}</b>`);
}

// Vấn đề QnA mới: báo PIC và admin (trừ người thao tác)
export async function notifyIssueAdded(actor, taskId, issue) {
  if (issue?.loai !== 'QnA') return;
  const task = db.prepare('SELECT ma_task, ten, nguoi_tao_id FROM tasks WHERE id = ?').get(taskId);
  if (!task) return;
  const reason = String(issue.ly_do ?? '');
  await sendAll(eventChats(task.nguoi_tao_id, actor.id), `<b>${esc(actor.ten_dang_nhap)}</b> thêm vấn đề QnA vào task <b>${esc(task.ma_task)}</b>
${esc(task.ten)}
${esc(reason.length > 200 ? `${reason.slice(0, 200)}…` : reason)}`);
}

// Hủy liên kết
export function unlink(userId) {
  db.prepare('UPDATE users SET telegram_chat_id = NULL WHERE id = ?').run(userId);
}

// Gửi tin thử cho chính tài khoản; trả true/false
export async function sendTest(userId) {
  const row = db.prepare('SELECT ten_dang_nhap, telegram_chat_id FROM users WHERE id = ?').get(userId);
  if (!row?.telegram_chat_id) return false;
  return sendMessage(row.telegram_chat_id, `Kết nối Telegram với tài khoản <b>${esc(row.ten_dang_nhap)}</b> hoạt động bình thường.`);
}

// Báo cho PIC mới khi task được chuyển cho họ
export async function notifyAssigned(taskId, newOwnerId) {
  const target = db.prepare('SELECT telegram_chat_id FROM users WHERE id = ?').get(newOwnerId);
  const task = db.prepare('SELECT ma_task, ten, deadline FROM tasks WHERE id = ?').get(taskId);
  if (!target?.telegram_chat_id || !task) return;
  const deadline = task.deadline ? `\nDeadline: ${esc(task.deadline)}` : '';
  await sendMessage(target.telegram_chat_id, `Bạn được giao task <b>${esc(task.ma_task)}</b>\n${esc(task.ten)}${deadline}`);
}

// ===== Nhận tin từ người dùng (long polling) =====

// Xử lý một tin nhắn gửi tới bot: chỉ hiểu /start <mã> để liên kết
async function handleMessage(message) {
  const chat = message?.chat;
  if (!chat || chat.type !== 'private' || typeof message.text !== 'string') return;
  const match = /^\/start(?:@\w+)?(?:\s+(\w+))?/i.exec(message.text.trim());
  if (!match) return;
  const code = match[1]?.toUpperCase();
  const info = code ? linkCodes.get(code) : null;
  if (!info || info.expires < Date.now()) {
    await sendMessage(chat.id, 'Hãy mở web quản lý task, vào <b>Tài khoản</b> → <b>Thông báo Telegram</b> → bấm <b>Liên kết</b>, rồi bấm vào liên kết hiện ra (hoặc gửi cho tôi <code>/start MÃ</code>). Mã chỉ có hiệu lực 10 phút.');
    return;
  }
  linkCodes.delete(code);
  // Một chat chỉ gắn với một tài khoản
  db.prepare('UPDATE users SET telegram_chat_id = NULL WHERE telegram_chat_id = ?').run(String(chat.id));
  db.prepare('UPDATE users SET telegram_chat_id = ? WHERE id = ?').run(String(chat.id), info.userId);
  const row = db.prepare('SELECT ten_dang_nhap FROM users WHERE id = ?').get(info.userId);
  await sendMessage(chat.id, `Đã liên kết với tài khoản <b>${esc(row?.ten_dang_nhap)}</b>. Bạn sẽ nhận nhắc cập nhật tiến độ lúc 16:30, nhắc deadline lúc 08:30 và báo khi được giao task.`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Vòng lặp getUpdates; lỗi (kể cả 409 khi hai bản server chạy chồng lúc deploy) thì chờ rồi thử lại
async function pollLoop() {
  let offset = 0;
  for (;;) {
    const result = await call('getUpdates', { offset, timeout: 25, allowed_updates: ['message'] }, 35000);
    if (!result?.ok) { await sleep(15000); continue; }
    for (const update of result.result) {
      offset = update.update_id + 1;
      try { await handleMessage(update.message); } catch (error) { console.error('Telegram loi xu ly:', error.name); }
    }
  }
}

// ===== Nhắc theo giờ =====

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const NOT_DONE = 'trang_thai NOT IN (SELECT ten FROM task_statuses WHERE la_hoan_thanh = 1)';

// Đánh dấu đã gửi (trả true nếu đây là lần đầu trong khóa này, tránh gửi lặp khi khởi động lại)
function markSent(key) {
  return db.prepare('INSERT OR IGNORE INTO thong_bao_da_gui (khoa) VALUES (?)').run(key).changes > 0;
}

// Ghép danh sách task thành các dòng, tối đa 15 dòng
function listLines(tasks) {
  const lines = tasks.slice(0, 15).map((t) => `• <b>${esc(t.ma_task)}</b> ${esc(t.ten.length > 60 ? `${t.ten.slice(0, 60)}…` : t.ten)}`);
  if (tasks.length > 15) lines.push(`… và ${tasks.length - 15} task nữa`);
  return lines.join('\n');
}

// Mỗi phút kiểm tra giờ và gửi nhắc cho các tài khoản đã liên kết
async function tick() {
  const now = new Date();
  const today = localDate(now);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const weekday = now.getDay() >= 1 && now.getDay() <= 5;
  const users = db.prepare('SELECT id, telegram_chat_id FROM users WHERE telegram_chat_id IS NOT NULL').all();
  for (const user of users) {
    // Nhắc cập nhật tiến độ: từ 16:30 tới 18:00 các ngày làm việc, task chưa có bản cập nhật hôm nay
    if (weekday && minutes >= REMINDER_MINUTES && minutes < 18 * 60 && markSent(`tien_do:${today}:${user.id}`)) {
      const tasks = db.prepare(`SELECT ma_task, ten FROM tasks t WHERE xoa_luc IS NULL AND nguoi_tao_id = ? AND ${NOT_DONE}
        AND NOT EXISTS (SELECT 1 FROM progress_log p WHERE p.task_id = t.id AND p.ngay = ?) ORDER BY id DESC`).all(user.id, today);
      if (tasks.length > 0) await sendMessage(user.telegram_chat_id, `<b>Nhắc cập nhật tiến độ</b> (${tasks.length} task chưa cập nhật hôm nay)\n${listLines(tasks)}`);
    }
    // Nhắc deadline: từ 08:30 tới 12:00 các ngày làm việc, task hết hạn hôm nay hoặc đã quá hạn
    if (weekday && minutes >= DEADLINE_MINUTES && minutes < 12 * 60 && markSent(`deadline:${today}:${user.id}`)) {
      const tasks = db.prepare(`SELECT ma_task, ten, deadline FROM tasks WHERE xoa_luc IS NULL AND nguoi_tao_id = ? AND ${NOT_DONE}
        AND deadline IS NOT NULL AND substr(deadline, 1, 10) <= ? ORDER BY deadline`).all(user.id, today);
      if (tasks.length > 0) {
        const lines = listLines(tasks.map((t) => ({ ...t, ten: `${t.ten} (${t.deadline})` })));
        await sendMessage(user.telegram_chat_id, `<b>Task hết hạn hôm nay hoặc đã quá hạn</b> (${tasks.length})\n${lines}`);
      }
    }
  }
  // Dọn nhật ký gửi cũ hơn 30 ngày
  db.prepare("DELETE FROM thong_bao_da_gui WHERE gui_luc < datetime('now', 'localtime', '-30 days')").run();
}

// Khởi động: lấy tên bot, bắt đầu nhận tin và hẹn giờ nhắc
export async function startTelegram() {
  if (!TOKEN) { console.log('Telegram: chua cau hinh TELEGRAM_BOT_TOKEN, bo qua'); return; }
  const me = await call('getMe');
  botUsername = me?.result?.username ?? '';
  console.log('Telegram: da bat', botUsername ? `(@${botUsername})` : '');
  pollLoop();
  setInterval(() => { tick().catch((error) => console.error('Telegram loi tick:', error.name)); }, 60 * 1000);
}
