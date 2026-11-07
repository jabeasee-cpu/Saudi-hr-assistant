import { useEffect, useState } from 'react';
import { api, fmtSAR, fmtNum, fmtDate, arDurLabel } from '../lib/api.js';
import NumInput from '../components/NumInput.jsx';
import { TreePalm, Calculator, Stethoscope } from 'lucide-react';

export default function LeaveCalc({ employees }) {
  const [empId, setEmpId] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [contractAnnual, setContractAnnual] = useState(21);
  const [totalSalary, setTotalSalary] = useState(0);
  const [taken, setTaken] = useState(0);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');

  const [sick, setSick] = useState({ salary: 0, days: 30 });
  const [sickRes, setSickRes] = useState(null);

  function pickEmp(id) {
    setEmpId(id);
    const e = employees.find(x => x.id === id);
    if (e) {
      setStartDate(e.startDate || new Date().toISOString().slice(0, 10));
      setContractAnnual(+e.contractAnnualLeave || 21);
      setTotalSalary((e.salary?.basic || 0) + (e.salary?.housing || 0) + (e.salary?.transport || 0) + (e.salary?.otherAllowances || 0));
    }
  }

  function calc() {
    api.post('/leaves/calc', { startDate, endDate, contractAnnual, totalSalary })
      .then(r => { setRes(r); setErr(''); })
      .catch(e => setErr(e.message));
  }

  function calcSick() {
    api.post('/leaves/sick', { salary: +sick.salary, sickDays: +sick.days })
      .then(r => setSickRes(r)).catch(e => setErr(e.message));
  }

  useEffect(() => { if (res) calc(); }, [taken]);

  const daily = res ? totalSalary / 30 : 0;

  return (
    <div>
      {err && <div className="alert err">{err}</div>}

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', alignItems: 'start' }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}><TreePalm size={18} /><b>رصيد الإجازة السنوية</b></div>
          <div className="form-row">
            <div className="field"><label>اختيار من الموظفين</label>
              <select value={empId} onChange={e => pickEmp(e.target.value)}>
                <option value="">— يدوي —</option>
                {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
            <div className="field"><label>تاريخ بداية الخدمة</label><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="field"><label>نهاية الفترة</label><input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} /></div>
            <div className="field"><label>رصيد العقد (يوم/سنة)</label><NumInput value={contractAnnual} onChange={e => setContractAnnual(+e.target.value)} /></div>
          </div>
          <div className="form-row">
            <div className="field"><label>الراتب الإجمالي (للقيمة)</label><NumInput value={totalSalary} onChange={e => setTotalSalary(+e.target.value)} /></div>
            <div className="field"><label>أيام مستهلكة</label><NumInput value={taken} onChange={e => setTaken(+e.target.value)} /></div>
          </div>
          <button className="btn green" onClick={calc}><Calculator size={15} /> احسب الرصيد</button>
          <div className="alert info" style={{ marginTop: 10, fontSize: 12 }}>
            المستحق = السنوات × {contractAnnual} + الأشهر × ({contractAnnual}÷12) + الأيام × (({contractAnnual}÷12)÷30). وبعد 5 سنوات يتحول إلى 30 يوماً (نظامياً).
          </div>
        </div>

        <div className="card">
          <b>الإجازة المرضية (م117)</b>
          <div className="form-row" style={{ marginTop: 10 }}>
            <div className="field"><label>الراتب الشهري</label><NumInput value={sick.salary} onChange={e => setSick({ ...sick, salary: +e.target.value })} /></div>
            <div className="field"><label>الأيام المرضية</label><NumInput value={sick.days} onChange={e => setSick({ ...sick, days: +e.target.value })} /></div>
          </div>
          <button className="btn green" onClick={calcSick}><Stethoscope size={15} /> احسب الاشتر</button>
          {sickRes && (
            <table className="tbl" style={{ marginTop: 10 }}>
              <thead><tr><th>الشريحة</th><th>أيام</th><th>النسبة</th><th>المبلغ</th></tr></thead>
              <tbody>
                <tr><td>الأولى</td><td>{sickRes.fullDays}</td><td>100%</td><td className="mono">{fmtSAR(sickRes.fullDays * (+sick.salary / 30))}</td></tr>
                <tr><td>الثانية</td><td>{sickRes.threeQ}</td><td>75%</td><td className="mono">{fmtSAR(sickRes.threeQ * (+sick.salary / 30) * .75)}</td></tr>
                <tr><td>الثالثة</td><td>{sickRes.halfD}</td><td>50%</td><td className="mono">{fmtSAR(sickRes.halfD * (+sick.salary / 30) * .5)}</td></tr>
                <tr className="sum"><td colSpan={3}>المستحق</td><td className="mono">{fmtSAR(sickRes.payable)}</td></tr>
              </tbody>
            </table>
          )}
        </div>

        <div className="card">
          <b>النتيجة</b>
          {res ? (
            <div style={{ marginTop: 8 }}>
              <div className="stat" style={{ marginBottom: 10 }}>
                <div className="num" style={{ fontSize: 34 }}>{fmtNum(Math.max(0, res.accruedDays - taken))}</div>
                <div className="lbl">أيام الإجازة المتبقية</div>
              </div>
              <div className="kv"><span>مدة الخدمة</span><b>{arDurLabel(res.service.years, res.service.months, res.service.days)}</b></div>
              <div className="kv"><span>الرصيد المكتسب</span><b>{fmtNum(res.accruedDays)} يوم</b></div>
              <div className="kv"><span>المستهلك</span><b>{fmtNum(taken)} يوم</b></div>
              <div className="kv"><span>أجر اليوم (إجمالي÷30)</span><b>{fmtSAR(daily)}</b></div>
              <div className="kv"><span>قيمة الرصيد المتبقي</span><b className="v">{fmtSAR(daily * Math.max(0, res.accruedDays - taken))}</b></div>
              <div className="alert warn" style={{ marginTop: 10, fontSize: 12 }}>
                عند ترك العمل تُعوّض أيام الإجازة غير المستغرقة نقداً = أجر اليوم × الأيام المتبقية (المادة 129).
              </div>
            </div>
          ) : <div className="empty"><span className="bi">🌴</span><div>اضغط "احسب الرصيد"</div></div>}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <b>دليل الإجازات النظامية (ملخص)</b>
        <div className="grid grid-auto" style={{ marginTop: 10 }}>
          {[
            ['السنوية', '21 يوماً، تزداد إلى 30 بعد 5 سنوات. أيام تقويمية وتدخل فيها الراحة الأسبوعية إذا وقعت وسط الإجازة.'],
            ['الأعياد', '4 أيام (2 للفطر و2 للأضحى) مع تعويض الراحة الأسبوعية المتداخلة.'],
            ['الوطنية', 'اليوم الوطني 23/9 ويوم التأسيس 22/2 - يوم واحد، يُعوض عند توافقه مع الراحة.'],
            ['الوفاة', '5 أيام للأصول والفروع، 3 للأخوة والأخوات (8 اللوائح). العاملة المسلمة 4 أشهر و10 أيام عند وفاة الزوج.'],
            ['الوضع', '12 أسبوعاً بأجر كامل (6 أسابيع وجوبية بعد الوضع) + شهر بلا أجر، وشهر بأجر كامل لرعاية طفل مريض.'],
            ['الزواج', '5 أيام. إجازة المولود 3 أيام.'],
            ['الحج', '10-15 يوماً لمرة واحدة بعد سنتين خدمة (شاملة إجازة العيد).'],
            ['المرضية', '120 يوماً: 30 بأجر كامل، 60 بثلاثة أرباع، 30 بلا أجر.'],
            ['الامتحانات', 'بأجر كامل بعدد أيام الامتحان الفعلية لغير المعاد.'],
            ['بلا راتب', 'بموافقة صاحب العمل، ولا يجوز العمل لدى جهة أخرى أثناء الإجازة.']
          ].map(([t, d], i) => (
            <div className="law-item" key={i}><h4>{t}</h4><p>{d}</p></div>
          ))}
        </div>
      </div>
    </div>
  );
}