import XLSX from 'xlsx';

const pad = (n) => String(n).padStart(2, '0');
const norm = (s) => String(s || '').trim().toLowerCase();

function cleanVal(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? v : '';
  return String(v).trim();
}

// تحويل رقم التسلسل في Excel إلى تاريخ ISO
function excelSerialToDate(serial) {
  const d = new Date(Math.round((serial - 25569) * 86400 * 1000));
  return isNaN(d) ? '' : d.toISOString().slice(0, 10);
}

function toDateISO(v, importMonth) {
  if (v === '') return '';
  if (typeof v === 'number') {
    if (v >= 20000) return excelSerialToDate(v);
    if (v >= 1 && v <= 31) return importMonth ? `${importMonth}-${pad(v)}` : '';
    return '';
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})([\/\-.](\d{1,2}))?\s*([\/\-.](\d{2,4}))?\s*(\d{1,2}:\d{2})?/);
  const dayOnly = s.match(/^(\d{1,2})$/);
  if (dayOnly) {
    const d = +dayOnly[1];
    if (d >= 1 && d <= 31) return importMonth ? `${importMonth}-${pad(d)}` : '';
    return '';
  }
  const parts = s.split(/[\/\-.]+/);
  if (parts.length === 3) {
    let [a, b, c] = parts.map(x => +x);
    if (c < 100) c += (c >= 50 ? 1900 : 2000);
    let dd, mm;
    if (a <= 12 && b <= 31) { dd = b; mm = a; }
    else if (b <= 12 && a <= 31) { dd = a; mm = b; }
    else return '';
    return `${c}-${pad(mm)}-${pad(dd)}`;
  }
  return '';
}

// تحويل وقت (نص أو رقم عشري من Excel) إلى HH:MM صيغة 24 ساعة
function toTime(v) {
  if (v === '') return '';
  if (typeof v === 'number') {
    if (Number.isInteger(v)) {
      if (v >= 100 && v <= 2400) return `${pad(Math.floor(v / 100))}:${pad(v % 100)}`;
      if (v >= 0 && v < 24) return `${pad(v)}:00`;
      return '';
    }
    if (v > 0 && v < 1) {
      const mins = Math.round(v * 24 * 60);
      return `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;
    }
    return '';
  }
  const s = String(v).trim();
  let m = s.match(/(\d{1,2}):(\d{2})/);
  if (!m) return '';
  let h = +m[1], mi = +m[2];
  const tl = s.toLowerCase();
  if (/(م|pm|مساء)/.test(tl) && h < 12) h += 12;
  if (/(ص|am|صباح)/.test(tl) && h === 12) h = 0;
  return `${pad(h)}:${pad(mi)}`;
}

// تحليل قيمة تأخير/إضافي مثل "1:30" أو 1.5 أو نص. الوحدة تُحدد تفسير العدد الصحيح بلا نقاط
function toHM(v, unit = 'h') {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') {
    if (unit === 'm') return { h: Math.floor(v / 60), m: v % 60 };
    const total = Math.round(v * 60);
    return { h: Math.floor(total / 60), m: total % 60 };
  }
  const s = String(v).trim();
  const m = s.match(/^(\d{1,3})(?::(\d{2}))?$/);
  if (!m) return null;
  const a = +(m[1] || 0);
  const b = +(m[2] || 0);
  if (m[2] === undefined) {
    if (unit === 'm') return { h: Math.floor(a / 60), m: a % 60 };
    return { h: a, m: 0 };
  }
  return { h: a, m: b };
}

const NOTHING = (v) => v === undefined || v === null || v === '';

const KEYS = {
  empSeq: [['الرقم الوظيفي', 120], ['رقم وظيفي', 110], ['كود الموظف', 110], ['رقم الموظف', 100], ['الموظف', 40], ['employeeid', 120], ['empcode', 120], ['emp no', 120], ['رقم الهوية', 90], ['رقم الإقامة', 90], ['رقم الاقامة', 90], ['رقم', 50], ['id', 50]],
  empName: [['اسم الموظف', 110], ['الموظف', 80], ['الاسم', 90], ['employee', 110], ['name', 100]],
  date: [['التاريخ', 120], ['التاريخ اليومي', 125], ['تاريخ', 110], ['date', 120]],
  day: [['اليوم', 90], ['يوم', 70]],
  inTime: [['وقت الدخول', 120], ['الدخول', 100], ['دخول', 100], ['وقت الحضور', 110], ['الحضور', 70], ['start', 120], ['arrival', 120], ['وقت الوصول', 110], ['الوصول', 90], ['in', 80]],
  outTime: [['وقت الخروج', 120], ['الخروج', 100], ['خروج', 100], ['وقت الانصراف', 110], ['الانصراف', 100], ['انصراف', 100], ['end', 120], ['departure', 120], ['leave', 100], ['out', 80]],
  absence: [['أيام الغياب', 110], ['يوم الغياب', 110], ['الغياب', 100], ['غياب', 100], ['absence', 120], ['absent', 120]],
  late: [['تأخير', 60], ['تأخر', 60], ['late', 60]],
  lateH: [['تأخير (ساعة)', 110], ['تأخير ساعة', 110], ['دخول متأخر', 90]],
  lateM: [['تأخير (دقيقة)', 110], ['تأخير دقيقة', 110]],
  ot: [['ساعات إضافية', 110], ['وقت إضافي', 110], ['الإضافي', 90], ['إضافي', 90], ['overtime', 120]],
  otH: [['إضافي (ساعة)', 110], ['ساعات إضافية (ساعة)', 120]],
  otM: [['إضافي (دقيقة)', 110]],
  notes: [['ملاحظات', 110], ['ملاحظة', 105], ['notes', 120]]
};

// اختيار أفضل عمود مطابق: التطابق الكامل أفضل من الجزئي، والأعمدة الأيسر تُفضَّل عند التعادل
function bestColumn(headers, groups) {
  let best = null;
  headers.forEach((h, i) => {
    const n = norm(h);
    if (!n) return;
    let score = 0;
    for (const [w, s] of groups) {
      const wn = norm(w);
      if (n === wn) score = Math.max(score, s * 2);
      else if (n.includes(wn)) score = Math.max(score, s);
    }
    if (score > 0 && (best === null || score > best.score || (score === best.score && i < best.index))) {
      best = { score, index: i, name: h };
    }
  });
  return best;
}

const WEEKDAY_PAT = /(الأحد|الإثنين|الاثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)/;

export function parseWorkbook({ dataBase64, csv, fileName = '' }) {
  let wb;
  if (csv != null && csv !== '') {
    wb = XLSX.read(csv, { type: 'string' });
  } else if (dataBase64) {
    const buf = Buffer.from(dataBase64, 'base64');
    const isZip = buf.length > 2 && buf[0] === 0x50 && buf[1] === 0x4b;
    const isOle = buf.length > 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
    if (!isZip && !isOle) throw new Error('الملف ليس ملف Excel صالحاً (xlsx/xls)');
    wb = XLSX.read(buf, { type: 'buffer', cellDates: true, raw: true });
  } else {
    throw new Error('لا يوجد ملف');
  }
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws || !ws['!ref']) throw new Error('الملف لا يحتوي على جدول بيانات (تأكد أنه ملف Excel سليم)');
  return XLSX.utils.sheet_to_json(ws, { defval: '', header: 1, raw: true, blankrows: false });
}

export function importAttendanceRows({ rows, employees, attendance, importMonth, nextSeq }) {
  if (!rows || rows.length < 2) return { imported: 0, updated: 0, skipped: [{ row: '—', reason: 'الملف لا يحتوي على صفوف بيانات' }], errors: 0 };

  const headerRow = rows[0].map(h => norm(h));
  const dateCol = bestColumn(headerRow, KEYS.date);
  let dateHeader = dateCol;
  if (!dateHeader) {
    const dayCol = bestColumn(headerRow, KEYS.day);
    if (dayCol) {
      const sampleVals = rows.slice(1, 8).map(r => cleanVal(r[dayCol.index]));
      const looksDay = sampleVals.every(v => v === '' || (typeof v === 'number' ? (v >= 1 && v <= 31) : /^\d{1,2}$/.test(String(v))));
      if (looksDay) dateHeader = dayCol;
    }
  }
  const empHeader = bestColumn(headerRow, KEYS.empSeq) || bestColumn(headerRow, KEYS.empName);
  const inH = bestColumn(headerRow, KEYS.inTime);
  const outH = bestColumn(headerRow, KEYS.outTime);
  const absenceHeader = bestColumn(headerRow, KEYS.absence);
  const lateBase = bestColumn(headerRow, KEYS.late);
  const lateHCol = bestColumn(headerRow, KEYS.lateH) || lateBase;
  const lateMCol = bestColumn(headerRow, KEYS.lateM) || lateBase;
  const otBase = bestColumn(headerRow, KEYS.ot);
  const otHCol = bestColumn(headerRow, KEYS.otH) || otBase;
  const otMCol = bestColumn(headerRow, KEYS.otM) || otBase;
  const notesHeader = bestColumn(headerRow, KEYS.notes);

  if (!dateHeader) return { imported: 0, updated: 0, skipped: [{ row: '—', reason: 'لم يُعثر على عمود (التاريخ)' }], errors: 0 };

  const byJob = new Map(), byId = new Map(), byKey = new Map(), byName = new Map();
  for (const e of employees) {
    if (e.jobNo) byJob.set(norm(String(e.jobNo)), e);
    if (e.idNumber) byId.set(norm(String(e.idNumber)), e);
    if (e.id) byKey.set(norm(String(e.id)), e);
    if (e.name) byName.set(norm(String(e.name)), e);
  }
  const resolve = (v) => {
    const key = norm(v);
    if (!key) return null;
    return byJob.get(key) || byId.get(key) || byKey.get(key) || byName.get(key) || (byJob.get(key.replace(/^0+/, '')) || null);
  };

  if (!dateHeader) return { imported: 0, updated: 0, skipped: [{ row: '—', reason: 'لم يُعثر على عمود (التاريخ)' }], errors: 0 };

  let imported = 0, updated = 0, errors = 0;
  const skipped = [];

  for (let ri = 1; ri < rows.length; ri++) {
    const raw = rows[ri];
    let emp = null, date = '', rec = null;
    const errs = [];
    const empVal = empHeader ? cleanVal(raw[empHeader.index]) : '';
    emp = resolve(empVal);
    if (!emp) errs.push(empVal ? 'الموظف غير موجود (' + empVal + ')' : 'لا توجد هوية موظف');
    const dateVal = dateHeader ? cleanVal(raw[dateHeader.index]) : '';
    date = toDateISO(dateVal, importMonth);
    if (!date) errs.push(dateVal && !WEEKDAY_PAT.test(String(dateVal)) ? 'تاريخ غير صالح (' + dateVal + ')' : 'لا يوجد تاريخ');
    if (errs.length) { errors += 1; skipped.push({ row: ri + 1, reason: errs.join('، ') }); continue; }

    const patch = {
      in: inH ? toTime(raw[inH.index]) : '',
      out: outH ? toTime(raw[outH.index]) : ''
    };

    if (lateBase) {
      const same = lateHCol && lateMCol && lateHCol.index === lateMCol.index;
      const hm = lateHCol ? toHM(raw[lateHCol.index], 'h') : null;
      const mm = lateMCol ? toHM(raw[lateMCol.index], same ? 'h' : 'm') : null;
      if (hm) patch.lateH = hm.h;
      if (same ? hm : mm) patch.lateM = same ? (hm ? hm.m : undefined) : (mm ? mm.m : undefined);
    }
    if (otBase) {
      const same = otHCol && otMCol && otHCol.index === otMCol.index;
      const hm = otHCol ? toHM(raw[otHCol.index], 'h') : null;
      const mm = otMCol ? toHM(raw[otMCol.index], same ? 'h' : 'm') : null;
      if (hm) patch.overtimeH = hm.h;
      if (same ? hm : mm) patch.overtimeM = same ? (hm ? hm.m : undefined) : (mm ? mm.m : undefined);
    }

    if (absenceHeader && !NOTHING(raw[absenceHeader.index])) {
      const ab = cleanVal(raw[absenceHeader.index]);
      const n = typeof ab === 'number' ? ab : /^-?\d/.test(ab) ? parseFloat(ab) : 0;
      patch.absence = Number.isFinite(n) && n >= 0 ? n : 0;
    }
    if (notesHeader) {
      patch.notes = String(cleanVal(raw[notesHeader.index]) || '').slice(0, 250);
    }

    let existing = attendance.find(x => x.empId === emp.id && x.date === date);
    if (existing) {
      for (const k of Object.keys(patch)) if (!NOTHING(patch[k])) existing[k] = patch[k];
      updated += 1;
    } else {
      rec = {
        id: 'att_' + nextSeq('attendance'),
        empId: emp.id,
        date,
        day: new Date(date + 'T00:00:00').toLocaleDateString('ar-SA', { weekday: 'long' }),
        ...patch
      };
      attendance.push(rec);
      imported += 1;
    }
  }

  return { imported, updated, errors, skipped: skipped.slice(0, 20) };
}

export function makeTemplateWorkbook(month) {
  const today = new Date();
  const ym = month && /^\d{4}-\d{2}$/.test(month)
    ? month
    : today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0');
  const d1 = ym + '-01';
  const d2 = ym + '-02';
  const data = [
    ['الرقم الوظيفي', 'اسم الموظف', 'التاريخ', 'دخول', 'خروج', 'تأخير (ساعة)', 'تأخير (دقيقة)', 'إضافي (ساعة)', 'غياب (يوم)', 'ملاحظات'],
    ['EMP1001', 'مثال: فهد العتيبي', d1, '08:00', '16:30', '0', '0', '1', '', ''],
    ['EMP1002', 'مثال: نورة الشهري', d1, '08:15', '16:00', '0', '15', '0', '', ''],
    ['EMP1001', 'فهد العتيبي', d2, '08:00', '16:30', '0', '0', '0', '', '']
  ];
  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!cols'] = [{ wch: 16 }, { wch: 22 }, { wch: 12 }, { wch: 8 }, { wch: 8 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 11 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'الحضور');
  return XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
}