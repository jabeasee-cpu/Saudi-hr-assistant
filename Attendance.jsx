import { useEffect, useRef, useState } from 'react';
import { api, fmtSAR, fmtDD, jobNoOf } from '../lib/api.js';
import { Save, Printer, Clock, Upload, FileSpreadsheet } from 'lucide-react';

const months = Array.from({ length: 12 }, (_, i) => {
  const d = new Date();
  d.setMonth(d.getMonth() - i);
  return d.toISOString().slice(0, 7);
});

export default function Attendance({ employees, settings }) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState([]);
  const [flash, setFlash] = useState('');
  const [manual, setManual] = useState({ empId: '', date: new Date().toISOString().slice(0, 10), in: '', out: '', lateH: 0, lateM: 0, absence: 0, overtimeH: 0, overtimeM: 0 });
  const [importing, setImporting] = useState(false);
  const [impReport, setImpReport] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    api.get('/attendance?month=' + month).then(setRows);
    api.get('/attendance/summary?month=' + month).then(setSummary);
  }, [month]);

  async function doImport(body) {
    setImporting(true);
    setImpReport(null);
    try {
      const r = await api.post('/attendance/import', { ...body, month });
      setImpReport(r);
      api.get('/attendance?month=' + month).then(setRows);
      api.get('/attendance/summary?month=' + month).then(setSummary);
    } catch (e) {
      setImpReport({ err: e.message });
    } finally {
      setImporting(false);
    }
  }

  async function onImportFile(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (['xlsx', 'xls'].includes(ext)) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      await doImport({ fileName: file.name, dataBase64: btoa(bin) });
    } else if (['csv', 'txt'].includes(ext)) {
      await doImport({ fileName: file.name, csv: await file.text() });
    } else {
      setImpReport({ err: 'الصيغة غير مدعومة. اختر ملف .xlsx أو .xls أو .csv' });
    }
  }

  async function saveManual() {
    if (!manual.empId) return setFlash('اختر الموظف');
    try {
      await api.post('/attendance/record', manual);
      setFlash('تم حفظ السجل ✓');
      setManual({ ...manual, in: '', out: '', lateH: 0, lateM: 0, absence: 0, overtimeH: 0, overtimeM: 0 });
      api.get('/attendance?month=' + month).then(setRows);
      api.get('/attendance/summary?month=' + month).then(setSummary);
      setTimeout(() => setFlash(''), 3000);
    } catch (e) { setFlash(e.message); }
  }

  const now = new Date().toTimeString().slice(0, 5);
  const todayDate = new Date().toISOString().slice(0, 10);

  return (
    <div>
      {flash && <div className={'alert ' + (flash.includes('تعذر') ? 'err' : 'ok')}>{flash}</div>}

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
        {/* الإدخال اليدوي */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Clock size={16} /> الإدخال اليدوي</b>
            <div style={{ color: 'var(--muted)', fontSize: 11.5 }}>{fmtDD(todayDate)} · {now}</div>
          </div>
          <div className="form-row" style={{ marginTop: 6 }}>
            <div className="field"><label>الموظف</label>
              <select value={manual.empId} onChange={e => setManual({ ...manual, empId: e.target.value })}>
                <option value="">— اختر —</option>
                {employees.filter(e => e.status !== 'terminated').map(e => <option key={e.id} value={e.id}>{e.name} ({jobNoOf(e)})</option>)}
              </select>
            </div>
            <div className="field"><label>التاريخ</label><input type="date" value={manual.date} onChange={e => setManual({ ...manual, date: e.target.value })} /></div>
          </div>
          <div className="form-row">
            <div className="field"><label>دخول</label><input type="time" value={manual.in} onChange={e => setManual({ ...manual, in: e.target.value })} /></div>
            <div className="field"><label>خروج</label><input type="time" value={manual.out} onChange={e => setManual({ ...manual, out: e.target.value })} /></div>
            <div className="field"><label>غياب (يوم)</label><input type="number" min="0" value={manual.absence || ''} onChange={e => setManual({ ...manual, absence: +e.target.value })} /></div>
          </div>
          <div className="form-row">
            <div className="field"><label>تأخير (ساعة)</label><input type="number" min="0" value={manual.lateH || ''} onChange={e => setManual({ ...manual, lateH: +e.target.value })} /></div>
            <div className="field"><label>تأخير (دقيقة)</label><input type="number" min="0" value={manual.lateM || ''} onChange={e => setManual({ ...manual, lateM: +e.target.value })} /></div>
            <div className="field"><label>إضافي (ساعة)</label><input type="number" min="0" value={manual.overtimeH || ''} onChange={e => setManual({ ...manual, overtimeH: +e.target.value })} /></div>
            <div className="field"><label>إضافي (دقيقة)</label><input type="number" min="0" value={manual.overtimeM || ''} onChange={e => setManual({ ...manual, overtimeM: +e.target.value })} /></div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <button className="btn green" onClick={saveManual}><Save size={15} /> حفظ سجل</button>
          </div>
        </div>

        {/* ملخص الشهر */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Clock size={16} /> ملخص الشهر</b>
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="month" style={{ fontFamily: 'inherit', padding: '6px 10px', border: '1px solid var(--border)', borderRadius: 8 }} value={month} onChange={e => setMonth(e.target.value)} />
              <button className="btn sm gray" onClick={() => window.print()}><Printer size={14} /> طباعة</button>
            </div>
          </div>
          <div className="tbl-wrap scroll-x">
            <table className="tbl" style={{ minWidth: 520 }}>
              <thead><tr><th>الموظف</th><th>رقم وظيفي</th><th>أيام</th><th>غياب (يوم)</th><th>تأخير</th><th>إضافي (ساعة)</th><th>خصم الغياب</th><th>خصم التأخير</th></tr></thead>
              <tbody>
                {summary.map(s => (
                  <tr key={s.employee.id}>
                    <td><b>{s.employee.name}</b></td>
                    <td className="mono">{jobNoOf(s.employee)}</td>
                    <td>{s.present}</td>
                    <td>{s.absentDays || 0}</td>
                    <td>{(s.lateH || 0) + ':' + String(s.lateM || 0).padStart(2, '0')}</td>
                    <td>{(s.overtimeH || 0) + ':' + String(s.overtimeM || 0).padStart(2, '0')}</td>
                    <td>{fmtSAR(s.ded.absDeduction)}</td>
                    <td>{fmtSAR(s.ded.lateDeduction)}</td>
                  </tr>
                ))}
                {summary.length === 0 && <tr><td colSpan={8}><div className="empty">لا توجد سجلات لهذا الشهر</div></td></tr>}
              </tbody>
            </table>
          </div>
          <div className="alert info" style={{ marginTop: 10, fontSize: 12 }}>
            خصم الغياب = أجر اليوم (إجمالي الراتب ÷ 30) × عدد الأيام. خصم التأخير = أجر الساعة × الساعات + أجر الدقيقة × الدقائق، حيث أجر الساعة = أجر اليوم ÷ 8.
          </div>
        </div>
      </div>

      {/* استيراد من Excel/CSV */}
      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <b style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Upload size={16} style={{ color: 'var(--accent)' }} /> استيراد الحضور والانصراف من ملف
          </b>
          <div style={{ display: 'flex', gap: 8 }}>
            <a className="btn sm ghost" href={'/api/attendance/template?month=' + month} download><FileSpreadsheet size={14} /> تحميل نموذج Excel</a>
            <button className="btn sm" disabled={importing} onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> {importing ? 'جارٍ الاستيراد...' : 'اختيار ملف Excel/CSV'}
            </button>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv,.txt" style={{ display: 'none' }}
              onChange={e => { if (e.target.files[0]) onImportFile(e.target.files[0]); e.target.value = ''; }} />
          </div>
        </div>
        <p style={{ fontSize: 12, color: 'var(--muted)' }}>
          يُتوقع ملف بهذا الشكل: عمود للرقم الوظيفي أو الهوية أو اسم الموظف، ثم عمود «التاريخ»، ثم «دخول» و«خروج» بشكل 08:00، مع أعمدة اختيارية لـ«تأخير» و«إضافي» و«غياب (يوم)» و«ملاحظات». إذا كان العمود «اليوم» يحوي رقم اليوم فقط يُربط بالشهر المحدد أعلاه.
        </p>
        {impReport && (
          <div className={'alert ' + (impReport.err ? 'err' : 'ok')} style={{ marginTop: 8 }}>
            {impReport.err ? ('تعذر الاستيراد: ' + impReport.err) : (
              <div>
                <b>تمت معالجة الملف:</b> أُضيف <b>{impReport.imported}</b> سجل · حُدّث <b>{impReport.updated}</b> · تم التخطي <b>{impReport.errors}</b>
                {impReport.skipped && impReport.skipped.length > 0 && (
                  <div style={{ marginTop: 6, fontSize: 12 }}>
                    {impReport.skipped.map((s, i) => <div key={i}>• صف {s.row}: {s.reason}</div>)}
                    {impReport.errors > impReport.skipped.length && <div>… و{impReport.errors - impReport.skipped.length} أخرى</div>}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* سجل الشهر */}
      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <b>سجل الحضور الشهري ({month})</b>
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr>
              <th>الموظف</th><th>رقم وظيفي</th><th>التاريخ</th><th>اليوم</th><th>دخول</th><th>خروج</th>
              <th>دخول شفت 2</th><th>خروج شفت 2</th><th>إضافي</th><th>تأخير</th><th>سبب التأخير</th><th>غياب</th><th>سبب الغياب</th>
            </tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td><b>{r.employee?.name || r.empId}</b></td>
                  <td className="mono">{jobNoOf(r.employee)}</td>
                  <td className="mono">{fmtDD(r.date)}</td>
                  <td>{r.day}</td>
                  <td className="mono">{r.in || '—'}</td>
                  <td className="mono">{r.out || '—'}</td>
                  <td className="mono">{r.shift2In || '—'}</td>
                  <td className="mono">{r.shift2Out || '—'}</td>
                  <td>{r.overtimeH ? r.overtimeH + ':' + String(r.overtimeM || 0).padStart(2, '0') : '—'}</td>
                  <td>{r.lateH ? r.lateH + ':' + String(r.lateM || 0).padStart(2, '0') : '—'}</td>
                  <td>{r.lateReason || '—'}</td>
                  <td>{r.absence ? <span className="badge red">{r.absence} يوم</span> : '—'}</td>
                  <td>{r.absenceReason || '—'}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={13}><div className="empty">لا توجد سجلات لهذا الشهر</div></td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}