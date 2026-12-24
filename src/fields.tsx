import type { ReactNode } from 'react'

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
