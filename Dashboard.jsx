import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtSAR, fmtNum, jobNoOf } from '../lib/api.js';
import {
  Users, Clock, TreePalm, FileText, ArrowUpRight, AlertTriangle, Briefcase
} from 'lucide-react';

export default function Dashboard({ settings, employees }) {
  const [attendance, setAttendance] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const month = new Date().toISOString().slice(0, 7);

  useEffect(() => {
    api.get('/attendance?month=' + month).then(setAttendance).catch(() => {});
    api.get('/payrolls').then(setPayrolls).catch(() => {});
  }, []);

  const actives = employees.filter(e => e.status !== 'terminated');
  const todayAbsent = [];
  const totalSalary = actives.reduce((a, e) => a + (e.salary?.basic || 0) + (e.salary?.housing || 0) + (e.salary?.transport || 0) + (e.salary?.otherAllowances || 0), 0);
  const soonExpiring = employees.filter(e => e.endDate && e.status === 'active')
    .map(e => ({ ...e, daysLeft: Math.floor((new Date(e.endDate) - new Date()) / 86400000) }))
    .filter(e => e.daysLeft <= 90 && e.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  return (
    <div>
      <div className="grid grid-2" style={{ marginBottom: 18 }}>
        <div className="grid grid-auto" style={{ gap: 12, gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
          <div className="stat"><span className="ico">👥</span><div className="num">{fmtNum(actives.length)}</div><div className="lbl">موظف نشط</div></div>
          <div className="stat"><span className="ico">💰</span><div className="num">{fmtSAR(totalSalary)}</div><div className="lbl">إجمالي الرواتب الشهرية</div></div>
          <div className="stat"><span className="ico">📋</span><div className="num">{attendance.length}</div><div className="lbl">سجل حضور لهذا الشهر</div></div>
          <div className="stat"><span className="ico">🌴</span><div className="num">{payrolls.length}</div><div className="lbl">مسيرات رواتب منشأة</div></div>
        </div>
      </div>

      <div className="grid grid-2" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <b>الموظفون النشطون</b>
            <Link className="btn sm ghost" to="/employees">إدارة</Link>
          </div>
          {actives.length === 0 ? (
            <div className="empty"><span className="bi">👥</span><div>لا يوجد موظفون بعد. أضف أول موظف.</div>
              <Link className="btn sm" to="/employees" style={{ marginTop: 10 }}>إضافة موظف</Link>
            </div>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>الموظف</th><th>الوظيفة</th><th>نوع العقد</th><th>الراتب</th><th>الحالة</th></tr></thead>
                <tbody>
                  {actives.slice(0, 8).map(e => {
                    const total = (e.salary?.basic||0)+(e.salary?.housing||0)+(e.salary?.transport||0)+(e.salary?.otherAllowances||0);
                    return (
                      <tr key={e.id}>
                        <td><b>{e.name}</b><div style={{ color: 'var(--muted)', fontSize: 11 }}>{jobNoOf(e)} · {e.idNumber}</div></td>
                        <td>{e.jobTitle || '—'}</td>
                        <td><span className="chip">{e.contractType === 'indefinite' ? 'غير محدد' : e.contractType === 'fixed' ? 'محدد' : e.contractType}</span></td>
                        <td>{fmtSAR(total)}</td>
                        <td><span className={'badge ' + (e.status === 'active' ? 'green' : 'warn')}>{e.status === 'active' ? 'على رأس العمل' : 'منتهي'}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <b>عقود تنتهي قريباً (90 يوم)</b>
          </div>
          {soonExpiring.length === 0 ? (
            <div className="empty"><span className="bi">✅</span><div>لا عقود تنتهي خلال 90 يوماً</div></div>
          ) : soonExpiring.map(e => (
            <div className="kv" key={e.id}>
              <span><b>{e.name}</b> <div style={{ color: 'var(--muted)', fontSize: 11 }}>{e.jobTitle}</div></span>
              <span className="badge warn"><AlertTriangle size={12} /> {fmtNum(e.daysLeft)} يوم متبقي</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 16 }}>
        <div className="card">
          <b>خطوات سريعة</b>
          <div style={{ display: 'grid', gap: 10, marginTop: 12, gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))' }}>
            {[
              { to: '/attendance', icon: Clock, label: 'تسجيل حضور الموظفين', desc: 'إدخال يدوي' },
              { to: '/leaves', icon: TreePalm, label: 'حساب رصيد إجازة', desc: 'الأيام والقيمة' },
              { to: '/eos', icon: Briefcase, label: 'حساب نهاية الخدمة', desc: 'بحسب المادة 84' },
              { to: '/templates', icon: FileText, label: 'توليد نموذج', desc: 'عدّل ثم حمّل مباشرة' }
            ].map(x => (
              <Link key={x.to} to={x.to} className="step" style={{ textDecoration: 'none', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                <div className="n"><x.icon size={18} /></div>
                <div><h5 style={{ margin: 0, color: 'var(--primary)' }}>{x.label}</h5><p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>{x.desc}</p></div>
                <ArrowUpRight size={16} style={{ marginLeft: 'auto', color: 'var(--muted)' }} />
              </Link>
            ))}
          </div>
        </div>
        <div className="card">
          <b>وثائق جاهزة مباشرة</b>
          <div className="kv"><span>قالب عقد العمل</span><span className="badge blue">متاح</span></div>
          <div className="kv"><span>مكافأة نهاية الخدمة</span><span className="badge green">تُحسب تلقائياً</span></div>
          <div className="kv"><span>سجل الحضور</span><span className="badge gray">إدخال يدوي</span></div>
          <p style={{ marginTop: 12, fontSize: 12.5, color: 'var(--muted)' }}>
            تُصدر النماذج والمستندات مباشرة بصيغتي Word و PDF دون أي رسوم أو بوابات خارجية.
          </p>
          <Link className="btn sm" to="/templates">فتح النماذج</Link>
        </div>
      </div>
    </div>
  );
}