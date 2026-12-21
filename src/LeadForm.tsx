import { useState, type FormEvent, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { EMPTY_LEAD, EVENT_TYPES, MEETING_TYPES, OUTCOMES, leadToMeeting, leadToRow, todayInIsrael, validateLead, type Lead, type LeadErrors } from './lead'

export default function LeadForm({ client }: { client: SupabaseClient }) {
  const [lead, setLead] = useState<Lead>(EMPTY_LEAD)
  const [errors, setErrors] = useState<LeadErrors>({})
  const [saved, setSaved] = useState('')
  const [failed, setFailed] = useState('')
  const [busy, setBusy] = useState(false)

  function set(field: keyof Lead, value: string) {
    setLead((old) => ({ ...old, [field]: value }))
    setErrors((old) => ({ ...old, [field]: undefined }))
    setSaved('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setSaved('')
    setFailed('')
    const found = validateLead(lead)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(first)?.focus()
      return
    }
    setBusy(true)
    // פונקציה ב-Supabase ששומרת את הלקוח ואת הפגישה יחד (קובץ 04)
    const { error } = await client.rpc('save_lead', { lead: leadToRow(lead), meeting: leadToMeeting(lead) })
    setBusy(false)
    if (error) {
      setFailed('הפנייה לא נשמרה. הפרטים עדיין בטופס, ואפשר לנסות שוב')
      return
    }
    setSaved(`הפנייה של ${lead.name.trim()} נשמרה`)
    setLead(EMPTY_LEAD)
  }

  // מאפיינים שחוזרים בכל שדה
  const bind = (field: keyof Lead) => ({
    id: field,
    value: lead[field],
    'aria-invalid': !!errors[field],
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
    onChange: (e: { target: { value: string } }) => set(field, e.target.value),
  })

  return (
    <>
      <h1>פנייה חדשה</h1>
      <form onSubmit={submit} noValidate>
        <Field name="name" label="שם הלקוח" required error={errors.name}>
          <input {...bind('name')} autoComplete="off" />
        </Field>
        <Field name="phone" label="טלפון" required error={errors.phone}>
          <input {...bind('phone')} type="tel" dir="ltr" autoComplete="off" placeholder="0501234567" />
        </Field>
        <Field name="eventType" label="סוג אירוע" required error={errors.eventType}>
          <Select {...bind('eventType')} options={EVENT_TYPES} />
        </Field>
        <Field name="outcome" label="מה סוכם" required error={errors.outcome}>
          <Select {...bind('outcome')} options={OUTCOMES} />
        </Field>

        {lead.outcome === 'waiting' && (
          <Field name="waitUntil" label="לחכות עד" required error={errors.waitUntil}>
            <input {...bind('waitUntil')} type="date" min={todayInIsrael()} />
          </Field>
        )}
        {lead.outcome === 'meeting_scheduled' && (
          <>
            <Field name="meetingType" label="סוג הפגישה" required error={errors.meetingType}>
              <Select {...bind('meetingType')} options={MEETING_TYPES} />
            </Field>
            <Field name="meetingDate" label="תאריך הפגישה" required error={errors.meetingDate}>
              <input {...bind('meetingDate')} type="date" min={todayInIsrael()} />
            </Field>
            <Field name="meetingTime" label="שעת הפגישה" required error={errors.meetingTime}>
              <input {...bind('meetingTime')} type="time" />
            </Field>
          </>
        )}
        {lead.outcome === 'event_closed' && (
          <>
            <Field name="eventDate" label="תאריך האירוע" required error={errors.eventDate}>
              <input {...bind('eventDate')} type="date" min={todayInIsrael()} />
            </Field>
            <Field name="eventTime" label="שעת האירוע" required error={errors.eventTime}>
              <input {...bind('eventTime')} type="time" />
            </Field>
            <Field name="eventLocation" label="מקום האירוע" required error={errors.eventLocation}>
              <input {...bind('eventLocation')} autoComplete="off" />
            </Field>
            <Field name="price" label="מחיר שסוכם (₪)" required error={errors.price}>
              <input {...bind('price')} inputMode="decimal" dir="ltr" autoComplete="off" />
            </Field>
          </>
        )}

        <Field name="photographer" label="צלם האירוע" error={errors.photographer}>
          <input {...bind('photographer')} autoComplete="off" />
        </Field>
        <Field name="notes" label="הערות" error={errors.notes}>
          <textarea {...bind('notes')} rows={3} />
        </Field>

        {failed && <p className="error" role="alert">{failed}</p>}
        <p className="success" role="status">{saved}</p>
        <button className="primary" disabled={busy}>{busy ? 'שומר…' : 'שמירה'}</button>
      </form>
    </>
  )
}

function Field({ name, label, required, error, children }: {
  name: string; label: string; required?: boolean; error?: string; children: ReactNode
}) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}{!required && <span className="optional"> (לא חובה)</span>}</label>
      {children}
      {error && <p className="error" id={`${name}-error`}>{error}</p>}
    </div>
  )
}

function Select({ options, ...props }: { options: Record<string, string>; id: string; value: string; onChange: (e: { target: { value: string } }) => void }) {
  return (
    <select {...props}>
      <option value="">בחירה…</option>
      {Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  )
}
