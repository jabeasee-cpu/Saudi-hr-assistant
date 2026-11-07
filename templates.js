// محرك نماذج الموارد البشرية - توليد وثائق رسمية عربية قابلة للتعديل والتحميل
import { loadDB, saveDB, nextSeq, audit } from './db.js';
import { hijriDate, fmtSAR, fmtDate, serviceDuration, durationLabel } from './laws.js';

export const MGR_DEFAULTS = [
  { title: 'المدير العام', name: '' },
  { title: 'مدير الموارد البشرية', name: '' }
];

export function managersOf(company) {
  const m = company && Array.isArray(company.managers) && company.managers.length
    ? company.managers
    : MGR_DEFAULTS;
  return m;
}

// تُطبَّق على النماذج المخصصة/المعدّلة: معلومات الشركة + التوقيعات + البيانات
function buildSpecials(company, merged) {
  const m = managersOf(company);
  const spec = {
    'company.name': company.name || '',
    'company.cr': company.cr || '',
    'company.phone': company.phone || '',
    'company.email': company.email || '',
    'company.vat': company.vat || '',
    'company.nationalAddress': company.nationalAddress || '',
    'company.logo': company.logo ? `<img src="${company.logo}" alt="شعار" style="max-height:64px;display:inline-block;vertical-align:middle"/>` : '',
    'today_hijri': hijriDate(),
    'today': fmtDate(new Date().toISOString().slice(0, 10)),
    'year': String(new Date().getFullYear()),
    'hr_year': (company.cr ? company.cr.slice(-4) : '0000')
  };
  m.forEach((x, i) => {
    const n = i + 1;
    spec[`signatory${n}.title`] = x.title || '';
    spec[`signatory${n}.name`] = x.name || '';
  });
  // السماح بتجاوز المسمى/الاسم في خانة التوقيع من بيانات النموذج
  Object.keys(merged || {}).forEach(k => {
    const mt = k.match(/^signatory([12])\.(title|name)$/);
    if (mt && merged[k]) spec[k] = merged[k];
  });
  return spec;
}

function applyTokens(str, spec) {
  return String(str).replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, key) => (key in spec ? String(spec[key]) : m));
}

export const TEMPLATE_LIST = [
  { id: 'offer_letter', name: 'عرض وظيفي', category: 'توظيف', fee: 25, desc: 'خطاب عرض وظيفي رسمي مع جميع الشروط والمزايا.' },
  { id: 'employment_contract', name: 'عقد عمل', category: 'توظيف', fee: 30, desc: 'عقد عمل مطابق لنظام العمل، محدد أو غير محدد المدة.' },
  { id: 'appointment_letter', name: 'خطاب مباشرة وتعيين', category: 'توظيف', fee: 20, desc: 'خطاب تعيين وتحديد بداية المباشرة.' },
  { id: 'termination_letter', name: 'خطاب إنهاء خدمات', category: 'إنهاء الخدمة', fee: 25, desc: 'خطاب إنهاء علاقة العمل حسب سبب الإنهاء.' },
  { id: 'settlement_letter', name: 'مخالصة مالية', category: 'إنهاء الخدمة', fee: 25, desc: 'إقرار مخالصة نهائية للمستحقات المالية.' },
  { id: 'service_certificate', name: 'شهادة خدمة', category: 'إنهاء الخدمة', fee: 15, desc: 'شهادة بفترة الخدمة والمسمى الوظيفي (تقدم مجاناً نظاماً).' },
  { id: 'salary_certificate', name: 'شهادة راتب', category: 'إثباتات', fee: 15, desc: 'خطاب إثبات راتب معتمد للموظف.' },
  { id: 'warning_letter', name: 'خطاب إنذار', category: 'تأديب', fee: 20, desc: 'إنذار أول/ثاني/ثالث وفق الإجراءات التأديبية.' },
  { id: 'leave_request', name: 'طلب إجازة', category: 'إجازات', fee: 10, desc: 'نموذج طلب واستحقاق إجازة.' },
  { id: 'dismissal_final', name: 'خطاب فصل (م80)', category: 'تأديب', fee: 30, desc: 'خطاب فسخ العقد بذنب الموظف مع سرد المخالفة والإجراءات.' },
  { id: 'end_letter_general', name: 'خطاب نهاية خدمة عام', category: 'إنهاء الخدمة', fee: 25, desc: 'خطاب إشعار نهاية خدمة على اختلاف الأسباب.' },
  { id: 'exit_interview', name: 'استمارة مقابلة خروج', category: 'إنهاء الخدمة', fee: 15, desc: 'استمارة مقابلة الخروج لمعرفة أسباب المغادرة.' },
  { id: 'payroll_slip', name: 'قسيمة راتب', category: 'رواتب', fee: 5, desc: 'قسيمة توضح الإضافات والخصومات وصافي الراتب.' }
];

export function getTemplate(id) {
  if (!id) return null;
  const db = loadDB();
  const custom = (db.customTemplates || []).find(t => t.id === id);
  return TEMPLATE_LIST.find(t => t.id === id) || custom || null;
}

// كل النماذج المتاحة (الجاهزة + المخصصة) مع دمج التجاوزات والرسوم
export function getUserTemplates() {
  const db = loadDB();
  const fees = db.settings.templateFees || {};
  const builtins = TEMPLATE_LIST.map(t => ({ ...t, fee: fees[t.id] ?? t.fee }));
  const customs = (db.customTemplates || []).map(t => ({ id: t.id, name: t.name, category: t.category, fee: t.fee ?? 0, desc: t.desc || '' }));
  return [...builtins, ...customs];
}

// ---------- بيانات محرر القوالب ----------
function sampleBody() {
  return `<p>إلى السيد / السيدة: <b>{employeeName}</b></p>
<p>نفيدكم بخصوص <b>{subject}</b>...</p>
<p>وتقبلوا فائق الاحترام والتقدير،</p>
<div style="display:flex;justify-content:space-between;margin-top:40px">
  <div style="text-align:center">{signatory1.title}<div style="border-bottom:1px solid #666;width:180px;margin-top:36px"></div><div>{signatory1.name} - التوقيع</div></div>
  <div style="text-align:center">{signatory2.title}<div style="border-bottom:1px solid #666;width:180px;margin-top:36px"></div><div>{signatory2.name} - التوقيع والختم</div></div>
</div>`;
}

export function editorList() {
  const db = loadDB();
  if (!db.templateOverrides) db.templateOverrides = {};
  if (!db.customTemplates) db.customTemplates = [];
  const fees = db.settings.templateFees || {};
  const builtins = TEMPLATE_LIST.map(t => ({ id: t.id, name: t.name, category: t.category, fee: fees[t.id] ?? t.fee, builtin: true, overridden: !!db.templateOverrides[t.id] }));
  const customs = db.customTemplates.map(t => ({ id: t.id, name: t.name, category: t.category, fee: t.fee ?? 0, builtin: false, overridden: true }));
  return [...builtins, ...customs];
}

export function getEditorTemplate(id) {
  const db = loadDB();
  if (!db.templateOverrides) db.templateOverrides = {};
  const builtin = TEMPLATE_LIST.find(t => t.id === id);
  const custom = (db.customTemplates || []).find(t => t.id === id);
  if (builtin) {
    const o = db.templateOverrides[id] || {};
    return {
      id: builtin.id,
      name: o.name ?? builtin.name,
      category: o.category ?? builtin.category,
      desc: o.desc ?? builtin.desc,
      fee: o.fee != null ? o.fee : (db.settings.templateFees ? db.settings.templateFees[id] : null) ?? builtin.fee,
      builtin: true,
      overridden: !!o.bodyHtml,
      fields: o.fields || Object.keys(DEFAULTS[id] || {}).map(k => ({ key: k, label: k })),
      defaults: o.defaults || DEFAULTS[id] || {},
      bodyHtml: o.bodyHtml || rawBodySample(id),
      autoSummaryTable: o.autoSummaryTable !== undefined ? o.autoSummaryTable : true
    };
  }
  if (custom) return { ...custom, builtin: false, overridden: true, defaults: custom.defaults || {}, bodyHtml: custom.bodyHtml || sampleBody(), autoSummaryTable: custom.autoSummaryTable !== false };
  return null;
}

function rawBodySample(id) {
  return `<p>عدّل نص هذا القالب في المحرر، واستخدم الأقواس مثل <b>{employeeName}</b> لعرض بيانات الحقول تلقائياً.</p>`;
}

export function saveEditorTemplate(id, body) {
  const db = loadDB();
  if (!db.templateOverrides) db.templateOverrides = {};
  const builtin = TEMPLATE_LIST.find(t => t.id === id);
  const custom = (db.customTemplates || []).find(t => t.id === id);
  const clean = { name: String(body.name || '').trim(), category: String(body.category || 'عام').trim(), desc: String(body.desc || '').trim(), fee: Math.max(0, Number(body.fee) || 0), fields: Array.isArray(body.fields) ? body.fields.map(f => ({ key: String(f.key).trim(), label: String(f.label).trim() })).filter(f => f.key) : [], defaults: body.defaults || {}, bodyHtml: String(body.bodyHtml || ''), autoSummaryTable: body.autoSummaryTable !== false };
  if (!clean.name) throw new Error('اسم النموذج مطلوب');
  if (builtin) {
    db.templateOverrides[id] = clean;
  } else if (custom) {
    Object.assign(custom, clean);
  } else {
    throw new Error('النموذج غير موجود');
  }
  saveDB();
  audit('template.editor.save', { id });
  return getEditorTemplate(id);
}

export function createCustomTemplate(body) {
  const db = loadDB();
  const seq = nextSeq('customTemplate');
  const clean = { id: 'ct' + seq, name: String(body.name || '').trim(), category: String(body.category || 'عام').trim(), desc: String(body.desc || '').trim(), fee: Math.max(0, Number(body.fee) || 0), fields: Array.isArray(body.fields) ? body.fields.map(f => ({ key: String(f.key).trim(), label: String(f.label).trim() })).filter(f => f.key) : [], defaults: body.defaults || {}, bodyHtml: String(body.bodyHtml || ''), autoSummaryTable: body.autoSummaryTable !== false };
  if (!clean.name) throw new Error('اسم النموذج مطلوب');
  if (!clean.bodyHtml) throw new Error('نص القالب مطلوب');
  if (!db.customTemplates) db.customTemplates = [];
  db.customTemplates.push(clean);
  saveDB();
  audit('template.editor.create', { id: clean.id });
  return clean;
}

export function deleteCustomTemplate(id) {
  const db = loadDB();
  const idx = (db.customTemplates || []).findIndex(t => t.id === id);
  if (idx >= 0) {
    db.customTemplates.splice(idx, 1);
    saveDB();
    audit('template.editor.delete', { id });
    return { ok: true };
  }
  if (db.templateOverrides[id]) {
    delete db.templateOverrides[id];
    saveDB();
    audit('template.editor.revert', { id });
    return { ok: true };
  }
  throw new Error('النموذج غير موجود');
}

const esc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function docShell({ title, body, company, doc }) {
  const d = doc || {};
  const font = (d.font || '').trim() || "'Segoe UI', Tahoma, 'Times New Roman', serif";
  const fSize = Number(d.fontSize) || 14;
  const txtColor = (d.color || '').trim() || '#111111';
  const accent = (d.accent || '').trim() || '#0b5394';
  const logoHtml = company.logo ? `<img src="${company.logo}" alt="شعار المنشأة" style="max-height:64px;display:inline-block;vertical-align:middle;margin-bottom:4px"/>` : '';
  // توحيد عرض التواريخ بالترتيب يوم/شهر/سنة لمنع انعكاس اليوم والشهر
  body = String(body || '').replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (m, y, mo, d2) => `${d2}/${mo}/${y}`);
  const refNo = (company.docNo || '').trim() ||
    `HR/${esc(company.cr ? company.cr.slice(-4) : '0000')}/${new Date().getFullYear()}`;
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/>
<title>${esc(title)}</title>
<style>
  @page { margin: 2cm; }
  * { box-sizing: border-box; }
  body { font-family: ${font}; color: ${txtColor}; margin: 0; font-size: ${fSize}px; line-height: 1.9; }
  .head { text-align: center; border-bottom: 3px solid ${accent}; padding-bottom: 12px; margin-bottom: 22px; }
  .head h1 { margin: 0 0 2px; color: ${accent}; font-size: 26px; }
  .head .sub { color: #555; font-size: 13px; }
  .doc-title { text-align:center; font-size:20px; font-weight:bold; margin: 8px 0 16px; }
  .meta { display:flex; justify-content:space-between; font-size:13px; color:#444; margin-bottom:14px; }
  p { margin: 8px 0; }
  .sig { display:flex; justify-content:space-between; margin-top: 46px; gap: 20px; }
  .sig .box { text-align:center; }
  .sig .line { border-bottom:1px solid #666; width: 200px; margin-top: 40px; display:inline-block; }
  table { width:100%; border-collapse: collapse; margin:10px 0; font-size:13px; }
  th, td { border:1px solid #999; padding:6px 8px; text-align:right; }
  th { background:#eef3fa; }
  .footer { margin-top: 30px; text-align:center; font-size:12px; color:#777; }
  .hl { background:#fff8e1; padding: 6px 10px; border-right: 4px solid #f9a825; margin: 10px 0; font-size: 13px; }
</style></head><body>
<div class="head">
  ${logoHtml}
  <h1>${esc(company.name || '')}</h1>
  <div class="sub">${esc(company.cr ? 'س.ت ' + company.cr : '')} ${esc(company.phone ? 'هاتف: ' + company.phone : '')} ${esc(company.email ? ' - ' + company.email : '')}</div>
</div>
<div class="doc-title">${esc(title)}</div>
<div class="meta"><span>الرقم المرجعي: ${esc(refNo)}</span><span>التاريخ: ${hijriDate()}</span></div>
${body}
<div class="footer">هذه الوثيقة صادرة من قسم الموارد البشرية - ${esc(company.name || '')}</div>
</body></html>`;
}

function emptyRow() { return '<tr><td colspan="2" style="color:#bbb;text-align:center">—</td></tr>'; }

function kvRow(k, v) { return `<tr><td style="width:35%;background:#f6f8fb;font-weight:bold">${k}</td><td>${esc(v)}</td></tr>`; }

// ---------- تكوين بيانات النموذج من المدخلات ----------
export const DEFAULTS = {
  offer_letter: { candidateName: '', jobNo: '', jobTitle: '', department: '', startDate: '', workCity: '', salary: '', benefits: '', contractType: 'محدد المدة', probation: '3 أشهر', sigTitle: '', sigName: '' },
  employment_contract: { employeeName: '', jobNo: '', idNumber: '', jobTitle: '', department: '', startDate: '', endDate: '', salaryBasic: '', salaryHousing: '', salaryTransport: '', contractType: 'محدد المدة', workHours: '8 ساعات يومياً - 48 أسبوعياً', probation: '3 أشهر', extras: '', sigTitle: '', sigName: '' },
  appointment_letter: { employeeName: '', jobNo: '', jobTitle: '', department: '', startDate: '', endDate: '', salary: '', sigTitle: '', sigName: '' },
  termination_letter: { employeeName: '', jobNo: '', idNumber: '', jobTitle: '', lastDay: '', reasonText: '', noticeDays: '', eosAmount: '', eosNote: '', sigTitle: '', sigName: '' },
  settlement_letter: { employeeName: '', idNumber: '', lastDay: '', eosAmount: '', leaveAmount: '', noticeAmount: '', otherAdd: '', totalAmount: '', deductions: '', netAmount: '', receiptNote: '', sigTitle: '', sigName: '' },
  service_certificate: { employeeName: '', jobNo: '', idNumber: '', jobTitle: '', startDate: '', endDate: '', leavingReason: '', conductNote: '', sigTitle: '', sigName: '' },
  salary_certificate: { employeeName: '', jobNo: '', idNumber: '', jobTitle: '', salary: '', date: '', sigTitle: '', sigName: '' },
  warning_letter: { employeeName: '', idNumber: '', violation: '', date: '', level: 'الإنذار الأول', penalty: '', legalNote: '', sigTitle: '', sigName: '' },
  leave_request: { employeeName: '', jobNo: '', idNumber: '', leaveType: 'إجازة سنوية', fromDate: '', toDate: '', days: '', balanceAfter: '', notes: '', sigTitle: '', sigName: '' },
  dismissal_final: { employeeName: '', idNumber: '', violation: '', date: '', procedureNote: '', lastDay: '', rightsNote: '', sigTitle: '', sigName: '' },
  end_letter_general: { employeeName: '', jobNo: '', idNumber: '', jobTitle: '', lastDay: '', reason: '', noticeDays: '', sigTitle: '', sigName: '' },
  exit_interview: { employeeName: '', jobNo: '', idNumber: '', jobTitle: '', lastDay: '', reasonLeaving: '', feedback: '', suggestions: '', rehire: 'نعم', sigTitle: '', sigName: '' },
  payroll_slip: { employeeName: '', jobNo: '', idNumber: '', month: '', basic: '', housing: '', transport: '', other: '', overtime: '', bonus: '', gosi: '', dedOther: '', net: '', sigTitle: '', sigName: '' }
};

// ---------- توليد الوثائق ----------
// مُصيّر النماذج المخصصة/المعدّلة: نص حر مع أقواس {حقل} + جدول ملخص اختياري
export function renderEditable(def, data) {
  const db = loadDB();
  const company = db.settings.company;
  const merged = { ...(def.defaults || {}), ...(data || {}) };
  const specials = buildSpecials(company, merged);

  let summary = '';
  if (def.autoSummaryTable !== false && Array.isArray(def.fields)) {
    const rows = def.fields
      .map(f => ({ label: f.label || f.key, value: merged[f.key] }))
      .filter(x => x.value != null && String(x.value).trim() !== '');
    if (rows.length) {
      summary = '<table>' + rows.map(r => kvRow(esc(r.label), String(r.value))).join('') + '</table>';
    }
  }

  let html = String(def.bodyHtml || '');
  html = html.replace(/\{([a-zA-Z0-9_.-]+)\}/g, (m, key) => {
    if (key in specials) {
      // الشعار/الوسوم المصممة تبقى كما هي، وبقية البيانات تُنقّى
      return key === 'company.logo' ? specials[key] : esc(specials[key]);
    }
    return esc(merged[key] == null ? '' : merged[key]);
  });

  return docShell({ title: def.name, body: summary + html, company, doc: db.settings.doc || {} });
}

export function renderTemplate(templateId, data, extra = {}) {
  const db = loadDB();
  // النماذج المخصصة أو المعدّلة من المحرر
  const custom = (db.customTemplates || []).find(t => t.id === templateId);
  const override = db.templateOverrides ? db.templateOverrides[templateId] : null;
  if (custom || override) {
    const def = getEditorTemplate(templateId);
    return renderEditable(def, data || {});
  }

  const tpl = getTemplate(templateId);
  if (!tpl) throw new Error('النموذج غير موجود');
  const company = db.settings.company;

  // المسؤولون (مسّميات قابلة للتغيير + أسماء) مع إمكانية التجاوز من النموذج
  const mgrs = managersOf(company);
  const sigT = (i) => (merged['signatory' + i + '.title'] || '').trim() || (mgrs[i] ? mgrs[i].title : '') || '';
  const sigN = (i) => (merged['signatory' + i + '.name'] || '').trim() || (mgrs[i] ? mgrs[i].name : '') || '';
  const sTitle = (i) => sigT(i);
  const sName = (i) => sigN(i);
  const sLabel = (i) => { const n = sName(i); return n ? `${n} — التوقيع والختم` : 'التوقيع والختم'; };
  const signBox = (i) => `<div class="box">${esc(sTitle(i))}<div class="line"></div><div>${esc(sLabel(i))}</div></div>`;
  const signRow = (...is) => `<div class="sig">${is.map(i => signBox(i)).join('')}</div>`;

  const merged = { ...DEFAULTS[templateId], ...(data || {}) };
  // تجاوز المسمى/الاسم في خانة التوقيع (يُطبق على صندوقي التوقيع)
  if (String(merged.sigTitle || '').trim()) { merged['signatory0.title'] = merged.sigTitle; merged['signatory1.title'] = merged.sigTitle; }
  if (String(merged.sigName || '').trim()) { merged['signatory0.name'] = merged.sigName; merged['signatory1.name'] = merged.sigName; }
  const benefits = String(merged.benefits || '').split('\n').filter(Boolean).map(b => `<li>${esc(b)}</li>`).join('');

  let body = '';

  if (templateId === 'offer_letter') {
    body = `
<p>السلام عليكم ورحمة الله وبركاته،</p>
<p>يسر <b>${esc(company.name)}</b> أن تقدم لكم <b>عرضاً وظيفياً</b> للعمل لديها وفق التفاصيل التالية:</p>
<table>${kvRow('المرشح / المرشحة', merged.candidateName)}${kvRow('الرقم الوظيفي', merged.jobNo)}${kvRow('المسمى الوظيفي', merged.jobTitle)}${kvRow('القسم', merged.department)}${kvRow('نوع العقد', merged.contractType)}${kvRow('تاريخ المباشرة المتوقع', merged.startDate)}${kvRow('مقر العمل', merged.workCity)}${kvRow('الراتب الشهري', merged.salary)}${kvRow('فترة التجربة', merged.probation)}${emptyRow()}</table>
<div class="hl"><b>المزايا:</b> ${benefits ? `<ul>${benefits}</ul>` : esc(merged.benefits) || '—'}</div>
<p>يرجى التفضل بالرد على هذا العرض خلال <b>سبعة أيام</b> من تاريخه، على أن يُعد هذا العرض ملغياً في حال عدم الرد خلال المدة المذكورة.</p>
<p>وتقبلوا فائق الاحترام والتقدير،</p>
${signRow(0)}`;
  }

  if (templateId === 'employment_contract') {
    const clauses = [
      'يبدأ هذا العقد ويحدد نوعه وفق مدة العقد المتفق عليها وتاريخ المباشرة المبين أعلاه.',
      'يخضع الطرفان لأحكام نظام العمل ولائحته التنفيذية في المملكة العربية السعودية، وما يطرأ عليها من تعديلات.',
      'يلتزم صاحب العمل بصرف الأجر المتفق عليه شهرياً في الموعد المحدد، وبعدم حسم أي جزء منه إلا لما يقرره النظام.',
      'ساعات العمل الرسمية: ' + esc(merged.workHours),
      'فترة التجربة: ' + esc(merged.probation) + '، ويجوز لأي طرف إنهاء العقد خلالها دون مكافأة نهاية خدمة مع صرف المستحقات النظامية.',
      'يستحق الموظف الإجازات المقررة نظاماً، ويحق له الحصول على إجازة سنوية مقدارها لا يقل عن المقرر في النظام (21 يوماً وتزداد إلى 30 بعد خمس سنوات خدمة متصلة).',
      'يحق للموظف مكافأة نهاية الخدمة وفق المادة 84 من نظام العمل وتحسب على أساس آخر أجر مستحق.',
      'يلتزم الموظف بالمحافظة على أسرار العمل وعدم إفشائها، ويطبق بحقه الجزاءات حسب لائحة تنظيم العمل المعتمدة.'
    ].map(c => `<p>${c}</p>`).join('');
    body = `
<p>أُبرم هذا العقد في يوم <b>${hijriDate()}</b> بين كل من:</p>
<table>${kvRow('صاحب العمل', company.name)}${kvRow('الموظف / الموظفة', merged.employeeName)}${kvRow('الرقم الوظيفي', merged.jobNo)}${kvRow('رقم الهوية / الإقامة', merged.idNumber)}${kvRow('المسمى الوظيفي', merged.jobTitle)}${kvRow('القسم', merged.department)}${kvRow('تاريخ المباشرة', merged.startDate)}${kvRow('تاريخ انتهاء العقد', merged.endDate || 'غير محدد المدة')}${kvRow('نوع العقد', merged.contractType)}${kvRow('الراتب الأساسي', merged.salaryBasic)}${kvRow('بدل السكن', merged.salaryHousing)}${kvRow('بدل المواصلات', merged.salaryTransport)}${emptyRow()}</table>
<div class="hl"><b>بنود العقد:</b></div>
${clauses}
${merged.extras ? `<p><b>شروط إضافية:</b></p><p>${esc(merged.extras)}</p>` : ''}
<p>وقد اطلع الطرفان على جميع البنود ووقعا عليه محررين منه نسختين.</p>
<div class="sig"><div class="box">الموظف<div class="line"></div><div>التوقيع</div></div>${signBox(0)}</div>`;
  }

  if (templateId === 'appointment_letter') {
    body = `
<p>السيد / السيدة: <b>${esc(merged.employeeName)}</b></p>
<p>نفيدكم بصدور قرار تعيينكم لدينا بالوظيفة <b>«${esc(merged.jobTitle)}»</b> بإدارة <b>${esc(merged.department)}</b>.</p>
<table>${kvRow('اسم الموظف', merged.employeeName)}${kvRow('الرقم الوظيفي', merged.jobNo)}${kvRow('المسمى الوظيفي', merged.jobTitle)}${kvRow('القسم', merged.department)}${kvRow('تاريخ بداية التعيين', merged.startDate)}${kvRow('الراتب الشهري', merged.salary)}${emptyRow()}</table>
<p>ويرجى الحضور في الموعد المذكور لاستكمال إجراءات التعيين وتوقيع العقد مع إحضار المستندات المطلوبة.</p>
<div class="sig"><div class="box">${sTitle(1)}<div class="line"></div><div>${sLabel(1).replace('— التوقيع والختم', '— التوقيع')}</div></div></div>`;
  }

  if (templateId === 'termination_letter') {
    body = `
<p>السيد / السيدة: <b>${esc(merged.employeeName)}</b>${merged.jobNo ? ` <span style="color:#555;font-size:12px">(الرقم الوظيفي: ${esc(merged.jobNo)})</span>` : ''}</p>
<p>نفيدكم بأنه قد تقرر <b>إنهاء علاقة العمل</b> بالمنشأة، وتسري مفاعيله اعتباراً من تاريخ <b>${esc(merged.lastDay)}</b>، وذلك للأسباب التالية:</p>
<p>${esc(merged.reasonText)}</p>
${merged.noticeDays ? `<div class="hl"><b>فترة الإشعار:</b> ${esc(merged.noticeDays)}، ولم يُرَ التنازل عنها، فسيتم صرف بدل الإشعار المستحق وفق المادة 76 من نظام العمل.</div>` : ''}
${merged.eosAmount ? `<div class="hl"><b>المستحقات:</b> ${esc(merged.eosAmount)} (مكافأة نهاية الخدمة والمستحقات الأخرى حسب المادة 84/88). ${esc(merged.eosNote)}</div>` : ''}
<p>نشكركم على ما قدمتموه خلال فترة العمل، وتتمنى لكم التوفيق في مسيرتكم القادمة.</p>
${signBox(1)}`;
  }

  if (templateId === 'settlement_letter') {
    body = `
<p>أُقر أنا الموظف/ة: <b>${esc(merged.employeeName)}</b> أنهى علاقة العمل بالمنشأة اعتباراً من تاريخ <b>${esc(merged.lastDay)}</b>، وقد استلمت المستحقات التالية:</p>
<table>
${kvRow('مكافأة نهاية الخدمة', merged.eosAmount)}
${kvRow('رصيد الإجازات غير المستهلكة', merged.leaveAmount)}
${kvRow('بدل الإشعار / التعويض', merged.noticeAmount)}
${kvRow('إضافات أخرى', merged.otherAdd)}
${kvRow('إجمالي المستحقات', merged.totalAmount)}
${kvRow('الخصومات', merged.deductions)}
${kvRow('صافي المبلغ المستلم', merged.netAmount)}
</table>
${merged.receiptNote ? `<div class="hl">${esc(merged.receiptNote)}</div>` : ''}
<p>وبتوقيعي على هذه المخالصة أقر بأنني استلمت كافة حقوقي النظامية والمستحقة لي حتى تاريخ نهاية الخدمة، ولا يحق لي المطالبة بأي مبالغ أخرى مرتبطة بفترة العمل لديها.</p>
<div class="sig"><div class="box">الموظف<div class="line"></div><div>التوقيع</div></div><div class="box">${sTitle(1)}<div class="line"></div><div>${sLabel(1).replace('— التوقيع والختم', '— التوقيع')}</div></div></div>`;
  }

  if (templateId === 'service_certificate') {
    const dur = merged.startDate && merged.endDate ? serviceDuration(merged.startDate, merged.endDate) : null;
    body = `
<p>تصدر المنشأة هذه الشهادة لمن يهمه الأمر، وتفيد بأن:</p>
<table>${kvRow('الموظف/ة', merged.employeeName)}${kvRow('الرقم الوظيفي', merged.jobNo)}${kvRow('رقم الهوية / الإقامة', merged.idNumber)}${kvRow('المسمى الوظيفي', merged.jobTitle)}${kvRow('تاريخ الالتحاق بالعمل', merged.startDate)}${kvRow('تاريخ نهاية الخدمة', merged.endDate)}${dur ? kvRow('مدة الخدمة', durationLabel(dur.years, dur.months, dur.days)) : ''}${kvRow('سبب ترك العمل', merged.leavingReason)}${emptyRow()}</table>
<p>${esc(merged.conductNote || 'وقد كان سلوك الموظف/ة خلال فترة العمل حسن السيرة والسلوك.')}</p>
${signBox(1)}`;
  }

  if (templateId === 'salary_certificate') {
    body = `
<p>نفيدكم علماً بأن الموظف/ة: <b>${esc(merged.employeeName)}</b> (الرقم الوظيفي: <b>${esc(merged.jobNo || '—')}</b>) رقم الهوية / الإقامة <b>${esc(merged.idNumber)}</b> يعمل لدينا بوظيفة <b>${esc(merged.jobTitle)}</b>.</p>
<table><tr><th colspan="2">إثبات الراتب الشهري</th></tr>${kvRow('الإجمالي الشهري', merged.salary)}${kvRow('تاريخ الإصدار', merged.date || fmtDate(new Date().toISOString().slice(0,10)))}${emptyRow()}</table>
<p>وقد أُعدت هذه الشهادة بناءً على طلبه، وتكون صالحة لمدة <b>30 يوماً</b> من تاريخها، وللاستعلام يمكنكم التواصل مع قسم الموارد البشرية.</p>
${signBox(1)}`;
  }

  if (templateId === 'warning_letter') {
    body = `
<p>السيد / السيدة: <b>${esc(merged.employeeName)}</b></p>
<p>إشارةً إلى لائحة تنظيم العمل المعتمدة بالمنشأة، نوجه إليكم <b>${esc(merged.level)}</b> وذلك للأسباب التالية:</p>
<p>${esc(merged.violation)}</p>
<p><b>تاريخ المخالفة:</b> ${esc(merged.date)}</p>
${merged.penalty ? `<div class="hl"><b>الإجراء المقرر:</b> ${esc(merged.penalty)}</div>` : ''}
${merged.legalNote ? `<div class="hl">${esc(merged.legalNote)}</div>` : `<div class="hl">ووفقاً للمادة 72 من نظام العمل يحق لكم التظلم من هذا القرار كتابةً خلال ثلاثين يوماً من تاريخ الإبلاغ.</div>`}
<div class="sig"><div class="box">${sTitle(1)}<div class="line"></div><div>${sLabel(1).replace('— التوقيع والختم', '— التوقيع')}</div></div><div class="box">إقرار الموظف بالاستلام<div class="line"></div><div>التوقيع</div></div></div>`;
  }

  if (templateId === 'leave_request') {
    body = `
<p>أرجو التكرم بالموافقة على منحي إجازة <b>${esc(merged.leaveType)}</b> وفق التفاصيل التالية:</p>
<table>${kvRow('الاسم', merged.employeeName)}${kvRow('الرقم الوظيفي', merged.jobNo)}${kvRow('رقم الهوية / الإقامة', merged.idNumber)}${kvRow('نوع الإجازة', merged.leaveType)}${kvRow('تاريخ البدء', merged.fromDate)}${kvRow('تاريخ الانتهاء', merged.toDate)}${kvRow('عدد الأيام', merged.days)}${kvRow('الرصيد المتبقي بعد الإجازة', merged.balanceAfter)}${emptyRow()}</table>
${merged.notes ? `<p><b>ملاحظات:</b> ${esc(merged.notes)}</p>` : ''}
<div style="display:flex;justify-content:space-between;margin-top:40px"><div>توقيع الموظف: ________</div><div>موافقة ${sTitle(0)}: ________</div></div>`;
  }

  if (templateId === 'dismissal_final') {
    body = `
<p>السيد / السيدة: <b>${esc(merged.employeeName)}</b></p>
<p>نفيدكم بقرار المنشأة <b>فسخ عقد العمل</b> وفقاً لأحكام المادة (80) من نظام العمل، اعتباراً من تاريخ <b>${esc(merged.lastDay)}</b>، وذلك للأسباب التالية:</p>
<p>${esc(merged.violation)}</p>
${merged.procedureNote ? `<div class="hl">${esc(merged.procedureNote)}</div>` : `<div class="hl">وقد سبق هذا القرار اتخاذ الإجراءات النظامية من تحقيق مع الموظف وسماع أقواله وإبلاغه كتابة، مع مراعاة أحكام المادتين (72) و(80).</div>`}
<p>علماً بأن صرف المستحقات النظامية (رصيد الإجازات والرواتب المتأخرة دون غيرها) سيتم في المواعيد النظامية، وتُسجل هذه الحالة في المنصة الوطنية (قوى).</p>
${signBox(1)}`;
  }

  if (templateId === 'end_letter_general') {
    body = `
<p>السيد / السيدة: <b>${esc(merged.employeeName)}</b></p>
<p>نفيدكم بنية المنشأة الإنهاء علاقة العمل بالمنشأة وفق المدة النظامية المتبعة، وأن آخر يوم عمل سيكون بتاريخ <b>${esc(merged.lastDay)}</b>.</p>
<table>${kvRow('الموظف/ة', merged.employeeName)}${kvRow('الرقم الوظيفي', merged.jobNo)}${kvRow('رقم الهوية / الإقامة', merged.idNumber)}${kvRow('المسمى الوظيفي', merged.jobTitle)}${kvRow('سبب الإنهاء', merged.reason)}${merged.noticeDays ? kvRow('فترة الإشعار', merged.noticeDays) : ''}${emptyRow()}</table>
<p>وسيتم صرف كافة المستحقات النظامية خلال المدة المقررة في المادة (88) من نظام العمل.</p>
${signBox(1)}`;
  }

  if (templateId === 'exit_interview') {
    body = `
<p><b>تهدف هذه الاستمارة إلى معرفة أسباب مغادرة الموظف لتطوير بيئة العمل، وتُعامل إجاباتها بسرية تامة.</b></p>
<table>${kvRow('الاسم (اختياري)', merged.employeeName)}${kvRow('الرقم الوظيفي', merged.jobNo)}${kvRow('رقم الهوية / الإقامة', merged.idNumber)}${kvRow('المسمى الوظيفي', merged.jobTitle)}${kvRow('آخر يوم عمل', merged.lastDay)}${emptyRow()}</table>
<p><b>1. السبب الرئيسي لترك العمل:</b><br/>${esc(merged.reasonLeaving)}</p>
<p><b>2. ما تقييمك للبيئة والإدارة خلال فترة العمل:</b><br/>${esc(merged.feedback)}</p>
<p><b>3. اقتراحاتك للتطوير:</b><br/>${esc(merged.suggestions)}</p>
<p><b>4. هل ترغب بالعودة للعمل مستقبلاً؟</b> ${esc(merged.rehire)}</p>
<div class="sig"><div class="box">الموظف<div class="line"></div><div>التوقيع</div></div><div class="box">${sTitle(1)}<div class="line"></div><div>${sLabel(1).replace('— التوقيع والختم', '— التوقيع')}</div></div></div>`;
  }

  if (templateId === 'payroll_slip') {
    body = `
<p><b>كشف راتب شهر:</b> ${esc(merged.month)}${merged.jobNo ? ` <span style="color:#555;font-size:12px">— الرقم الوظيفي: ${esc(merged.jobNo)}</span>` : ''}</p>
<table><tr><th colspan="3">تفاصيل الراتب</th></tr>
<tr><th>الإضافات</th><th>الخصومات</th><th class="no"></th></tr>
${kvRow('الراتب الأساسي', merged.basic)}${kvRow('الخصم (التأمينات/أخرى)', merged.dedOther)}
${kvRow('بدل السكن', merged.housing)}${kvRow('التأمينات الاجتماعية', merged.gosi)}
${kvRow('بدل المواصلات', merged.transport)}${emptyRow()}
${kvRow('بدلات أخرى', merged.other)}${emptyRow()}
${kvRow('الساعات الإضافية', merged.overtime)}${emptyRow()}
${kvRow('المكافآت', merged.bonus)}${emptyRow()}
<tr><th>إجمالي</th><th></th><th></th></tr>
<tr><td colspan="2" style="background:#e8f5e9;font-weight:bold">صافي الراتب المستحق: ${esc(merged.net)}</td></tr></table>
<p>ملاحظة: في حال وجود اعتراض على هذا الكشف يرجى مراجعة قسم الموارد البشرية خلال الفترة النظامية.</p>
<div class="sig"><div class="box">${sTitle(1)}<div class="line"></div><div>${sLabel(1).replace('— التوقيع والختم', '— التوقيع')}</div></div></div>`;
  }

  return docShell({ title: tpl.name, body, company, doc: db.settings.doc || {} });
}

// ---------- توليد ملف Word (.doc) ----------
export function wordBlob(html) {
  const styleMatch = html.match(/<style[^>]*>([\s\S]*?)<\/style>/);
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/);
  const styleContent = styleMatch ? styleMatch[1] : '';
  const bodyContent = bodyMatch ? bodyMatch[1] : html;
  const styled = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><?mso-application progid="Word.Document"?>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"/><title>Document</title><style>${styleContent}
@page{size:A4;margin:2cm}</style></head>
<body dir="rtl">${bodyContent}</body></html>`;
  return Buffer.from('\ufeff' + styled, 'utf8');
}

// ---------- نقطة التحميل (بدون دفع) ----------
export function renderDownloadDoc(templateId, data, extra = {}) {
  const html = renderTemplate(templateId, data, extra);
  return { html, buffer: wordBlob(html) };
}