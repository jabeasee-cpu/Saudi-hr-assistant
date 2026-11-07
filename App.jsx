import { Routes, Route, NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, BookOpen, Workflow, Users, Clock, Wallet, TreePalm,
  Gift, FileText, Settings as SettingsIcon, Building2, Code2
} from 'lucide-react';
import Dashboard from './pages/Dashboard.jsx';
import Laws from './pages/Laws.jsx';
import Lifecycle from './pages/Lifecycle.jsx';
import Employees from './pages/Employees.jsx';
import Attendance from './pages/Attendance.jsx';
import Payroll from './pages/Payroll.jsx';
import LeaveCalc from './pages/LeaveCalc.jsx';
import EosCalc from './pages/EosCalc.jsx';
import Templates from './pages/Templates.jsx';
import Settings from './pages/Settings.jsx';
import TemplateEditor from './pages/TemplateEditor.jsx';
import { useEffect, useState } from 'react';
import { api } from './lib/api.js';

const NAV = [
  { to: '/', icon: LayoutDashboard, label: 'لوحة التحكم' },
  { to: '/laws', icon: BookOpen, label: 'قوانين العمل' },
  { to: '/lifecycle', icon: Workflow, label: 'دورة حياة الموظف' },
  { to: '/employees', icon: Users, label: 'الموظفون' },
  { to: '/attendance', icon: Clock, label: 'الحضور والانصراف' },
  { to: '/payroll', icon: Wallet, label: 'مسير الرواتب' },
  { to: '/leaves', icon: TreePalm, label: 'حاسبة الإجازات' },
  { to: '/eos', icon: Gift, label: 'نهاية الخدمة والمخالصة' },
  { to: '/templates', icon: FileText, label: 'النماذج' },
  { to: '/template-editor', icon: Code2, label: 'محرر القوالب' },
  { to: '/settings', icon: SettingsIcon, label: 'الإعدادات' }
];

const TITLES = {
  '/': { t: 'لوحة التحكم', s: 'نظرة عامة على عمليات الموارد البشرية' },
  '/laws': { t: 'قوانين العمل السعودي', s: 'مرجع شامل وفق نظام العمل ولائحته التنفيذية' },
  '/lifecycle': { t: 'دورة حياة الموظف', s: 'من الجذب وحتى ما بعد الخروج' },
  '/employees': { t: 'سجل الموظفين', s: 'إدارة بيانات الموظفين وعقودهم' },
  '/attendance': { t: 'الحضور والانصراف', s: 'تسجيل الحضور يدوياً وملخص الشهر' },
  '/payroll': { t: 'مسير الرواتب', s: 'حساب الإضافات والخصومات والصافي' },
  '/leaves': { t: 'حاسبة الإجازات', s: 'رصيد الإجازة السنوية وقيمتها المالية' },
  '/eos': { t: 'نهاية الخدمة والمخالصة', s: 'حسب أسباب الإنهاء ومواد النظام' },
  '/templates': { t: 'نماذج الموارد البشرية', s: 'عدّل ثم حمّل المستند مباشرة' },
  '/template-editor': { t: 'محرر القوالب', s: 'تحرير النصوص والحقول والرسوم، وإضافة نماذج جديدة' },
  '/settings': { t: 'الإعدادات', s: 'بيانات المنشأة وسياسات الحسابات والإجازات' }
};

export default function App() {
  const loc = useLocation();
  const [settings, setSettings] = useState(null);
  const [employees, setEmployees] = useState([]);
  const title = TITLES[loc.pathname] || { t: '', s: '' };

  useEffect(() => {
    api.get('/settings').then(setSettings).catch(() => setSettings({ company: {} }));
    api.get('/employees').then(setEmployees).catch(() => {});
  }, []);

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">💼</span>
          <span><b>مساعد الموارد البشرية</b>
            <small>أدوات تطبق نظام العمل السعودي</small>
          </span>
        </div>
        <nav>
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => isActive ? 'active' : ''}>
              <n.icon size={18} />
              <span className="link-label">{n.label}</span>
            </NavLink>
          ))}
          <div className="spacer" />
          <div style={{ padding: '6px 12px', fontSize: 11.5, color: '#9fc0e0', lineHeight: 1.8 }}>
            <Building2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> {settings?.company?.name || 'منشأتك'}
          </div>
        </nav>
      </aside>
      <main className="main">
        <div className="topbar">
          <div>
            <h1>{title.t}</h1>
            <div className="sub">{title.s}</div>
          </div>
        </div>
        <Routes>
          <Route path="/" element={<Dashboard settings={settings} employees={employees} />} />
          <Route path="/laws" element={<Laws />} />
          <Route path="/lifecycle" element={<Lifecycle />} />
          <Route path="/employees" element={<Employees employees={employees} setEmployees={setEmployees} />} />
          <Route path="/attendance" element={<Attendance employees={employees} setEmployees={setEmployees} settings={settings} />} />
          <Route path="/payroll" element={<Payroll employees={employees} settings={settings} />} />
          <Route path="/leaves" element={<LeaveCalc employees={employees} />} />
          <Route path="/eos" element={<EosCalc settings={settings} employees={employees} />} />
          <Route path="/templates" element={<Templates employees={employees} settings={settings} />} />
          <Route path="/template-editor" element={<TemplateEditor settings={settings} />} />
          <Route path="/settings" element={<Settings settings={settings} setSettings={setSettings} />} />
        </Routes>
      </main>
    </div>
  );
}