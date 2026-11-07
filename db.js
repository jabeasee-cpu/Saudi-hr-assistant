import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// مسار قاعدة البيانات قابل للتخصيص عبر متغير البيئة DB_PATH
// (مفيد للقرص الدائم في Render أو مجلد بيانات على VPS)
const DATA_DIR = process.env.DB_PATH
  ? path.dirname(process.env.DB_PATH)
  : path.join(__dirname, 'data');
const DB_FILE = process.env.DB_PATH ? process.env.DB_PATH : path.join(DATA_DIR, 'db.json');

const defaultDB = () => ({
  version: 1,
  createdAt: new Date().toISOString(),
  settings: {
    company: {
      name: 'شركة ناشئة',
      nationalAddress: '',
      phone: '',
      email: '',
      cr: '',
      vat: '',
      logo: '',
      managers: [
        { title: 'المدير العام', name: '' },
        { title: 'مدير الموارد البشرية', name: '' }
      ]
    },
    gosi: {
      employeeRate: 9.75,
      employerRate: 9.75,
      appliedOnHousing: true
    },
    leave: {
      annualDays: 21,
      annualDaysAfter5Years: 30,
      sickFullPayDays: 30,
      sickThreeQuarterDays: 60,
      sickHalfPayDays: 30,
      maternityWeeks: 12
    },
    overtime: {
      premiumRate: 1.5,
      monthlyHours: 240,
      hoursPerDay: 8,
      daysPerMonth: 30
    },
    payroll: {
      maxDeductionPct: 50,
      workInjuryPercent: 2 // تشمل غير السعودي
    },
    payments: {
      provider: 'paytabs',
      currency: 'SAR',
      demoEnabled: true,
      demoSecret: 'demo-pass-2024'
    },
    admin: {
      username: 'admin',
      salt: '',
      hash: ''
    },
    templateFees: {
      offer_letter: 25,
      employment_contract: 30,
      termination_letter: 25,
      settlement_letter: 25,
      service_certificate: 15,
      salary_certificate: 15,
      warning_letter: 20,
      leave_request: 10,
      exit_interview: 15,
      payroll_slip: 10
    }
  },
  sequences: { employee: 2000, payroll: 1, attendance: 1, settlement: 1, purchase: 1, session: 100 },
  employees: [],
  attendance: [],
  payrolls: [],
  leaves: [],
  settlements: [],
  purchases: [],
  paySessions: [],
  audit: [],
  // محرر القوالب: تجاوزات على النماذج الجاهزة + نماذج مخصصة
  templateOverrides: {},
  customTemplates: []
});

let db = null;

export function loadDB() {
  if (db) return db;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    db = defaultDB();
    saveDB();
  } else {
    try {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      db = { ...defaultDB(), ...parsed };
    } catch (e) {
      console.error('تعذر قراءة قاعدة البيانات، سيتم إنشاء قاعدة جديدة', e.message);
      db = defaultDB();
      saveDB();
    }
  }
  return db;
}

export function saveDB() {
  if (!db) return;
  const tmp = DB_FILE + '.tmp';
  const payload = JSON.stringify(db, null, 2);
  fs.writeFileSync(tmp, payload, 'utf8');
  // OneDrive قد يمسك الملف مؤقتاً أثناء المزامنة → أعد المحاولة لثوانٍ قبل الفشل
  const waitMs = new Int32Array(new SharedArrayBuffer(4));
  for (let attempt = 0; ; attempt++) {
    try {
      fs.renameSync(tmp, DB_FILE);
      return;
    } catch (e) {
      if (attempt >= 10) {
        try { fs.unlinkSync(tmp); } catch {}
        throw e;
      }
      Atomics.wait(waitMs, 0, 0, 150 * (attempt + 1));
    }
  }
}

export function resetDB() {
  db = null;
  loadDB();
  return db;
}

export function nextSeq(key) {
  db.sequences[key] = (db.sequences[key] || 0) + 1;
  return db.sequences[key];
}

export function audit(action, meta = {}) {
  db.audit.push({ at: new Date().toISOString(), action, ...meta });
  if (db.audit.length > 2000) db.audit = db.audit.slice(-1000);
}

export function dbPath() {
  return { dir: DATA_DIR, file: DB_FILE };
}

export function exportJSON() {
  return JSON.stringify(db, null, 2);
}