import { useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Field, Select } from './fields'
import { Icon } from './icons'
import VoiceFill from './VoiceFill'
import { fillLead } from './voice'
import { EMPTY_LEAD, EVENT_TYPES, MEETING_TYPES, OUTCOMES, leadToMeeting, leadToRow, todayInIsrael, validateLead, type Lead, type LeadErrors } from './lead'

export default function LeadForm({ client }: { client: SupabaseClient }) {
  const [lead, setLead] = useState<Lead>(EMPTY_LEAD)
  const [errors, setErrors] = useState<LeadErrors>({})
  const [saved, setSaved] = useState('')
  const [failed, setFailed] = useState('')
  const [busy, setBusy] = useState(false)
  // השדות שה-AI מילא, כדי לסמן אותם עד שהצלם בודק
  const [filled, setFilled] = useState<Set<keyof Lead>>(new Set())
  // עולה אחרי כל שמירה, כדי שאזור ההקלטה יתחיל מחדש ריק
  const [round, setRound] = useState(0)

  function set(field: keyof Lead, value: string) {
    setLead((old) => ({ ...old, [field]: value }))
    setErrors((old) => ({ ...old, [field]: undefined }))
    setFilled((old) => { const next = new Set(old); next.delete(field); return next })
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
    setFilled(new Set())
    setRound((n) => n + 1)
  }

  // מאפיינים שחוזרים בכל שדה
  const bind = (field: keyof Lead) => ({
    id: field,
    value: lead[field],
    className: filled.has(field) ? 'ai' : undefined,
    'aria-invalid': !!errors[field],
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
    onChange: (e: { target: { value: string } }) => set(field, e.target.value),
  })

  return (
    <div className="file">
      <header className="file-head">
        <div className="file-title">
          <h1><Icon name="plus" /> פנייה חדשה</h1>
          <p>פנייה שהגיעה בטלפון או בוואטסאפ. רושמים אותה בסוף השיחה.</p>
        </div>
      </header>

      <div className="file-body">
        <form onSubmit={submit} noValidate>
          {/* במחשב שני טורים: מימין מה שמעדכנים, משמאל ההקלטה וההערות. בטלפון טור אחד */}
          <div className="file-cols">
            <div className="col-main">
              <section className="part">
                <h2><Icon name="user" /> פרטי קשר</h2>
                <div className="grid2">
                  <Field name="name" label="שם הלקוח" required error={errors.name}>
                    <input {...bind('name')} autoComplete="off" />
                  </Field>
                  <Field name="phone" label="טלפון" required error={errors.phone}>
                    <input {...bind('phone')} type="tel" dir="ltr" autoComplete="off" placeholder="0501234567" />
                  </Field>
                </div>
              </section>

              <section className="part">
                <h2><Icon name="edit" /> מה סוכם</h2>
                <div className="grid2">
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
                </div>
              </section>

              {lead.outcome === 'meeting_scheduled' && (
                <section className="part reminders">
                  <h2><Icon name="calendar" /> הפגישה</h2>
                  <div className="grid3">
                    <Field name="meetingType" label="סוג הפגישה" required error={errors.meetingType}>
                      <Select {...bind('meetingType')} options={MEETING_TYPES} />
                    </Field>
                    <Field name="meetingDate" label="תאריך הפגישה" required error={errors.meetingDate}>
                      <input {...bind('meetingDate')} type="date" min={todayInIsrael()} />
                    </Field>
                    <Field name="meetingTime" label="שעת הפגישה" required error={errors.meetingTime}>
                      <input {...bind('meetingTime')} type="time" />
                    </Field>
                  </div>
                </section>
              )}
              {lead.outcome === 'event_closed' && (
                <section className="part event-box">
                  <h2><Icon name="calendar" /> פרטי האירוע</h2>
                  <div className="grid2">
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
                  </div>
                </section>
              )}

              <section className="part">
                <Field name="photographer" label="צלם האירוע" error={errors.photographer}>
                  <input {...bind('photographer')} autoComplete="off" />
                </Field>
              </section>
            </div>
            <div className="col-side">
              <VoiceFill key={round} client={client} mode="new" onFill={(ai) => {
                const result = fillLead(lead, ai)
                setLead(result.lead)
                setFilled(new Set(result.filled))
                setErrors({})
                setSaved('')
                return result.filled.length
              }} />

              <section className="part">
                <Field name="notes" label="הערות" error={errors.notes}>
                  <textarea {...bind('notes')} rows={3} />
                </Field>
              </section>
            </div>
          </div>

          {/* פס צף בתחתית המסך: השמירה וההודעות תמיד גלויות, גם בלי לגלול למטה */}
          <div className="file-actions">
            <button className="primary" disabled={busy}><Icon name="save" /> {busy ? 'שומר…' : 'שמירת הפנייה'}</button>
            <a className="secondary" href="#/admin">חזרה ללוח</a>
            {failed && <p className="error" role="alert">{failed}</p>}
            <p className="success" role="status">{saved}</p>
          </div>
        </form>
      </div>
    </div>
  )
}
