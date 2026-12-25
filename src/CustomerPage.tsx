import { useEffect, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  STATUSES, newFromWebsite, changes, showDate, statusOptions, toForm, validateCustomer, visible,
  type Customer, type CustomerErrors, type CustomerForm,
} from './customer'
import { Field, Select } from './fields'
import { COLUMNS, columnOf } from './board'
import { showPhone } from './calendar'
import { Icon } from './icons'
import { EVENT_TYPES, MEETING_TYPES, OUTCOMES, todayInIsrael } from './lead'
import VoiceFill from './VoiceFill'
import { currentForAi, fillCustomer } from './voice'
import { linkMessage, personalLink, readyMessage, showMomentTime, whatsappTo } from './personal'

const load = (client: SupabaseClient, id: string) =>
  client.from('jobs')
    .select(`id, customer_name, phone, event_type, status, source, outcome, wait_until, event_date, event_time,
      event_location, price, photographer, notes, personal_code, drive_link, ready_message_sent_at, meetings (id, type, meeting_date, meeting_time)`)
    .eq('id', id)
    .order('meeting_date', { referencedTable: 'meetings', ascending: false })
    .single<Customer>()

export default function CustomerPage({ client, id }: { client: SupabaseClient; id: string }) {
  const [customer, setCustomer] = useState<Customer>()
  const [form, setForm] = useState<CustomerForm>()
  const [errors, setErrors] = useState<CustomerErrors>({})
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState('')
  const [busy, setBusy] = useState(false)
  // השדות שה-AI מילא, כדי לסמן אותם עד שהצלם בודק
  const [filled, setFilled] = useState<Set<keyof CustomerForm>>(new Set())

  useEffect(() => {
    load(client, id).then(({ data }) => {
      if (!data) return setFailed('פרטי הלקוח לא נטענו. כדאי לחזור לדף הבית ולנסות שוב')
      setCustomer(data)
      setForm(toForm(data))
    })
  }, [client, id])

  if (!customer || !form) return failed ? <p className="error" role="alert">{failed}</p> : <p>טוען…</p>

  function set(field: keyof CustomerForm, value: string) {
    setForm((old) => old && { ...old, [field]: value })
    setErrors((old) => ({ ...old, [field]: undefined }))
    setFilled((old) => { const next = new Set(old); next.delete(field); return next })
    setMessage('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!customer || !form) return
    setMessage('')
    setFailed('')
    const found = validateCustomer(form, customer)
    setErrors(found)
    if (Object.keys(found).length) {
      // השדה הראשון לפי הסדר שבמסך
      const first = [...e.currentTarget.querySelectorAll<HTMLElement>('[id]')].find((el) => el.id in found)
      first?.focus()
      return
    }
    const { job, meeting } = changes(form, customer)
    if (!Object.keys(job).length && !meeting) {
      setMessage('אין שינויים לשמור')
      return
    }
    setBusy(true)
    // פונקציה ב-Supabase שמעדכנת את הלקוח ואת הפגישה יחד: או הכול, או כלום (קובץ 05)
    const { error } = await client.rpc('update_customer', { job_id: id, job, meeting })
    if (error) {
      setBusy(false)
      setFailed('השינויים לא נשמרו. הפרטים עדיין בטופס, ואפשר לנסות שוב')
      return
    }
    const fresh = await load(client, id)
    setBusy(false)
    if (fresh.data) {
      setCustomer(fresh.data)
      setForm(toForm(fresh.data))
    }
    setFilled(new Set())
    setMessage('השינויים נשמרו')
  }

  const bind = (field: keyof CustomerForm) => ({
    id: field,
    value: form[field],
    className: filled.has(field) ? 'ai' : undefined,
    'aria-invalid': !!errors[field],
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
    onChange: (e: { target: { value: string } }) => set(field, e.target.value),
  })

  const show = visible(form, customer)
  const today = todayInIsrael()

  const column = columnOf(customer)
  const late = !!customer.wait_until && show.stage1 && customer.outcome === 'waiting' && customer.wait_until <= today

  return (
    <div className="file">
      <header className="file-head">
        <div className="file-title">
          <h1><Icon name="user" /> {customer.customer_name}</h1>
          <a className="call" href={`tel:${customer.phone}`}><Icon name="phone" /> התקשר <span dir="ltr">({showPhone(customer.phone)})</span></a>
          {/* לפני שנסגר: מה סוכם. אחרי שנסגר: מצב העבודה */}
          <p>
            {EVENT_TYPES[customer.event_type as keyof typeof EVENT_TYPES]}
            {customer.event_date && ` · אירוע ב-${showDate(customer.event_date)}`}
            {' · '}
            {show.stage1 && customer.outcome
              ? `סוכם: ${OUTCOMES[customer.outcome as keyof typeof OUTCOMES]}`
              : newFromWebsite(customer) ? 'פנייה חדשה מהאתר. ההודעה של הלקוח בהערות' : STATUSES[customer.status]}
          </p>
        </div>
        {/* סימון בלבד: העמודה נקבעת לבד לפי "מה סוכם" ומצב העבודה */}
        <ul className="column-marks" aria-label="העמודה בדף הבית">
          {Object.entries(COLUMNS).map(([key, label]) => (
            <li key={key} className={key === column ? 'on' : ''} aria-current={key === column ? 'true' : undefined}>{label}</li>
          ))}
        </ul>
      </header>

      <div className="file-body">
        <form onSubmit={submit} noValidate>
          {/* במחשב שני טורים: מימין מה שמעדכנים, משמאל מה שעוזר. בטלפון טור אחד, והסדר נקבע ב-CSS */}
          <div className="file-cols">
            <div className="col-main">
              <section className="part">
                <h2><Icon name="edit" /> עדכון</h2>
                <div className="grid2">
                  {show.stage1 ? (
                    <Field name="outcome" label="מה סוכם" required error={errors.outcome}>
                      <Select {...bind('outcome')} options={OUTCOMES} />
                    </Field>
                  ) : (
                    <Field name="status" label="מצב העבודה" required error={errors.status}>
                      <Select {...bind('status')} options={statusOptions(customer.status)} />
                    </Field>
                  )}
                  {show.delivery && (
                    <Field name="driveLink" label="קישור לדרייב" error={errors.driveLink}
                      missing={form.driveLink.trim() ? undefined : 'עוד לא נוסף'}>
                      <input {...bind('driveLink')} type="url" dir="ltr" autoComplete="off" placeholder="https://drive.google.com/..." />
                    </Field>
                  )}
                  {show.waiting && (
                    <Field name="waitUntil" label="לחכות עד" required error={errors.waitUntil}>
                      <input {...bind('waitUntil')} type="date" min={today} />
                    </Field>
                  )}
                </div>
                {show.newMeeting && (
                  <div className="grid3">
                    <Field name="newMeetingType" label="סוג הפגישה" required error={errors.newMeetingType}>
                      <Select {...bind('newMeetingType')} options={MEETING_TYPES} />
                    </Field>
                    <Field name="newMeetingDate" label="תאריך הפגישה" required error={errors.newMeetingDate}>
                      <input {...bind('newMeetingDate')} type="date" min={today} />
                    </Field>
                    <Field name="newMeetingTime" label="שעת הפגישה" required error={errors.newMeetingTime}>
                      <input {...bind('newMeetingTime')} type="time" />
                    </Field>
                  </div>
                )}
              </section>

              <section className="part">
                <h2><Icon name="user" /> פרטי קשר</h2>
                <div className="grid2">
                  <Field name="name" label="שם הלקוח" required error={errors.name}>
                    <input {...bind('name')} autoComplete="off" />
                  </Field>
                  <Field name="phone" label="טלפון" required error={errors.phone}>
                    <input {...bind('phone')} type="tel" dir="ltr" autoComplete="off" />
                  </Field>
                </div>
              </section>

              <section className={show.event ? 'part event-box' : 'part'}>
                <h2><Icon name="calendar" /> פרטי האירוע</h2>
                <div className="grid2">
                  <Field name="eventType" label="סוג אירוע" required error={errors.eventType}>
                    <Select {...bind('eventType')} options={EVENT_TYPES} />
                  </Field>
                  {show.event && (
                    <>
                      <Field name="eventDate" label="תאריך האירוע" required={show.closed} error={errors.eventDate}>
                        <input {...bind('eventDate')} type="date" />
                      </Field>
                      <Field name="eventTime" label="שעת האירוע" required={show.closed} error={errors.eventTime}>
                        <input {...bind('eventTime')} type="time" />
                      </Field>
                      <Field name="eventLocation" label="מקום האירוע" required={show.closed} error={errors.eventLocation}>
                        <input {...bind('eventLocation')} autoComplete="off" />
                      </Field>
                      <Field name="price" label="מחיר שסוכם (₪)" required={show.closed} error={errors.price}>
                        <input {...bind('price')} inputMode="decimal" dir="ltr" autoComplete="off" />
                      </Field>
                    </>
                  )}
                  <Field name="photographer" label="צלם האירוע" error={errors.photographer}
                    missing={form.photographer.trim() ? undefined : 'עוד לא נקבע'}>
                    <input {...bind('photographer')} autoComplete="off" />
                  </Field>
                </div>
              </section>

              {show.meeting && (
                <section className="part">
                  <h2><Icon name="calendar" /> הפגישה</h2>
                  <div className="grid3">
                    <Field name="meetingType" label="סוג הפגישה" required error={errors.meetingType}>
                      <Select {...bind('meetingType')} options={MEETING_TYPES} />
                    </Field>
                    <Field name="meetingDate" label="תאריך הפגישה" required error={errors.meetingDate}>
                      <input {...bind('meetingDate')} type="date" />
                    </Field>
                    <Field name="meetingTime" label="שעת הפגישה" required error={errors.meetingTime}>
                      <input {...bind('meetingTime')} type="time" />
                    </Field>
                  </div>
                </section>
              )}

              {/* תזכורות: מה שנשמר, לקריאה בלבד. עורכים בשדות למעלה */}
              {(customer.meetings.length > 0 || (show.stage1 && customer.outcome === 'waiting' && customer.wait_until)) && (
                <section className="part reminders">
                  <h2><Icon name="alarm" /> יומן ותזכורות</h2>
                  <ul>
                    {customer.meetings.map((m) => (
                      <li key={m.id} className="chip meeting">
                        {MEETING_TYPES[m.type as keyof typeof MEETING_TYPES]} · {showDate(m.meeting_date)} · <span dir="ltr">{m.meeting_time.slice(0, 5)}</span>
                        {m.meeting_date < today && ' · עברה'}
                      </li>
                    ))}
                    {show.stage1 && customer.outcome === 'waiting' && customer.wait_until && (
                      <li className={late ? 'chip wait late' : 'chip wait'}>
                        לחזור אליהם עד {showDate(customer.wait_until)}{late && ' · דחוף'}
                      </li>
                    )}
                  </ul>
                </section>
              )}
            </div>
            <div className="col-side">
              <VoiceFill client={client} mode={show.stage1 ? 'before' : 'after'} current={currentForAi(customer)} onFill={(ai) => {
                const result = fillCustomer(form, customer, ai)
                setForm(result.form)
                setFilled(new Set(result.filled))
                setErrors({})
                setMessage('')
                return result.filled.length
              }} />

              {/* בטלפון הם מופיעים מיד אחרי "עדכון" (הסדר ב-CSS), כי הם קשורים למצב העבודה. הקישור האישי עובד רק אחרי שנסגר אירוע, ולא כשהוא בוטל (קובץ 07) */}
              {!show.stage1 && customer.status !== 'cancelled' && customer.personal_code && (
                <PersonalLink phone={customer.phone} code={customer.personal_code} />
              )}
              {customer.status === 'ready' && (
                <ReadyMessage client={client} customer={customer} onSent={async () => {
                  const fresh = await load(client, id)
                  if (fresh.data) setCustomer(fresh.data)
                }} />
              )}

              <section className="part">
                <Field name="notes" label="הערות" error={errors.notes}>
                  <textarea {...bind('notes')} rows={3} />
                </Field>
              </section>
            </div>
          </div>

          {/* פס צף בתחתית המסך: השמירה וההודעות תמיד גלויות, גם בלי לגלול למטה */}
          <div className="file-actions">
            <button className="primary" disabled={busy}><Icon name="save" /> {busy ? 'שומר…' : 'שמירת שינויים'}</button>
            <a className="secondary" href="#/admin">חזרה ללוח</a>
            {failed && <p className="error" role="alert">{failed}</p>}
            <p className="success" role="status">{message}</p>
          </div>
        </form>
      </div>
    </div>
  )
}

/** הקישור לעמוד האישי, שהצלם שולח ללקוח */
function PersonalLink({ phone, code }: { phone: string; code: string }) {
  const [copied, setCopied] = useState('')
  const link = personalLink(code)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied('הקישור הועתק')
    } catch {
      setCopied('ההעתקה לא הצליחה. אפשר לשלוח בוואטסאפ')
    }
  }

  return (
    <section className="personal">
      <h2>העמוד האישי של הלקוח</h2>
      <p>הלקוח רואה שם רק את מצב העבודה ומתי הוא עודכן.</p>
      <a className="secondary" href={whatsappTo(phone, linkMessage(link))} target="_blank" rel="noopener">שליחת הקישור בוואטסאפ</a>
      <button type="button" className="secondary" onClick={copy}>העתקת הקישור</button>
      <p className="success" role="status">{copied}</p>
    </section>
  )
}

/** הודעת "מוכן": פותחים וואטסאפ עם ההודעה והקישור לדרייב, ואחר כך מסמנים שנשלחה */
function ReadyMessage({ client, customer, onSent }: { client: SupabaseClient; customer: Customer; onSent: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const link = customer.drive_link

  async function markSent() {
    setBusy(true)
    setFailed('')
    // המערכת לא רואה מה קורה בוואטסאפ, ולכן הצלם מסמן בעצמו (קובץ 08)
    const { error } = await client.rpc('mark_ready_message_sent', { job_id: customer.id })
    if (error) setFailed('הסימון לא נשמר. אפשר לנסות שוב')
    else await onSent()
    setBusy(false)
  }

  return (
    <section className="personal ready">
      <h2>הודעת "מוכן"</h2>
      {!link ? (
        <p>כדי לשלוח את ההודעה, צריך קודם להדביק את הקישור לדרייב בשדה "קישור לדרייב" ולשמור.</p>
      ) : (
        <>
          {customer.ready_message_sent_at
            ? <p className="success">ההודעה נשלחה ב-{showMomentTime(customer.ready_message_sent_at)}</p>
            : <p>אחרי ששלחת בוואטסאפ, צריך לסמן כאן שההודעה נשלחה.</p>}
          <a className="secondary" href={whatsappTo(customer.phone, readyMessage(customer.customer_name, link))}
            target="_blank" rel="noopener">{customer.ready_message_sent_at ? 'שליחה שוב בוואטסאפ' : 'שליחת הודעת מוכן בוואטסאפ'}</a>
          {!customer.ready_message_sent_at && (
            <button type="button" className="primary" onClick={markSent} disabled={busy}>
              {busy ? 'שומר…' : 'ההודעה נשלחה'}
            </button>
          )}
          {failed && <p className="error" role="alert">{failed}</p>}
        </>
      )}
    </section>
  )
}
