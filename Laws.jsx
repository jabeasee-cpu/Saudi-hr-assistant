import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Search, BookOpen } from 'lucide-react';

export default function Laws() {
  const [cats, setCats] = useState([]);
  const [q, setQ] = useState('');
  const [active, setActive] = useState('contracts');

  useEffect(() => {
    api.get('/laws').then(setCats).catch(() => setCats([]));
  }, []);

  const cat = cats.find(c => c.id === active);
  const filtered = (cat?.items || []).filter(i => !q || (i.t + ' ' + i.d).includes(q));

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16, align: 'center' }}>
        <div className="search">
          <Search className="si" size={16} />
          <input placeholder="ابحث في التشريعات..." value={q} onChange={e => setQ(e.target.value)} />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {cats.map(c => (
          <button key={c.id} className={'tag ' + (active === c.id ? 'sel' : '')} onClick={() => { setActive(c.id); setQ(''); }}>
            <span>{c.icon}</span> {c.title}
          </button>
        ))}
      </div>

      <div className="grid grid-auto" style={{ gap: 14 }}>
        {filtered.length === 0 && <div className="card empty"><BookOpen size={34} /><div>لا توجد نتائج مطابقة</div></div>}
        {filtered.map((it, i) => (
          <div className="law-item" key={i}>
            <h4>{it.t}</h4>
            <p>{it.d}</p>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <b>⚖️ تنبيه قانوني</b>
        <p style={{ margin: '8px 0 0', color: 'var(--muted)', fontSize: 12.5 }}>
          الوارد أعلاه ملخص إرشادي لأحكام نظام العمل السعودي ولائحته التنفيذية. تُرجى مراجعة النصوص النظامية الأصلية ولوائح المنشأة الداخلية المعتمدة لدى وزارة الموارد البشرية والتنمية الاجتماعية قبل اتخاذ أي إجراء، وبالأخص فيما يتعلق بالجزاءات التأديبية التي تتطلب اعتماد لائحة تنظيم العمل.
        </p>
      </div>
    </div>
  );
}