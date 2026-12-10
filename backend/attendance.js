// Chấm công vào/ra công ty: API cho giao diện (cần đăng nhập), quản lý API key cá nhân và API công khai cho hệ thống bên ngoài (dùng API key).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { DB_FILE, db } from './db.js';
import { handle } from './auth.js';

// ===== Tiện ích lỗi / đọc tham số =====

// Lỗi 400
function bad(message) {
  const error = new Error(message);
  error.invalid = true;
  return error;
}

// Lỗi có mã HTTP rõ ràng (error handler của server.js đọc error.status)
function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// Body phải là object (cho phép body rỗng của lời gọi không kèm dữ liệu)
function bodyOf(req) {
  if (req.body === undefined || req.body === null) return {};
  if (typeof req.body !== 'object' || Array.isArray(req.body)) throw bad('Dữ liệu gửi lên phải là object');
  return req.body;
}

// id trên URL phải là số nguyên dương
function parseId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw bad('id không hợp lệ');
  return id;
}

// Ngày YYYY-MM-DD có thật
function parseDay(value, name) {
  if (value === undefined || value === '') return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  const date = match ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : null;
  if (!date || date.toISOString().slice(0, 10) !== value) throw bad(`${name} phải có dạng YYYY-MM-DD`);
  return value;
}

// Thời điểm "bây giờ" theo giờ local của máy chủ, dạng 'YYYY-MM-DD HH:mm:ss'
const nowText = (modifier = '+0 seconds') => db.prepare("SELECT datetime('now','localtime', ?) AS t").get(modifier).t;

// Chuẩn hóa thời gian gửi lên về 'YYYY-MM-DD HH:mm:ss' theo giờ local của máy chủ (giờ Việt Nam); không gửi thì lấy giờ hiện tại.
// Nhận ISO 8601 (YYYY-MM-DDTHH:mm[:ss[.fff]] kèm múi giờ Z, +07:00, +0700 hoặc +07 — như định dạng ISO 8601 của Phím tắt iPhone) và dạng cách bằng khoảng trắng;
// không kèm múi giờ thì coi là giờ Việt Nam; có múi giờ thì đổi sang giờ local của máy chủ.
const pad2 = (n) => String(n).padStart(2, '0');
function normalizeTime(value) {
  if (value === undefined || value === null || value === '') return nowText();
  const message = 'thoi_gian phải theo ISO 8601, ví dụ 2026-12-09T08:30:00+07:00 hoặc 2026-12-09 08:30 (không kèm múi giờ thì tính là giờ Việt Nam)';
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:[.,]\d+)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i.exec(String(value).trim());
  if (!match) throw bad(message);
  const [, y, mo, d, h, mi, s = '00', zone] = match;
  const wall = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)));
  // Các thành phần phải là ngày giờ có thật (loại 2026-02-31, 25:00)
  if (wall.toISOString().slice(0, 19) !== `${y}-${mo}-${d}T${h}:${mi}:${s}`) throw bad(message);
  let text = `${y}-${mo}-${d} ${h}:${mi}:${s}`;
  if (zone) {
    // Có múi giờ: Z = UTC, còn lại là độ lệch so với UTC; đổi sang giờ local của máy chủ
    let offset = 0;
    if (zone.toUpperCase() !== 'Z') {
      const digits = zone.slice(1).replace(':', '');
      const offsetHours = Number(digits.slice(0, 2));
      const offsetMinutes = Number(digits.slice(2) || '0');
      if (offsetHours > 14 || offsetMinutes > 59) throw bad(message);
      offset = (zone[0] === '-' ? -1 : 1) * (offsetHours * 60 + offsetMinutes);
    }
    const instant = new Date(wall.getTime() - offset * 60000);
    text = `${instant.getFullYear()}-${pad2(instant.getMonth() + 1)}-${pad2(instant.getDate())} ${pad2(instant.getHours())}:${pad2(instant.getMinutes())}:${pad2(instant.getSeconds())}`;
  }
  if (text > nowText('+1 day')) throw bad('thoi_gian không được ở tương lai quá 1 ngày');
  return text;
}

// Đọc loại vào/ra; chấp nhận vao|ra|in|out, trả undefined nếu để trống hoặc 'toggle' (tự đảo theo bản ghi cuối)
function parseType(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const text = String(value).toLowerCase();
  if (text === 'vao' || text === 'in') return 'vao';
  if (text === 'ra' || text === 'out') return 'ra';
  if (text === 'toggle') return undefined;
  throw bad('loai phải là vao hoặc ra (hoặc bỏ trống để tự đảo)');
}

// ===== Dữ liệu chấm công =====

// Bản ghi cuối cùng của một người (theo thời gian)
function lastRecord(userId) {
  return db.prepare('SELECT id, loai, thoi_gian FROM cham_cong WHERE user_id = ? ORDER BY thoi_gian DESC, id DESC LIMIT 1').get(userId) ?? null;
}

// Trạng thái hiện tại: đang ở công ty nếu bản ghi cuối là "vào"
function statusOf(userId) {
  const last = lastRecord(userId);
  return { dang_o_cong_ty: last?.loai === 'vao', lan_cuoi: last };
}

// Thêm một lượt vào/ra; không nói rõ loại thì đảo ngược bản ghi cuối (chưa có gì → vào)
function addRecord(userId, { loai, thoi_gian, ghi_chu, nguon }) {
  const note = ghi_chu === undefined || ghi_chu === null ? '' : String(ghi_chu).trim();
  if (note.length > 500) throw bad('ghi_chu tối đa 500 ký tự');
  const time = normalizeTime(thoi_gian);
  const type = parseType(loai) ?? (lastRecord(userId)?.loai === 'vao' ? 'ra' : 'vao');
  const result = db.prepare('INSERT INTO cham_cong (user_id, loai, thoi_gian, nguon, ghi_chu) VALUES (?, ?, ?, ?, ?)').run(userId, type, time, nguon, note);
  return { id: Number(result.lastInsertRowid), loai: type, thoi_gian: time, nguon, ghi_chu: note };
}

// Số phút giữa hai thời điểm 'YYYY-MM-DD HH:mm:ss'
const minutesBetween = (from, to) => Math.max(0, Math.round((new Date(to.replace(' ', 'T')) - new Date(from.replace(' ', 'T'))) / 60000));

// Quy định công ty: mỗi ngày phải ở văn phòng đủ 8 giờ, không tính giờ nghỉ trưa 12:00-13:00 (ra ngoài bao lâu thì phải ở lại bù bấy lâu, nên chỉ cần tổng thời gian trong văn phòng đủ 8 giờ)
const REQUIRED_MINUTES = 8 * 60;
const LUNCH_START = '12:00:00';
const LUNCH_END = '13:00:00';

// Khung giờ chấm công hợp lệ: vào 07:30-08:30, ra 16:30-17:30
const CHECK_IN_WINDOW = ['07:30', '08:30'];
const CHECK_OUT_WINDOW = ['16:30', '17:30']; // chỉ dùng mốc 16:30 (chú thích "Ra sớm"); app gốc không có khung giờ ra nên không còn mốc 17:30

// Vào sớm hơn 07:30 (thứ Hai-thứ Sáu) thì tính giờ làm từ 07:30, như app Office Check-in; giờ vào thật vẫn được giữ để hiển thị và báo "Vào sớm"
const COUNT_FROM = '07:30:00';
// Cộng thêm vài phút đệm vào giờ ra dự kiến (app gốc cộng 5 phút; ở đây 3 phút)
const LEAVE_BUFFER_MINUTES = 3;
// Số phút cần ở văn phòng theo loại nghỉ: không nghỉ 8 giờ, nghỉ nửa ngày (sáng/chiều) 4 giờ, nghỉ cả ngày 0
const REQUIRED_BY_LEAVE = { ca_ngay: 0, sang: 4 * 60, chieu: 4 * 60 };
const requiredFor = (leave) => REQUIRED_BY_LEAVE[leave] ?? REQUIRED_MINUTES;
// Nghỉ buổi sáng (chỉ làm chiều): giờ làm tính từ 13:00 + 4 giờ (vào muộn hơn 13:00 thì tính từ giờ vào)
const AFTERNOON_START = '13:00:00';
function countedStart(time, leave) {
  const day = time.slice(0, 10);
  if (leave === 'sang') {
    const start = `${day} ${AFTERNOON_START}`;
    return time < start ? start : time;
  }
  const weekday = new Date(`${day}T00:00:00`).getDay();
  const start = `${day} ${COUNT_FROM}`;
  return weekday >= 1 && weekday <= 5 && time < start ? start : time;
}

// Số phút ở văn phòng của một lượt vào→ra (cùng ngày) sau khi trừ phần trùng giờ nghỉ trưa
function officeMinutes(from, to) {
  const day = from.slice(0, 10);
  const lunchStart = `${day} ${LUNCH_START}`;
  const lunchEnd = `${day} ${LUNCH_END}`;
  const overlapFrom = from > lunchStart ? from : lunchStart;
  const overlapTo = to < lunchEnd ? to : lunchEnd;
  const lunch = overlapTo > overlapFrom ? minutesBetween(overlapFrom, overlapTo) : 0;
  return Math.max(0, minutesBetween(from, to) - lunch);
}

// Cộng thêm phút vào 'YYYY-MM-DD HH:mm:ss' (giờ local), trả lại cùng định dạng
function addMinutes(text, minutes) {
  const d = new Date(text.replace(' ', 'T'));
  d.setMinutes(d.getMinutes() + minutes);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

// Thời điểm sớm nhất ra về để đủ 8 giờ khi đang ở văn phòng từ `open` (committed = số phút đã tích lũy ở các khoảng trước, đã trừ nghỉ trưa); null nếu đã đủ. Phần trùng nghỉ trưa 12:00-13:00 được cộng thêm vào thời gian phải ở.
export function leaveTimeFor8h(open, committed, required = REQUIRED_MINUTES) {
  const remaining = required - committed;
  if (remaining <= 0) return null;
  let end = addMinutes(open, remaining);
  for (let i = 0; i < 3; i += 1) {
    const next = addMinutes(open, remaining + minutesBetween(open, end) - officeMinutes(open, end));
    if (next === end) break;
    end = next;
  }
  return end;
}

// Kiểm tra giờ vào đầu / ra cuối của một ngày: vào muộn (sau 08:30) thì chú thích và cờ sai_khung (đỏ); ra sớm (trước 16:30) chỉ có chú thích. Hôm nay đang ở công ty thì chưa xét giờ ra.
function checkWindows(entry, stillIn, beforeCutoff, leave) {
  const canh_bao = [];
  let sai_khung = false;
  // Ngày nghỉ cả ngày hoặc chưa có lượt nào thì không có gì để kiểm tra
  if (leave === 'ca_ngay' || entry.luot.length === 0) return { canh_bao, sai_khung };
  // Chữ hiển thị đủ giây; so khung giờ vẫn theo giờ:phút
  const hm = (value) => value.slice(11, 16);
  const hms = (value) => value.slice(11, 19);
  if (!entry.vao_dau) canh_bao.push('Thiếu lượt vào');
  else if (!leave) {
    const t = hm(entry.vao_dau);
    // Chỉ vào muộn (sau 08:30) mới đỏ; vào sớm trước 07:30 không sao (giờ làm tính từ 07:30). Nghỉ buổi sáng thì không xét giờ vào
    if (t > CHECK_IN_WINDOW[1]) { canh_bao.push(`Vào muộn: ${hms(entry.vao_dau)}`); sai_khung = true; }
  } else if (leave === 'chieu') {
    const t = hm(entry.vao_dau);
    if (t > CHECK_IN_WINDOW[1]) { canh_bao.push(`Vào muộn: ${hms(entry.vao_dau)}`); sai_khung = true; }
  }
  if (entry.luot[entry.luot.length - 1].loai === 'ra') {
    const t = hm(entry.ra_cuoi);
    // Ra sớm (trước 16:30) chỉ là chú thích, không tô đỏ (thiếu giờ thì ô vàng cam); ra muộn sau 17:30 không sao; nghỉ nửa ngày thì không xét giờ ra
    // Hôm nay chưa tới 16:30 thì lần ra có thể chỉ là ra ngoài giữa ngày, chưa coi là về sớm
    if (!leave && t < CHECK_OUT_WINDOW[0] && !beforeCutoff) canh_bao.push(`Ra sớm: ${hms(entry.ra_cuoi)}`);
  } else if (!stillIn) canh_bao.push('Thiếu lượt ra');
  return { canh_bao, sai_khung };
}

// Tổng hợp theo ngày: lần vào đầu, lần ra cuối, tổng phút ở văn phòng (ghép từng cặp vào→ra trong ngày, trừ nghỉ trưa; lần vào chưa có ra của hôm nay tính tới hiện tại) và số phút còn thiếu so với 8 giờ
function summarize(userId, from, to) {
  const rows = db.prepare(`SELECT id, loai, thoi_gian FROM cham_cong WHERE user_id = ? AND date(thoi_gian) >= ? AND date(thoi_gian) <= ? ORDER BY thoi_gian, id`).all(userId, from, to);
  const today = nowText().slice(0, 10);
  const now = nowText();
  // Ngày nghỉ phép của người này trong khoảng đang xem
  const leaves = new Map(db.prepare('SELECT ngay, loai FROM ngay_nghi WHERE user_id = ? AND ngay >= ? AND ngay <= ?').all(userId, from, to).map((r) => [r.ngay, r.loai]));
  const days = new Map();
  for (const row of rows) {
    const day = row.thoi_gian.slice(0, 10);
    if (!days.has(day)) days.set(day, { ngay: day, vao_dau: null, ra_cuoi: null, so_lan_vao: 0, tong_phut: 0, dang_o_cong_ty: false, luot: [], open: null });
    const entry = days.get(day);
    // Quẹt liên tiếp cùng loại (vd quẹt qua nhiều cửa): chuỗi vào lấy lần vào ĐẦU, chuỗi ra lấy lần ra CUỐI
    const previous = entry.luot.length ? entry.luot[entry.luot.length - 1].loai : null;
    entry.luot.push({ loai: row.loai, thoi_gian: row.thoi_gian, lap: false });
    if (row.loai === 'vao') {
      if (previous === 'vao') continue;
      entry.so_lan_vao += 1;
      if (!entry.vao_dau) entry.vao_dau = row.thoi_gian;
      entry.open = countedStart(row.thoi_gian, leaves.get(entry.ngay));
    } else if (previous === 'ra') {
      // Lần ra tiếp theo trong chuỗi: kéo dài khoảng vào→ra tới lần ra này (nếu chuỗi bắt đầu từ một lần vào hợp lệ)
      if (entry.extendable) entry.tong_phut += officeMinutes(entry.ra_cuoi, row.thoi_gian);
      entry.ra_cuoi = row.thoi_gian;
    } else {
      entry.ra_cuoi = row.thoi_gian;
      entry.extendable = entry.open !== null;
      if (entry.open) { entry.tong_phut += officeMinutes(entry.open, row.thoi_gian); entry.open = null; }
    }
  }
  // Ngày nghỉ mà không có lượt chấm công nào vẫn phải hiện trên lịch
  for (const day of leaves.keys()) if (!days.has(day)) days.set(day, { ngay: day, vao_dau: null, ra_cuoi: null, so_lan_vao: 0, tong_phut: 0, dang_o_cong_ty: false, luot: [], open: null });
  return [...days.values()].map((entry) => {
    const leaveType = leaves.get(entry.ngay) ?? null;
    const required = requiredFor(leaveType);
    const stillIn = entry.open !== null && entry.ngay === today;
    // Ngày đã qua có vào mà quên quẹt ra: như app gốc (AUTO_DEFAULT) tự coi là ra đúng giờ vừa đủ 8 giờ (không có đệm); đã đủ giờ từ trước thì coi là ra ngay lúc vào
    const autoOut = entry.open !== null && entry.ngay < today;
    const autoTime = autoOut ? (leaveTimeFor8h(entry.open, entry.tong_phut, required) ?? entry.open) : null;
    const total = entry.tong_phut + (stillIn ? officeMinutes(entry.open, now) : autoOut ? officeMinutes(entry.open, autoTime) : 0);
    const { open, extendable, ...rest } = entry;
    // Đánh dấu lượt không tính: trong chuỗi vào chỉ lần đầu tính, trong chuỗi ra chỉ lần cuối tính
    entry.luot.forEach((record, index) => {
      const before = entry.luot[index - 1];
      const after = entry.luot[index + 1];
      record.lap = record.loai === 'vao' ? before?.loai === 'vao' : after?.loai === 'ra';
    });
    // Hôm nay mà chưa tới 16:30: chưa đủ 8 giờ cũng chưa đỏ (còn thời gian để bù)
    const beforeCutoff = entry.ngay === today && now.slice(11, 16) < CHECK_OUT_WINDOW[0];
    const { canh_bao, sai_khung } = checkWindows(entry, stillIn || autoOut, beforeCutoff, leaveType);
    if (autoOut && leaveType !== 'ca_ngay') canh_bao.push(`Quên quẹt ra, tự tính ra: ${autoTime.slice(11, 19)}`);
    // Hôm nay: giờ sớm nhất ra về để vừa đủ 8 giờ (cộng vài phút đệm), tính từ giờ vào thật của bạn, không có mốc sàn 16:30.
    // Đang ra ngoài giữa ngày mà chưa đủ giờ thì tính như thể vào lại ngay bây giờ, nên giờ dự kiến lùi dần theo thời gian ở ngoài (như app gốc)
    let leave = {};
    const awayToday = !stillIn && entry.ngay === today && entry.luot.length > 0 && entry.luot[entry.luot.length - 1].loai === 'ra' && total < required;
    if ((stillIn || awayToday) && leaveType !== 'ca_ngay') {
      const reached = stillIn ? leaveTimeFor8h(entry.open, entry.tong_phut, required) : leaveTimeFor8h(now, total, required);
      // Đã đủ 8 giờ rồi thì có thể ra ngay (mốc là bây giờ)
      const earliest = reached ? addMinutes(reached, LEAVE_BUFFER_MINUTES) : now;
      // App gốc không có khung giờ ra: không giới hạn muộn nhất, đủ giờ là ra được
      leave = { ra_som_nhat: earliest, co_the_ra_ngay: stillIn && earliest <= now };
    }
    return { ...rest, ...leave, tong_phut: total, thieu_phut: Math.max(0, required - total), du_phut: Math.max(0, total - required), du_gio: total >= required, nghi: leaveType, yeu_cau_phut: required, canh_bao, sai_khung, chua_den_han: beforeCutoff && total < required, ra_tu_dong: autoTime, dang_o_cong_ty: stillIn };
  }).sort((a, b) => (a.ngay < b.ngay ? 1 : -1));
}

// ===== API cho giao diện: /api/attendance (cần đăng nhập, chỉ dữ liệu của chính mình) =====

export const attendanceRouter = express.Router();

// Trạng thái hiện tại (đang ở công ty hay đã ra)
attendanceRouter.get('/status', handle((req, res) => res.json(statusOf(req.user.id))));

// Danh sách lượt vào/ra mới nhất trước: lọc theo from/to (ngày), phân trang
attendanceRouter.get('/', handle((req, res) => {
  const from = parseDay(req.query.from, 'from') ?? '0000-01-01';
  const to = parseDay(req.query.to, 'to') ?? '9999-12-31';
  const page = req.query.page === undefined ? 1 : Number(req.query.page);
  const limit = req.query.limit === undefined ? 50 : Number(req.query.limit);
  if (!Number.isSafeInteger(page) || page < 1) throw bad('page không hợp lệ');
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) throw bad('limit phải từ 1 đến 200');
  const where = 'user_id = ? AND date(thoi_gian) >= ? AND date(thoi_gian) <= ?';
  const total = db.prepare(`SELECT COUNT(*) AS n FROM cham_cong WHERE ${where}`).get(req.user.id, from, to).n;
  const items = db.prepare(`SELECT id, loai, thoi_gian, nguon, ghi_chu FROM cham_cong WHERE ${where} ORDER BY thoi_gian DESC, id DESC LIMIT ? OFFSET ?`)
    .all(req.user.id, from, to, limit, (page - 1) * limit);
  res.json({ items, total });
}));

// Tổng hợp theo ngày trong khoảng from..to (mặc định 31 ngày gần nhất, tối đa 366 ngày)
attendanceRouter.get('/summary', handle((req, res) => {
  const to = parseDay(req.query.to, 'to') ?? nowText().slice(0, 10);
  const from = parseDay(req.query.from, 'from') ?? db.prepare("SELECT date(?, '-30 days') AS d").get(to).d;
  if (from > to) throw bad('from không được sau to');
  if (db.prepare('SELECT julianday(?) - julianday(?) AS n').get(to, from).n > 366) throw bad('Khoảng thời gian tối đa 366 ngày');
  res.json({ items: summarize(req.user.id, from, to) });
}));

// Ghi một lượt vào/ra từ giao diện (loại bỏ trống thì tự đảo; có thể ghi bù với thoi_gian)
attendanceRouter.post('/', handle((req, res) => {
  const body = bodyOf(req);
  res.status(201).json(addRecord(req.user.id, { loai: body.loai, thoi_gian: body.thoi_gian, ghi_chu: body.ghi_chu, nguon: 'web' }));
}));

// ===== Ngày nghỉ phép (chỉ của mình): nghỉ cả ngày / buổi sáng / buổi chiều =====

const LEAVE_TYPES = ['ca_ngay', 'sang', 'chieu'];

// Danh sách ngày nghỉ đã ghi, ngày mới nhất trước (tối đa 100)
attendanceRouter.get('/leave', handle((req, res) => {
  const items = db.prepare('SELECT id, ngay, loai FROM ngay_nghi WHERE user_id = ? ORDER BY ngay DESC LIMIT 100').all(req.user.id);
  res.json({ items });
}));

// Ghi (hoặc đổi loại) ngày nghỉ của một ngày; ghi lại cùng ngày thì ghi đè loại cũ
attendanceRouter.post('/leave', handle((req, res) => {
  const body = bodyOf(req);
  const day = parseDay(body.ngay, 'ngay');
  if (!day) throw bad('Vui lòng chọn ngày nghỉ');
  if (!LEAVE_TYPES.includes(body.loai)) throw bad('loai phải là ca_ngay, sang hoặc chieu');
  db.prepare('INSERT INTO ngay_nghi (user_id, ngay, loai) VALUES (?, ?, ?) ON CONFLICT(user_id, ngay) DO UPDATE SET loai = excluded.loai').run(req.user.id, day, body.loai);
  res.status(201).json(db.prepare('SELECT id, ngay, loai FROM ngay_nghi WHERE user_id = ? AND ngay = ?').get(req.user.id, day));
}));

// Xóa một ngày nghỉ (chỉ của mình)
attendanceRouter.delete('/leave/:id', handle((req, res) => {
  const result = db.prepare('DELETE FROM ngay_nghi WHERE id = ? AND user_id = ?').run(parseId(req.params.id), req.user.id);
  if (result.changes === 0) throw Object.assign(new Error('Không tìm thấy ngày nghỉ'), { notFound: true });
  res.status(204).end();
}));

// Xóa một lượt (chỉ của mình)
attendanceRouter.delete('/:id', handle((req, res) => {
  const id = parseId(req.params.id);
  const result = db.prepare('DELETE FROM cham_cong WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (result.changes === 0) throw Object.assign(new Error('Không tìm thấy lượt chấm công'), { notFound: true });
  res.status(204).end();
}));

// Xóa nhiều lượt cùng lúc (chỉ của mình): 1-500 id; có id không phải của mình thì 404 và không xóa gì
attendanceRouter.post('/delete', handle((req, res) => {
  const { ids } = bodyOf(req);
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 500) throw bad('ids phải là danh sách từ 1 đến 500 id');
  const unique = [...new Set(ids.map((value) => (typeof value === 'number' ? value : NaN)))];
  if (unique.some((id) => !Number.isSafeInteger(id) || id <= 0)) throw bad('id không hợp lệ');
  // Kiểm tra hết quyền sở hữu trước khi xóa, trong cùng một transaction
  const deleted = db.transaction(() => {
    const own = db.prepare('SELECT COUNT(*) AS n FROM cham_cong WHERE user_id = ? AND id IN (SELECT value FROM json_each(?))').get(req.user.id, JSON.stringify(unique)).n;
    if (own !== unique.length) throw Object.assign(new Error('Không tìm thấy lượt chấm công'), { notFound: true });
    return db.prepare('DELETE FROM cham_cong WHERE user_id = ? AND id IN (SELECT value FROM json_each(?))').run(req.user.id, JSON.stringify(unique)).changes;
  })();
  res.json({ deleted });
}));

// ===== API key cá nhân: /api/api-keys (cần đăng nhập) =====

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');

// Khóa mã hóa để quản trị viên xem lại API key: biến môi trường API_KEY_SECRET, không có thì dùng file api-key.secret cạnh database (tự tạo, nằm trong volume lưu bền)
let encryptionKey = null;
function getEncryptionKey() {
  if (encryptionKey) return encryptionKey;
  let secret = process.env.API_KEY_SECRET;
  if (!secret) {
    const file = path.join(path.dirname(DB_FILE), 'api-key.secret');
    if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    secret = fs.readFileSync(file, 'utf8').trim();
  }
  encryptionKey = crypto.createHash('sha256').update(secret).digest();
  return encryptionKey;
}

// Mã hóa AES-256-GCM: 'iv.tag.dữ liệu' (base64)
function encryptKey(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64')).join('.');
}

// Giải mã; trả null nếu không có bản mã hóa hoặc khóa bí mật đã đổi
function decryptKey(blob) {
  if (!blob) return null;
  try {
    const [iv, tag, data] = blob.split('.').map((part) => Buffer.from(part, 'base64'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export const apiKeysRouter = express.Router();

// Quản trị viên: mọi key của mọi tài khoản, kèm khóa đầy đủ để xem lại (khoa = null nếu key tạo trước khi có tính năng này hoặc khóa bí mật đã đổi)
apiKeysRouter.get('/all', handle((req, res) => {
  const rows = db.prepare(`SELECT k.id, k.ten, k.tien_to, k.tao_luc, k.dung_lan_cuoi, k.khoa_ma_hoa, u.ten_dang_nhap AS chu_so_huu
    FROM api_keys k JOIN users u ON u.id = k.user_id ORDER BY k.id DESC`).all();
  res.json({ items: rows.map(({ khoa_ma_hoa: blob, ...rest }) => ({ ...rest, khoa: decryptKey(blob) })) });
}));

// Danh sách key của mình (không bao giờ trả lại khóa đầy đủ: người dùng chỉ xem được khóa một lần lúc tạo)
apiKeysRouter.get('/', handle((req, res) => {
  const items = db.prepare('SELECT id, ten, tien_to, tao_luc, dung_lan_cuoi FROM api_keys WHERE user_id = ? ORDER BY id DESC').all(req.user.id);
  res.json({ items });
}));

// Tạo key mới: khóa đầy đủ hiện cho người tạo đúng một lần ở phản hồi này; DB lưu SHA-256 để xác thực và bản mã hóa để quản trị viên xem lại
apiKeysRouter.post('/', handle((req, res) => {
  const name = String(bodyOf(req).ten ?? '').trim();
  if (!name) throw bad('Vui lòng nhập tên cho key');
  if (name.length > 100) throw bad('Tên key tối đa 100 ký tự');
  if (db.prepare('SELECT COUNT(*) AS n FROM api_keys WHERE user_id = ?').get(req.user.id).n >= 10) throw bad('Mỗi tài khoản tối đa 10 key');
  const key = `ck_${crypto.randomBytes(24).toString('hex')}`;
  const result = db.prepare('INSERT INTO api_keys (user_id, ten, tien_to, ma_bam, khoa_ma_hoa) VALUES (?, ?, ?, ?, ?)').run(req.user.id, name, key.slice(0, 9), sha256(key), encryptKey(key));
  res.status(201).json({ id: Number(result.lastInsertRowid), ten: name, tien_to: key.slice(0, 9), khoa: key });
}));

// Xóa key của mình (hệ thống bên ngoài dùng key đó sẽ bị từ chối ngay)
apiKeysRouter.delete('/:id', handle((req, res) => {
  const id = parseId(req.params.id);
  const result = db.prepare('DELETE FROM api_keys WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (result.changes === 0) throw Object.assign(new Error('Không tìm thấy key'), { notFound: true });
  res.status(204).end();
}));

// ===== API công khai cho hệ thống bên ngoài: /api/external (xác thực bằng API key) =====

const keyFailures = new Map(); // IP -> { count, since }
const MAX_KEY_FAILURES = 30;
const KEY_WINDOW_MS = 15 * 60 * 1000;

// Đã sai key quá nhiều lần từ IP này trong 15 phút chưa
function isKeyBlocked(ip) {
  const entry = keyFailures.get(ip);
  if (!entry) return false;
  if (Date.now() - entry.since > KEY_WINDOW_MS) { keyFailures.delete(ip); return false; }
  return entry.count >= MAX_KEY_FAILURES;
}

// Ghi nhận một lần sai key
function recordKeyFailure(ip) {
  const entry = keyFailures.get(ip);
  if (!entry || Date.now() - entry.since > KEY_WINDOW_MS) keyFailures.set(ip, { count: 1, since: Date.now() });
  else entry.count += 1;
}

// Lấy key từ header Authorization: Bearer <key> hoặc X-API-Key, tra theo SHA-256, gán req.apiUser
function requireApiKey(req, res, next) {
  const ip = req.ip ?? req.socket.remoteAddress ?? '';
  if (isKeyBlocked(ip)) return next(fail(429, 'Sai API key quá nhiều lần, thử lại sau 15 phút'));
  const header = req.get('authorization') ?? '';
  const key = (/^Bearer\s+(\S+)$/i.exec(header)?.[1] ?? req.get('x-api-key') ?? '').trim();
  const row = key
    ? db.prepare(`SELECT k.id AS key_id, u.id, u.ten_dang_nhap FROM api_keys k JOIN users u ON u.id = k.user_id WHERE k.ma_bam = ?`).get(sha256(key))
    : null;
  if (!row) { recordKeyFailure(ip); return next(fail(401, 'API key không hợp lệ hoặc thiếu (gửi header Authorization: Bearer <key>)')); }
  db.prepare("UPDATE api_keys SET dung_lan_cuoi = datetime('now','localtime') WHERE id = ?").run(row.key_id);
  req.apiUser = { id: row.id, ten_dang_nhap: row.ten_dang_nhap };
  return next();
}

export const externalRouter = express.Router();
externalRouter.use(requireApiKey);

// Ghi một lượt vào/ra: POST /api/external/attendance với body { loai?, thoi_gian?, ghi_chu? }
externalRouter.post('/attendance', handle((req, res) => {
  const body = bodyOf(req);
  const record = addRecord(req.apiUser.id, { loai: body.loai ?? req.query.loai, thoi_gian: body.thoi_gian ?? req.query.thoi_gian, ghi_chu: body.ghi_chu ?? req.query.ghi_chu, nguon: 'api' });
  res.status(201).json({ ...record, nguoi: req.apiUser.ten_dang_nhap, ...statusOf(req.apiUser.id) });
}));

// Bản gọn cho lệnh không có body: POST /api/external/attendance/vao | ra | toggle
externalRouter.post('/attendance/:loai', handle((req, res) => {
  const body = bodyOf(req);
  const record = addRecord(req.apiUser.id, { loai: req.params.loai, thoi_gian: body.thoi_gian ?? req.query.thoi_gian, ghi_chu: body.ghi_chu ?? req.query.ghi_chu, nguon: 'api' });
  res.status(201).json({ ...record, nguoi: req.apiUser.ten_dang_nhap, ...statusOf(req.apiUser.id) });
}));

// Xem trạng thái hiện tại của chủ key
externalRouter.get('/attendance/status', handle((req, res) => res.json({ nguoi: req.apiUser.ten_dang_nhap, ...statusOf(req.apiUser.id) })));
