import { useState } from 'react';
import { Link } from 'react-router-dom';

const STAGES = [
  { icon: '🧲', title: 'الجذب', desc: 'بناء علامة تجارية قوية للشركة لجذب أفضل المواهب عبر تسويق بيئة العمل والرواتب والمزايا والثقافة التنظيمية.', actions: ['تسويق بيئة العمل', 'الرواتب والمزايا', 'الثقافة التنظيمية'] },
  { icon: '🔍', title: 'التوظيف', desc: 'اختيار الشخص المناسب للوظيفة المناسبة: الإعلان، مراجعة السير الذاتية، المقابلات، تقديم العرض الوظيفي.', actions: ['الإعلان عن الوظائف', 'مراجعة السير الذاتية', 'المقابلات', 'العرض الوظيفي'] },
  { icon: '🎓', title: 'التهيئة والاندماج', desc: 'تعريف الموظف الجديد ببيئة العمل والثقافة والأنظمة، التدريب الأولي، توقيع العقود، والتعريف بالفريق.', actions: ['التدريب الأولي', 'توقيع العقود', 'التعريف بالفريق'] },
  { icon: '📈', title: 'التطوير والتدريب', desc: 'رفع مهارات الموظف وتعزيز إنتاجيته عبر البرامج التدريبية والتقييم الدوري وخطط التطوير الوظيفي.', actions: ['برامج تدريبية', 'تقييم الأداء الدوري', 'خطط التطوير الوظيفي'] },
  { icon: '🤝', title: 'الاحتفاظ', desc: 'بيئة عمل محفزة، نظام مكافآت وعلاوات، وتقدير الجهود لتقليل معدل دوران العمالة.', actions: ['بيئة عمل محفزة', 'مكافآت وعلاوات', 'تقدير الجهود'] },
  { icon: '🚪', title: 'فصل الموظف', desc: 'إنهاء العلاقة بشكل احترافي: استقالة، تقاعد، أو إنهاء خدمات، مع مقابلة خروج لمعرفة أسباب المغادرة.', actions: ['الاستقالة / التقاعد', 'إنهاء الخدمة', 'مقابلة الخروج'] },
  { icon: '🎗️', title: 'الخريجون / السابقون', desc: 'الحفاظ على علاقة إيجابية؛ الموظفون السابقون قد يعودون أو يصبحون سفراء للعلامة التجارية.', actions: ['علاقة إيجابية', 'إمكانية العودة', 'سفراء العلامة'] }
];

const TOOL_TIPS = {
  'التوظيف': [
    { to: '/templates', label: 'إنشاء عرض وظيفي', icon: '📄' },
    { to: '/employees', label: 'إضافة موظف جديد', icon: '👤' },
    { to: '/templates', label: 'عقد عمل', icon: '⚖️' }
  ],
  'فصل الموظف': [
    { to: '/eos', label: 'حساب نهاية الخدمة', icon: '🧮' },
    { to: '/templates', label: 'المخالصة المالية', icon: '💵' },
    { to: '/templates', label: 'خطاب إنهاء', icon: '📨' }
  ],
  'الاحتفاظ': [
    { to: '/payroll', label: 'مسير الرواتب والمكافآت', icon: '💼' },
    { to: '/leaves', label: 'رصيد الإجازات', icon: '🌴' }
  ]
};

export default function Lifecycle() {
  const [sel, setSel] = useState(null);
  return (
    <div>
      <div className="card">
        <b>مراحل دورة حياة الموظف</b>
        <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 13 }}>
          فهم هذه المراحل يتيح للموارد البشرية اتخاذ قرارات مبنية على البيانات لتحسين تجربة الموظف بشكل مستمر.
        </p>
        {STAGES.map((s, i) => (
          <div className="step" key={i} onClick={() => setSel(sel === i ? null : i)} style={{ cursor: 'pointer' }}>
            <div className="n">{s.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <h5>{i + 1} - {s.title}</h5>
                {TOOL_TIPS[s.title] && <span style={{ color: 'var(--muted)', fontSize: 12 }}>{sel === i ? 'إخفاء' : 'أدوات مرتبطة ▲'}</span>}
              </div>
              <p>{s.desc}</p>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                {s.actions.map((a, j) => <span className="chip" key={j}>{a}</span>)}
              </div>
              {sel === i && TOOL_TIPS[s.title] && (
                <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {TOOL_TIPS[s.title].map((t, j) => (
                    <Link key={j} to={t.to} className="btn sm gray">{t.icon} {t.label}</Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <b>💡 نصيحة</b>
        <p style={{ margin: '8px 0 0', color: 'var(--muted)', fontSize: 13 }}>
          وثّق كل مرحلة: عقود التجربة والإنذارات والإشعارات تُحفظ إلكترونياً عبر قوى لضمان حقوق الطرفين وحمايتها، وتُعد أساساً لحساب المستحقات عند نهاية الخدمة.
        </p>
      </div>
    </div>
  );
}