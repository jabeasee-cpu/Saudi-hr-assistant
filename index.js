import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadDB, saveDB, nextSeq, audit, resetDB, exportJSON } from './db.js';
import * as laws from './laws.js';
import {
  getTemplate, renderTemplate, renderEditable, renderDownloadDoc, DEFAULTS
} from './templates.js';
import { LAW_CATEGORIES } from './lawsData.js';
import { parseWorkbook, importAttendanceRows, makeTemplateWorkbook } from './attendanceImport.js';
import {
  getUserTemplates, editorList, getEditorTemplate, saveEditorTemplate, createCustomTemplate, deleteCustomTemplate
} from './templates.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '8mb' }));

const db = loadDB();

// ============ الموظفون ============
app.get('/api/employees', (req, res) => {
  const q = (req.query.q || '').toString().toLowerCase();
  let list = db.employees;
  if (q) list = list.filter(e => (e.name + ' ' + (e.jobNo || '') + ' ' + (e.idNumber || '') + ' ' + (e.jobTitle || '')).toLowerCase().includes(q));
  res.json(list);
});

app.post('/api/employees', (req, res) => {
  const emp = req.body;
  if (!emp.name) return res.status(400).json({ error: 'اسم الموظف مطلوب' });
  const employee = {
    id: 'EMP' + nextSeq('employee'),
    name: emp.name,
    jobNo: emp.jobNo || '',
    idNumber: emp.idNumber || '',
    nationality: emp.nationality || 'سعودي',
    isSaudi: emp.isSaudi !== false,
    gender: emp.gender || 'ذكر',
    maritalStatus: emp.maritalStatus || '',
    jobTitle: emp.jobTitle || '',
    department: emp.department || '',
    contractType: emp.contractType || 'fixed',
    contractAnnualLeave: Number(emp.contractAnnualLeave) || 21,
    startDate: emp.startDate || '',
    endDate: emp.endDate || '',
    probationEnd: emp.probationEnd || '',
    salary: {
      basic: Number(emp.salary?.basic) || 0,
      housing: Number(emp.salary?.housing) || 0,
      transport: Number(emp.salary?.transport) || 0,
      otherAllowances: Number(emp.salary?.otherAllowances) || 0
    },
    status: emp.status || 'active',
    createdAt: new Date().toISOString()
  };
  db.employees.push(employee);
  audit('employee.create', { id: employee.id, name: employee.name });
  saveDB();
  res.status(201).json(employee);
});

app.put('/api/employees/:id', (req, res) => {
  const i = db.employees.findIndex(e => e.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'غير موجود' });
  db.employees[i] = { ...db.employees[i], ...req.body, id: req.params.id };
  audit('employee.update', { id: req.params.id });
  saveDB();
  res.json(db.employees[i]);
});

app.delete('/api/employees/:id', (req, res) => {
  db.employees = db.employees.filter(e => e.id !== req.params.id);
  audit('employee.delete', { id: req.params.id });
  saveDB();
  res.json({ ok: true });
});

// ============ الحضور والانصراف (تسجيل يدوي) ============
function empById(id) { return db.employees.find(e => e.id === id || e.idNumber === id); }

app.get('/api/attendance', (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  const empQ = req.query.empId || '';
  const list = db.attendance
    .filter(r => r.date.startsWith(month) && (!empQ || r.empId === empQ))
    .map(r => ({ ...r, employee: db.employees.find(e => e.id === r.empId) || null }))
    .sort((a, b) => a.date.localeCompare(b.date));
  res.json(list);
});

app.post('/api/attendance/record', (req, res) => {
  const r = req.body;
  const emp = empById(r.empId);
  if (!emp) return res.status(404).json({ error: 'الموظف غير موجود' });
  const date = r.date || new Date().toISOString().slice(0, 10);
  let rec = db.attendance.find(x => x.empId === emp.id && x.date === date);
  if (!rec) {
    rec = { id: 'att_' + nextSeq('attendance'), empId: emp.id, date, day: new Date(date + 'T00:00:00').toLocaleDateString('ar-SA', { weekday: 'long' }) };
    db.attendance.push(rec);
  }
  Object.assign(rec, {
    in: r.in ?? rec.in, out: r.out ?? rec.out,
    shift2In: r.shift2In ?? rec.shift2In, shift2Out: r.shift2Out ?? rec.shift2Out,
    overtimeH: r.overtimeH ?? rec.overtimeH, overtimeM: r.overtimeM ?? rec.overtimeM,
    absence: r.absence ?? rec.absence, lateH: r.lateH ?? rec.lateH, lateM: r.lateM ?? rec.lateM,
    lateReason: r.lateReason ?? rec.lateReason, absenceReason: r.absenceReason ?? rec.absenceReason,
    notes: r.notes ?? rec.notes
  });
  saveDB();
  res.json({ ok: true, record: rec });
});

// ============ استيراد الحضور من Excel/CSV ============
app.post('/api/attendance/import', (req, res) => {
  try {
    const b = req.body || {};
    const rows = parseWorkbook({ dataBase64: b.dataBase64, csv: b.csv, fileName: b.fileName });
    const result = importAttendanceRows({
      rows,
      employees: db.employees,
      attendance: db.attendance,
      importMonth: b.month || new Date().toISOString().slice(0, 7),
      nextSeq
    });
    if (result.imported + result.updated > 0) saveDB();
    const total = result.imported + result.updated;
    audit('attendance.import', { imported: result.imported, updated: result.updated, skipped: result.skipped.length });
    res.json({ ok: true, imported: result.imported, updated: result.updated, errors: result.errors, skipped: result.skipped, total });
  } catch (e) {
    res.status(400).json({ error: 'تعذر قراءة الملف: ' + e.message });
  }
});

app.get('/api/attendance/template', (req, res) => {
  const base64 = makeTemplateWorkbook(req.query.month || '');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="template-attendance.xlsx"');
  res.send(Buffer.from(base64, 'base64'));
});

app.get('/api/attendance/summary', (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  const rows = db.attendance.filter(r => r.date.startsWith(month));
  const result = db.employees.map(e => {
    const empRows = rows.filter(r => r.empId === e.id);
    const totalSalary = (e.salary?.basic || 0) + (e.salary?.housing || 0) + (e.salary?.transport || 0) + (e.salary?.otherAllowances || 0);
    const absentDays = empRows.reduce((a, b) => a + (Number(b.absence) || 0), 0);
    const lateH = empRows.reduce((a, b) => a + (Number(b.lateH) || 0), 0);
    const lateM = empRows.reduce((a, b) => a + (Number(b.lateM) || 0), 0);
    const overtimeH = empRows.reduce((a, b) => a + (Number(b.overtimeH) || 0), 0);
    const overtimeM = empRows.reduce((a, b) => a + (Number(b.overtimeM) || 0), 0);
    const featuredRows = empRows.slice(0, 6);
    const exceptRows = empRows.slice(6);
    const good = exceptRows.filter(r => !(Number(r.lateH) || Number(r.lateM) || Number(r.absence)));
    const ded = laws.calcAttendanceDeductions({ totalSalary, absentDays, lateHours: lateH, lateMinutes: lateM });
    return { employee: e, present: empRows.length, absentDays, lateH, lateM, overtimeH, overtimeM, ded, featuredRows, exceptRows, goodCount: good.length };
  });
  res.json(result);
});

// ============ الإجازات ============
app.post('/api/leaves/calc', (req, res) => {
  const { startDate, endDate, contractAnnual = 21, contractAfter5 = 30, totalSalary } = req.body;
  const calc = laws.calcAnnualLeave({ startDate, endDate, contractAnnual, contractAfter5 });
  const value = laws.leaveValue(totalSalary || 0, calc.accruedDays);
  res.json({ ...calc, dailyValue: Number((totalSalary || 0) / 30), totalValue: value });
});

app.post('/api/leaves/sick', (req, res) => {
  const { salary = 0, sickDays = 0, full, threeQuarter, half } = req.body;
  const dailyWage = salary / 30;
  res.json(laws.calcSickLeave({ dailyWage, sickDays, full, threeQuarter, half }));
});

app.get('/api/leaves', (req, res) => res.json(db.leaves.sort((a, b) => b.createdAt.localeCompare(a.createdAt))));

app.post('/api/leaves', (req, res) => {
  const l = req.body;
  const lev = { id: 'leave_' + nextSeq('leave'), createdAt: new Date().toISOString(), ...l };
  db.leaves.push(lev);
  audit('leave.create', { id: lev.id, empId: l.empId, type: l.type });
  saveDB();
  res.status(201).json(lev);
});

app.delete('/api/leaves/:id', (req, res) => {
  db.leaves = db.leaves.filter(l => l.id !== req.params.id);
  saveDB();
  res.json({ ok: true });
});

// ============ نهاية الخدمة والمخالصة ============
app.post('/api/eos/calculate', (req, res) => {
  const b = req.body;
  try {
    const eos = laws.calcEOS({ monthlyWage: Number(b.monthlyWage), startDate: b.startDate, endDate: b.endDate });
    const durYears = eos.service.years + eos.service.months / 12 + eos.service.days / 30;
    const resign = laws.resignationRatio(durYears);
    let art77 = null;
    if (b.applyArt77 !== false && ['art77_employer', 'resignation', 'unilateral', 'mutual'].includes(b.terminationReason)) {
      art77 = laws.calcArt77Compensation({ contractType: b.contractType, monthlyWage: Number(b.monthlyWage), yearsOfService: Math.floor(durYears), remainingMonths: Number(b.remainingMonths) || 0, remainingDays: Number(b.remainingDays) || 0 });
    }
    res.json({ eos, resign, art77, durationYears: Number(durYears.toFixed(2)), leaveCalc: laws.calcAnnualLeave({ startDate: b.startDate, endDate: b.endDate, contractAnnual: Number(b.contractAnnual) || 21 }) });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.post('/api/settlement/build', (req, res) => {
  try {
    const result = laws.buildSettlement(req.body);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.get('/api/settlements', (req, res) => res.json(db.settlements.sort((a, b) => b.createdAt.localeCompare(a.createdAt))));

app.post('/api/settlements', (req, res) => {
  const s = { id: 'sett_' + nextSeq('settlement'), createdAt: new Date().toISOString(), ...req.body };
  db.settlements.push(s);
  audit('settlement.save', { id: s.id });
  saveDB();
  res.status(201).json(s);
});

// ============ مسير الرواتب ============
app.post('/api/payroll/calculate', (req, res) => {
  const emp = empById(req.body.employeeId);
  if (!emp) return res.status(404).json({ error: 'الموظف غير موجود' });
  const gosi = db.settings.gosi || {};
  const config = req.body.config || {};
  const result = laws.buildPayrollWizard(emp, {
    overtimeAmount: req.body.overtimeAmount,
    bonus: req.body.bonus,
    commissions: req.body.commissions,
    rewards: req.body.rewards,
    otherAdd: req.body.otherAdd,
    absenceDeduction: req.body.absenceDeduction,
    lateDeduction: req.body.lateDeduction,
    loanDeduction: req.body.loanDeduction,
    finesDeduction: req.body.finesDeduction,
    otherDeduction: req.body.otherDeduction,
    gosiRate: gosi.employeeRate,
    applyGosiOnHousing: gosi.appliedOnHousing !== false,
    maxDeductionPct: db.settings.payroll?.maxDeductionPct ?? 50
  });
  res.json({ ...result, employee: emp });
});

app.get('/api/payrolls', (req, res) => {
  const month = req.query.month || 'all';
  let list = db.payrolls;
  if (month !== 'all') list = list.filter(p => (p.month || '').startsWith(month));
  res.json(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

app.post('/api/payrolls', (req, res) => {
  const p = { id: 'pay_' + nextSeq('payroll'), createdAt: new Date().toISOString(), ...req.body };
  db.payrolls.push(p);
  audit('payroll.create', { id: p.id, month: p.month });
  saveDB();
  res.status(201).json(p);
});

app.delete('/api/payrolls/:id', (req, res) => {
  db.payrolls = db.payrolls.filter(p => p.id !== req.params.id);
  saveDB();
  res.json({ ok: true });
});

// ============ الإعدادات ============
// لا تُرسل بيانات المصادقة القديمة (إن وُجدت) إلى العميل
function publicSettings() {
  const { users, admin, ...rest } = db.settings;
  return rest;
}

// بيانات عامة لأصفحات الحضور العامة (الشعار والاسم فقط)
app.get('/api/settings/public', (req, res) => {
  res.json({ company: db.settings.company || {}, templateFees: db.settings.templateFees || {} });
});

app.get('/api/settings', (req, res) => res.json(publicSettings()));

app.put('/api/settings', (req, res) => {
  const { users, admin, ...body } = req.body || {};
  Object.assign(db.settings, body);
  saveDB();
  audit('settings.update', {});
  res.json(publicSettings());
});

// ============ النماذج ============
app.get('/api/templates', (req, res) => {
  res.json(getUserTemplates());
});

app.get('/api/laws', (req, res) => res.json(LAW_CATEGORIES));

app.get('/api/templates/:id', (req, res) => {
  const tpl = getTemplate(req.params.id);
  if (!tpl) {
    const custom = getEditorTemplate(req.params.id);
    if (!custom) return res.status(404).json({ error: 'غير موجود' });
    return res.json({ id: custom.id, name: custom.name, category: custom.category, desc: custom.desc || '', fee: custom.fee ?? 0, defaults: custom.defaults || {} });
  }
  const fees = db.settings.templateFees || {};
  res.json({ ...tpl, fee: fees[tpl.id] ?? tpl.fee, defaults: DEFAULTS[tpl.id] || {} });
});

// معاينة النموذج (بدون دفع)
app.post('/api/templates/:id/preview', (req, res) => {
  try {
    const html = renderTemplate(req.params.id, req.body.data || {});
    res.json({ html });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ============ محرر القوالب ============
app.get('/api/template-editor/list', (req, res) => res.json(editorList()));

app.get('/api/template-editor/:id', (req, res) => {
  const t = getEditorTemplate(req.params.id);
  if (!t) return res.status(404).json({ error: 'النموذج غير موجود' });
  res.json(t);
});

// إنشاء قالب مخصص جديد
app.post('/api/template-editor', (req, res) => {
  try {
    res.json(createCustomTemplate(req.body));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// حفظ تعديل/تجاوز على قالب (جاهز أو مخصص)
app.put('/api/template-editor/:id', (req, res) => {
  try {
    const t = saveEditorTemplate(req.params.id, req.body);
    if (!t) return res.status(404).json({ error: 'النموذج غير موجود' });
    res.json(t);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// حذف قالب مخصص أو إرجاع قالب جاهز للأصل
app.delete('/api/template-editor/:id', (req, res) => {
  try {
    res.json(deleteCustomTemplate(req.params.id));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// معاينة من بيانات المحرر (يسمح بمعاينة التعديلات غير المحفوظة)
app.post('/api/template-editor/:id/preview', (req, res) => {
  try {
    let def = null;
    if (req.body.editor) {
      def = req.body.editor;
    } else {
      def = getEditorTemplate(req.params.id);
    }
    if (!def) return res.status(404).json({ error: 'النموذج غير موجود' });
    const sample = {};
    (def.fields || []).forEach(f => { sample[f.key] = 'مثال: ' + (f.label || f.key); });
    const html = renderEditable({ ...def, defaults: {} }, { ...sample, ...(req.body.data || {}) });
    res.json({ html });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ============ التحميل (بدون دفع) ============
app.post('/api/download', (req, res) => {
  const { templateId, data, format = 'doc' } = req.body;
  try {
    const tpl = getTemplate(templateId) || getEditorTemplate(templateId);
    if (!tpl) return res.status(404).json({ error: 'النموذج غير موجود' });
    const { html, buffer } = renderDownloadDoc(templateId, data);
    res.json({ html, docBase64: buffer.toString('base64'), name: templateId });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ============ الأداة العامة ============
app.get('/api/audit', (req, res) => res.json(db.audit.slice(-100).reverse()));
app.post('/api/admin/reset', (req, res) => { resetDB(); res.json({ ok: true }); });
app.get('/api/admin/export', (req, res) => res.json(JSON.parse(exportJSON())));

const PORT = process.env.PORT || 5000;

// خدمة واجهة المستخدم المبنيّة (client/dist) إن وجدت
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(distDir, 'index.html')));
  console.log('   الواجهة الجاهزة:  client/dist ✓');
} else {
  console.log('   (قم ببناء الواجهة عبر: cd client && npm run build)');
}

app.listen(PORT, () => {
  console.log('✔ منصة مساعد الموارد البشرية تعمل على:');
  console.log(`   الخادم:        http://localhost:${PORT}`);
  console.log(`   واجهة المستخدم: ${process.env.CLIENT_URL || 'http://localhost:5173'}`);
  console.log('   قوانين العمل السعودي محملة ✓');
});