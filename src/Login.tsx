import { useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

export default function Login({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await client.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      setError(error.code === 'invalid_credentials'
        ? 'המייל או הסיסמה לא נכונים'
        : 'ההתחברות לא הצליחה. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב')
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <h1>כניסה למערכת</h1>
      <form onSubmit={submit}>
        <label>מייל
          <input type="email" dir="ltr" autoComplete="username" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>סיסמה
          <input type="password" dir="ltr" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'מתחבר…' : 'כניסה'}</button>
      </form>
    </main>
  )
}
