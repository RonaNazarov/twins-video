import { useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'
import Login from './Login'
import LeadForm from './LeadForm'

export default function App() {
  if (!supabase) {
    return (
      <main className="page">
        <h1>המערכת עוד לא מחוברת</h1>
        <p>חסרים כתובת הפרויקט והמפתח הציבורי של Supabase.</p>
      </main>
    )
  }
  return <Studio client={supabase} />
}

function Studio({ client }: { client: SupabaseClient }) {
  // undefined = עוד בודקים, null = לא מחובר
  const [session, setSession] = useState<Session | null>()

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [client])

  if (session === undefined) return <main className="page"><p>טוען…</p></main>
  if (session === null) return <Login client={client} />

  // הבדיקה הזו היא רק להודעה ברורה. החסימה האמיתית נעשית בבסיס הנתונים.
  const approved = session.user.app_metadata.role === 'studio'

  return (
    <main className="page">
      <header className="topbar">
        <span>ניהול הסטודיו</span>
        <button className="link" onClick={() => client.auth.signOut({ scope: 'local' })}>יציאה</button>
      </header>
      {approved ? <LeadForm client={client} /> : <p role="alert">למשתמש הזה אין הרשאה למערכת.</p>}
    </main>
  )
}
