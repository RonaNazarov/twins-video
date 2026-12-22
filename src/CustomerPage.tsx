import { useEffect, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  STATUSES, newFromWebsite, changes, statusOptions, toForm, validateCustomer, visible,
  type Customer, type CustomerErrors, type CustomerForm,
} from './customer'
import { Field, Select } from './fields'
import { EVENT_TYPES, MEETING_TYPES, OUTCOMES, todayInIsrael } from './lead'
import { linkMessage, personalLink, whatsappTo } from './personal'

const load = (client: SupabaseClient, id: string) =>
  client.from('jobs')
    .select(`id, customer_name, phone, event_type, status, source, outcome, wait_until, event_date, event_time,
      event_location, price, photographer, notes, personal_code, meetings (id, type, meeting_date, meeting_time)`)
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
    setMessage('השינויים נשמרו')
  }

  const bind = (field: keyof CustomerForm) => ({
    id: field,
    value: form[field],
    'aria-invalid': !!errors[field],
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
    onChange: (e: { target: { value: string } }) => set(field, e.target.value),
  })

  const show = visible(form, customer)
  const today = todayInIsrael()

  return (
    <>
      <h1>{customer.customer_name}</h1>
      {/* לפני שנסגר: מה סוכם. אחרי שנסגר: רק מצב העבודה, כי "מה סוכם" כבר לא משתנה */}
      <p className="summary">
        {show.stage1 && customer.outcome
          ? `סוכם: ${OUTCOMES[customer.outcome as keyof typeof OUTCOMES]}`
          : newFromWebsite(customer) ? 'פנייה חדשה מהאתר. ההודעה של הלקוח בהערות' : STATUSES[customer.status]}
      </p>
      {/* הקישור האישי עובד רק אחרי שנסגר אירוע, ולא כשהוא בוטל (קובץ 07) */}
      {!show.stage1 && customer.status !== 'cancelled' && customer.personal_code && (
        <PersonalLink phone={customer.phone} code={customer.personal_code} />
      )}
      <form onSubmit={submit} noValidate>
        {show.stage1 ? (
          <Field name="outcome" label="מה סוכם" required error={errors.outcome}>
            <Select {...bind('outcome')} options={OUTCOMES} />
          </Field>
        ) : (
          <Field name="status" label="מצב העבודה" required error={errors.status}>
            <Select {...bind('status')} options={statusOptions(customer.status)} />
          </Field>
        )}
        {show.waiting && (
          <Field name="waitUntil" label="לחכות עד" required error={errors.waitUntil}>
            <input {...bind('waitUntil')} type="date" min={today} />
          </Field>
        )}
        {show.newMeeting && (
          <>
            <Field name="newMeetingType" label="סוג הפגישה" required error={errors.newMeetingType}>
              <Select {...bind('newMeetingType')} options={MEETING_TYPES} />
            </Field>
            <Field name="newMeetingDate" label="תאריך הפגישה" required error={errors.newMeetingDate}>
              <input {...bind('newMeetingDate')} type="date" min={today} />
            </Field>
            <Field name="newMeetingTime" label="שעת הפגישה" required error={errors.newMeetingTime}>
              <input {...bind('newMeetingTime')} type="time" />
            </Field>
          </>
        )}

        <h2>פרטי הלקוח</h2>
        <Field name="name" label="שם הלקוח" required error={errors.name}>
          <input {...bind('name')} autoComplete="off" />
        </Field>
        <Field name="phone" label="טלפון" required error={errors.phone}>
          <input {...bind('phone')} type="tel" dir="ltr" autoComplete="off" />
        </Field>
        <Field name="eventType" label="סוג אירוע" required error={errors.eventType}>
          <Select {...bind('eventType')} options={EVENT_TYPES} />
        </Field>

        {show.meeting && (
          <>
            <h2>הפגישה</h2>
            <Field name="meetingType" label="סוג הפגישה" required error={errors.meetingType}>
              <Select {...bind('meetingType')} options={MEETING_TYPES} />
            </Field>
            <Field name="meetingDate" label="תאריך הפגישה" required error={errors.meetingDate}>
              <input {...bind('meetingDate')} type="date" />
            </Field>
            <Field name="meetingTime" label="שעת הפגישה" required error={errors.meetingTime}>
              <input {...bind('meetingTime')} type="time" />
            </Field>
          </>
        )}

        <h2>האירוע</h2>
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
        <Field name="notes" label="הערות" error={errors.notes}>
          <textarea {...bind('notes')} rows={3} />
        </Field>

        {failed && <p className="error" role="alert">{failed}</p>}
        <p className="success" role="status">{message}</p>
        <button className="primary" disabled={busy}>{busy ? 'שומר…' : 'שמירת שינויים'}</button>
      </form>
    </>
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
