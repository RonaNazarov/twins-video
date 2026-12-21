import { useEffect, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  STATUSES, changes, isClosed, toForm, validateCustomer,
  type Customer, type CustomerErrors, type CustomerForm,
} from './customer'
import { Field, Select } from './fields'
import { EVENT_TYPES, MEETING_TYPES, OUTCOMES } from './lead'

const load = (client: SupabaseClient, id: string) =>
  client.from('jobs')
    .select(`id, customer_name, phone, event_type, status, outcome, wait_until, event_date, event_time,
      event_location, price, photographer, notes, meetings (id, type, meeting_date, meeting_time)`)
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
    if (!Object.keys(job).length && !Object.keys(meeting).length) {
      setMessage('אין שינויים לשמור')
      return
    }
    setBusy(true)
    // single() מחזיר שגיאה אם אף שורה לא עודכנה, ולכן "נשמר" מופיע רק כשבאמת נשמר
    const results = [
      Object.keys(job).length ? await client.from('jobs').update(job).eq('id', id).select('id').single() : null,
      Object.keys(meeting).length
        ? await client.from('meetings').update(meeting).eq('id', customer.meetings[0].id).select('id').single()
        : null,
    ]
    const fresh = await load(client, id)
    setBusy(false)
    if (fresh.data) setCustomer(fresh.data)
    if (results.some((r) => r?.error)) {
      setFailed('לא כל השינויים נשמרו. הפרטים עדיין בטופס, ואפשר לנסות שוב')
      return
    }
    if (fresh.data) setForm(toForm(fresh.data))
    setMessage('השינויים נשמרו')
  }

  const bind = (field: keyof CustomerForm) => ({
    id: field,
    value: form[field],
    'aria-invalid': !!errors[field],
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
    onChange: (e: { target: { value: string } }) => set(field, e.target.value),
  })

  const closed = isClosed(customer)

  return (
    <>
      <h1>{customer.customer_name}</h1>
      <p className="summary">
        {STATUSES[customer.status]}
        {customer.outcome && ` · סוכם: ${OUTCOMES[customer.outcome as keyof typeof OUTCOMES]}`}
      </p>
      <form onSubmit={submit} noValidate>
        <Field name="name" label="שם הלקוח" required error={errors.name}>
          <input {...bind('name')} autoComplete="off" />
        </Field>
        <Field name="phone" label="טלפון" required error={errors.phone}>
          <input {...bind('phone')} type="tel" dir="ltr" autoComplete="off" />
        </Field>
        <Field name="eventType" label="סוג אירוע" required error={errors.eventType}>
          <Select {...bind('eventType')} options={EVENT_TYPES} />
        </Field>
        {customer.outcome === 'waiting' && (
          <Field name="waitUntil" label="לחכות עד" required error={errors.waitUntil}>
            <input {...bind('waitUntil')} type="date" />
          </Field>
        )}

        {customer.meetings.length > 0 && (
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
        {(closed || customer.event_date) && (
          <>
            <Field name="eventDate" label="תאריך האירוע" required={closed} error={errors.eventDate}>
              <input {...bind('eventDate')} type="date" />
            </Field>
            <Field name="eventTime" label="שעת האירוע" required={closed} error={errors.eventTime}>
              <input {...bind('eventTime')} type="time" />
            </Field>
            <Field name="eventLocation" label="מקום האירוע" required={closed} error={errors.eventLocation}>
              <input {...bind('eventLocation')} autoComplete="off" />
            </Field>
            <Field name="price" label="מחיר שסוכם (₪)" required={closed} error={errors.price}>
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
