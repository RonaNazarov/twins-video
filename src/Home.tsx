import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { STATUSES, needsReadyMessage, newFromWebsite, searchCustomers, showDate, type CustomerSummary } from './customer'
import { EVENT_TYPES } from './lead'
import WeekCalendar from './WeekCalendar'

const RECENT = 10

export default function Home({ client }: { client: SupabaseClient }) {
  const [customers, setCustomers] = useState<CustomerSummary[]>()
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    client.from('jobs')
      .select('id, customer_name, phone, event_type, event_date, status, source, outcome, ready_message_sent_at')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setFailed(true) : setCustomers(data)))
  }, [client])

  const toMessage = (customers ?? []).filter(needsReadyMessage)
  const searching = query.trim() !== ''
  const shown = !customers ? [] : searching ? searchCustomers(customers, query) : customers.slice(0, RECENT)

  return (
    <div className="home">
      {/* תזכורת: עבודות מוכנות שעוד לא נשלחה עליהן הודעה (PRD יכולת 9) */}
      {toMessage.length > 0 && (
        <section className="to-send">
          <h2>לשלוח הודעה ({toMessage.length})</h2>
          <ul>
            {toMessage.map((c) => (
              <li key={c.id}>
                <a href={`#/customer/${c.id}`}>{c.customer_name}</a>
                <a href={`tel:${c.phone}`} dir="ltr">{c.phone}</a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <a className="primary" href="#/new">+ פנייה חדשה</a>
      <input type="search" aria-label="חיפוש לקוח לפי שם או טלפון" placeholder="חיפוש לקוח לפי שם או טלפון"
        autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
      {/* היומן מוסתר בזמן חיפוש, כדי שהתוצאות יופיעו מיד מתחת לשדה */}
      {!searching && <WeekCalendar client={client} />}
      <h1>{searching ? 'תוצאות חיפוש' : 'לקוחות אחרונים'}</h1>
      {failed && <p className="error" role="alert">רשימת הלקוחות לא נטענה. כדאי לבדוק את החיבור לאינטרנט ולרענן</p>}
      {!customers && !failed && <p>טוען…</p>}
      {customers && shown.length === 0 && (
        <p role="status">{searching ? 'לא נמצא לקוח כזה' : 'עוד אין לקוחות'}</p>
      )}
      <ul className="customers">
        {shown.map((c) => (
          <li key={c.id}>
            <a href={`#/customer/${c.id}`}>
              <span>
                <strong>{c.customer_name}</strong>
                <small>
                  {EVENT_TYPES[c.event_type as keyof typeof EVENT_TYPES]}
                  {c.event_date && ` · ${showDate(c.event_date)}`}
                </small>
              </span>
              <span className={newFromWebsite(c) ? 'badge website' : 'badge'}>
                {newFromWebsite(c) ? 'פנייה מהאתר' : STATUSES[c.status]}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
