// הכללים של טופס קליטת פנייה. אותן בדיקות קיימות גם בבסיס הנתונים.

export const EVENT_TYPES = {
  wedding: 'חתונה',
  brit: 'ברית',
  bar_bat_mitzvah: 'בר/בת מצווה',
  henna: 'חינה',
  aliyah_latorah: 'עלייה לתורה',
  business: 'אירוע עסקי',
  other: 'אחר',
}

export const OUTCOMES = {
  meeting_scheduled: 'נקבעה פגישה',
  event_closed: 'נסגר אירוע',
  waiting: 'מחכה לתשובה',
  not_relevant: 'לא רלוונטי',
}

export const MEETING_TYPES = {
  intro: 'פגישת היכרות',
  book_shoot: 'צילומי בוק',
}

export const EMPTY_LEAD = {
  name: '', phone: '', eventType: '', outcome: '', waitUntil: '',
  meetingType: '', meetingDate: '', meetingTime: '',
  eventDate: '', eventTime: '', eventLocation: '', price: '',
  photographer: '', notes: '',
}

export type Lead = typeof EMPTY_LEAD
export type LeadErrors = Partial<Record<keyof Lead, string>>

/** התאריך של היום בישראל, בצורה 2026-12-21 */
export function todayInIsrael(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now)
}

/** השעה עכשיו בישראל, בצורה 18:30 */
export function timeInIsrael(now = new Date()) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit',
  }).format(now)
}

/** מסיר רווחים ומקפים: 050-123 4567 הופך ל-0501234567 */
export function cleanPhone(phone: string) {
  return phone.replace(/[\s-]/g, '')
}

export const isPhone = (phone: string) => /^05[0-9]{8}$/.test(cleanPhone(phone))
export const isPrice = (price: string) => /^\d{1,8}(\.\d{1,2})?$/.test(price.trim())
export const PHONE_ERROR = 'מספר הטלפון לא תקין. צריך 10 ספרות שמתחילות ב-05'

export function validateLead(lead: Lead, now = new Date()): LeadErrors {
  const today = todayInIsrael(now)
  const errors: LeadErrors = {}
  if (!lead.name.trim()) errors.name = 'יש למלא שם'
  if (!isPhone(lead.phone)) errors.phone = PHONE_ERROR
  if (!lead.eventType) errors.eventType = 'יש לבחור סוג אירוע'
  if (!lead.outcome) errors.outcome = 'יש לבחור מה סוכם'
  if (lead.outcome === 'waiting') {
    if (!lead.waitUntil) errors.waitUntil = 'יש לבחור עד מתי לחכות'
    else if (lead.waitUntil < today) errors.waitUntil = 'יש לבחור תאריך עתידי'
  }
  if (lead.outcome === 'meeting_scheduled') {
    if (!lead.meetingType) errors.meetingType = 'יש לבחור סוג פגישה'
    if (!lead.meetingDate) errors.meetingDate = 'יש לבחור תאריך לפגישה'
    else if (lead.meetingDate < today) errors.meetingDate = 'יש לבחור תאריך עתידי'
    if (!lead.meetingTime) errors.meetingTime = 'יש לבחור שעה לפגישה'
    else if (lead.meetingDate === today && lead.meetingTime <= timeInIsrael(now)) {
      errors.meetingTime = 'השעה הזו כבר עברה'
    }
  }
  if (lead.outcome === 'event_closed') {
    if (!lead.eventDate) errors.eventDate = 'יש לבחור תאריך לאירוע'
    else if (lead.eventDate < today) errors.eventDate = 'יש לבחור תאריך עתידי'
    if (!lead.eventTime) errors.eventTime = 'יש לבחור שעה לאירוע'
    if (!lead.eventLocation.trim()) errors.eventLocation = 'יש למלא מקום'
    if (!lead.price.trim()) errors.price = 'יש למלא מחיר'
    else if (!isPrice(lead.price)) errors.price = 'יש לכתוב מחיר במספרים בלבד'
  }
  return errors
}

/** הופך את הטופס לשורה בטבלת העבודות. שדה שלא שייך למה שסוכם לא נשמר. */
export function leadToRow(lead: Lead) {
  const waiting = lead.outcome === 'waiting'
  const closed = lead.outcome === 'event_closed'
  return {
    customer_name: lead.name.trim(),
    phone: cleanPhone(lead.phone),
    event_type: lead.eventType,
    outcome: lead.outcome,
    wait_until: waiting ? lead.waitUntil : null,
    event_date: closed ? lead.eventDate : null,
    event_time: closed ? lead.eventTime : null,
    event_location: closed ? lead.eventLocation.trim() : null,
    price: closed ? Number(lead.price) : null,
    photographer: lead.photographer.trim() || null,
    notes: lead.notes.trim() || null,
  }
}

/** השורה לטבלת הפגישות, או null אם לא נקבעה פגישה */
export function leadToMeeting(lead: Lead) {
  if (lead.outcome !== 'meeting_scheduled') return null
  return { type: lead.meetingType, meeting_date: lead.meetingDate, meeting_time: lead.meetingTime }
}
