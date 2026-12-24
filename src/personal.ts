// העמוד האישי של הלקוח: השלבים שהוא רואה, והקישור שהצלם שולח לו.
import { STATUSES, showDate } from './customer'
import { cleanPhone, todayInIsrael } from './lead'

/** השלבים בפס ההתקדמות, לפי הסדר */
export const STEPS = ['scheduled', 'photographed', 'editing', 'ready', 'delivered'] as const

/** מה הלקוח קורא ליד השלב הנוכחי */
export const STEP_TEXT: Record<string, string> = {
  scheduled: 'האירוע ביומן שלנו. נתראה שם!',
  photographed: 'צילמנו את האירוע. בקרוב נתחיל לערוך.',
  editing: 'אנחנו עורכים את הסרט שלכם.',
  ready: 'העבודה מוכנה! נשלח לכם קישור בוואטסאפ.',
  delivered: 'העבודה נמסרה. תהנו!',
}

/** משפט הסבר קצר מתחת להודעה. כללי, כי העמוד לא יודע מה סוג האירוע */
export const STEP_DETAIL: Record<string, string> = {
  scheduled: 'כאן תוכלו לראות כל שלב, עד שהעבודה מוכנה.',
  photographed: 'החומרים אצלנו ומחכים לעריכה.',
  editing: 'כשהעבודה תהיה מוכנה, נעדכן כאן ונשלח לכם הודעה.',
  ready: 'הסרט והתמונות ערוכים ומוכנים לצפייה.',
  delivered: 'תודה שבחרתם בנו!',
}

/** "עודכן לאחרונה": 24.12.2026 בשעה 14:30 */
export const showUpdated = (iso: string) =>
  `${showMoment(iso)} בשעה ${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))}`

/** כל שלב בפס: עבר, נוכחי או עוד לא הגיע */
export function progress(status: string) {
  const current = STEPS.indexOf(status as (typeof STEPS)[number])
  return STEPS.map((step, i) => ({
    step,
    label: STATUSES[step],
    state: i < current ? 'done' : i === current ? 'current' : 'todo',
  }))
}

/** קוד אישי תקין: מזהה אקראי באורך 36 תווים */
export const isCode = (code: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(code)

export const personalLink = (code: string, origin = location.origin) => `${origin}/#/status/${code}`

/** ההודעה שהצלם שולח. בלי שם הלקוח, כדי שלא ייכנס לכתובת של וואטסאפ */
export const linkMessage = (link: string) => `שלום! כאן אפשר לעקוב אחרי מצב העבודה מהאירוע שלכם:\n${link}`

/** קישור שפותח וואטסאפ ללקוח עם הודעה מוכנה. 0521234567 הופך ל-972521234567 */
export const whatsappTo = (phone: string, text: string) =>
  `https://wa.me/972${cleanPhone(phone).slice(1)}?text=${encodeURIComponent(text)}`

/** הודעת "מוכן", בנוסח של ה-PRD. רק השם הפרטי */
export const readyMessage = (name: string, driveLink: string) =>
  `שלום ${name.trim().split(/\s+/)[0]}, העבודה מהאירוע שלך מוכנה! אפשר לצפות ולהוריד כאן: ${driveLink.trim()}`

/** רגע מבסיס הנתונים, עם שעה: 22.12.2026, 18:30 */
export const showMomentTime = (iso: string) =>
  `${showMoment(iso)}, ${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))}`

/** רגע מבסיס הנתונים, כתאריך בישראל: 22.12.2026 */
export const showMoment = (iso: string) => showDate(todayInIsrael(new Date(iso)))
