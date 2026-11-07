import { useEffect, useState } from 'react';
import { api, fmtSAR, fmtNum, arDurLabel } from '../lib/api.js';
import NumInput from '../components/NumInput.jsx';
import { Gift, Scale, Save, FileText } from 'lucide-react';

const REASONS = [
  { id: 'mutual', name: 'إنهاء باتفاق الطرفين (م74-1)', eos: 'full' },
  { id: 'expiry', name: 'انتهاء مدة العقد (م74-2)', eos: 'full' },
  { id: 'unilateral', name: 'إنهاء من طرف واحد (م75)', eos: 'full' },
  { id: 'resignation', name: 'استقالة الموظف (م74-4)', eos: 'resignation' },
  { id: 'retirement', name: 'بلوغ سن التقاعد (م74-5)', eos: 'full' },
  { id: 'force_majeure', name: 'القوة القاهرة (م74-6)', eos: 'full' },
  { id: 'closure', name: 'إغلاق المنشأة (م74-7)', eos: 'full' },
  { id: 'activity_end', name: 'إنهاء النشاط (م74-8)', eos: 'full' },
  { id: 'bankruptcy', name: 'الإفلاس (م74-9)', eos: 'full' },
  { id: 'art77_employer', name: 'إنهاء دون سبب مشروع (م77)', eos: 'full' },
  { id: 'art81_employee', name: 'فسخ الموظف لعدم وفاء صاحب العمل (م81)', eos: 'full' },
  { id: 'art87_female', name: 'استقالة الموظفة (زواج/ولادة - م87)', eos: 'full' },
  { id: 'art80_misconduct', name: 'فسخ بذنب الموظف (م80)', eos: 'none' },
  { id: 'art53_probation', name: 'إنهاء فترة التجربة (م53)', eos: 'none' },
  { id: 'death', name: 'وفاة الموظف', eos: 'full' }
];

export default function EosCalc({ settings, employees = [] }) {
  const [tab, setTab] = useState('eos');
  const [form, setForm] = useState({
    empId: '', monthlyWage: 0, startDate: '', endDate: new Date().toISOString().slice(0, 10),
    contractType: 'fixed', contractAnnual: 21, terminationReason: 'mutual', applyArt77: true,
    remainingMonths: 0, remainingDays: 0, noticeGiven: true, unpaidNoticeDays: 0
  });
  const [result, setResult] = useState(null);
  const [err, setErr] = useState('');
  const [settle, setSettle] = useState(null);
  const [saved, setSaved] = useState([]);

  useEffect(() => {
    api.get('/settlements').then(setSaved).catch(() => {});
  }, []);

  function pickEmp(id) {
    const e = employees?.find(x => x.id === id);
    setForm(f => ({ ...f, empId: id }));
  }

  function calc() {
    setErr('');
    api.post('/eos/calculate', { ...form, monthlyWage: +form.monthlyWage, startDate: form.startDate, endDate: form.endDate })
      .then(r => {
        setResult(r);
        // بناء مخالصة من نتيجة الحساب
        const reason = REASONS.find(x => x.id === form.terminationReason);
        let eos = 0, eosDesc = '';
        if (reason.eos === 'full') { eos = r.eos.totalEOS; eosDesc = 'مكافأة كاملة (م84)'; }
        else if (reason.eos === 'resignation') { eos = r.eos.totalEOS * r.resign.ratio; eosDesc = r.resign.label; }
        else eosDesc = 'لا مكافأة';

        const leaveDays = Math.max(0, r.leaveCalc.accruedDays);
        const leaveAmt = (+form.monthlyWage / 30) * leaveDays;
        const noticeAmt = form.noticeGiven ? 0 : (+form.monthlyWage / 30) * (form.unpaidNoticeDays || 0);
        const art77Amt = form.applyArt77 && r.art77 ? r.art77.compensation : 0;
        const additions = { eos, eosDesc, leaveComp: leaveAmt, noticeComp: noticeAmt, art77: art77Amt, commissions: 0, unpaidWages: 0 };
        const total = additions.eos + additions.leaveComp + additions.noticeComp + additions.art77;
        setSettle({ additions, deductions: { gosi: 0, attendance: 0, loan: 0, fines: 0, other: 0 }, net: Math.max(0, total) });
      })
      .catch(e => setErr(e.message));
  }

  // تعبئة بيانات الموظف المختار
  useEffect(() => {
    const e = (employees || []).find(x => x.id === form.empId);
    if (e) {
      setForm(f => {
        const total = (e.salary?.basic || 0) + (e.salary?.housing || 0) + (e.salary?.transport || 0) + (e.salary?.otherAllowances || 0);
        return { ...f, monthlyWage: total || f.monthlyWage, startDate: e.startDate || f.startDate, contractType: e.contractType || 'fixed', contractAnnual: +e.contractAnnualLeave || 21 };
      });
    }
  }, [form.empId]);

  function buildFull() {
    if (!settle) return;
    const additions = settle.additions || {};
    const totalAdd = (additions.eos || 0) + (additions.leaveComp || 0) + (additions.noticeComp || 0) + (additions.art77 || 0) + (additions.commissions || 0) + (additions.unpaidWages || 0);
    const ded = settle.deductions || {};
    const totalDed = Object.values(ded).reduce((a, b) => a + Number(b || 0), 0);
    const net = Math.max(0, totalAdd - totalDed);
    const dur = result ? result.durationYears : 0;
    const rec = {
      ...settle,
      additions: { ...additions, totalAdditions: totalAdd },
      deductions: { ...ded, totalDeductions: totalDed },
      net, durationYears: dur,
      reasonName: REASONS.find(r => r.id === form.terminationReason)?.name,
      employeeName: employees?.find(x => x.id === form.empId)?.name || 'مجهول'
    };
    api.post('/settlements', rec).then(() => {
      api.get('/settlements').then(setSaved);
    });
    setSettle({ ...settle, additions: { ...additions, totalAdditions: totalAdd }, deductions: { ...ded, totalDeductions: totalDed }, net });
  }

  return (
    <div>
      {err && <div className="alert err">{err}</div>}

      <div className="tabs">
        <button className={tab === 'eos' ? 'active' : ''} onClick={() => setTab('eos')}><Gift size={15} style={{ verticalAlign: '-2px' }} /> نهاية الخدمة</button>
        <button className={tab === 'settle' ? 'active' : ''} onClick={() => setTab('settle')}><Scale size={15} style={{ verticalAlign: '-2px' }} /> المخالصة المالية</button>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <div className="card">
          <b>بيانات الحساب</b>
          <div className="form-row" style={{ marginTop: 10 }}>
            <div className="field"><label>الموظف (اختياري)</label><input list="emps" value={form.empId} onChange={e => pickEmp(e.target.value)} placeholder="EMP..." /></div>
            <datalist id="emps">{employees?.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</datalist>
            <div className="field"><label>آخر راتب شهري (أساس الحساب)</label><NumInput value={form.monthlyWage} onChange={e => setForm({ ...form, monthlyWage: e.target.value })} /></div>
          </div>
          <div className="form-row">
            <div className="field"><label>تاريخ بداية الخدمة</label><input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} /></div>
            <div className="field"><label>تاريخ نهاية الخدمة</label><input type="date" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} /></div>
            <div className="field"><label>نوع العقد</label><select value={form.contractType} onChange={e => setForm({ ...form, contractType: e.target.value })}>
              <option value="fixed">محدد المدة</option><option value="indefinite">غير محدد المدة</option>
            </select></div>
          </div>
          <div className="form-row">
            <div className="field"><label>سبب الإنهاء</label><select value={form.terminationReason} onChange={e => setForm({ ...form, terminationReason: e.target.value })}>
              {REASONS.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select></div>
            <div className="field"><label>رصيد الإجازة في العقد (يوم)</label><NumInput value={form.contractAnnual} onChange={e => setForm({ ...form, contractAnnual: +e.target.value })} /></div>
          </div>
          {form.terminationReason === 'art77_employer' && (
            <div className="form-row">
              <div className="field"><label>الأشهر المتبقية من العقد</label><NumInput value={form.remainingMonths} onChange={e => setForm({ ...form, remainingMonths: +e.target.value })} /></div>
              <div className="field"><label>الأيام المتبقية</label><NumInput value={form.remainingDays} onChange={e => setForm({ ...form, remainingDays: +e.target.value })} /></div>
            </div>
          )}
          <div className="form-row">
            <div className="field"><label><input type="checkbox" checked={form.noticeGiven} onChange={e => setForm({ ...form, noticeGiven: e.target.checked })} style={{ width: 'auto' }} /> تم منح فترة الإشعار</label></div>
            {!form.noticeGiven && <div className="field"><label>أيام إشعار غير مدفوعة (بدل إنذار)</label><NumInput value={form.unpaidNoticeDays} onChange={e => setForm({ ...form, unpaidNoticeDays: +e.target.value })} /></div>}
            <div className="field"><label><input type="checkbox" checked={form.applyArt77} onChange={e => setForm({ ...form, applyArt77: e.target.checked })} style={{ width: 'auto' }} /> تطبيق التعويض (م77)</label></div>
          </div>
          <button className="btn green" onClick={calc}><Gift size={15} /> حساب نهاية الخدمة</button>
        </div>

        <div>
          {result && (
            <div className="card">
              <b>نتيجة الحساب</b>
              <div className="kv"><span>مدة الخدمة</span><b>{arDurLabel(result.eos.service.years, result.eos.service.months, result.eos.service.days)} (≈ {fmtNum(result.durationYears)} سنة)</b></div>
              <div className="kv"><span>عن أول 5 سنوات (نصف راتب)</span><b>{fmtSAR(result.eos.halfYearsComponent)}</b></div>
              <div className="kv"><span>عما بعد 5 سنوات (راتب كامل)</span><b>{fmtSAR(result.eos.fullYearsComponent)}</b></div>
              <div className="kv"><span><b>إجمالي المكافأة م84</b></span><b className="v">{fmtSAR(result.eos.totalEOS)}</b></div>
              {REASONS.find(r => r.id === form.terminationReason)?.eos === 'resignation' && (
                <div className="kv"><span>نسبة الاستقالة</span><b className="badge warn">{result.resign.label}</b></div>
              )}
              {REASONS.find(r => r.id === form.terminationReason)?.eos === 'none' && (
                <div className="alert err" style={{ fontSize: 12 }}>لا يستحق مكافأة نهاية الخدمة عند الفسخ بذنب الموظف أو فترة التجربة (م80/م53). يُنصح بالتأكد من عدم وجود مستحقات أخرى قبل إغلاق الملف.</div>
              )}
              {result.art77 && (
                <div className="kv"><span>تعويض م77 ({result.art77.description})</span><b>{fmtSAR(result.art77.compensation)}</b></div>
              )}
              {!form.noticeGiven && form.unpaidNoticeDays > 0 && (
                <div className="kv"><span>بدل الإشعار ({form.unpaidNoticeDays} يوم)</span><b>{fmtSAR((+form.monthlyWage / 30) * form.unpaidNoticeDays)}</b></div>
              )}
              <div className="kv"><span>رصيد الإجازات المستحق</span><b>{fmtNum(result.leaveCalc.accruedDays)} يوم (قيمته {fmtSAR((+form.monthlyWage / 30) * result.leaveCalc.accruedDays)})</b></div>
              {settle && <div className="kv"><span><b style={{ color: 'var(--accent)' }}>إجمالي النتيجة التقريبية</b></span><b style={{ color: 'var(--accent)' }}>{fmtSAR(settle.additions.eos + settle.additions.leaveComp + settle.additions.noticeComp + settle.additions.art77)}</b></div>}
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <b>قواعد حساب مكافأة نهاية الخدمة (م84)</b>
        <div className="grid grid-auto" style={{ marginTop: 10 }}>
          <div className="law-item"><h4>أول 5 سنوات</h4><p>نصف الراتب × عدد السنوات + (نصف الراتب÷12)×الأشهر + ((نصف الراتب÷12)÷30)×الأيام</p></div>
          <div className="law-item"><h4>بعد 5 سنوات</h4><p>الراتب × عدد السنوات + (الراتب÷12)×الأشهر + ((الراتب÷12)÷30)×الأيام</p></div>
          <div className="law-item"><h4>الاستقالة</h4><p>أقل من سنتين: لا شيء، من 2-5: ثلث المكافأة، من 5-10: ثلثا المكافأة، أكثر من 10: المكافأة كاملة</p></div>
          <div className="law-item"><h4>م88 الصرف</h4><p>صرف المستحقات خلال أسبوع عند إنهاء صاحب العمل: أسبوعين عند إنهاء الموظف</p></div>
        </div>
      </div>

      {tab === 'settle' && settle && (
        <div className="card" style={{ marginTop: 16 }}>
          <b>المخالصة المالية التفصيلية</b>
          <div className="grid grid-2" style={{ marginTop: 10 }}>
            <div>
              <h4 style={{ color: 'var(--accent)' }}>الإضافات</h4>
              <div className="field"><label>مكافأة نهاية الخدمة</label><NumInput readOnly value={Math.round(settle.additions?.eos || 0)} /></div>
              <div className="field"><label>تعويض رصيد الإجازات</label><NumInput readOnly value={Math.round(settle.additions?.leaveComp || 0)} /></div>
              <div className="field"><label>بدل الإشعار / التعويض</label><NumInput readOnly value={Math.round((settle.additions?.noticeComp || 0) + (settle.additions?.art77 || 0))} /></div>
              <div className="field"><label>عمولات متفق عليها</label><NumInput value={settle.additions?.commissions || 0} onChange={e => setSettle({ ...settle, additions: { ...settle.additions, commissions: +e.target.value } })} /></div>
              <div className="field"><label>رواتب متأخرة</label><NumInput value={settle.additions?.unpaidWages || 0} onChange={e => setSettle({ ...settle, additions: { ...settle.additions, unpaidWages: +e.target.value } })} /></div>
            </div>
            <div>
              <h4 style={{ color: 'var(--danger)' }}>الخصومات</h4>
              <div className="field"><label>التأمينات الاجتماعية</label><NumInput value={settle.deductions?.gosi || 0} onChange={e => setSettle({ ...settle, deductions: { ...settle.deductions, gosi: +e.target.value } })} /></div>
              <div className="field"><label>غياب وتأخير</label><NumInput value={settle.deductions?.attendance || 0} onChange={e => setSettle({ ...settle, deductions: { ...settle.deductions, attendance: +e.target.value } })} /></div>
              <div className="field"><label>سلف / قروض</label><NumInput value={settle.deductions?.loan || 0} onChange={e => setSettle({ ...settle, deductions: { ...settle.deductions, loan: +e.target.value } })} /></div>
              <div className="field"><label>غرامات مؤكدة</label><NumInput value={settle.deductions?.fines || 0} onChange={e => setSettle({ ...settle, deductions: { ...settle.deductions, fines: +e.target.value } })} /></div>
              <div className="field"><label>خصومات أخرى</label><NumInput value={settle.deductions?.other || 0} onChange={e => setSettle({ ...settle, deductions: { ...settle.deductions, other: +e.target.value } })} /></div>
            </div>
          </div>
          <div className="alert warn"><b>ملاحظة (حد الخصم الأقصى):</b> الخصومات المالية لا تزيد عن نصف الأجر المستحق وفق المادة 92 من نظام العمل. يُنصح بالتأكد من تطبيق حد الخصم عند وجود خصومات عالية.</div>
          <div className="stat" style={{ margin: '8px 0' }}>
            <div className="num">{fmtSAR((() => { const a = settle.additions || {}; const d = settle.deductions || {}; const t = (a.eos||0)+(a.leaveComp||0)+(a.noticeComp||0)+(a.art77||0)+(a.commissions||0)+(a.unpaidWages||0); const td = (d.gosi||0)+(d.attendance||0)+(d.loan||0)+(d.fines||0)+(d.other||0); return Math.max(0, t - td); })())}</div>
            <div className="lbl">صافي المخالصة</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={buildFull}><Save size={15} /> حفظ المخالصة</button>
            <a className="btn ghost" onClick={() => setTab('eos')} href="#/templates"><FileText size={15} /> فتح قالب المخالصة</a>
          </div>
        </div>
      )}

      <div className="card" style={{ marginTop: 16 }}>
        <b>المخالصات السابقة</b>
        <div className="tbl-wrap" style={{ marginTop: 10 }}>
          <table className="tbl">
            <thead><tr><th>الموظف</th><th>السبب</th><th>مدة الخدمة</th><th>الإضافات</th><th>الخصومات</th><th>الصافي</th></tr></thead>
            <tbody>
              {saved.map(s => (
                <tr key={s.id}>
                  <td><b>{s.employeeName}</b></td>
                  <td>{s.reasonName}</td>
                  <td>{fmtNum(s.durationYears)} سنة</td>
                  <td>{fmtSAR(s.additions?.totalAdditions)}</td>
                  <td>{fmtSAR(s.deductions?.totalDeductions)}</td>
                  <td><b className="v">{fmtSAR(s.net)}</b></td>
                </tr>
              ))}
              {saved.length === 0 && <tr><td colSpan={6}><div className="empty">لا توجد مخالصات محفوظة</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}