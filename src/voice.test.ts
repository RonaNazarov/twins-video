import { describe, expect, it } from 'vitest'
import { EMPTY_LEAD } from './lead'
import { toForm, type Customer } from './customer'
import { currentForAi, fillCustomer, fillLead } from './voice'

const closed: Customer = {
  id: '1', customer_name: 'יוסי לוי', phone: '0527654321', event_type: 'brit', status: 'scheduled',
  outcome: 'event_closed', wait_until: null, event_date: '2027-06-15', event_time: '19:00:00',
  event_location: 'אולם', price: 4500, photographer: null, notes: 'רוצה גם מגנטים', meetings: [],
  drive_link: 'https://drive.google.com/x',
}
const met: Customer = {
  ...closed, id: '2', status: 'new', outcome: 'meeting_scheduled', event_date: null, event_time: null,
  event_location: null, price: null, notes: null,
  meetings: [{ id: 'm', type: 'intro', meeting_date: '2026-12-28', meeting_time: '10:00:00' }],
}
const fresh: Customer = { ...met, id: '3', outcome: null, meetings: [] }

describe('מילוי פנייה חדשה מהקלטה', () => {
  it('ממלא שדות, מנקה טלפון ומחיר, ומחזיר מה מולא', () => {
    const { lead, filled } = fillLead(EMPTY_LEAD, {
      name: 'דני כהן', phone: '052-123 4567', eventType: 'wedding', outcome: 'event_closed',
      eventDate: '2027-03-12', eventTime: '19:30', eventLocation: 'אולם הגן', price: '8,000 ₪', notes: '', doubts: [],
    })
    expect(lead).toMatchObject({ name: 'דני כהן', phone: '0521234567', price: '8000', eventLocation: 'אולם הגן' })
    expect(filled).toEqual(['name', 'phone', 'eventType', 'outcome', 'eventDate', 'eventTime', 'eventLocation', 'price'])
  })
  it('ערך שלא ברשימה, או תאריך לא תקין, לא נכנס', () => {
    const { lead, filled } = fillLead(EMPTY_LEAD, { eventType: 'birthday', outcome: 'waiting', waitUntil: '12.3' })
    expect(lead.eventType).toBe('')
    expect(lead.waitUntil).toBe('')
    expect(filled).toEqual(['outcome'])
  })
  it('שדה שלא שייך למה שסוכם לא ממולא', () => {
    const { filled } = fillLead(EMPTY_LEAD, { outcome: 'waiting', waitUntil: '2027-01-05', price: '5000', meetingDate: '2027-01-02' })
    expect(filled).toEqual(['outcome', 'waitUntil'])
  })
  it('הערות נוספות אחרי מה שכבר נכתב', () => {
    const { lead } = fillLead({ ...EMPTY_LEAD, notes: 'התקשר מהעבודה' }, { notes: 'רוצה גם רחפן' })
    expect(lead.notes).toBe('התקשר מהעבודה\nרוצה גם רחפן')
  })
})

describe('מילוי לקוח קיים מהקלטה', () => {
  it('אחרי שנסגר: מצב רק אם מותר, ו"מה סוכם" לא נוגעים', () => {
    const form = toForm(closed)
    expect(fillCustomer(form, closed, { status: 'photographed', outcome: 'waiting' }).filled).toEqual(['status'])
    expect(fillCustomer(form, closed, { status: 'ready' }).filled).toEqual([])
  })
  it('ערך זהה למה שיש לא נחשב מילוי', () => {
    expect(fillCustomer(toForm(closed), closed, { name: 'יוסי לוי', price: '4500' }).filled).toEqual([])
  })
  it('הזזת פגישה קיימת', () => {
    const { form, filled } = fillCustomer(toForm(met), met, { meetingDate: '2026-12-29' })
    expect(form.meetingDate).toBe('2026-12-29')
    expect(filled).toEqual(['meetingDate'])
  })
  it('פגישה חדשה ללקוח בלי פגישה נכנסת לשדות של הפגישה החדשה', () => {
    const { form, filled } = fillCustomer(toForm(fresh), fresh, {
      outcome: 'meeting_scheduled', meetingType: 'intro', meetingDate: '2027-01-03', meetingTime: '18:00',
    })
    expect(form.newMeetingDate).toBe('2027-01-03')
    expect(filled).toEqual(['outcome', 'newMeetingType', 'newMeetingDate', 'newMeetingTime'])
  })
  it('ל-AI לא נשלח הקישור לדרייב', () => {
    expect(currentForAi(closed)).not.toHaveProperty('driveLink')
    expect(JSON.stringify(currentForAi(closed))).not.toContain('drive.google')
  })
})
