// ============================================================
// محرك حسابات نظام العمل السعودي
// يعتمد على مواد نظام العمل: 30، 37، 53، 60، 66، 72، 74، 75، 76،
// 77، 80، 81، 84، 86، 87، 88، 92، 111، 117، 152
// ============================================================

// ---------- أدوات التواريخ ----------
export function addYears(d) { return new Date(d); }
export function todayISO() { return new Date().toISOString().slice(0, 10); }

export function diffInDays(fromISO, toISO) {
  const a = new Date(fromISO + 'T00:00:00');
  const b = new Date(toISO + 'T00:00:00');
  return Math.max(0, Math.round((b - a) / 86400000));
}

// حساب مدة الخدمة (سنوات/أشهر/أيام) بين تاريخين
export function serviceDuration(fromISO, toISO) {
  const a = new Date(fromISO + 'T00:00:00');
  const b = new Date(toISO + 'T00:00:00');
  if (b < a) return { years: 0, months: 0, days: 0, totalDays: 0 };
  let years = b.getFullYear() - a.getFullYear();
  let months = b.getMonth() - a.getMonth();
  let days = b.getDate() - a.getDate();
  if (days < 0) {
    months -= 1;
    const prevMonthLast = new Date(b.getFullYear(), b.getMonth(), 0).getDate();
    days += prevMonthLast;
  }
  if (months < 0) { years -= 1; months += 12; }
  const totalDays = diffInDays(fromISO, toISO);
  return { years, months, days, totalDays };
}

// صياغة أسماء الوحدات حسب العدد (1/2/3-10/11+)
export function arCountWord(n, one, two, threeToTen) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return threeToTen;
  return one;
}

// مدة الخدمة بكلمات عربية صحيحة: "8 سنوات و3 أشهر و19 يوماً"
export function durationLabel(years, months, days) {
  const parts = [];
  if (years) parts.push(years + ' ' + arCountWord(years, 'سنة', 'سنتان', 'سنوات'));
  if (months) parts.push(months + ' ' + arCountWord(months, 'شهر', 'شهران', 'أشهر'));
  if (days) parts.push(days + ' ' + arCountWord(days, 'يوم', 'يومان', 'أيام'));
  return parts.join(' و ');
}

// ---------- تعريفات أساسية ----------
export const CONTRACT_TYPES = [
  { id: 'fixed', name: 'عقد محدد المدة', desc: 'ينتهي بانتهاء مدته، ويجوز تجديده أو تحوله تلقائياً إلى غير محدد إذا استمر التنفيذ بعد انتهاء مدته، أو جُدد 3 مرات متتالية، أو زاد مجموع المدد عن 4 سنوات.' },
  { id: 'indefinite', name: 'عقد غير محدد المدة', desc: 'لا يرتبط بمدة زمنية، ولا يُنهى إلا بسبب مشروع. يختص به السعودي فقط؛ فغير السعودي يجب أن يكون عقده محدد المدة (المادة 37).' },
  { id: 'seasonal', name: 'عقد موسمي', desc: 'يسري خلال موسمي الحج والعمرة فقط، وأعمار العمال بين 25-48 عاماً عدا الأطباء.' },
  { id: 'temporary', name: 'عقد مؤقت', desc: 'أداء عمل محدد خلال مدة لا تتجاوز 3 أشهر قابلة للتمديد، ولا تتجاوز الإقامة 6 أشهر في السنة الواحدة.' },
  { id: 'task', name: 'عقد لمهمة محددة', desc: 'ينتهي باكتمال العمل المحدد، مع ذكر وصفه أو مقداره تحديداً في وثيقة العقد.' },
  { id: 'parttime', name: 'عقد دوام جزئي', desc: 'ألا تزيد ساعات العمل في المجمل عن 8 ساعات يومياً أو 48 ساعة أسبوعياً، ويشترط موافقة منشأة الدوام الكامل إذا كانت الجهة منافسة.' },
  { id: 'training', name: 'عقد تأهيل وتدريب', desc: 'لتأهيل شخص غير عامل على مهنة معينة، ويجوز إلزام المتدرب بالعمل مدة مماثلة لمدة التدريب.' },
  { id: 'flexible', name: 'عقد عمل مرن', desc: 'يخص العمل بالساعة، ويقتصر على السعوديين، حد أدنى 25 ريالاً للساعة، لا يلزم بتعويض الإجازات أو مكافأة نهاية الخدمة، التعاقد عبر منصة مرن.' },
  { id: 'maritime', name: 'عقد بحري', desc: 'عقد بين صاحب سفينة وبحارتها، يحدد بمدة أو رحلة سفر، وتسري عليه أحكام الباب الحادي عشر.' },
  { id: 'remote', name: 'عقد عن بعد', desc: 'يوثق في منصة العمل عن بعد ثم قوى والتأمينات، ولا فرق في النطاقات والإجازات ونهاية الخدمة.' }
];

// حالات إنهاء العقد (المادة 74 + مكملات)
export const TERMINATION_REASONS = [
  { id: 'mutual', name: 'الإنهاء بالتراضي (اتفاق الطرفين)', art: 'م74-1', eosRule: 'full' },
  { id: 'expiry', name: 'انتهاء مدة العقد', art: 'م74-2', eosRule: 'full' },
  { id: 'unilateral', name: 'إنهاء بإرادة أحد الطرفين (عقود غير محددة)', art: 'م74-3 / م75', eosRule: 'full' },
  { id: 'resignation', name: 'استقالة الموظف', art: 'م74-4 / م84', eosRule: 'resignation' },
  { id: 'retirement', name: 'بلوغ سن التقاعد', art: 'م74-5', eosRule: 'full' },
  { id: 'force_majeure', name: 'القوة القاهرة', art: 'م74-6', eosRule: 'full' },
  { id: 'closure', name: 'إغلاق المنشأة نهائياً', art: 'م74-7', eosRule: 'full' },
  { id: 'activity_end', name: 'إنهاء النشاط', art: 'م74-8', eosRule: 'full' },
  { id: 'bankruptcy', name: 'الإفلاس', art: 'م74-9', eosRule: 'full' },
  { id: 'art77_employer', name: 'إنهاء بلا سبب مشروع (من طرف صاحب العمل)', art: 'م77', eosRule: 'full' },
  { id: 'art81_employee', name: 'ترك العمل لإخلال صاحب العمل بالتزاماته', art: 'م81', eosRule: 'full' },
  { id: 'art87_female', name: 'إنهاء العاملة (زواج/وضع)', art: 'م87', eosRule: 'full' },
  { id: 'art80_misconduct', name: 'فسخ العقد بذنب الموظف', art: 'م80', eosRule: 'none' },
  { id: 'art53_probation', name: 'إنهاء خلال فترة التجربة', art: 'م53', eosRule: 'none' },
  { id: 'death', name: 'وفاة الموظف', art: 'م74/م84', eosRule: 'full' }
];

export const NOTICE_RULES = {
  indefinite_monthly: { employee: 30, employer: 60, note: 'العقد غير محدد المدة وبراتب شهري (م75)' },
  indefinite_other: { employee: 30, employer: 30, note: 'العقد غير محدد المدة وبراتب غير شهري (م75)' },
  fixed_term: { employee: 30, employer: 60, note: 'عقد محدد المدة - إشعار عدم التجديد (م74-2)' }
};

// ---------- الحسابات المالية الأساسية ----------
export function dayWage(totalSalary, days = 30) { return totalSalary / days; }
export function hourWage(totalSalary, days = 30, hours = 8) { return dayWage(totalSalary, days) / hours; }
export function minuteWage(totalSalary, days = 30, hours = 8) { return hourWage(totalSalary, days, hours) / 60; }

// خصم الغياب والتأخير (من دليل الحضور والانصراف)
export function calcAttendanceDeductions({ totalSalary, absentDays = 0, lateHours = 0, lateMinutes = 0, days = 30, hours = 8 }) {
  const d = dayWage(totalSalary, days);
  const h = d / hours;
  const m = h / 60;
  return {
    absDeduction: Number((d * absentDays).toFixed(2)),
    lateDeduction: Number((h * lateHours + m * lateMinutes).toFixed(2)),
    dayWage: Number(d.toFixed(2)),
    hourWage: Number(h.toFixed(2)),
    minuteWage: Number(m.toFixed(2))
  };
}

// الساعات الإضافية (م151/م164): أجر الساعة + 50% من الأجر الأساسي
export function calcOvertime({ basicSalary, totalSalary, hours, mode = 'doc', premium = 0.5, monthlyHours = 240 }) {
  const basicHourly = basicSalary / monthlyHours;
  const totalHourly = totalSalary / monthlyHours;
  let amount, hourly;
  if (mode === 'standard') {
    hourly = basicHourly;
    amount = hours * basicHourly * 1.5;
  } else {
    hourly = totalHourly + basicHourly * premium;
    amount = hours * hourly;
  }
  return { hourly: Number(hourly.toFixed(2)), amount: Number(amount.toFixed(2)), basicHourly: Number(basicHourly.toFixed(2)) };
}

// قسط التأمينات الاجتماعية (خصم الموظف السعودي)
export function gosiEmployeeShare({ isSaudi, basicSalary, housingAllowance = 0, rate = 9.75, appliedOnHousing = true }) {
  if (!isSaudi) return 0;
  const base = appliedOnHousing ? basicSalary + housingAllowance : basicSalary;
  return Number((base * rate / 100).toFixed(2));
}

// الإجازة المرضية (م117): 30 يوم كامل، 60 يوم 75%، 30 يوم 50% حتى 120 يوم
export function calcSickLeave({ dailyWage, sickDays, full = 30, threeQuarter = 60, half = 30 }) {
  let fullDays = Math.min(sickDays, full);
  let threeQ = Math.max(0, Math.min(sickDays - full, threeQuarter));
  let halfD = Math.max(0, sickDays - full - threeQ);
  let total = fullDays * dailyWage + threeQ * dailyWage * 0.75 + halfD * dailyWage * 0.5;
  return {
    fullDays, threeQ, halfD,
    payable: Number(total.toFixed(2)),
    unpaid: Math.max(0, sickDays - full - threeQuarter) * dailyWage,
    used: Math.min(sickDays, full + threeQuarter + half)
  };
}

// ---------- رصيد الإجازة السنوية (م127-129) ----------
// إذا كان العقد 21 يوم: بعد 5 سنوات تبدأ 30 يوماً. إذا نص العقد على 30 فلا تقسيم.
export function calcAnnualLeave({ startDate, endDate, contractAnnual = 21, contractAfter5 = 30, splitAt5 = true }) {
  const dur = serviceDuration(startDate, endDate);
  const totalYears = dur.years + dur.months / 12 + dur.days / 30;

  function scheme(v) { return v / 12; }
  const perMonth21 = contractAnnual / 12;
  const perMonth30 = contractAfter5 / 12;

  let daysAccrued;
  if (!splitAt5 || contractAnnual >= 30) {
    const m = dur.years * 12 + dur.months;
    daysAccrued = m * scheme(contractAnnual) + (dur.days / 30) * scheme(contractAnnual);
  } else {
    const m = dur.years * 12 + dur.months;
    const m21 = Math.min(m, 60);          // أول 60 شهراً بنظام العقد
    const m30 = Math.max(0, m - 60);      // الباقي بنظام 30 يوماً
    const lastScheme = m30 > 0 ? perMonth30 : perMonth21;
    const part = dur.days / 30;
    // الأيام تُوزع على شريحة آخر الشهور إذا تجاوزت الأيام حداً معيناً
    const daysAlloc = part * lastScheme;
    daysAccrued = m21 * perMonth21 + m30 * perMonth30 + daysAlloc;
  }

  const annualRight = (contractAnnual >= 30 || dur.years >= 5) ? contractAfter5 : contractAnnual;
  return {
    service: dur,
    totalYears: Number(totalYears.toFixed(2)),
    accruedDays: Number(daysAccrued.toFixed(2)),
    remainingDays: Number(daysAccrued.toFixed(2)),
    annualRight,
    today: endDate
  };
}

// قيمة الإجازة المستحقة = إجمالي الراتب / 30 × عدد الأيام
export function leaveValue(totalSalary, days, daysPerMonth = 30) {
  return Number((totalSalary / daysPerMonth * days).toFixed(2));
}

// ---------- نهاية الخدمة (م84) ----------
// أول 5 سنوات بنصف راتب، ثم راتب كامل، مع توزيع دقيق عند حد الخمس سنوات (سنة=12 شهراً، شهر=30 يوماً)
export function calcEOS({ monthlyWage, startDate, endDate }) {
  const dur = serviceDuration(startDate, endDate);
  const { years, months, days } = dur;

  const halfWage = monthlyWage / 2;
  const fullWage = monthlyWage;

  // إجمالي الخدمة بالأيام (بدقة)
  const totalDays = (years * 12 + months) * 30 + days;
  const first5YearsDays = 5 * 12 * 30;

  const halfDays = Math.min(totalDays, first5YearsDays);
  const fullDays = Math.max(0, totalDays - first5YearsDays);

  const halfYearsComponent = (halfWage / 360) * halfDays;
  const fullYearsComponent = (fullWage / 360) * fullDays;

  const total = halfYearsComponent + fullYearsComponent;

  return {
    service: dur,
    totalDays,
    first5Years: Math.min(years, 5),
    afterYears: Math.max(0, years - 5),
    halfYearsComponent: Number(halfYearsComponent.toFixed(2)),
    fullYearsComponent: Number(fullYearsComponent.toFixed(2)),
    totalEOS: Number(total.toFixed(2)),
    monthlyWage
  };
}

// نسبة مكافأة نهاية الخدمة عند الاستقالة
export function resignationRatio(durationYears) {
  if (durationYears < 2) return { ratio: 0, label: 'لا يستحق (أقل من سنتين)' };
  if (durationYears < 5) return { ratio: 1 / 3, label: 'ثلث المكافأة (2-5 سنوات)' };
  if (durationYears < 10) return { ratio: 2 / 3, label: 'ثلثا المكافأة (5-10 سنوات)' };
  return { ratio: 1, label: 'المكافأة كاملة (10 سنوات فأكثر)' };
}

// تعويض المادة 77
export function calcArt77Compensation({ contractType, monthlyWage, yearsOfService, remainingMonths = 0, remainingDays = 0, daysPerMonth = 30, dailyWageApplied = true }) {
  const dayW = monthlyWage / daysPerMonth;
  let compensation;
  if (contractType === 'fixed') {
    compensation = remainingMonths * monthlyWage + remainingDays * dayW;
  } else {
    compensation = dayW * 15 * yearsOfService;
  }
  const minTwoMonths = monthlyWage * 2;
  const final = Math.max(compensation, minTwoMonths);
  return {
    calculated: Number(compensation.toFixed(2)),
    minTwoMonths: Number(minTwoMonths.toFixed(2)),
    compensation: Number(final.toFixed(2)),
    description: contractType === 'fixed'
      ? 'أجر المدة المتبقية من العقد (بحد أدنى أجر شهرين)'
      : 'أجر 15 يوماً عن كل سنة من سنوات الخدمة (بحد أدنى أجر شهرين)'
  };
}

// التعويض عن عدم الإشعار (بدل إنذار) = أجر مدة الإشعار
export function noticeCompensation({ monthlyWage, unpaidNoticeDays, daysPerMonth = 30 }) {
  const dayW = monthlyWage / daysPerMonth;
  return Number((dayW * unpaidNoticeDays).toFixed(2));
}

// ---------- المخالصة المالية الكاملة ----------
export function buildSettlement({
  employee, monthlyWage, startDate, endDate, contractType, terminationReason,
  leaveDaysRemaining, commissions = 0, unpaidWages = 0,
  unpaidNoticeDays = 0, applyArt77 = false, misconductPenalty = 0,
  loanDeduction = 0, fines = 0, gosiDeduction = 0, attendanceDeduction = 0, otherDeduction = 0
}) {
  const reason = TERMINATION_REASONS.find(r => r.id === terminationReason) || TERMINATION_REASONS[0];
  const durationYears = serviceDuration(startDate, endDate).years
    + serviceDuration(startDate, endDate).months / 12
    + serviceDuration(startDate, endDate).days / 30;

  let eosAmount = 0;
  let eosDesc = '';
  if (reason.eosRule === 'full') {
    eosAmount = calcEOS({ monthlyWage, startDate, endDate }).totalEOS;
    eosDesc = 'مكافأة كاملة (م84)';
  } else if (reason.eosRule === 'resignation') {
    const { ratio, label } = resignationRatio(durationYears);
    eosAmount = calcEOS({ monthlyWage, startDate, endDate }).totalEOS * ratio;
    eosDesc = `استقالة: ${label}`;
  } else {
    eosDesc = 'لا مكافأة (فسخ بذنب الموظف / فترة التجربة)';
  }

  const leaveComp = leaveValue(monthlyWage, Math.max(0, leaveDaysRemaining));
  const noticeComp = unpaidNoticeDays > 0 ? noticeCompensation({ monthlyWage, unpaidNoticeDays }) : 0;
  const art77 = applyArt77
    ? calcArt77Compensation({ contractType, monthlyWage, yearsOfService: Math.floor(durationYears) }).compensation
    : 0;

  const additions = {
    eos: eosAmount,
    eosDesc,
    leaveComp,
    noticeComp,
    art77,
    commissions: Number(commissions) || 0,
    unpaidWages: Number(unpaidWages) || 0
  };
  const totalAdditions = additions.eos + additions.leaveComp + additions.noticeComp + additions.art77 + additions.commissions + additions.unpaidWages;

  const deductions = {
    gosi: gosiDeduction || 0,
    attendance: attendanceDeduction || 0,
    loan: loanDeduction || 0,
    fines: fines || 0,
    misconductPenalty: misconductPenalty || 0,
    other: otherDeduction || 0
  };
  const totalDeductions = Object.values(deductions).reduce((a, b) => a + Number(b || 0), 0);

  const net = Number((totalAdditions - totalDeductions).toFixed(2));

  const paymentDeadline = reason.id === 'resignation'
    ? 'أسبوعان من تاريخ انتهاء العقد (م88)'
    : 'أسبوع من تاريخ انتهاء العقد (م88)';

  return {
    employee,
    reason: reason.name,
    reasonArt: reason.art,
    durationYears: Number(durationYears.toFixed(2)),
    additions: { ...additions, totalAdditions: Number(totalAdditions.toFixed(2)) },
    deductions: { ...deductions, totalDeductions: Number(totalDeductions.toFixed(2)) },
    net,
    paymentDeadline
  };
}

// ---------- مسير الرواتب ----------
export function buildPayrollWizard(emp, opts) {
  const fields = emp.salary || {};
  const basic = Number(fields.basic) || 0;
  const housing = Number(fields.housing) || 0;
  const transport = Number(fields.transport) || 0;
  const other = Number(fields.otherAllowances) || 0;
  const totalSalary = basic + housing + transport + other;

  const additions = {
    overtime: Number(opts.overtimeAmount) || 0,
    bonus: Number(opts.bonus) || 0,
    commissions: Number(opts.commissions) || 0,
    rewards: Number(opts.rewards) || 0,
    otherAdd: Number(opts.otherAdd) || 0
  };
  const totalAdd = Object.values(additions).reduce((a, b) => a + Number(b || 0), 0);

  const gosi = gosiEmployeeShare({
    isSaudi: emp.isSaudi !== false,
    basicSalary: basic,
    housingAllowance: housing,
    rate: opts.gosiRate || 9.75,
    appliedOnHousing: opts.applyGosiOnHousing !== false
  });

  let deductions = {
    gosi,
    absence: Number(opts.absenceDeduction) || 0,
    late: Number(opts.lateDeduction) || 0,
    loans: Number(opts.loanDeduction) || 0,
    fines: Number(opts.finesDeduction) || 0,
    other: Number(opts.otherDeduction) || 0
  };
  const totalDed = Object.values(deductions).reduce((a, b) => a + Number(b || 0), 0);

  const grossWage = totalSalary + totalAdd;
  const maxDed = opts.maxDeductionPct != null ? opts.maxDeductionPct : 50;
  const deductionCap = (totalSalary * maxDed) / 100;
  let appliedDed = Math.min(totalDed, deductionCap);
  deductions.capped = Number(appliedDed.toFixed(2));

  const netSalary = Number((grossWage - appliedDed).toFixed(2));

  return {
    basic, housing, transport, other, totalSalary,
    additions, totalAdd,
    deductions, totalDed: appliedDed,
    netSalary,
    gosiBreakdown: gosi > 0 ? {
      base: basic + housing,
      rate: '9.75%',
      note: 'تخصم من (الأساسي + بدل السكن)'
    } : { note: 'خالية - غير سعودي (لا فرع معاشات)' }
  };
}

// ---------- التوطين والأرقام ----------
export const fmtSAR = (n) =>
  new Intl.NumberFormat('ar-SA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n || 0)) + ' ريال';

export const fmtNum = (n) =>
  new Intl.NumberFormat('ar-SA', { maximumFractionDigits: 2 }).format(Number(n || 0));

export const fmtDate = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso + 'T00:00:00').toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch { return iso; }
};

// تاريخ رقمي بالترتيب يوم/شهر/سنة لمنع انعكاس اليوم والشهر
export const fmtDDMMYYYY = (iso) => {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  return String(iso).replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3/$2/$1');
};

export const hijriDate = () => {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  } catch { return ''; }
};