import { useEffect, useState } from 'react';
import { api, fmtSAR, jobNoOf } from '../lib/api.js';
import NumInput from '../components/NumInput.jsx';
import { Calculator, Save, Wallet, Trash2 } from 'lucide-react';

export default function Payroll({ employees, settings }) {
  const [empId, setEmpId] = useState('');
  const [sel, setSel] = useState(null);
  const [inputs, setInputs] = useState({
    overtimeH: 0, overtimeM: 0, bonus: 0, commissions: 0, rewards: 0, otherAdd: 0,
    absenceDays: 0, lateH: 0, lateM: 0, loanDeduction: 0, finesDeduction: 0, otherDeduction: 0
  });
  const [calc, setCalc] = useState(null);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [saved, setSaved] = useState([]);
  const [err, setErr] = useState('');

  useEffect(() => { api.get('/payrolls?month=' + month).then(setSaved).catch(() => {}); }, [month]);

  useEffect(() => {
    if (!empId) { setSel(null); setCalc(null); return; }
    const e = employees.find(x => x.id === empId);
    setSel(e || null);
  }, [empId, employees]);

  function calcPay() {
    if (!sel) return;
    api.post('/payroll/calculate', {
      employeeId: sel.id,
      overtimeAmount: overtimeAmount(),
      bonus: +inputs.bonus, commissions: +inputs.commissions, rewards: +inputs.rewards, otherAdd: +inputs.otherAdd,
      absenceDeduction: absenceDed(), lateDeduction: lateDed(),
      loanDeduction: +inputs.loanDeduction, finesDeduction: +inputs.finesDeduction, otherDeduction: +inputs.otherDeduction
    }).then(r => { setCalc(r); setErr(''); }).catch(e => setErr(e.message));
  }

  const totalSal = () => sel ? (sel.salary?.basic || 0) + (sel.salary?.housing || 0) + (sel.salary?.transport || 0) + (sel.salary?.otherAllowances || 0) : 0;
  const dayW = () => totalSal() / 30;
  const absenceDed = () => +(dayW() * (+inputs.absenceDays)).toFixed(2);
  const lateDed = () => +( (dayW() / 8) * (+inputs.lateH) + (dayW() / 8 / 60) * (+inputs.lateM) ).toFixed(2);
  const overtimeAmount = () => {
    if (!sel) return 0;
    const basic = sel.salary?.basic || 0;
    return +(((totalSal() / 240) + 0.5 * (basic / 240)) * ((+inputs.overtimeH) + (+inputs.overtimeM) / 60)).toFixed(2);
  };

  function save() {
    if (!calc) return;
    api.post('/payrolls', {
      month,
      employeeId: sel.id,
      employeeName: sel.name,
      employeeJobNo: jobNoOf(sel),
      calc
    }).then(() => {
      setErr('');
      api.get('/payrolls?month=' + month).then(setSaved);
    }).catch(e => setErr(e.message));
  }

  function del(id) { api.del('/payrolls/' + id).then(() => api.get('/payrolls?month=' + month).then(setSaved)); }

  return (
    <div>
      {err && <div className="alert err">{err}</div>}
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        <div>
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <Calculator size={18} /> <b>بيانات الموظف</b>
            </div>
            <div className="field">
              <label>الموظف</label>
              <select value={empId} onChange={e => setEmpId(e.target.value)}>
                <option value="">— اختر الموظف —</option>
                {employees.filter(e => e.status !== 'terminated').map(e =>
                  <option key={e.id} value={e.id}>{e.name} — {e.jobTitle} ({jobNoOf(e)})</option>)}
              </select>
            </div>
            {sel && (
              <div>
                <div className="kv"><span>المسمى الوظيفي</span><b>{sel.jobTitle}</b></div>
                <div className="kv"><span>الراتب الأساسي</span><b>{fmtSAR(sel.salary?.basic || 0)}</b></div>
                <div className="kv"><span>بدل السكن</span><b>{fmtSAR(sel.salary?.housing || 0)}</b></div>
                <div className="kv"><span>بدل المواصلات</span><b>{fmtSAR(sel.salary?.transport || 0)}</b></div>
                <div className="kv"><span>بدلات أخرى</span><b>{fmtSAR(sel.salary?.otherAllowances || 0)}</b></div>
                <div className="kv"><span><b>إجمالي الراتب</b></span><b className="v">{fmtSAR(totalSal())}</b></div>
              </div>
            )}
          </div>

          {sel && (
            <div className="card" style={{ marginTop: 16 }}>
              <b>الإضافات والخصومات</b>
              <div className="form-row" style={{ marginTop: 10 }}>
                <div className="field"><label>ساعات إضافية</label><NumInput value={inputs.overtimeH} onChange={e => setInputs({ ...inputs, overtimeH: +e.target.value })} /></div>
                <div className="field"><label>دقائق إضافية</label><NumInput value={inputs.overtimeM} onChange={e => setInputs({ ...inputs, overtimeM: +e.target.value })} /></div>
                <div className="field"><label>المكافأة</label><NumInput value={inputs.bonus} onChange={e => setInputs({ ...inputs, bonus: +e.target.value })} /></div>
                <div className="field"><label>العموالت</label><NumInput value={inputs.commissions} onChange={e => setInputs({ ...inputs, commissions: +e.target.value })} /></div>
              </div>
              <div className="form-row">
                <div className="field"><label>مكافآت أخرى</label><NumInput value={inputs.rewards} onChange={e => setInputs({ ...inputs, rewards: +e.target.value })} /></div>
                <div className="field"><label>إضافات أخرى</label><NumInput value={inputs.otherAdd} onChange={e => setInputs({ ...inputs, otherAdd: +e.target.value })} /></div>
              </div>
              <div style={{ borderTop: '1px dashed var(--border)', margin: '8px 0' }} />
              <div className="form-row">
                <div className="field"><label>أيام غياب</label><NumInput value={inputs.absenceDays} onChange={e => setInputs({ ...inputs, absenceDays: +e.target.value })} /></div>
                <div className="field"><label>ساعات تأخير</label><NumInput value={inputs.lateH} onChange={e => setInputs({ ...inputs, lateH: +e.target.value })} /></div>
                <div className="field"><label>دقائق تأخير</label><NumInput value={inputs.lateM} onChange={e => setInputs({ ...inputs, lateM: +e.target.value })} /></div>
                <div className="field"><label>سلف / قروض</label><NumInput value={inputs.loanDeduction} onChange={e => setInputs({ ...inputs, loanDeduction: +e.target.value })} /></div>
              </div>
              <div className="form-row">
                <div className="field"><label>غرامات / عقوبات</label><NumInput value={inputs.finesDeduction} onChange={e => setInputs({ ...inputs, finesDeduction: +e.target.value })} /></div>
                <div className="field"><label>خصومات أخرى</label><NumInput value={inputs.otherDeduction} onChange={e => setInputs({ ...inputs, otherDeduction: +e.target.value })} /></div>
              </div>
              <div className="alert info" style={{ fontSize: 12 }}>
                تقديرات: الإضافي = (الإجمالي÷240) + 50% من (الأساسي÷240) للساعة. الغياب = اليوم × 30. التأخير = الساعة/الدقيقة على أجر اليوم.
              </div>
              <button className="btn green" onClick={calcPay}><Calculator size={15} /> احسب الراتب</button>
            </div>
          )}
        </div>

        <div>
          {calc && (
            <div className="card">
              <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Wallet size={18} /> كشف الراتب — {calc.employee.name}</b>
              <table className="tbl" style={{ marginTop: 10 }}>
                <tbody>
                  <tr><td colSpan={2} style={{ background: 'var(--accent-light)', fontWeight: 700 }}>الإضافات</td></tr>
                  <tr><td>الراتب الأساسي</td><td className="mono">{fmtSAR(calc.basic)}</td></tr>
                  <tr><td>بدل السكن</td><td className="mono">{fmtSAR(calc.housing)}</td></tr>
                  <tr><td>بدل المواصلات</td><td className="mono">{fmtSAR(calc.transport)}</td></tr>
                  <tr><td>بدلات أخرى</td><td className="mono">{fmtSAR(calc.other)}</td></tr>
                  <tr><td>الساعات الإضافية</td><td className="mono">{fmtSAR(calc.additions?.overtime || 0)}</td></tr>
                  <tr><td>العموالت والمكافآت</td><td className="mono">{(calc.additions?.commissions || 0) + (calc.additions?.bonus || 0) + (calc.additions?.rewards || 0)} ريال</td></tr>
                  <tr><td>إضافات أخرى</td><td className="mono">{fmtSAR(calc.additions?.otherAdd || 0)}</td></tr>
                  <tr style={{ background: '#f6f8fb' }}><td><b>إجمالي الإضافات</b></td><td className="mono"><b>{fmtSAR(calc.totalSalary + calc.totalAdd)}</b></td></tr>
                  <tr><td colSpan={2} style={{ background: 'var(--danger-light)', fontWeight: 700 }}>الخصومات</td></tr>
                  <tr><td>التأمينات الاجتماعية ({calc.gosiBreakdown?.rate || '—'})</td><td className="mono">{fmtSAR(calc.deductions?.gosi || 0)}</td></tr>
                  <tr><td>الغياب</td><td className="mono">{fmtSAR(calc.deductions?.absence || 0)}</td></tr>
                  <tr><td>التأخير</td><td className="mono">{fmtSAR(calc.deductions?.late || 0)}</td></tr>
                  <tr><td>السلف والقروض</td><td className="mono">{fmtSAR(calc.deductions?.loans || 0)}</td></tr>
                  <tr><td>الغرامات</td><td className="mono">{fmtSAR(calc.deductions?.fines || 0)}</td></tr>
                  <tr><td>خصومات أخرى</td><td className="mono">{fmtSAR(calc.deductions?.other || 0)}</td></tr>
                  {calc.deductions?.capped != null && (calc.deductions.capped < calc.totalDed) && (
                    <tr style={{ background: '#fff8e1' }}><td>بالتطبيق على حد {calc.deductionCapPct || 50}% (م92)</td><td className="mono">{fmtSAR(calc.deductions.capped)}</td></tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="sum"><td>صافي الراتب المستحق</td><td className="mono">{fmtSAR(calc.netSalary)}</td></tr>
                </tfoot>
              </table>
              <div className="alert warn" style={{ fontSize: 12, marginTop: 10 }}>
                {calc.gosiBreakdown?.note || ''} — الحد الأقصى للخصم وفق المادة 92 لا يتجاوز 50% من إجمالي الأجر.
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button className="btn" onClick={save}><Save size={15} /> حفظ بقائمة المسيرات</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <b>المسيرات المحفوظة</b>
          <input type="month" style={{ fontFamily: 'inherit', padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 8 }} value={month} onChange={e => setMonth(e.target.value)} />
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>الشهر</th><th>الموظف</th><th>رقم وظيفي</th><th>الإجمالي</th><th>الخصومات</th><th>الصافي</th><th></th></tr></thead>
            <tbody>
              {saved.map(p => (
                <tr key={p.id}>
                  <td>{p.month}</td>
                  <td><b>{p.employeeName}</b></td>
                  <td className="mono">{p.employeeJobNo || '—'}</td>
                  <td>{fmtSAR((p.calc?.totalSalary || 0) + (p.calc?.totalAdd || 0))}</td>
                  <td>{fmtSAR((p.calc?.deductions?.capped ?? p.calc?.totalDed) || 0)}</td>
                  <td><b className="v">{fmtSAR(p.calc?.netSalary)}</b></td>
                  <td><button className="btn sm red" onClick={() => del(p.id)}><Trash2 size={13} /></button></td>
                </tr>
              ))}
              {saved.length === 0 && <tr><td colSpan={7}><div className="empty">لا مسيرات محفوظة لهذا الشهر</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}