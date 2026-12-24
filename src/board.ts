// הכללים של "לוח פניות ולקוחות" בדף הבית: מי נכנס לכל עמודה, ובאיזה סדר.
import { STATUSES, needsReadyMessage, newFromWebsite, type CustomerSummary } from './customer'
import { OUTCOMES, todayInIsrael } from './lead'

export type BoardCustomer = CustomerSummary & {
  created_at: string
  wait_until?: string | null
  ready_message_sent_at?: string | null
  drive_link?: string | null
  meetings?: { meeting_date: string; status: string }[]
}

/** אירוע שנסגר ועוד לא נמסר: העבודה עדיין בטיפול */
const ACTIVE = ['scheduled', 'photographed', 'editing', 'ready']
const stage1 = (c: CustomerSummary) => c.status === 'new' || c.status === 'not_closed'

/** מי נכנס לכל עמודה. אותם כללים משמשים גם לסימון בראש מסך הלקוח */
const inCallBack = (c: CustomerSummary) => stage1(c) && c.outcome === 'waiting'
const inActive = (c: CustomerSummary) => ACTIVE.includes(c.status) || (stage1(c) && c.outcome === 'meeting_scheduled')

export const COLUMNS = { website: 'פנייה חדשה', callBack: 'לחזור אליהם', active: 'עבודה פעילה' }

/** באיזו עמודה בדף הבית הלקוח נמצא. null: באף אחת, ואז מוצאים אותו בחיפוש */
export function columnOf(c: CustomerSummary): keyof typeof COLUMNS | null {
  if (newFromWebsite(c)) return 'website'
  if (inCallBack(c)) return 'callBack'
  if (inActive(c)) return 'active'
  return null
}

/** הפגישה האחרונה שלא בוטלה */
const meetingDate = (c: BoardCustomer) =>
  (c.meetings ?? []).filter((m) => m.status !== 'cancelled').map((m) => m.meeting_date).sort().at(-1) ?? null

/** התאריך שמוצג בכרטיס: תאריך האירוע, ואם אין, תאריך הפגישה */
export const cardDate = (c: BoardCustomer) => c.event_date ?? meetingDate(c)

/** מגיע הזמן לחזור ללקוח: התאריך "לחכות עד" הגיע או עבר */
export const isDue = (c: BoardCustomer, today: string) => !!c.wait_until && c.wait_until <= today

/** התווית בכרטיס, לפי המצב האמיתי של הלקוח */
export function badge(c: BoardCustomer) {
  if (newFromWebsite(c)) return 'פנייה חדשה'
  if (needsReadyMessage(c)) return 'לשלוח הודעה'
  if (stage1(c) && c.outcome) return OUTCOMES[c.outcome as keyof typeof OUTCOMES] ?? STATUSES[c.status]
  return STATUSES[c.status]
}

const byDate = (a: string | null, b: string | null) => (a ?? '9999').localeCompare(b ?? '9999')

/** שלוש העמודות */
export function board(customers: BoardCustomer[]) {
  return {
    // הפנייה הישנה ביותר למעלה, כי היא מחכה הכי הרבה זמן
    website: customers.filter(newFromWebsite).sort((a, b) => a.created_at.localeCompare(b.created_at)),
    // מי שהתאריך שלו הכי קרוב, או כבר עבר, למעלה
    callBack: customers.filter(inCallBack)
      .sort((a, b) => byDate(a.wait_until ?? null, b.wait_until ?? null)),
    // עבודות פעילות, וגם מי שנקבעה איתו פגישה, כדי שלא ייעלם עד שיחליטו. "לשלוח הודעה" למעלה
    active: customers.filter(inActive)
      .sort((a, b) => Number(needsReadyMessage(b)) - Number(needsReadyMessage(a)) || byDate(cardDate(a), cardDate(b))),
  }
}

/** כמה זמן הפנייה מחכה: היום, אתמול, לפני 3 ימים */
export function waitingSince(createdAt: string, now = new Date()) {
  const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000
  const days = day(todayInIsrael(now)) - day(todayInIsrael(new Date(createdAt)))
  if (days <= 0) return 'היום'
  if (days === 1) return 'אתמול'
  return `לפני ${days} ימים`
}
