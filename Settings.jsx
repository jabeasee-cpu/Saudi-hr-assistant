import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import NumInput from '../components/NumInput.jsx';
import { Building2, Landmark, TreePalm, Timer, Save, Trash2, Plus, Users2, FileText } from 'lucide-react';

export default function Settings({ settings, setSettings }) {
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (settings && !f) setF(JSON.parse(JSON.stringify(settings)));
  }, [settings]);

  const cur = f || settings || { company: {}, doc: {}, gosi: {}, leave: {}, overtime: {}, payroll: {} };

  function save() {
    api.put('/settings', f).then(r => { setSettings(r); setMsg('تم حفظ الإعدادات ✓'); setTimeout(() => setMsg(''), 3000); }).catch(e => setMsg(e.message));
  }

  const set = (path, val) => {
    const next = JSON.parse(JSON.stringify(cur));
    const parts = path.split('.');
    let o = next;
    for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]] || (o[parts[i]] = {});
    o[parts[parts.length - 1]] = val;
    setF(next);
  };

  const managers = (cur.company.managers && cur.company.managers.length ? cur.company.managers : []);
  const setManagers = (m) => set('company.managers', m);

  function onChangeLogo(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 600;
      let w = img.width, h = img.height;
      if (w > max) { h = Math.round(h * max / w); w = max; }
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      const data = c.toDataURL('image/png');
      URL.revokeObjectURL(url);
      set('company.logo', data);
    };
    img.src = url;
  }

  return (
    <div>
      {msg && <div className="alert ok">{msg}</div>}
      {!f && <div className="loading">تحميل الإعدادات...</div>}

      {f && (
        <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', alignItems: 'start' }}>
          <div className="card">
            <b><Building2 size={16} style={{ verticalAlign: '-3px' }} /> بيانات المنشأة</b>
            <div className="form-row" style={{ marginTop: 10 }}>
              <div className="field"><label>اسم المنشأة</label><input value={cur.company.name} onChange={e => set('company.name', e.target.value)} /></div>
              <div className="field"><label>رقم السجل التجاري</label><input value={cur.company.cr} onChange={e => set('company.cr', e.target.value)} /></div>
            </div>
            <div className="form-row">
              <div className="field"><label>العنوان الوطني</label><input value={cur.company.nationalAddress} onChange={e => set('company.nationalAddress', e.target.value)} /></div>
              <div className="field"><label>الهاتف</label><input value={cur.company.phone} onChange={e => set('company.phone', e.target.value)} /></div>
            </div>
            <div className="form-row">
              <div className="field"><label>البريد الإلكتروني</label><input value={cur.company.email} onChange={e => set('company.email', e.target.value)} /></div>
              <div className="field"><label>الرقم الضريبي</label><input value={cur.company.vat} onChange={e => set('company.vat', e.target.value)} /></div>
            </div>
            <div className="field" style={{ marginTop: 10 }}>
              <label>شعار المنشأة (يظهر في رأس النماذج)</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                {cur.company.logo
                  ? <img src={cur.company.logo} alt="شعار" style={{ height: 64, border: '1px solid var(--border)', borderRadius: 8, padding: 4, background: '#fff' }} />
                  : <div style={{ width: 64, height: 64, border: '1px dashed var(--border)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)', fontSize: 11 }}>لا شعار</div>}
                <label className="btn sm" style={{ cursor: 'pointer' }}>اختيار صورة
                  <input type="file" accept="image/*" style={{ display: 'none' }} onChange={onChangeLogo} />
                </label>
                {cur.company.logo && <button className="btn sm gray" onClick={() => set('company.logo', '')}><Trash2 size={14} /> إزالة</button>}
              </div>
            </div>
            <div className="field" style={{ marginTop: 10 }}>
              <label>اسم مخصص للرقم المرجعي في المستندات (اختياري)</label>
              <input placeholder="مثال: HR/2026/001" value={cur.company.docNo || ''} onChange={e => set('company.docNo', e.target.value)} />
            </div>
          </div>

          <div className="card">
            <b><FileText size={16} style={{ verticalAlign: '-3px' }} /> مظهر النماذج والقوالب</b>
            <p style={{ fontSize: 12, color: 'var(--muted)', margin: '6px 0 10px' }}>
              تُطبَّق على جميع المستندات عند المعاينة والطباعة والتحميل (Word/PDF).
            </p>
            <div className="form-row">
              <div className="field"><label>الخط</label>
                <select value={cur.doc.font || ''} onChange={e => set('doc.font', e.target.value)}>
                  <option value="">Segoe UI (افتراضي)</option>
                  <option value="'Traditional Arabic', 'Segoe UI', serif">الخط العربي التقليدي (Traditional Arabic)</option>
                  <option value="Arial, Helvetica, sans-serif">Arial</option>
                  <option value="'Times New Roman', serif">Times New Roman</option>
                  <option value="Calibri, 'Segoe UI', sans-serif">Calibri</option>
                </select>
              </div>
              <div className="field"><label>حجم الخط (نقطة)</label>
                <select value={cur.doc.fontSize || ''} onChange={e => set('doc.fontSize', +e.target.value)}>
                  <option value="">14</option><option value="12">12</option><option value="13">13</option><option value="14">14</option><option value="16">16</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="field"><label>لون النص</label><input type="color" value={cur.doc.color || '#111111'} onChange={e => set('doc.color', e.target.value)} /></div>
              <div className="field"><label>لون العناوين والحدود</label><input type="color" value={cur.doc.accent || '#0b5394'} onChange={e => set('doc.accent', e.target.value)} /></div>
            </div>
          </div>

          <div className="card">
            <b><Users2 size={16} style={{ verticalAlign: '-3px' }} /> المسؤولون والمفوضون بالتوقيع</b>
            <p style={{ fontSize: 12, color: 'var(--muted)', margin: '6px 0 10px' }}>
              تُستخدم هذه المسميات والأسماء في توقيع النماذج عبر الوسوم <span className="mono" style={{ direction: 'ltr', display: 'inline-block' }}>{"{signatory1.title}"}</span> و <span className="mono" style={{ direction: 'ltr', display: 'inline-block' }}>{"{signatory1.name}"}</span> (و2 للأسماء الثانوية).
            </p>
            {managers.map((m, i) => (
              <div key={i} className="form-row" style={{ marginBottom: 6 }}>
                <div className="field"><label>المسمى {i + 1}</label><input value={m.title || ''} onChange={e => { const a = [...managers]; a[i] = { ...a[i], title: e.target.value }; setManagers(a); }} /></div>
                <div className="field"><label>الاسم</label><input value={m.name || ''} onChange={e => { const a = [...managers]; a[i] = { ...a[i], name: e.target.value }; setManagers(a); }} /></div>
                <div className="field" style={{ maxWidth: 90 }}><label>•••</label>{managers.length > 1
                  ? <button className="btn sm red" style={{ marginTop: 22 }} onClick={() => setManagers(managers.filter((_, x) => x !== i))}><Trash2 size={14} /></button>
                  : <span style={{ marginTop: 22, display: 'inline-block', color: 'var(--muted)' }}>—</span>}</div>
              </div>
            ))}
            <button className="btn sm ghost" onClick={() => setManagers([...managers, { title: '', name: '' }])}><Plus size={14} /> إضافة مسؤول</button>
          </div>

          <div className="card">
            <b><Landmark size={16} style={{ verticalAlign: '-3px' }} /> التأمينات الاجتماعية (GOSI)</b>
            <div className="form-row" style={{ marginTop: 10 }}>
              <div className="field"><label>نسبة الخصم على الموظف السعودي %</label><NumInput value={cur.gosi.employeeRate} onChange={e => set('gosi.employeeRate', +e.target.value)} /></div>
              <div className="field"><label>نسبة اشتراك صاحب العمل %</label><NumInput value={cur.gosi.employerRate} onChange={e => set('gosi.employerRate', +e.target.value)} /></div>
            </div>
            <label style={{ fontSize: 12.5 }}><input type="checkbox" checked={cur.gosi.appliedOnHousing !== false} onChange={e => set('gosi.appliedOnHousing', e.target.checked)} style={{ width: 'auto' }} /> حساب الاشتراك على (الأساسي + بدل السكن)</label>
          </div>

          <div className="card">
            <b><TreePalm size={16} style={{ verticalAlign: '-3px' }} /> الإجازات</b>
            <div className="form-row" style={{ marginTop: 10 }}>
              <div className="field"><label>الإجازة السنوية (يوم)</label><NumInput value={cur.leave.annualDays} onChange={e => set('leave.annualDays', +e.target.value)} /></div>
              <div className="field"><label>بعد 5 سنوات (يوم)</label><NumInput value={cur.leave.annualDaysAfter5Years} onChange={e => set('leave.annualDaysAfter5Years', +e.target.value)} /></div>
            </div>
            <div className="form-row">
              <div className="field"><label>المرضية كاملة (أيام)</label><NumInput value={cur.leave.sickFullPayDays} onChange={e => set('leave.sickFullPayDays', +e.target.value)} /></div>
              <div className="field"><label>المرضية 75%</label><NumInput value={cur.leave.sickThreeQuarterDays} onChange={e => set('leave.sickThreeQuarterDays', +e.target.value)} /></div>
              <div className="field"><label>المرضية 50%</label><NumInput value={cur.leave.sickHalfPayDays} onChange={e => set('leave.sickHalfPayDays', +e.target.value)} /></div>
            </div>
            <div className="form-row">
              <div className="field"><label>إجازة الوضع (أسابيع)</label><NumInput value={cur.leave.maternityWeeks} onChange={e => set('leave.maternityWeeks', +e.target.value)} /></div>
            </div>
          </div>

          <div className="card">
            <b><Timer size={16} style={{ verticalAlign: '-3px' }} /> ساعات العمل والإضافي</b>
            <div className="form-row" style={{ marginTop: 10 }}>
              <div className="field"><label>أساس الإضافي (نسبة π)</label><NumInput step="0.1" value={cur.overtime.premiumRate} onChange={e => set('overtime.premiumRate', +e.target.value)} /></div>
              <div className="field"><label>ساعات الشهر</label><NumInput value={cur.overtime.monthlyHours} onChange={e => set('overtime.monthlyHours', +e.target.value)} /></div>
              <div className="field"><label>ساعات اليوم</label><NumInput value={cur.overtime.hoursPerDay} onChange={e => set('overtime.hoursPerDay', +e.target.value)} /></div>
            </div>
            <div className="form-row">
              <div className="field"><label>أيام الشهر (للخصم)</label><NumInput value={cur.overtime.daysPerMonth} onChange={e => set('overtime.daysPerMonth', +e.target.value)} /></div>
              <div className="field"><label>حد الخصم الأقصى % (م92)</label><NumInput value={cur.payroll.maxDeductionPct} onChange={e => set('payroll.maxDeductionPct', +e.target.value)} /></div>
            </div>
          </div>

          <div className="card" style={{ gridColumn: '1 / -1' }}>
            <button className="btn green" onClick={save}><Save size={15} /> حفظ جميع الإعدادات</button>
          </div>
        </div>
      )}
    </div>
  );
}