import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import NumInput from '../components/NumInput.jsx';
import {
  FileText, Pencil, Plus, Trash2, RotateCcw, Save, Eye, X, HelpCircle, Copy, Check
} from 'lucide-react';

const TOKEN_HINTS = [
  '{company.name}', '{company.logo}', '{company.cr}', '{company.phone}', '{company.email}',
  '{company.vat}', '{company.nationalAddress}', '{today_hijri}', '{today}', '{year}', '{hr_year}',
  '{signatory1.title}', '{signatory1.name}', '{signatory2.title}', '{signatory2.name}'
];

export default function TemplateEditor() {
  const [list, setList] = useState([]);
  const [cur, setCur] = useState(null);
  const [preview, setPreview] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');

  useEffect(() => { api.get('/template-editor/list').then(setList).catch(() => {}); }, []);

  function open(id) {
    api.get('/template-editor/' + id).then(d => { setCur(d); setPreview(''); setMsg(''); }).catch(e => setMsg(e.message));
  }

  function newTemplate() {
    setCur({ id: '', name: '', category: 'عام', desc: '', fee: 0, fields: [], defaults: {}, bodyHtml: '', autoSummaryTable: true, builtin: false });
    setPreview(''); setMsg('');
  }

  function update(c) { setCur({ ...cur, ...c }); }

  function setField(i, k, v) {
    const fields = [...cur.fields];
    fields[i] = { ...fields[i], [k]: v };
    update({ fields });
  }
  function addField() { update({ fields: [...cur.fields, { key: 'field_' + (cur.fields.length + 1), label: 'حقل ' + (cur.fields.length + 1) }] }); }
  function delField(i) { const fields = [...cur.fields]; fields.splice(i, 1); update({ fields }); }

  async function doPreview() {
    setMsg('');
    try {
      const r = await api.post('/template-editor/' + (cur.id || 'preview') + '/preview', { editor: cur });
      setPreview(r.html);
    } catch (e) { setMsg(e.message); }
  }

  function insertToken(t) {
    update({ bodyHtml: (cur.bodyHtml || '') + (cur.bodyHtml ? '\n' : '') + t });
  }

  async function doSave() {
    setBusy(true); setMsg('');
    try {
      let saved;
      if (cur.builtin) {
        saved = await api.put('/template-editor/' + cur.id, cur);
      } else {
        saved = cur.id
          ? await api.put('/template-editor/' + cur.id, cur)
          : await api.post('/template-editor', cur);
      }
      setCur(saved);
      setMsg('تم الحفظ ✓');
      api.get('/template-editor/list').then(setList).catch(() => {});
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  }

  async function doRemove() {
    if (!cur || !cur.id) return;
    if (!confirm(cur.builtin ? 'إرجاع النموذج إلى النص الأصلي؟' : 'حذف النموذج المخصص نهائياً؟')) return;
    setBusy(true); setMsg('');
    try {
      await api.del('/template-editor/' + cur.id);
      setCur(null);
      api.get('/template-editor/list').then(setList).catch(() => {});
    } catch (e) { setMsg(e.message); }
    setBusy(false);
  }

  function copyToken(t) {
    navigator.clipboard?.writeText(t);
    setCopied(t); setTimeout(() => setCopied(''), 1200);
  }

  // ================= قائمة =================
  if (!cur) {
    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
          <button className="btn green" onClick={newTemplate}><Plus size={15} /> قالب جديد</button>
        </div>
        <div className="grid grid-auto" style={{ gap: 14 }}>
          {list.map(t => (
            <div className="card" key={t.id} style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <FileText size={20} style={{ color: 'var(--primary)' }} />
                <b>{t.name}</b>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <span className="chip">{t.category}</span>
                {t.overridden && <span className="badge warn">معدّل</span>}
                {!t.builtin && <span className="badge blue">مخصص</span>}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginTop: 10 }}>
                <button className="btn sm" onClick={() => open(t.id)}><Pencil size={13} /> تحرير</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ================= محرر =================
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b>{cur.builtin ? 'تحرير: ' + cur.name : (cur.id ? 'تحرير نموذج مخصص: ' + cur.name : 'قالب جديد')}</b>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn sm gray" onClick={() => setCur(null)}><X size={14} /> رجوع للقائمة</button>
          <button className="btn sm" onClick={doPreview}><Eye size={14} /> معاينة</button>
          <button className="btn sm green" onClick={doSave} disabled={busy}><Save size={14} /> حفظ</button>
        </div>
      </div>

      {msg && <div className="alert info" style={{ marginBottom: 10, fontSize: 12.5 }}>{msg}</div>}

      <div className="grid" style={{ gridTemplateColumns: '430px 1fr', alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="card">
            <b>البيانات الأساسية</b>
            <div className="form-row" style={{ marginTop: 10 }}>
              <div className="field"><label>اسم النموذج *</label><input value={cur.name} onChange={e => update({ name: e.target.value })} /></div>
              <div className="field"><label>التصنيف</label><input value={cur.category} onChange={e => update({ category: e.target.value })} /></div>
            </div>
            <div className="form-row">
              <div className="field"><label>الوصف (يظهر في القائمة)</label><input value={cur.desc} onChange={e => update({ desc: e.target.value })} /></div>
            </div>
            <label style={{ fontSize: 12.5, marginTop: 8, display: 'block' }}><input type="checkbox" checked={cur.autoSummaryTable !== false} onChange={e => update({ autoSummaryTable: e.target.checked })} style={{ width: 'auto' }} /> إظهار جدول ملخص البيانات فوق نص القالب</label>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b>حقول البيانات</b>
              <button className="btn sm gray" onClick={addField}><Plus size={13} /> إضافة حقل</button>
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--muted)', margin: '6px 0 8px' }}>تُستخدم أسماء الحقول داخل النص بالأقواس مثل {`{employeeName}`}، وتظهر كحقول إدخال في صفحة النماذج عند فتح النموذج.</p>
            <div style={{ display: 'grid', gap: 6 }}>
              {cur.fields.map((f, i) => (
                <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input style={{ flex: 1 }} placeholder="التسمية الظاهرة" value={f.label} onChange={e => setField(i, 'label', e.target.value)} />
                  <input style={{ flex: 1, fontFamily: 'monospace' }} dir="ltr" placeholder="الاسم الفني" value={f.key} onChange={e => setField(i, 'key', e.target.value)} />
                  <button className="btn sm gray" style={{ padding: '6px 8px' }} onClick={() => delField(i)}><Trash2 size={13} /></button>
                </div>
              ))}
              {cur.fields.length === 0 && <div className="empty" style={{ padding: 14 }}>لا توجد حقول بعد</div>}
            </div>
          </div>

          <div className="card">
            <b>وحذف / استعادة</b>
            <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
              {cur.id && (cur.builtin
                ? <button className="btn sm gray" onClick={doRemove}><RotateCcw size={14} /> إعادة النموذج إلى الأصل</button>
                : <button className="btn sm gray" style={{ borderColor: '#e53935', color: '#e53935' }} onClick={doRemove}><Trash2 size={14} /> حذف النموذج المخصص</button>)}
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gap: 14 }}>
          <div className="card">
            <b>نص القالب (HTML)</b>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, margin: '8px 0' }}>
              {TOKEN_HINTS.map(t => (
                <span key={t} className="tic" onClick={() => copyToken(t)} onDoubleClick={() => insertToken(t)} title="نقرة: نسخ / نقرة مزدوجة: إدراج" style={{ cursor: 'pointer', fontFamily: 'monospace' }}>{t}</span>
              ))}
              {cur.fields.map(f => f.key && (
                <span key={f.key} className="tic" onClick={() => copyToken('{' + f.key + '}')} onDoubleClick={() => insertToken('{' + f.key + '}')} title="نقرة: نسخ / نقرة مزدوجة: إدراج" style={{ cursor: 'pointer', fontFamily: 'monospace' }}>
                  {'{' + f.key + '}'}
                </span>
              ))}
            </div>
            {copied && <div style={{ fontSize: 11, color: 'var(--primary)' }}><Check size={11} style={{ verticalAlign: '-2px' }} /> تم نسخ {copied}</div>}
            <p style={{ fontSize: 11.5, color: 'var(--muted)', margin: '6px 0' }}>اكتب نص الخطاب مباشرة أو انقر نقراً مزدوجاً على الرمز لإدراجه، وسيستبدل عند التوليد ببيان الموظف. استخدم وسوم HTML للفقرات والجداول.</p>
            <textarea
              dir="ltr" spellCheck="false"
              style={{ width: '100%', minHeight: 280, fontFamily: 'Consolas, monospace', fontSize: 12.5, lineHeight: 1.7, padding: 10, border: '1px solid var(--border)', borderRadius: 10 }}
              value={cur.bodyHtml}
              onChange={e => update({ bodyHtml: e.target.value })}
            />
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button className="btn" onClick={doPreview}><Eye size={15} /> معاينة</button>
              <button className="btn green" onClick={doSave} disabled={busy}><Save size={15} /> حفظ</button>
            </div>
          </div>

          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b>المعاينة</b>
              <HelpCircle size={15} style={{ color: 'var(--muted)' }} title="تُعرض بيانات تجريبية لتصور النتيجة النهائية" />
            </div>
            <div style={{ marginTop: 8 }}>
              {preview ? (
                <iframe title="preview" srcDoc={preview} style={{ width: '100%', minHeight: 420, border: '1px solid var(--border)', borderRadius: 10, background: '#fff' }} />
              ) : (
                <div className="empty"><div>اضغط «معاينة» لرؤية النتيجة</div></div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}