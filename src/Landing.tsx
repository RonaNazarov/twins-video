import { useEffect, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Field, Select } from './fields'
import { EVENT_TYPES, todayInIsrael } from './lead'
import { EMPTY_CONTACT, MESSAGE_MAX, contactToParams, validateContact, type Contact, type ContactErrors } from './contact'

// הפרטים של הסטודיו. כשיהיה עמוד אינסטגרם, מדביקים את הקישור ב-INSTAGRAM והכפתור יופיע לבד
const PHONE = '054-734-3781'
const CALL = 'tel:+972547343781'
const WHATSAPP = 'https://wa.me/972547343781'
const FACEBOOK = 'https://www.facebook.com/profile.php?id=100064388541614'
const INSTAGRAM = ''

const EVENTS = ['חתונות', 'בר/בת מצווה', 'חינה', 'ברית', 'עלייה לתורה', 'אירועים עסקיים', 'ועוד']

export default function Landing({ client }: { client: SupabaseClient | null }) {
  useEffect(() => { document.title = 'Twins Video | צילום אירועים' }, [])

  return (
    <div className="landing">
      <header className="hero">
        <img src="/logo.jpg" alt="Twins Video, seize the moment" width={801} height={536} />
      </header>

      <main className="landing-body">
        <section>
          <h1>מצלמים את הרגעים החשובים שלכם</h1>
          <p>
            Twins Video הוא סטודיו משפחתי של שני אחים תאומים, שמצלם אירועים כבר שנים רבות.
            אנחנו מלווים אתכם מהשיחה הראשונה ועד שהסרט מוכן, ושומרים בשבילכם את הרגעים שלא חוזרים.
          </p>
        </section>

        <section>
          <h2>מה אנחנו מצלמים</h2>
          <ul className="chips">
            {EVENTS.map((event) => <li key={event}>{event}</li>)}
          </ul>
        </section>

        <section>
          <h2>דברו איתנו</h2>
          <div className="links">
            <a className="button" href={WHATSAPP} target="_blank" rel="noopener">וואטסאפ</a>
            <a className="button" href={CALL}>התקשרו: <span dir="ltr">{PHONE}</span></a>
            <a className="button" href={FACEBOOK} target="_blank" rel="noopener">פייסבוק</a>
            {INSTAGRAM && <a className="button" href={INSTAGRAM} target="_blank" rel="noopener">אינסטגרם</a>}
          </div>
        </section>

        <section id="contact">
          <h2>צרו קשר</h2>
          <p>השאירו פרטים, ונחזור אליכם.</p>
          {client ? <ContactForm client={client} /> : <p className="error">הטופס לא זמין כרגע. אפשר לפנות אלינו בוואטסאפ.</p>}
        </section>
      </main>

      <footer className="landing-footer">Twins Video · seize the moment</footer>
    </div>
  )
}

function ContactForm({ client }: { client: SupabaseClient }) {
  const [contact, setContact] = useState<Contact>(EMPTY_CONTACT)
  const [errors, setErrors] = useState<ContactErrors>({})
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  function set(field: keyof Contact, value: string) {
    setContact((old) => ({ ...old, [field]: value }))
    setErrors((old) => ({ ...old, [field]: undefined }))
    setSent(false)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setFailed(false)
    const found = validateContact(contact)
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) {
      document.getElementById(first)?.focus()
      return
    }
    setBusy(true)
    // הפונקציה היחידה שמותר להפעיל בלי התחברות. היא רק מוסיפה פנייה (קובץ 06)
    const { error } = await client.rpc('submit_contact', contactToParams(contact))
    setBusy(false)
    if (error) {
      setFailed(true)
      return
    }
    setSent(true)
    setContact(EMPTY_CONTACT)
  }

  const bind = (field: keyof Contact) => ({
    id: field,
    value: contact[field],
    'aria-invalid': !!errors[field],
    'aria-describedby': errors[field] ? `${field}-error` : undefined,
    onChange: (e: { target: { value: string } }) => set(field, e.target.value),
  })

  return (
    <form onSubmit={submit} noValidate>
      <Field name="name" label="שם" required error={errors.name}>
        <input {...bind('name')} autoComplete="name" />
      </Field>
      <Field name="phone" label="טלפון" required error={errors.phone}>
        <input {...bind('phone')} type="tel" dir="ltr" autoComplete="tel-national" placeholder="0501234567" />
      </Field>
      <Field name="eventType" label="סוג האירוע" required error={errors.eventType}>
        <Select {...bind('eventType')} options={EVENT_TYPES} />
      </Field>
      <Field name="eventDate" label="תאריך האירוע" error={errors.eventDate}>
        <input {...bind('eventDate')} type="date" min={todayInIsrael()} />
      </Field>
      <Field name="message" label="ספרו לנו עוד" error={errors.message}>
        <textarea {...bind('message')} rows={4} maxLength={MESSAGE_MAX} />
      </Field>
      {/* מלכודת: שדה שאנשים לא רואים. רק תוכנות זבל ממלאות אותו, ואז הפנייה לא נשמרת */}
      <div className="trap" aria-hidden="true">
        <label>לא למלא<input tabIndex={-1} autoComplete="off" value={contact.trap} onChange={(e) => set('trap', e.target.value)} /></label>
      </div>
      <button className="primary" disabled={busy}>{busy ? 'שולח…' : 'שליחה'}</button>
      <p className="success" role="status">{sent && 'תודה! קיבלנו את הפרטים, ונחזור אליכם בהקדם.'}</p>
      {failed && <p className="error" role="alert">הפרטים לא נשלחו. אפשר לנסות שוב, או לכתוב לנו בוואטסאפ.</p>}
    </form>
  )
}
