// הכללים של חיפוש ועריכת לקוח קיים. אותן בדיקות קיימות גם בבסיס הנתונים (קובץ 05).
import { EVENT_TYPES, PHONE_ERROR, cleanPhone, isPhone, isPrice, timeInIsrael, todayInIsrael } from './lead'

export const STATUSES: Record<string, string> = {
  new: 'פנייה חדשה',
  scheduled: 'האירוע נקבע',
  photographed: 'צולם',
  editing: 'בעריכה',
  ready: 'מוכן',
  delivered: 'נמסר',
  not_closed: 'לא נסגר',
  cancelled: 'האירוע בוטל',
}

// אחרי שנסגר אירוע העבודה מתקדמת בתור הזה. מותר צעד קדימה, צעד אחורה לתיקון טעות, וביטול לפני הצילום.
// אותם כללים נבדקים גם בבסיס הנתונים (קובץ 05)
const ORDER = ['scheduled', 'photographed', 'editing', 'ready', 'delivered']

export type CustomerSummary = {
  id: string
  customer_name: string
  phone: string
  event_type: string
  event_date: string | null
  status: string
  source?: string
  outcome?: string | null
}

/** פנייה מהאתר שעוד לא דיברו איתה: הצלם עוד לא בחר "מה סוכם" */
export const newFromWebsite = (c: CustomerSummary) => c.source === 'website' && !c.outcome

export type Meeting = { id: string; type: string; meeting_date: string; meeting_time: string }

export type Customer = CustomerSummary & {
  outcome: string | null
  wait_until: string | null
  event_time: string | null
  event_location: string | null
  price: number | null
  photographer: string | null
  notes: string | null
  personal_code?: string
  drive_link?: string | null
  ready_message_sent_at?: string | null
  meetings: Meeting[]
}

/** קישור לדרייב: מתחיל ב-https:// ובלי רווחים. אותה בדיקה קיימת בבסיס הנתונים (קובץ 08) */
export const isDriveLink = (link: string) => /^https:\/\/\S+$/.test(link.trim()) && link.trim().length <= 500

/** עבודה מוכנה שעוד לא נשלחה עליה הודעה */
export const needsReadyMessage = (c: { status: string; ready_message_sent_at?: string | null }) =>
  c.status === 'ready' && !c.ready_message_sent_at

/** שלב 1: עוד לא נסגר אירוע, ומעדכנים "מה סוכם". שלב 2: מעדכנים את מצב העבודה */
export const beforeClosing = (c: Customer) => c.status === 'new' || c.status === 'not_closed'

/** המצבים שאפשר לבחור: המצב הנוכחי, השלב הבא, ביטול, ובסוף חזרה אחורה */
export function statusOptions(current: string): Record<string, string> {
  const options: Record<string, string> = { [current]: `${STATUSES[current]} (המצב הנוכחי)` }
  const back = (status: string) => { options[status] = `↩ חזרה ל"${STATUSES[status]}" (תיקון טעות)` }
  if (current === 'cancelled') {
    back('scheduled')
    return options
  }
  const i = ORDER.indexOf(current)
  if (i < 0) return options
  if (ORDER[i + 1]) options[ORDER[i + 1]] = `← ${STATUSES[ORDER[i + 1]]} (השלב הבא)`
  if (current === 'scheduled') options.cancelled = STATUSES.cancelled
  if (i > 0) back(ORDER[i - 1])
  return options
}

/** מחפש לפי חלק מהשם, או לפי כמה ספרות מהטלפון */
const eventLabel = (c: CustomerSummary) => EVENT_TYPES[c.event_type as keyof typeof EVENT_TYPES] ?? ''

/** חיפוש לפי שם, טלפון או סוג אירוע. כמה מילים: כל מילה צריכה להופיע בשם או בסוג */
export function searchCustomers<T extends CustomerSummary>(customers: T[], query: string): T[] {
  const words = query.trim().toLowerCase().split(/\s+/)
  const digits = cleanPhone(query)
  const isNumber = /^\d+$/.test(digits)
  return customers.filter((c) =>
    words.every((word) => c.customer_name.toLowerCase().includes(word) || eventLabel(c).includes(word)) ||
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
    outcome: c.outcome ?? '',
    status: c.status,
    name: c.customer_name,
    phone: c.phone,
    eventType: c.event_type,
    waitUntil: c.wait_until ?? '',
    newMeetingType: '',
    newMeetingDate: '',
    newMeetingTime: '',
    meetingType: meeting?.type ?? '',
    meetingDate: meeting?.meeting_date ?? '',
    meetingTime: meeting?.meeting_time.slice(0, 5) ?? '',
    eventDate: c.event_date ?? '',
    eventTime: c.event_time?.slice(0, 5) ?? '',
    eventLocation: c.event_location ?? '',
    price: c.price === null ? '' : String(c.price),
    photographer: c.photographer ?? '',
    notes: c.notes ?? '',
    driveLink: c.drive_link ?? '',
  }
}

export type CustomerForm = ReturnType<typeof toForm>
export type CustomerErrors = Partial<Record<keyof CustomerForm, string>>

/** מה המסך מציג, לפי מה שנבחר בטופס */
export function visible(form: CustomerForm, c: Customer) {
  const stage1 = beforeClosing(c)
  const newMeeting = stage1 && form.outcome === 'meeting_scheduled' && c.outcome !== 'meeting_scheduled'
  const closed = !stage1 || form.outcome === 'event_closed'
  return {
    stage1,
    newMeeting,
    waiting: stage1 && form.outcome === 'waiting',
    meeting: c.meetings.length > 0 && !newMeeting,
    closed,
    event: closed || !!c.event_date,
    // הקישור לדרייב מוצג רק כשהעבודה מוכנה או נמסרה. קישור שכבר נשמר נשאר בטבלה, וחוזר כשהעבודה מוכנה שוב
    delivery: !stage1 && ['ready', 'delivered'].includes(form.status),
  }
}

export function validateCustomer(form: CustomerForm, c: Customer, now = new Date()): CustomerErrors {
  const today = todayInIsrael(now)
  const old = toForm(c)
  const show = visible(form, c)
  const errors: CustomerErrors = {}
  // תאריך שלא השתנה לא נבדק, כדי שאפשר יהיה לערוך לקוח גם אחרי האירוע
  const past = (field: 'waitUntil' | 'eventDate') => form[field] !== old[field] && form[field] < today
  const meetingRules = (type: 'meetingType' | 'newMeetingType', date: 'meetingDate' | 'newMeetingDate',
    time: 'meetingTime' | 'newMeetingTime') => {
    const moved = form[date] !== old[date] || form[time] !== old[time]
    if (!form[type]) errors[type] = 'יש לבחור סוג פגישה'
    if (!form[date]) errors[date] = 'יש לבחור תאריך לפגישה'
    else if (moved && form[date] < today) errors[date] = 'יש לבחור תאריך עתידי'
    if (!form[time]) errors[time] = 'יש לבחור שעה לפגישה'
    else if (moved && form[date] === today && form[time] <= timeInIsrael(now)) errors[time] = 'השעה הזו כבר עברה'
  }

  if (show.stage1 && !form.outcome && c.outcome) errors.outcome = 'יש לבחור מה סוכם'
  if (show.waiting) {
    if (!form.waitUntil) errors.waitUntil = 'יש לבחור עד מתי לחכות'
    else if (past('waitUntil')) errors.waitUntil = 'יש לבחור תאריך עתידי'
  }
  if (show.newMeeting) meetingRules('newMeetingType', 'newMeetingDate', 'newMeetingTime')
  if (!form.name.trim()) errors.name = 'יש למלא שם'
  if (!isPhone(form.phone)) errors.phone = PHONE_ERROR
  if (!form.eventType) errors.eventType = 'יש לבחור סוג אירוע'
  if (show.meeting) meetingRules('meetingType', 'meetingDate', 'meetingTime')
  if (show.closed) {
    if (!form.eventDate) errors.eventDate = 'יש לבחור תאריך לאירוע'
    if (!form.eventTime) errors.eventTime = 'יש לבחור שעה לאירוע'
    if (!form.eventLocation.trim()) errors.eventLocation = 'יש למלא מקום'
    if (!form.price.trim()) errors.price = 'יש למלא מחיר'
  }
  if (form.eventDate && past('eventDate')) errors.eventDate = 'יש לבחור תאריך עתידי'
  if (form.price.trim() && !isPrice(form.price)) errors.price = 'יש לכתוב מחיר במספרים בלבד'
  if (form.driveLink.trim() && !isDriveLink(form.driveLink)) errors.driveLink = 'יש להדביק קישור שמתחיל ב-https://'
  else if (!form.driveLink.trim() && c.ready_message_sent_at && ['ready', 'delivered'].includes(form.status)) {
    errors.driveLink = 'הקישור כבר נשלח ללקוח, ולכן אי אפשר למחוק אותו'
  }
  return errors
}

/** מה לשלוח ל-update_customer: רק מה שהשתנה, ופגישה רק אם יש מה לשמור בה */
export function changes(form: CustomerForm, c: Customer) {
  const show = visible(form, c)
  const toJob = (f: CustomerForm) => ({
    // בשלב 1 מעדכנים "מה סוכם" והמצב נקבע ממנו. בשלב 2 מעדכנים את המצב בלבד
    ...(show.stage1 ? { outcome: f.outcome || null } : { status: f.status }),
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
    drive_link: f.driveLink.trim() || null,
  })
  const diff = <T extends object>(before: T, after: T) =>
    Object.fromEntries(Object.entries(after).filter(([key, value]) => before[key as keyof T] !== value))
  const job = diff(toJob(toForm(c)), toJob(form))

  let meeting: Record<string, unknown> | null = null
  if (show.newMeeting) {
    meeting = { type: form.newMeetingType, meeting_date: form.newMeetingDate, meeting_time: form.newMeetingTime }
  } else if (show.meeting) {
    const old = toForm(c)
    const pick = (f: CustomerForm) => ({ type: f.meetingType, meeting_date: f.meetingDate, meeting_time: f.meetingTime })
    const changed = diff(pick(old), pick(form))
    if (Object.keys(changed).length) meeting = { id: c.meetings[0].id, ...changed }
  }
  return { job, meeting }
}
