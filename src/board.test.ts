import { describe, expect, it } from 'vitest'
import { badge, board, cardDate, columnOf, isDue, waitingSince, type BoardCustomer } from './board'

const base: BoardCustomer = {
  id: '', customer_name: 'בדיקה', phone: '0500000000', event_type: 'wedding', event_date: null,
  status: 'new', source: 'phone', outcome: null, created_at: '2026-12-20T10:00:00Z',
}
const c = (id: string, more: Partial<BoardCustomer>): BoardCustomer => ({ ...base, id, ...more })

const all = [
  c('web-new', { source: 'website', created_at: '2026-12-23T10:00:00Z' }),
  c('web-old', { source: 'website', created_at: '2026-12-21T10:00:00Z' }),
  c('web-handled', { source: 'website', outcome: 'not_relevant', status: 'not_closed' }),
  c('wait-late', { outcome: 'waiting', wait_until: '2026-12-28' }),
  c('wait-due', { outcome: 'waiting', wait_until: '2026-12-20' }),
  c('meeting', { outcome: 'meeting_scheduled', meetings: [{ meeting_date: '2026-12-26', status: 'scheduled' }] }),
  c('editing', { outcome: 'event_closed', status: 'editing', event_date: '2026-12-01' }),
  c('ready', { outcome: 'event_closed', status: 'ready', event_date: '2026-11-01' }),
  c('ready-sent', { outcome: 'event_closed', status: 'ready', event_date: '2026-10-01', ready_message_sent_at: '2026-12-22T10:00:00Z' }),
  c('delivered', { outcome: 'event_closed', status: 'delivered' }),
  c('cancelled', { outcome: 'event_closed', status: 'cancelled' }),
]

describe('לוח פניות ולקוחות', () => {
  const { website, callBack, active } = board(all)

  it('פניות מהאתר: רק כאלה שלא טופלו, הישנה למעלה', () => {
    expect(website.map((x) => x.id)).toEqual(['web-old', 'web-new'])
  })

  it('לחזור אליהם: מי שהתאריך שלו הגיע למעלה', () => {
    expect(callBack.map((x) => x.id)).toEqual(['wait-due', 'wait-late'])
    expect(isDue(callBack[0], '2026-12-24')).toBe(true)
    expect(isDue(callBack[1], '2026-12-24')).toBe(false)
  })

  it('עבודות פעילות: "לשלוח הודעה" למעלה, ואז לפי התאריך. בלי נמסר ובוטל', () => {
    expect(active.map((x) => x.id)).toEqual(['ready', 'ready-sent', 'editing', 'meeting'])
    expect(cardDate(active[3])).toBe('2026-12-26')
  })

  it('התווית לפי המצב האמיתי', () => {
    expect(all.map((x) => `${x.id}:${badge(x)}`)).toEqual([
      'web-new:פנייה חדשה', 'web-old:פנייה חדשה', 'web-handled:לא רלוונטי', 'wait-late:מחכה לתשובה',
      'wait-due:מחכה לתשובה', 'meeting:נקבעה פגישה', 'editing:בעריכה', 'ready:לשלוח הודעה', 'ready-sent:מוכן',
      'delivered:נמסר', 'cancelled:האירוע בוטל',
    ])
  })

  it('הסימון בראש מסך הלקוח מתאים לעמודה בדף הבית', () => {
    expect(all.map((x) => columnOf(x))).toEqual([
      'website', 'website', null, 'callBack', 'callBack', 'active', 'active', 'active', 'active', null, null,
    ])
  })

  it('כמה זמן הפנייה מחכה, לפי התאריך בישראל', () => {
    const now = new Date('2026-12-24T12:00:00Z')
    expect(waitingSince('2026-12-24T08:00:00Z', now)).toBe('היום')
    expect(waitingSince('2026-12-23T22:30:00Z', now)).toBe('היום') // 00:30 בלילה בישראל, כבר 24.12
    expect(waitingSince('2026-12-23T08:00:00Z', now)).toBe('אתמול')
    expect(waitingSince('2026-12-21T08:00:00Z', now)).toBe('לפני 3 ימים')
  })
})
