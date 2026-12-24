import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { STEP_TEXT, progress, showMoment } from './personal'

const WHATSAPP = 'https://wa.me/972547343781'

type Status = { status: string; status_updated_at: string }

/** העמוד האישי: פס התקדמות ומתי עודכן. בלי שם, טלפון, מחיר או קישור לדרייב */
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
    <div className="landing">
      <header className="hero small">
        <img src="/logo.jpg" alt="Twins Video, seize the moment" width={801} height={536} />
      </header>
      <main className="landing-body">
        <section>
          <h1>מצב העבודה שלכם</h1>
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
              <p className="step-text">{STEP_TEXT[job.status]}</p>
              <p className="updated">עודכן לאחרונה: {showMoment(job.status_updated_at)}</p>
            </>
          )}
        </section>
        <section>
          <a className="button" href={WHATSAPP} target="_blank" rel="noopener">יש שאלה? כתבו לנו בוואטסאפ</a>
        </section>
      </main>
      <footer className="landing-footer">Twins Video · seize the moment</footer>
    </div>
  )
}
