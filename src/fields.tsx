import type { ReactNode } from 'react'
import { Icon, type IconName } from './icons'

export function Field({ name, label, required, missing, error, children }: {
  name: string; label: string; required?: boolean; missing?: string; error?: string; children: ReactNode
}) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}
        {missing ? <span className="missing"> ({missing})</span> : !required && <span className="optional"> (לא חובה)</span>}
      </label>
      {children}
      {error && <p className="error" id={`${name}-error`}>{error}</p>}
    </div>
  )
}

/** רשימת בחירה. "בחירה…" מופיע רק כשעוד לא נבחר כלום */
export function Select({ options, ...props }: { options: Record<string, string>; id: string; value: string; className?: string; onChange: (e: { target: { value: string } }) => void }) {
  return (
    <select {...props}>
      {!props.value && <option value="">בחירה…</option>}
      {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  )
}

/**
 * אזור בתיק הלקוח או בפנייה חדשה. במחשב: אזור רגיל עם כותרת, תמיד פתוח.
 * בטלפון: שורה עם סיכום קצר, שנפתחת לעריכה בלחיצה (details), כדי שהמסך לא יהיה ארוך ועמוס.
 * untitled: במחשב בלי כותרת, כי השדה עצמו כבר אומר מה הוא (הערות)
 */
export function Fold({ wide, open, onToggle, icon, title, summary, className = 'part', untitled, children }: {
  wide: boolean; open: boolean; onToggle: (open: boolean) => void
  icon: IconName; title: string; summary: ReactNode; className?: string; untitled?: boolean; children: ReactNode
}) {
  if (wide) {
    return <section className={className}>{!untitled && <h2><Icon name={icon} /> {title}</h2>}{children}</section>
  }
  return (
    <details className={`fold ${className}`} open={open} onToggle={(e) => onToggle(e.currentTarget.open)}>
      <summary><b><Icon name={icon} /> {title}</b><span>{summary}</span></summary>
      <div className="fold-body">{children}</div>
    </details>
  )
}
