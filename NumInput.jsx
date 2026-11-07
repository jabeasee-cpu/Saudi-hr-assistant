import { useEffect, useRef, useState } from 'react';
import { parseArNum } from '../lib/api';

// حقل رقمي يقبل الأرقام العربية والفارسية (٠-٩، ۰-۹) ويمنع الرفض الذي يحدثه type=number
export default function NumInput({ value, onChange, placeholder, className, id, step, min, max, readOnly, disabled, style }) {
  const [txt, setTxt] = useState('');
  const [focus, setFocus] = useState(false);
  const lastProp = useRef(value);

  useEffect(() => {
    if (lastProp.current !== value) {
      lastProp.current = value;
      if (!focus) setTxt(value === '' || value == null ? '' : String(value));
    }
  }, [value, focus]);

  const emit = (raw) => {
    const n = parseArNum(raw);
    const num = Number.isNaN(n) ? 0 : n;
    lastProp.current = num;
    if (onChange) onChange({ target: { value: num } });
  };

  const handleChange = (e) => {
    const raw = e.target.value;
    if (/[^\d\u0660-\u0669\u06F0-\u06F9.,\s-]/.test(raw)) return;
    if ((raw.match(/\./g) || []).length > 1) return;
    if ((raw.match(/,/g) || []).length > 1) return;
    setTxt(raw);
    emit(raw);
  };

  return (
    <input
      dir="ltr"
      inputMode="decimal"
      id={id}
      className={className || 'inp'}
      style={style}
      placeholder={placeholder || '0'}
      value={focus ? txt : (value === '' || value == null ? '' : String(value))}
      onChange={handleChange}
      onFocus={() => setFocus(true)}
      onBlur={() => { setFocus(false); setTxt(value === '' || value == null ? '' : String(value)); }}
      readOnly={readOnly}
      disabled={disabled}
      step={step}
      min={min}
      max={max}
    />
  );
}