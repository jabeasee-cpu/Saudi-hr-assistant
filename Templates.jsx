import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { FileText, Edit3, Download, Eye, ArrowRight } from 'lucide-react';

const FIELD_LABELS = {
  candidateName: 'اسم المرشح', jobNo: 'الرقم الوظيفي', jobTitle: 'المسمى الوظيفي', department: 'القسم', startDate: 'تاريخ البداية / المباشرة',
  endDate: 'تاريخ الانتهاء', workCity: 'مقر العمل', salary: 'الراتب الشهري', benefits: 'المزايا (سطر لكل بند)',
  contractType: 'نوع العقد', probation: 'فترة التجربة', employeeName: 'اسم الموظف', idNumber: 'رقم الهوية / الإقامة',
  salaryBasic: 'الراتب الأساسي', salaryHousing: 'بدل السكن', salaryTransport: 'بدل المواصلات', workHours: 'ساعات العمل',
  extras: 'شروط إضافية', lastDay: 'آخر يوم عمل', reasonText: 'سبب الإنهاء', noticeDays: 'فترة / بدل الإشعار',
  eosAmount: 'مكافأة نهاية الخدمة والمستحقات', eosNote: 'ملاحظات المستحقات', leaveAmount: 'قيمة رصيد الإجازات',
  noticeAmount: 'بدل الإشعار', otherAdd: 'إضافات أخرى', totalAmount: 'إجمالي المستحقات', deductions: 'الخصومات',
  netAmount: 'صافي المبلغ', receiptNote: 'إقرار الاستلام', leavingReason: 'سبب ترك العمل', conductNote: 'شهادة السلوك',
  date: 'التاريخ', violation: 'وصف المخالفة', level: 'مستوى الإنذار', penalty: 'الإجراء الجزائي', legalNote: 'الإشارة النظامية',
  leaveType: 'نوع الإجازة', fromDate: 'من تاريخ', toDate: 'إلى تاريخ', days: 'عدد الأيام', balanceAfter: 'الرصيد بعد الإجازة',
  notes: 'ملاحظات', procedureNote: 'ملاحظات الإجراء', rightsNote: 'حقوق', reason: 'سبب الإنهاء', reasonLeaving: 'سبب ترك العمل',
  feedback: 'تقييمك للبيئة والإدارة', suggestions: 'اقتراحات التطوير', rehire: 'هل ترغب بالعودة', month: 'الشهر / التاريخ المالي',
  basic: 'الراتب الأساسي', housing: 'بدل السكن', transport: 'بدل المواصلات', other: 'بدلات أخرى', overtime: 'الساعات الإضافية',
  bonus: 'المكافآت', gosi: 'التأمينات الاجتماعية', dedOther: 'خصومات أخرى', net: 'صافي الراتب',
  sigTitle: 'المسمى في خانة التوقيع (اختياري)', sigName: 'اسم الموقّع (اختياري)'
};

export default function Templates({ employees }) {
  const [tpls, setTpls] = useState([]);
  const [sel, setSel] = useState(null);
  const [form, setForm] = useState({});
  const [preview, setPreview] = useState(null);
  const [downloaded, setDownloaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => { api.get('/templates').then(setTpls).catch(() => {}); }, []);

  function open(tpl) {
    api.get('/templates/' + tpl.id).then(d => {
      setSel(d);
      setForm({ ...d.defaults });
      setPreview(null); setDownloaded(false); setMsg('');
    });
  }

  function previewNow() {
    api.post('/templates/' + sel.id + '/preview', { data: form }).then(r => setPreview(r.html)).catch(e => setMsg(e.message));
  }

  async function downloadNow() {
    setMsg(''); setBusy(true);
    try {
      const r = await api.post('/download', { templateId: sel.id, data: { ...form } });
      setPreview(r.html);
      const bin = atob(r.docBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: 'application/msword' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = sel.id + '.doc';
      a.click();
      URL.revokeObjectURL(a.href);
      setDownloaded(true);
      setMsg('تم تحميل المستند ✓');
    } catch (e) {
      setMsg(e.message);
    }
    setBusy(false);
  }

  function printDoc() {
    const w = window.open('', '_blank', 'width=900,height=700');
    w.document.write(preview);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 600);
  }

  const fieldKeys = sel ? Object.keys(sel.defaults || {}) : [];

  return (
    <div>
      {!sel ? (
        <div className="grid grid-auto" style={{ gap: 14 }}>
          {tpls.map(t => (
            <div className="card" key={t.id} style={{ display: 'flex', flexDirection: 'column', cursor: 'pointer' }} onClick={() => open(t)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <FileText size={20} style={{ color: 'var(--primary)' }} />
                <b>{t.name}</b>
              </div>
              <div className="chip" style={{ alignSelf: 'flex-start' }}>{t.category}</div>
              <p style={{ margin: '8px 0', fontSize: 12.5, color: 'var(--muted)', flex: 1 }}>{t.desc}</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                <button className="btn sm"><Edit3 size={13} /> فتح</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: '340px 1fr', alignItems: 'start' }}>
          <div className="card" style={{ position: 'sticky', top: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b>{sel.name}</b>
              <button className="btn sm gray" onClick={() => setSel(null)}>✕ رجوع</button>
            </div>
            <div style={{ maxHeight: 460, overflowY: 'auto', paddingLeft: 6 }}>
              {fieldKeys.map(k => (
                <div className="field" key={k}>
                  <label>{FIELD_LABELS[k] || k}</label>
                  <input
                    value={form[k] ?? ''}
                    onChange={e => setForm({ ...form, [k]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
              <button className="btn gray" onClick={previewNow}><Eye size={15} /> معاينة المستند</button>
              <button className="btn green" onClick={downloadNow} disabled={busy}>
                {busy ? '...جاري' : <><Download size={15} /> تحميل المستند</>}
              </button>
            </div>
            {msg && <div className={'alert ' + (msg.includes('تم') ? 'ok' : 'info')} style={{ marginTop: 10, fontSize: 12 }}>{msg}</div>}
            <div className="alert warn" style={{ marginTop: 10, fontSize: 11.5 }}>
              المستند يُولّد بتنسيق HTML قابل للطباعة (PDF) وقابل للتحميل بصيغة Word (.doc) من نفس البيانات.
            </div>
          </div>

          <div>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <b>المعاينة الحية</b>
                {downloaded && <span className="badge green"><Download size={12} /> تم التحميل</span>}
                {preview && <button className="btn sm gray" onClick={printDoc}><Download size={13} /> طباعة / PDF</button>}
              </div>
              {preview ? (
                <iframe title="preview" srcDoc={preview} style={{ width: '100%', minHeight: 700, border: '1px solid var(--border)', borderRadius: 10, background: '#fff' }} />
              ) : (
                <div className="empty"><span className="bi"><ArrowRight size={40} /></span><div>املأ البيانات ثم اضغط «معاينة المستند»<br /><small>أو انقر «تحميل المستند» لإصداره مباشرة</small></div></div>
              )}
            </div>

            <div className="card" style={{ marginTop: 14 }}>
              <b>طريقة العمل</b>
              <div className="step"><div className="n on">1</div><div><h5>عدّل بيانات النموذج</h5><p>كل الحقول قابلة للتعديل، والمعاينة فورية.</p></div></div>
              <div className="step"><div className="n on">2</div><div><h5>حمّل الملف</h5><p>يُصدر المستند بصيغة Word (.doc) وقابل للطباعة (PDF) مباشرة.</p></div></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}