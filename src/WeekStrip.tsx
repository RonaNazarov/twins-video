import { useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  DAY_LETTERS, DAY_NAMES, addDays, dayCount, dayDots, groupByDay, monthTitle, pickDay, shortDate, weekDays,
  weekLabel, weekStart,
} from './calendar'
import { todayInIsrael } from './lead'
import { Icon } from './icons'
import { useWeekItems } from './WeekCalendar'

/** היומן בטלפון: רצועת שבוע עם נקודות, ומתחתיה מה יש ביום שנבחר */
export default function WeekStrip({ client }: { client: SupabaseClient }) {
  const today = todayInIsrael()
  const [start, setStart] = useState(weekStart(today))
  const [selected, setSelected] = useState(today)
  const { items, failed } = useWeekItems(client, start)
  const week = groupByDay(items ?? [], weekDays(start))
  const chosen = week.find((d) => d.day === selected) ?? week[0]
  const dayIndex = week.indexOf(chosen)

  function goTo(newStart: string) {
    setStart(newStart)
    setSelected(pickDay(newStart, today))
  }

  return (
    <section className="strip" aria-labelledby="strip-title">
      <div className="strip-head">
        {/* לחיצה על החודש מחזירה להיום */}
        <h2 id="strip-title">
          <button type="button" className="strip-month" onClick={() => goTo(weekStart(today))}>
            <Icon name="calendar" /> {monthTitle(selected)}
          </button>
        </h2>
        <div className="strip-week">
          <button type="button" className="strip-arrow" aria-label="שבוע קודם" onClick={() => goTo(addDays(start, -7))}>
            <Icon name="right" />
          </button>
          <span className="strip-label">שבוע <span dir="ltr">{weekLabel(start)}</span></span>
          <button type="button" className="strip-arrow" aria-label="שבוע הבא" onClick={() => goTo(addDays(start, 7))}>
            <Icon name="left" />
          </button>
        </div>
      </div>

      <ol className="strip-days">
        {week.map(({ day, items: dayItems }, i) => {
          const { dots, more } = dayDots(dayItems)
          return (
            <li key={day}>
              <button type="button" className={day === today ? 'strip-day today' : 'strip-day'}
                aria-pressed={day === selected} aria-label={`${DAY_NAMES[i]} ${shortDate(day)}${dayItems.length ? `, ${dayCount(dayItems)}` : ''}`}
                onClick={() => setSelected(day)}>
                <small>{DAY_LETTERS[i]}</small>
                <strong>{Number(day.slice(8))}</strong>
                <span className="dots" aria-hidden="true">
                  {dots.map((kind, n) => <i key={n} className={kind} />)}
                  {more && <b>+</b>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      {failed && <p className="error" role="alert">היומן לא נטען. כדאי לבדוק את החיבור לאינטרנט ולרענן</p>}
      {!items && !failed && <p>טוען…</p>}
      {items && (
        <div className="agenda">
          <h3>
            לו״ז יום {DAY_NAMES[dayIndex]}, {shortDate(chosen.day)}
            {chosen.items.length > 0 && <small>{dayCount(chosen.items)}</small>}
          </h3>
          {chosen.items.length === 0 && <p className="empty">יום פנוי</p>}
          <ul>
            {chosen.items.map((item) => (
              <li key={item.key}>
                <a className={`agenda-item ${item.kind}`} href={`#/customer/${item.customerId}`}>
                  <span className="time" dir="ltr">{item.time || '—'}</span>
                  <span className="what">
                    <strong>{item.title} · {item.name}</strong>
                    {item.location && <small>{item.location}</small>}
                  </span>
                  <Icon name={item.kind === 'event' ? 'camera' : 'user'} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
