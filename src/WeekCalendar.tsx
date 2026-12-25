import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  DAY_NAMES, EVENT_STATUSES, addDays, groupByDay, shortDate, showPhone, toItems, weekDays, weekStart,
  type CalendarItem, type EventRow, type MeetingRow,
} from './calendar'
import { todayInIsrael } from './lead'
import { Icon } from './icons'

/** האירועים והפגישות של שבוע אחד. משותף ליומן במחשב ולרצועת השבוע בטלפון */
export function useWeekItems(client: SupabaseClient, start: string) {
  const [items, setItems] = useState<CalendarItem[]>()
  const [failed, setFailed] = useState(false)
  const end = addDays(start, 6)

  useEffect(() => {
    let current = true
    setItems(undefined)
    setFailed(false)
    // שתי שאלות ל-Supabase: האירועים והפגישות של השבוע. רק המשתמש של הסטודיו יכול לקרוא
    Promise.all([
      client.from('jobs')
        .select('id, customer_name, phone, event_type, event_date, event_time, event_location, photographer')
        .gte('event_date', start).lte('event_date', end).in('status', EVENT_STATUSES),
      client.from('meetings')
        .select('id, type, meeting_date, meeting_time, jobs (id, customer_name, phone)')
        .gte('meeting_date', start).lte('meeting_date', end).neq('status', 'cancelled'),
    ]).then(([events, meetings]) => {
      if (!current) return
      if (events.error || meetings.error) return setFailed(true)
      setItems(toItems(events.data as EventRow[], meetings.data as unknown as MeetingRow[]))
    })
    return () => { current = false }
  }, [client, start, end])

  return { items, failed }
}

/** יומן שבועי (במחשב): אירועים ופגישות, יום אחרי יום, לפי השעה */
export default function WeekCalendar({ client }: { client: SupabaseClient }) {
  const today = todayInIsrael()
  const [start, setStart] = useState(weekStart(today))
  const { items, failed } = useWeekItems(client, start)
  const days = weekDays(start)
  const end = days[6]

  return (
    <section className="week" aria-labelledby="week-title">
      <div className="week-head">
        <h2 id="week-title"><Icon name="calendar" /> יומן שבועי <small>{shortDate(start)}–{shortDate(end)}</small></h2>
        <div className="week-nav">
          <button type="button" className="nav-btn" onClick={() => setStart(addDays(start, -7))}>→ שבוע קודם</button>
          <button type="button" className="nav-btn" onClick={() => setStart(weekStart(today))}
            aria-pressed={start === weekStart(today)}>היום</button>
          <button type="button" className="nav-btn" onClick={() => setStart(addDays(start, 7))}>שבוע הבא ←</button>
        </div>
      </div>
      <p className="legend"><span className="key meeting" /> פגישה <span className="key event" /> אירוע</p>

      {failed && <p className="error" role="alert">היומן לא נטען. כדאי לבדוק את החיבור לאינטרנט ולרענן</p>}
      {!items && !failed && <p>טוען…</p>}
      {items && (
        <ol className="days">
          {groupByDay(items, days).map(({ day, items: dayItems }, i) => (
            <li key={day} className={day === today ? 'day today' : 'day'} aria-current={day === today ? 'date' : undefined}>
              <h3>{DAY_NAMES[i]} <span>{shortDate(day)}</span>{day === today && <small className="today-chip">היום</small>}</h3>
              {dayItems.length === 0 && <p className="empty"><Icon name="calendar" /> יום פנוי</p>}
              {dayItems.map((item) => (
                <div key={item.key} className={`item ${item.kind}`}>
                  <a href={`#/customer/${item.customerId}`}>
                    <strong>{item.time && <span dir="ltr">{item.time}</span>} {item.title}</strong>
                    <span>{item.name}</span>
                    {item.location && <span className="where"><Icon name="pin" /> {item.location}</span>}
                    {item.photographer && <span>צלם: {item.photographer}</span>}
                  </a>
                  <a className="phone" href={`tel:${item.phone}`} dir="ltr">{showPhone(item.phone)}</a>
                </div>
              ))}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
