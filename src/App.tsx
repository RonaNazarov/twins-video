import { useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'
import Login from './Login'
import Home from './Home'
import LeadForm from './LeadForm'
import CustomerPage from './CustomerPage'
import Landing from './Landing'
import StatusPage from './StatusPage'
import { Icon } from './icons'

// הכתובת קובעת איזה מסך מוצג, וכך גם כפתור "חזרה" של הטלפון עובד.
// הכתובת הראשית היא דף הנחיתה ללקוחות. מסכי הניהול מתחילים ב-#/admin
const isStudio = (hash: string) => /^#\/(admin|new|customer\/)/.test(hash)

export default function App() {
  const [hash, setHash] = useState(location.hash)

  useEffect(() => {
    const update = () => {
      setHash(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  // העמוד האישי של הלקוח: #/status/<קוד אישי>. פתוח בלי התחברות
  const personal = hash.match(/^#\/status\/([0-9a-f-]{36})$/i)
  if (personal) return <StatusPage key={personal[1]} client={supabase} code={personal[1]} />
  if (!isStudio(hash)) return <Landing client={supabase} />
  if (!supabase) {
    return (
      <main className="page">
        <h1>המערכת עוד לא מחוברת</h1>
        <p>חסרים כתובת הפרויקט והמפתח הציבורי של Supabase.</p>
      </main>
    )
  }
  return <Studio client={supabase} hash={hash} />
}

function Studio({ client, hash }: { client: SupabaseClient; hash: string }) {
  // undefined = עוד בודקים, null = לא מחובר
  const [session, setSession] = useState<Session | null>()

  useEffect(() => { document.title = 'ניהול הסטודיו' }, [])

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [client])

  if (session === undefined) return <main className="page"><p>טוען…</p></main>
  if (session === null) return <Login client={client} />

  // הבדיקה הזו היא רק להודעה ברורה. החסימה האמיתית נעשית בבסיס הנתונים.
  const approved = session.user.app_metadata.role === 'studio'

  return (
    <div className="studio">
      <header className="topbar">
        <a className="brand" href="#/admin"><Icon name="camera" /> ניהול הסטודיו</a>
        <div className="hello">
          <button className="link" onClick={() => client.auth.signOut({ scope: 'local' })}>יציאה</button>
          <span>יום טוב!</span>
          <img src="/logo.jpg" alt="" />
        </div>
      </header>
      {/* דף הבית רחב, כדי שהיומן והעמודות ייכנסו. מסך הלקוח בינוני, וטופס פנייה חדשה צר */}
      <main className={hash === '#/new' ? 'page' : hash.startsWith('#/customer/') ? 'page medium' : 'page wide'}>
        {approved ? <Screen client={client} hash={hash} /> : <p role="alert">למשתמש הזה אין הרשאה למערכת.</p>}
      </main>
    </div>
  )
}

function Screen({ client, hash }: { client: SupabaseClient; hash: string }) {
  if (hash === '#/new') return <><BackLink /><LeadForm client={client} /></>
  const customer = hash.match(/^#\/customer\/([0-9a-f-]{36})$/)
  if (customer) return <><BackLink /><CustomerPage key={customer[1]} client={client} id={customer[1]} /></>
  return <Home client={client} />
}

function BackLink() {
  return <a className="back" href="#/admin">→ חזרה לדף הבית</a>
}
