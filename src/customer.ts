// הכללים של חיפוש ועריכת לקוח קיים. אותן בדיקות קיימות גם בבסיס הנתונים.
import { PHONE_ERROR, cleanPhone, isPhone, isPrice, timeInIsrael, todayInIsrael } from './lead'

export const STATUSES: Record<string, string> = {
  new: 'פנייה חדשה',
  scheduled: 'האירוע נקבע',
  photographed: 'צולם',
  editing: 'בעריכה',
  ready: 'מוכן',
  delivered: 'נמסר',
  not_closed: 'לא נסגר',
}

export type CustomerSummary = {
  id: string
  customer_name: string
  phone: string
  event_type: string
  event_date: string | null
  status: string
}

export type Meeting = { id: string; type: string; meeting_date: string; meeting_time: string }

export type Customer = CustomerSummary & {
  outcome: string | null
  wait_until: string | null
  event_time: string | null
  event_location: string | null
  price: number | null
  photographer: string | null
  notes: string | null
  meetings: Meeting[]
}

/** מחפש לפי חלק מהשם, או לפי כמה ספרות מהטלפון */
export function searchCustomers<T extends CustomerSummary>(customers: T[], query: string): T[] {
  const words = query.trim().toLowerCase().split(/\s+/)
  const digits = cleanPhone(query)
  const isNumber = /^\d+$/.test(digits)
  return customers.filter((c) =>
    words.every((word) => c.customer_name.toLowerCase().includes(word)) ||
    (isNumber && c.phone.includes(digits)))
}

/** 2027-06-15 הופך ל-15.6.2027 */
export function showDate(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  return `${day}.${month}.${year}`
}

/** הלקוח בצורה שהטופס עובד איתה: הכול טקסט, וריק במקום חסר */
export function toForm(c: Customer) {
  const meeting = c.meetings[0]
  return {
    name: c.customer_name,
    phone: c.phone,
    eventType: c.event_type,
    waitUntil: c.wait_until ?? '',
    meetingType: meeting?.type ?? '',
    meetingDate: meeting?.meeting_date ?? '',
    meetingTime: meeting?.meeting_time.slice(0, 5) ?? '',
    eventDate: c.event_date ?? '',
    eventTime: c.event_time?.slice(0, 5) ?? '',
    eventLocation: c.event_location ?? '',
    price: c.price === null ? '' : String(c.price),
    photographer: c.photographer ?? '',
    notes: c.notes ?? '',
  }
}

export type CustomerForm = ReturnType<typeof toForm>
export type CustomerErrors = Partial<Record<keyof CustomerForm, string>>

/** אירוע שנסגר חייב את כל פרטי האירוע */
export const isClosed = (c: Customer) =>
  c.outcome === 'event_closed' || !['new', 'not_closed'].includes(c.status)

export function validateCustomer(form: CustomerForm, c: Customer, now = new Date()): CustomerErrors {
  const today = todayInIsrael(now)
  const old = toForm(c)
  const errors: CustomerErrors = {}
  // תאריך שלא השתנה לא נבדק, כדי שאפשר יהיה לערוך לקוח גם אחרי האירוע
  const past = (field: 'waitUntil' | 'meetingDate' | 'eventDate') =>
    form[field] !== old[field] && form[field] < today

  if (!form.name.trim()) errors.name = 'יש למלא שם'
  if (!isPhone(form.phone)) errors.phone = PHONE_ERROR
  if (!form.eventType) errors.eventType = 'יש לבחור סוג אירוע'
  if (c.outcome === 'waiting') {
    if (!form.waitUntil) errors.waitUntil = 'יש לבחור עד מתי לחכות'
    else if (past('waitUntil')) errors.waitUntil = 'יש לבחור תאריך עתידי'
  }
  if (c.meetings[0]) {
    const moved = form.meetingDate !== old.meetingDate || form.meetingTime !== old.meetingTime
    if (!form.meetingType) errors.meetingType = 'יש לבחור סוג פגישה'
    if (!form.meetingDate) errors.meetingDate = 'יש לבחור תאריך לפגישה'
    else if (moved && form.meetingDate < today) errors.meetingDate = 'יש לבחור תאריך עתידי'
    if (!form.meetingTime) errors.meetingTime = 'יש לבחור שעה לפגישה'
    else if (moved && form.meetingDate === today && form.meetingTime <= timeInIsrael(now)) {
      errors.meetingTime = 'השעה הזו כבר עברה'
    }
  }
  if (isClosed(c)) {
    if (!form.eventDate) errors.eventDate = 'יש לבחור תאריך לאירוע'
    if (!form.eventTime) errors.eventTime = 'יש לבחור שעה לאירוע'
    if (!form.eventLocation.trim()) errors.eventLocation = 'יש למלא מקום'
    if (!form.price.trim()) errors.price = 'יש למלא מחיר'
  }
  if (form.eventDate && past('eventDate')) errors.eventDate = 'יש לבחור תאריך עתידי'
  if (form.price.trim() && !isPrice(form.price)) errors.price = 'יש לכתוב מחיר במספרים בלבד'
  return errors
}

/** רק מה שהשתנה, מחולק לפי הטבלה שאליה הוא נשמר */
export function changes(form: CustomerForm, c: Customer) {
  const toRows = (f: CustomerForm) => ({
    job: {
      customer_name: f.name.trim(),
      phone: cleanPhone(f.phone),
      event_type: f.eventType,
      wait_until: f.waitUntil || null,
      event_date: f.eventDate || null,
      event_time: f.eventTime || null,
      event_location: f.eventLocation.trim() || null,
      price: f.price.trim() ? Number(f.price) : null,
      photographer: f.photographer.trim() || null,
      notes: f.notes.trim() || null,
    },
    meeting: { type: f.meetingType, meeting_date: f.meetingDate, meeting_time: f.meetingTime },
  })
  const diff = <T extends object>(before: T, after: T) =>
    Object.fromEntries(Object.entries(after).filter(([key, value]) => before[key as keyof T] !== value))
  const before = toRows(toForm(c))
  const after = toRows(form)
  return { job: diff(before.job, after.job), meeting: diff(before.meeting, after.meeting) }
}
