import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Icon } from './icons'
import { STEP_DETAIL, STEP_TEXT, progress, showUpdated } from './personal'
import { SiteFooter, SiteHeader, WHATSAPP } from './SiteFrame'

type Status = { status: string; status_updated_at: string }

/** העמוד האישי: פס התקדמות ומתי עודכן. בלי שם, טלפון, מחיר, תאריך אירוע או קישור לדרייב (כלל אבטחה 5) */
export default function StatusPage({ client, code }: { client: SupabaseClient | null; code: string }) {
  // undefined = טוען, null = הקישור לא פעיל, false = תקלה בחיבור
  const [job, setJob] = useState<Status | null | false>()

  useEffect(() => { document.title = 'מצב העבודה | Twins Video' }, [])

  useEffect(() => {
    if (!client) return setJob(false)
    // הפונקציה המאובטחת מקובץ 07. הטבלה עצמה סגורה
    client.rpc('job_status', { code }).then(({ data, error }) => {
      if (error) return setJob(false)
      setJob((data as Status[])[0] ?? null)
    })
  }, [client, code])

  return (
    <div className="landing lp status-page">
      <SiteHeader />
      <main className="status-main">
        <section className="status-card">
          <h1>מצב העבודה שלכם</h1>
          <p className="status-sub">עקבו אחר התקדמות העבודה מהאירוע שלכם</p>
          {job === undefined && <p>טוען…</p>}
          {job === null && <p role="alert">הקישור הזה כבר לא פעיל. לשאלות אפשר לכתוב לנו בוואטסאפ.</p>}
          {job === false && <p className="error" role="alert">לא הצלחנו לטעון את מצב העבודה. כדאי לרענן את העמוד בעוד רגע.</p>}
          {job && (
            <>
              {/* פס מאוזן: השלב הראשון מימין, כמו שקוראים בעברית. ההסבר על השלב הנוכחי מתחת לפס */}
              <ol className="steps">
                {progress(job.status).map(({ step, label, state }) => (
                  <li key={step} className={state} aria-current={state === 'current' ? 'step' : undefined}>
                    <span className="dot" aria-hidden="true">{state === 'done' ? '✓' : ''}</span>
                    <strong>{label}</strong>
                  </li>
                ))}
              </ol>
              {STEP_TEXT[job.status] && (
                <div className="step-box">
                  <p className="step-text"><Icon name="check" /> {STEP_TEXT[job.status]}</p>
                  <p>{STEP_DETAIL[job.status]}</p>
                </div>
              )}
              <p className="updated">עודכן לאחרונה: {showUpdated(job.status_updated_at)}</p>
            </>
          )}
        </section>
        <a className="status-whatsapp" href={WHATSAPP} target="_blank" rel="noopener"><Icon name="message" /> יש שאלה? כתבו לנו בוואטסאפ</a>
      </main>
      <SiteFooter />
    </div>
  )
}
