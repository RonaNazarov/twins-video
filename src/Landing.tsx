import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Field } from './fields'
import { Icon } from './icons'
import { EVENT_TYPES, todayInIsrael } from './lead'
import { REVIEWS } from './reviews'
import { EMPTY_CONTACT, MESSAGE_MAX, contactToParams, validateContact, type Contact, type ContactErrors } from './contact'

// הפרטים של הסטודיו. כשיהיה עמוד אינסטגרם, מדביקים את הקישור ב-INSTAGRAM והקישור יופיע לבד
const PHONE = '054-734-3781'
const CALL = 'tel:+972547343781'
const WHATSAPP = 'https://wa.me/972547343781'
const FACEBOOK = 'https://www.facebook.com/profile.php?id=100064388541614'
const INSTAGRAM = ''

// התמונות בתיקייה public/gallery, מוקטנות לאתר. החתונות לא באות אחת אחרי השנייה
const PHOTOS = [
  { src: '/gallery/wedding-1.jpg', alt: 'חתונה' },
  { src: '/gallery/henna.jpg', alt: 'חינה' },
  { src: '/gallery/wedding-2.jpg', alt: 'חתונה' },
  { src: '/gallery/brit.jpg', alt: 'ברית' },
  { src: '/gallery/wedding-3.jpg', alt: 'חתונה' },
  { src: '/gallery/aliyah.jpg', alt: 'עלייה לתורה' },
]

export default function Landing({ client }: { client: SupabaseClient | null }) {
  useEffect(() => { document.title = 'Twins Video | צילום אירועים' }, [])

  return (
    <div className="landing lp">
      <header className="lp-top">
        <div className="lp-brand">
          <img src="/logo.jpg" alt="" width={801} height={536} />
          <span><strong>Twins Video</strong><small>צילום ווידאו</small></span>
        </div>
        <a className="lp-call" href={CALL}><Icon name="phone" /> התקשרו <span dir="ltr">{PHONE}</span></a>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-text">
            <p className="lp-tag">יוצרים זכרונות לכל החיים</p>
            <h1>תופסים את הרגעים הגדולים שלכם</h1>
            <p>
              צילום וידאו וסטילס מקצועי לחתונות, בר/בת מצווה, חינה, עלייה לתורה, בריתות,
              אירועים עסקיים וכל שמחה משפחתית.
            </p>
          </div>
          <img src="/gallery/hero.jpg" alt="זוג חתן וכלה בצילומי חוץ" width={1600} height={700} />
        </section>

        <section className="lp-gallery" aria-labelledby="gallery-title">
          <h2 id="gallery-title">טעימה מהאירועים שלנו</h2>
          <p>רגעים אמיתיים שצילמנו באירועים שונים</p>
          <Carousel />
        </section>

        <section className={REVIEWS.length ? 'lp-contact' : 'lp-contact alone'} id="contact">
          <div className="lp-form">
            <h2>רוצים לבדוק זמינות ולקבל הצעת מחיר?</h2>
            <p>מלאו פרטים קצרים, ונחזור אליכם לגבי האירוע שלכם.</p>
            {client ? <ContactForm client={client} /> : <p className="error">הטופס לא זמין כרגע. אפשר לפנות אלינו בוואטסאפ.</p>}
          </div>

          {REVIEWS.length > 0 && (
            <aside className="lp-reviews" aria-labelledby="reviews-title">
              <h2 id="reviews-title">מה הלקוחות מספרים עלינו</h2>
              <ul>
                {REVIEWS.map((r, i) => (
                  <li key={i}>
                    <span className="stars" role="img" aria-label={`${r.stars} מתוך 5 כוכבים`}>{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}</span>
                    {r.title && <strong>{r.title}</strong>}
                    <p>{r.text}</p>
                    <small><bdi className="who">{r.name}</bdi>{r.event && ` · ${r.event}`} · מתוך {r.source}</small>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </section>
      </main>

      <footer className="lp-footer">
        <span>© Twins Video צילום אירועים · טלפון <a href={CALL} dir="ltr">{PHONE}</a></span>
        <span className="lp-social">
          <a href={WHATSAPP} target="_blank" rel="noopener">וואטסאפ</a>
          <a href={FACEBOOK} target="_blank" rel="noopener">פייסבוק</a>
          {INSTAGRAM && <a href={INSTAGRAM} target="_blank" rel="noopener">אינסטגרם</a>}
        </span>
      </footer>
    </div>
  )
}

/** תמונות מתחלפות בלולאה: כל פעם זזה תמונה אחת, ואחרי האחרונה חוזרת הראשונה.
 *  איך זה עובד: מציגים את התמונות בסדר שמתחיל ב-start, ועוד תמונה אחת מוסתרת מימין.
 *  כדי לזוז, מזיזים את כל השורה ברוחב תמונה אחת, ובסוף התנועה מעדכנים את start ומחזירים את השורה למקום.
 *  אפשר ללחוץ על החצים והנקודות, או להחליק עם האצבע. זזות לבד כל 3 שניות, חוץ מכשהעכבר או המקלדת עליהן,
 *  או כשהמשתמש ביקש במכשיר פחות תנועה */
function Carousel() {
  const count = PHOTOS.length
  const [start, setStart] = useState(0)
  const [moving, setMoving] = useState<-1 | 0 | 1>(0) // 1 קדימה, ‎-1 אחורה, 0 עומדת
  const [animate, setAnimate] = useState(true)
  const [paused, setPaused] = useState(false)
  const touchX = useRef<number | null>(null)
  const busy = useRef(false)
  const still = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  function step(direction: 1 | -1) {
    if (busy.current) return
    if (still) { setStart((s) => (s + direction + count) % count); return }
    busy.current = true
    setMoving(direction)
    // אחרי שהתנועה נגמרת (0.6 שניות): מעדכנים מאיפה מתחילים, ומחזירים את השורה למקום בלי תנועה, כדי שלא יראו קפיצה
    setTimeout(() => {
      setAnimate(false)
      setStart((s) => (s + direction + count) % count)
      setMoving(0)
      setTimeout(() => { setAnimate(true); busy.current = false }, 50)
    }, 650)
  }
  useEffect(() => {
    if (paused || still) return
    const timer = setInterval(() => step(1), 3000)
    return () => clearInterval(timer)
  })

  // התמונה שלפני start (מוסתרת מימין), ואחריה כל השאר לפי הסדר
  const shown = Array.from({ length: count }, (_, i) => PHOTOS[(start - 1 + i + count) % count])

  return (
    <div className="carousel" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <button type="button" className="arrow prev" onClick={() => step(-1)} aria-label="התמונה הקודמת"><Icon name="right" /></button>
      <div className="viewport"
        onPointerDown={(e) => { touchX.current = e.clientX }}
        onPointerUp={(e) => {
          if (touchX.current === null) return
          const dx = e.clientX - touchX.current
          touchX.current = null
          // הדף מימין לשמאל: מחליקים ימינה כדי לראות את התמונה הבאה
          if (dx > 40) step(1)
          else if (dx < -40) step(-1)
        }}>
        <ul className={animate ? 'animate' : undefined} style={{ '--n': 1 + moving } as CSSProperties}>
          {shown.map((p) => (
            <li key={p.src}><img src={p.src} alt={p.alt} width={1000} height={667} draggable={false} /></li>
          ))}
        </ul>
      </div>
      <button type="button" className="arrow next" onClick={() => step(1)} aria-label="התמונה הבאה"><Icon name="left" /></button>
      <div className="dots">
        {PHOTOS.map((p, i) => (
          <button key={p.src} type="button" aria-label={`תמונה ${i + 1} מתוך ${count}`}
            aria-current={i === start} onClick={() => { if (!busy.current) setStart(i) }} />
        ))}
      </div>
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
    // הסמן עובר לשדה הראשון שיש בו טעות, לפי הסדר במסך
    const first = (['eventType', 'name', 'phone', 'eventDate', 'message'] as const).find((f) => found[f])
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
      {/* סוג האירוע: כפתורים קטנים במקום רשימה. מאחוריהם אותם ערכים כמו בטופס הקליטה */}
      <fieldset className="event-chips" aria-describedby={errors.eventType ? 'eventType-error' : undefined}>
        <legend>סוג האירוע</legend>
        {Object.entries(EVENT_TYPES).map(([value, text], i) => (
          <label key={value}>
            <input type="radio" name="eventType" id={i === 0 ? 'eventType' : undefined} value={value}
              checked={contact.eventType === value} aria-invalid={!!errors.eventType}
              onChange={(e) => set('eventType', e.target.value)} />
            <span>{text}</span>
          </label>
        ))}
        {errors.eventType && <p className="error" id="eventType-error">{errors.eventType}</p>}
      </fieldset>
      <div className="lp-pair">
        <Field name="name" label="שם מלא" required error={errors.name}>
          <input {...bind('name')} autoComplete="name" />
        </Field>
        <Field name="phone" label="מספר טלפון" required error={errors.phone}>
          <input {...bind('phone')} type="tel" dir="ltr" autoComplete="tel-national" placeholder="0501234567" />
        </Field>
      </div>
      <Field name="eventDate" label="תאריך האירוע" error={errors.eventDate}>
        <input {...bind('eventDate')} type="date" min={todayInIsrael()} />
      </Field>
      <Field name="message" label="ספרו לנו קצת על האירוע" error={errors.message}>
        <textarea {...bind('message')} rows={3} maxLength={MESSAGE_MAX} placeholder="מיקום, כמות אורחים, בקשות מיוחדות…" />
      </Field>
      {/* מלכודת: שדה שאנשים לא רואים. רק תוכנות זבל ממלאות אותו, ואז הפנייה לא נשמרת */}
      <div className="trap" aria-hidden="true">
        <label>לא למלא<input tabIndex={-1} autoComplete="off" value={contact.trap} onChange={(e) => set('trap', e.target.value)} /></label>
      </div>
      <button className="primary" disabled={busy}><Icon name="check" /> {busy ? 'שולח…' : 'שלחו פנייה לבדיקת תאריך'}</button>
      <p className="lp-note">נחזור אליכם בהקדם.</p>
      <p className="success" role="status">{sent && 'תודה! קיבלנו את הפרטים, ונחזור אליכם בהקדם.'}</p>
      {failed && <p className="error" role="alert">הפרטים לא נשלחו. אפשר לנסות שוב, או לכתוב לנו בוואטסאפ.</p>}
    </form>
  )
}
