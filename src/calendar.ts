// הכללים של היומן השבועי: איזה שבוע, ומה מופיע בכל יום.
import { MEETING_TYPES, EVENT_TYPES } from './lead'

export const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']

/** מצבים שבהם האירוע באמת קיים: מ"האירוע נקבע" ועד "נמסר". "בוטל" לא מופיע */
export const EVENT_STATUSES = ['scheduled', 'photographed', 'editing', 'ready', 'delivered']

// תאריכים בצורה 2026-12-27. מחשבים ב-UTC כדי ששעון קיץ לא יזיז יום
const toDate = (day: string) => new Date(`${day}T00:00:00Z`)
const toDay = (date: Date) => date.toISOString().slice(0, 10)

export function addDays(day: string, n: number) {
  const date = toDate(day)
  date.setUTCDate(date.getUTCDate() + n)
  return toDay(date)
}

/** יום ראשון של השבוע שבו נמצא היום הזה */
export const weekStart = (day: string) => addDays(day, -toDate(day).getUTCDay())

/** שבעת ימי השבוע, מראשון עד שבת */
export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i))

/** 2026-12-27 הופך ל-27.12 */
export const shortDate = (day: string) => {
  const [, month, date] = day.split('-').map(Number)
  return `${date}.${month}`
}

/** 0527654321 הופך ל-052-7654321 */
export const showPhone = (phone: string) => `${phone.slice(0, 3)}-${phone.slice(3)}`

export type EventRow = {
  id: string; customer_name: string; phone: string; event_type: string
  event_date: string; event_time: string | null; event_location: string | null; photographer: string | null
}
export type MeetingRow = {
  id: string; type: string; meeting_date: string; meeting_time: string
  jobs: { id: string; customer_name: string; phone: string } | null
}

export type CalendarItem = {
  key: string
  kind: 'event' | 'meeting'
  day: string
  time: string
  title: string
  customerId: string
  name: string
  phone: string
  location: string | null
  photographer: string | null
}

/** אירועים ופגישות באותה צורה, כדי להציג אותם יחד */
export function toItems(events: EventRow[], meetings: MeetingRow[]): CalendarItem[] {
  return [
    ...events.map((e) => ({
      key: `event-${e.id}`, kind: 'event' as const, day: e.event_date, time: e.event_time?.slice(0, 5) ?? '',
      title: EVENT_TYPES[e.event_type as keyof typeof EVENT_TYPES] ?? 'אירוע', customerId: e.id,
      name: e.customer_name, phone: e.phone, location: e.event_location, photographer: e.photographer,
    })),
    ...meetings.filter((m) => m.jobs).map((m) => ({
      key: `meeting-${m.id}`, kind: 'meeting' as const, day: m.meeting_date, time: m.meeting_time.slice(0, 5),
      title: MEETING_TYPES[m.type as keyof typeof MEETING_TYPES] ?? 'פגישה', customerId: m.jobs!.id,
      name: m.jobs!.customer_name, phone: m.jobs!.phone, location: null, photographer: null,
    })),
  ]
}

/** כל יום בשבוע עם הפריטים שלו, לפי השעה. פריט בלי שעה בסוף היום */
export function groupByDay(items: CalendarItem[], days: string[]) {
  return days.map((day) => ({
    day,
    items: items.filter((item) => item.day === day)
      .sort((a, b) => (a.time || '99') .localeCompare(b.time || '99')),
  }))
}

// ===== רצועת השבוע בטלפון =====

export const DAY_LETTERS = ["א'", "ב'", "ג'", "ד'", "ה'", "ו'", "ש'"]

/** "דצמבר 2026" */
export const monthTitle = (day: string) =>
  toDate(day).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })

/** 20-26 כשהשבוע כולו באותו חודש, 27.12-2.1 כשהוא עובר חודש */
export function weekLabel(start: string) {
  const end = addDays(start, 6)
  return start.slice(5, 7) === end.slice(5, 7)
    ? `${Number(start.slice(8))}-${Number(end.slice(8))}`
    : `${shortDate(start)}-${shortDate(end)}`
}

/** הנקודות מתחת ליום: אחת לכל פגישה ואירוע, עד 3. more אומר שיש עוד */
export function dayDots(items: CalendarItem[], max = 3) {
  return { dots: items.slice(0, max).map((item) => item.kind), more: items.length > max }
}

/** "פגישה אחת · 2 אירועים". יום ריק: "" */
export function dayCount(items: CalendarItem[]) {
  const meetings = items.filter((item) => item.kind === 'meeting').length
  const events = items.length - meetings
  return [
    meetings === 1 ? 'פגישה אחת' : meetings > 1 ? `${meetings} פגישות` : '',
    events === 1 ? 'אירוע אחד' : events > 1 ? `${events} אירועים` : '',
  ].filter(Boolean).join(' · ')
}

/** היום שנבחר כשעוברים לשבוע: היום עצמו אם הוא בשבוע הזה, אחרת יום ראשון */
export const pickDay = (start: string, today: string) => (weekStart(today) === start ? today : start)
