// הכללים של מילוי שדות מהקלטה. ה-AI רק מציע: כל ערך נבדק כאן לפני שהוא נכנס לטופס,
// ושום דבר לא נשמר עד שהצלם לוחץ "שמירה".
import { EVENT_TYPES, MEETING_TYPES, OUTCOMES, cleanPhone, type Lead } from './lead'
import { statusOptions, toForm, visible, type Customer, type CustomerForm } from './customer'

/** השפות שאפשר לדבר בהן. כל הקלטה היא בשפה אחת */
export const LANGUAGES = { he: { label: 'עברית', code: 'he-IL' }, ru: { label: 'Русский', code: 'ru-RU' } }
export type Language = keyof typeof LANGUAGES

/** מה שחוזר מהפונקציה fill-from-voice. "" אומר: לא נאמר */
export type AiFields = Partial<Record<
  'name' | 'phone' | 'eventType' | 'outcome' | 'status' | 'waitUntil' | 'meetingType' | 'meetingDate' |
  'meetingTime' | 'eventDate' | 'eventTime' | 'eventLocation' | 'price' | 'photographer' | 'notes', string>> & {
  doubts?: string[]
}

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)
const isTime = (v: string) => /^\d{2}:\d{2}$/.test(v)
const oneOf = (options: Record<string, string>) => (v: string) => v in options

/** הבדיקה של כל שדה. ערך שלא עובר אותה לא נכנס לטופס */
const CHECKS: Record<string, (v: string) => boolean> = {
  eventType: oneOf(EVENT_TYPES), outcome: oneOf(OUTCOMES), meetingType: oneOf(MEETING_TYPES),
  waitUntil: isDate, meetingDate: isDate, eventDate: isDate, meetingTime: isTime, eventTime: isTime,
  phone: (v) => /^\d{9,10}$/.test(v), price: (v) => /^\d{1,8}(\.\d{1,2})?$/.test(v),
}

/** הערך מה-AI אחרי ניקוי, או '' אם אין בו שימוש */
function clean(field: string, value: unknown): string {
  if (typeof value !== 'string') return ''
  let v = value.trim().slice(0, 500)
  if (field === 'phone') v = cleanPhone(v)
  if (field === 'price') v = v.replace(/[,₪\s]/g, '')
  return !v || (CHECKS[field] && !CHECKS[field](v)) ? '' : v
}

/** מוסיף להערות הקיימות, בשורה חדשה */
const addNote = (notes: string, extra: string) => (notes.trim() ? `${notes.trim()}\n${extra}` : extra)

/** ממלא את טופס הפנייה החדשה. מחזיר את הטופס ואת השדות שמולאו, כדי לסמן אותם */
export function fillLead(lead: Lead, ai: AiFields) {
  const next = { ...lead }
  const filled: (keyof Lead)[] = []
  const put = (field: keyof Lead) => {
    const v = clean(field, ai[field as keyof AiFields])
    if (!v) return
    next[field] = field === 'notes' ? addNote(lead.notes, v) : v
    filled.push(field)
  }
  ;(['name', 'phone', 'eventType', 'outcome', 'photographer', 'notes'] as const).forEach(put)
  // שדות שמוצגים רק לפי "מה סוכם". שדה מוסתר לא ממולא
  if (next.outcome === 'waiting') put('waitUntil')
  if (next.outcome === 'meeting_scheduled') (['meetingType', 'meetingDate', 'meetingTime'] as const).forEach(put)
  if (next.outcome === 'event_closed') (['eventDate', 'eventTime', 'eventLocation', 'price'] as const).forEach(put)
  return { lead: next, filled }
}

/** ממלא את הטופס של לקוח קיים. רק ערכים שונים ממה שכבר יש נחשבים "מולאו" */
export function fillCustomer(form: CustomerForm, c: Customer, ai: AiFields) {
  const next = { ...form }
  const filled: (keyof CustomerForm)[] = []
  const put = (field: keyof CustomerForm, from: keyof AiFields = field as keyof AiFields) => {
    const v = clean(from, ai[from])
    if (!v || v === form[field]) return
    next[field] = field === 'notes' ? addNote(form.notes, v) : v
    filled.push(field)
  }
  if (visible(form, c).stage1) put('outcome')
  else if (ai.status && ai.status in statusOptions(c.status)) put('status')
  ;(['name', 'phone', 'eventType', 'photographer', 'notes'] as const).forEach((f) => put(f))
  const show = visible(next, c)
  if (show.waiting) put('waitUntil')
  if (show.newMeeting) {
    put('newMeetingType', 'meetingType')
    put('newMeetingDate', 'meetingDate')
    put('newMeetingTime', 'meetingTime')
  } else if (show.meeting) {
    (['meetingType', 'meetingDate', 'meetingTime'] as const).forEach((f) => put(f))
  }
  if (show.event) (['eventDate', 'eventTime', 'eventLocation', 'price'] as const).forEach((f) => put(f))
  return { form: next, filled }
}

/** מה שולחים ל-AI על לקוח קיים: הפרטים שמופיעים בטופס, בלי הקישור לדרייב */
export function currentForAi(c: Customer) {
  const f = toForm(c)
  return {
    name: f.name, phone: f.phone, eventType: f.eventType, outcome: f.outcome, status: f.status,
    waitUntil: f.waitUntil, meetingType: f.meetingType, meetingDate: f.meetingDate, meetingTime: f.meetingTime,
    eventDate: f.eventDate, eventTime: f.eventTime, eventLocation: f.eventLocation, price: f.price,
    photographer: f.photographer, notes: f.notes,
  }
}

/** ההודעה לצלם כשהמילוי לא הצליח */
export function voiceError(code: string | undefined) {
  if (code === 'not_allowed') return 'צריך להתחבר מחדש כדי להשתמש בהקלטה'
  if (code === 'bad_request') return 'הטקסט ריק או ארוך מדי. אפשר לקצר ולנסות שוב'
  return 'המילוי לא הצליח. אפשר לנסות שוב, או למלא את השדות ביד'
}

/** השדות לא מולאו כי לא נמצא בהם שום דבר שימושי */
export const NOTHING_FOUND = 'לא מצאתי בטקסט פרטים למלא. אפשר לתקן את הטקסט ולנסות שוב'
