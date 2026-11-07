import { useEffect, useState } from 'react';
import { api, fmtSAR, fmtDate, jobNoOf } from '../lib/api.js';
import NumInput from '../components/NumInput.jsx';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';

const CONTRACT_NAMES = {
  fixed: 'محدد المدة', indefinite: 'غير محدد', seasonal: 'موسمي', temporary: 'مؤقت',
  task: 'مهمة محددة', parttime: 'دوام جزئي', training: 'تدريب', flexible: 'مرن',
  maritime: 'بحري', remote: 'عن بعد'
};

const empty = {
  name: '', jobNo: '', idNumber: '', nationality: 'سعودي', isSaudi: true, gender: 'ذكر', maritalStatus: 'أعزب',
  jobTitle: '', department: '', contractType: 'fixed', contractAnnualLeave: 21,
  startDate: new Date().toISOString().slice(0, 10), endDate: '',
  salary: { basic: 0, housing: 0, transport: 0, otherAllowances: 0 }, status: 'active'
};

export default function Employees({ employees, setEmployees }) {
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(empty);
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (modal) setErr('');
  }, [modal]);

  const list = employees.filter(e =>
    !q || (e.name + ' ' + jobNoOf(e) + ' ' + (e.idNumber || '') + ' ' + (e.jobTitle || '') + ' ' + (e.department || '')).toLowerCase().includes(q.toLowerCase())
  );

  function save() {
    if (!form.name) return setErr('اسم الموظف مطلوب');
    const body = { ...form, isSaudi: form.nationality === 'سعودي' };
    const p = modal?.id
      ? api.put('/employees/' + modal.id, body)
      : api.post('/employees', body);
    p.then(emp => {
      setEmployees(prev => modal?.id ? prev.map(e => e.id === emp.id ? emp : e) : [...prev, emp]);
      setModal(null);
    }).catch(e => setErr(e.message));
  }

  function del(id) {
    if (confirm('هل تريد حذف هذا الموظف نهائياً؟')) {
      api.del('/employees/' + id).then(() => setEmployees(prev => prev.filter(e => e.id !== id)));
    }
  }

  const total = (e) => (e.salary?.basic || 0) + (e.salary?.housing || 0) + (e.salary?.transport || 0) + (e.salary?.otherAllowances || 0);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <div className="search"><Search className="si" size={16} /><input placeholder="بحث بالاسم أو الهوية..." value={q} onChange={e => setQ(e.target.value)} /></div>
        <button className="btn" onClick={() => { setForm(empty); setModal({ id: null }); }}><Plus size={16} /> إضافة موظف</button>
      </div>

      <div className="tbl-wrap">
        <table className="tbl">
          <thead><tr><th>الموظف</th><th>رقم وظيفي</th><th>الهوية / الإقامة</th><th>القسم / الوظيفة</th><th>العقد</th><th>الراتب الإجمالي</th><th>الحالة</th><th>أدوات</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={8}><div className="empty">لا يوجد موظفون</div></td></tr>}
            {list.map(e => (
              <tr key={e.id}>
                <td><b>{e.name}</b><div style={{ color: 'var(--muted)', fontSize: 11 }}>{e.nationality} · {e.gender}</div></td>
                <td className="mono">{jobNoOf(e)}</td>
                <td>{e.idNumber || '—'}</td>
                <td>{e.jobTitle || '—'}<div style={{ color: 'var(--muted)', fontSize: 11 }}>{e.department || ''}</div></td>
                <td><span className="chip">{CONTRACT_NAMES[e.contractType] || e.contractType}</span></td>
                <td>{fmtSAR(total(e))}</td>
                <td><span className={'badge ' + (e.status === 'active' ? 'green' : 'gray')}>{e.status === 'active' ? 'نشط' : 'منتهي'}</span></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn sm gray" title="تعديل" onClick={() => { setForm({ ...empty, ...e, salary: { ...e.salary } }); setModal(e); }}><Pencil size={14} /></button>
                  <button className="btn sm red" title="حذف" onClick={() => del(e.id)}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="modal-back" onClick={e => e.target === e.currentTarget && setModal(null)}>
          <div className="modal">
            <div className="mhead"><b>{modal.id ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}</b><button className="btn sm gray" onClick={() => setModal(null)}>✕</button></div>
            <div className="mbody">
              {err && <div className="alert err">{err}</div>}
              <div className="form-row">
                <div className="field"><label>الاسم الكامل *</label><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
                <div className="field"><label>الرقم الوظيفي</label><input placeholder="EMP1000" value={form.jobNo} onChange={e => setForm({ ...form, jobNo: e.target.value })} /></div>
              </div>
              <div className="form-row">
                <div className="field"><label>رقم الهوية / الإقامة</label><input value={form.idNumber} onChange={e => setForm({ ...form, idNumber: e.target.value })} /></div>
              </div>
              <div className="form-row">
                <div className="field"><label>الجنسية</label><select value={form.nationality} onChange={e => setForm({ ...form, nationality: e.target.value })}><option>سعودي</option><option>غير سعودي</option></select></div>
                <div className="field"><label>الجنس</label><select value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}><option>ذكر</option><option>أنثى</option></select></div>
                <div className="field"><label>الحالة الاجتماعية</label><select value={form.maritalStatus} onChange={e => setForm({ ...form, maritalStatus: e.target.value })}><option>أعزب / عزباء</option><option>متزوج / متزوجة</option></select></div>
              </div>
              <div className="form-row">
                <div className="field"><label>المسمى الوظيفي</label><input value={form.jobTitle} onChange={e => setForm({ ...form, jobTitle: e.target.value })} /></div>
                <div className="field"><label>القسم</label><input value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} /></div>
              </div>
              <div className="form-row">
                <div className="field"><label>نوع العقد</label><select value={form.contractType} onChange={e => setForm({ ...form, contractType: e.target.value })}>
                  {Object.entries(CONTRACT_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select></div>
                <div className="field"><label>رصيد الإجازة السنوية في العقد (يوم)</label><NumInput value={form.contractAnnualLeave} onChange={e => setForm({ ...form, contractAnnualLeave: +e.target.value })} /></div>
              </div>
              <div className="form-row">
                <div className="field"><label>تاريخ بدء العمل</label><input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} /></div>
                <div className="field"><label>تاريخ انتهاء العقد (محدد المدة)</label><input type="date" value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} /></div>
                <div className="field"><label>الحالة</label><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}><option value="active">نشط</option><option value="terminated">منتهي</option></select></div>
              </div>
              <div style={{ background: 'var(--primary-light)', borderRadius: 10, padding: 12, margin: '8px 0' }}>
                <b style={{ fontSize: 13 }}>الراتب الشهري (ريال)</b>
                <div className="form-row" style={{ marginTop: 8 }}>
                  <div className="field"><label>الأساسي</label><NumInput value={form.salary.basic} onChange={e => setForm({ ...form, salary: { ...form.salary, basic: +e.target.value } })} /></div>
                  <div className="field"><label>بدل السكن</label><NumInput value={form.salary.housing} onChange={e => setForm({ ...form, salary: { ...form.salary, housing: +e.target.value } })} /></div>
                  <div className="field"><label>بدل المواصلات</label><NumInput value={form.salary.transport} onChange={e => setForm({ ...form, salary: { ...form.salary, transport: +e.target.value } })} /></div>
                  <div className="field"><label>بدلات أخرى</label><NumInput value={form.salary.otherAllowances} onChange={e => setForm({ ...form, salary: { ...form.salary, otherAllowances: +e.target.value } })} /></div>
                </div>
              </div>
            </div>
            <div className="mfoot">
              <button className="btn gray" onClick={() => setModal(null)}>إلغاء</button>
              <button className="btn green" onClick={save}>حفظ</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}