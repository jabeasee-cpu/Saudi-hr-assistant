const BASE = '/api';

async function req(path, options) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  if (!res.ok) {
    let msg = 'خطأ في الخادم';
    try { const j = await res.json(); msg = j.error || msg; } catch {}
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  get: (p) => req(p),
  post: (p, body) => req(p, { method: 'POST', body: JSON.stringify(body || {}) }),
  put: (p, body) => req(p, { method: 'PUT', body: JSON.stringify(body || {}) }),
  del: (p) => req(p, { method: 'DELETE' })
};

export const fmtSAR = (n) =>
  new Intl.NumberFormat('ar-SA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n || 0)) + ' ريال';

export const fmtNum = (n) =>
  new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 2 }).format(Number(n || 0));

export const fmtDate = (iso) => {
  if (!iso) return '—';
  try { return new Date(iso + 'T00:00:00').toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return iso; }
};

// تاريخ رقمي يوم/شهر/سنة لمنع انعكاس اليوم والشهر
export const fmtDD = (iso) => {
  if (!iso) return '—';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return String(iso);
};

const AR_DIGITS = { '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9','٫':'.' };
// تحويل الأرقام العربية/الفارسية إلى عدد حقيقي
export const parseArNum = (v) => {
  if (v == null || v === '') return NaN;
  const s = String(v).replace(/[٠-٩۰-۹٫]/g, d => AR_DIGITS[d] || d).replace(/,/g, '').trim();
  return Number(s);
};

// صياغة أسماء الوحدات (1/2/3-10/11+) ومدة الخدمة بكلمات عربية صحيحة
const arWord = (n, one, two, threeToTen) => (n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10 ? threeToTen : one));
export const arDurLabel = (years, months, days) => {
  const parts = [];
  if (years) parts.push(years + ' ' + arWord(years, 'سنة', 'سنتان', 'سنوات'));
  if (months) parts.push(months + ' ' + arWord(months, 'شهر', 'شهران', 'أشهر'));
  if (days) parts.push(days + ' ' + arWord(days, 'يوم', 'يومان', 'أيام'));
  return parts.join(' و ');
};

// الرقم الوظيفي للموظف (يُعرض في جميع الأقسام)
export const jobNoOf = (e) => (e && e.jobNo) || (e && e.id) || '';