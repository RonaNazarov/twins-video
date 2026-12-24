import { useEffect, useState, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { STATUSES, needsReadyMessage, newFromWebsite, searchCustomers, showDate } from './customer'
import { EVENT_TYPES, todayInIsrael } from './lead'
import { badge, board, cardDate, isDue, waitingSince, type BoardCustomer } from './board'
import { showPhone } from './calendar'
import { readyMessage, whatsappTo } from './personal'
import { Icon, type IconName } from './icons'
import WeekCalendar from './WeekCalendar'

export default function Home({ client }: { client: SupabaseClient }) {
  const [customers, setCustomers] = useState<BoardCustomer[]>()
  const [failed, setFailed] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    client.from('jobs')
      .select(`id, created_at, customer_name, phone, event_type, event_date, status, source, outcome, wait_until,
        ready_message_sent_at, drive_link, meetings (meeting_date, status)`)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setFailed(true) : setCustomers(data as BoardCustomer[])))
  }, [client])

  const searching = query.trim() !== ''

  return (
    <div className="home">
      <div className="home-actions">
        <a className="primary new-lead" href="#/new"><Icon name="plus" /> פנייה חדשה מלקוח</a>
        <label className="search-box">
          <Icon name="search" />
          <input type="search" aria-label="חיפוש לקוח לפי שם, טלפון או אירוע" placeholder="חיפוש לקוח לפי שם, טלפון או אירוע…"
            autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>

      {failed && <p className="error" role="alert">רשימת הלקוחות לא נטענה. כדאי לבדוק את החיבור לאינטרנט ולרענן</p>}
      {!customers && !failed && <p>טוען…</p>}

      {/* בזמן חיפוש מוצגות רק התוצאות, מיד מתחת לשדה */}
      {customers && searching && <SearchResults customers={searchCustomers(customers, query)} />}
      {!searching && <WeekCalendar client={client} />}
      {customers && !searching && <Board customers={customers} />}
    </div>
  )
}

function Board({ customers }: { customers: BoardCustomer[] }) {
  const today = todayInIsrael()
  const { website, callBack, active } = board(customers)
  return (
    <section className="board" aria-labelledby="board-title">
      <h2 id="board-title">לוח פניות ולקוחות</h2>
      <div className="columns">
        <Column color="teal" icon="inbox" title="פניות חדשות מהאתר" tag="חדש" items={website}
          details={(c) => `נשלחה ${waitingSince(c.created_at)}`} />
        <Column color="orange" icon="alarm" title="לקוחות לחזור אליהם" tag="לטיפול" items={callBack}
          late={(c) => isDue(c, today)}
          details={(c) => (c.wait_until ? `לחזור עד ${showDate(c.wait_until)}` : '')}
          action={(c) => isDue(c, today) && <a className="pill orange" href={`tel:${c.phone}`}><Icon name="phone" /> להתקשר עכשיו</a>} />
        <Column color="purple" icon="check" title="עבודות פעילות" tag="בטיפול" items={active}
          action={(c) => needsReadyMessage(c) && c.drive_link && (
            <a className="pill green" href={whatsappTo(c.phone, readyMessage(c.customer_name, c.drive_link))} target="_blank" rel="noreferrer">
              <Icon name="message" /> שליחת הודעה
            </a>
          )} />
      </div>
    </section>
  )
}

type ColumnProps = {
  color: 'teal' | 'orange' | 'purple'
  icon: IconName
  title: string
  tag: string
  items: BoardCustomer[]
  details?: (c: BoardCustomer) => string
  late?: (c: BoardCustomer) => boolean
  action?: (c: BoardCustomer) => ReactNode
}

function Column({ color, icon, title, tag, items, details, late, action }: ColumnProps) {
  return (
    <section className={`column ${color}`} aria-label={title}>
      <h3>
        <Icon name={icon} /> {title}
        <span className="tag">{tag}</span>
        <span className="count" aria-label={`${items.length} לקוחות`}>{items.length}</span>
      </h3>
      {items.length === 0 && <p className="empty">אין כרגע</p>}
      <ul>
        {items.map((c) => {
          const date = cardDate(c)
          const extra = details?.(c)
          return (
            <li key={c.id} className={late?.(c) ? 'card late' : 'card'}>
              <a className="card-main" href={`#/customer/${c.id}`}>
                <strong>{c.customer_name}</strong>
                <small>{EVENT_TYPES[c.event_type as keyof typeof EVENT_TYPES]}{date && ` · ${showDate(date)}`}</small>
                {extra && <small className="extra">{extra}</small>}
              </a>
              <div className="card-side">
                <span className={`badge ${badgeClass(c)}`}>{badge(c)}</span>
                {action?.(c) || <a className="pill" href={`tel:${c.phone}`} aria-label={`התקשרות ל${c.customer_name}`}><Icon name="phone" /> <span dir="ltr">{showPhone(c.phone)}</span></a>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const badgeClass = (c: BoardCustomer) =>
  newFromWebsite(c) ? 'website' : needsReadyMessage(c) ? 'send' : c.outcome === 'waiting' ? 'waiting' : ''

function SearchResults({ customers }: { customers: BoardCustomer[] }) {
  return (
    <section aria-labelledby="results-title">
      <h2 id="results-title" className="section-title">תוצאות חיפוש</h2>
      {customers.length === 0 && <p role="status">לא נמצא לקוח כזה</p>}
      <ul className="customers">
        {customers.map((c) => (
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
    </section>
  )
}
