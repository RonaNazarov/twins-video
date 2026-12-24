import { describe, expect, it } from 'vitest'
import {
  changes, isDriveLink, needsReadyMessage, newFromWebsite, searchCustomers, showDate, statusOptions, toForm, validateCustomer, visible, type Customer,
} from './customer'

const now = new Date('2026-12-21T10:00:00Z')
const closed: Customer = {
  id: '1', customer_name: 'יוסי לוי', phone: '0527654321', event_type: 'brit', status: 'scheduled',
  outcome: 'event_closed', wait_until: null, event_date: '2027-06-15', event_time: '19:00:00',
  event_location: 'אולם', price: 4500, photographer: null, notes: null, meetings: [],
}
const met: Customer = {
  ...closed, id: '2', customer_name: 'דנה כהן', phone: '0501234567', status: 'new', outcome: 'meeting_scheduled',
  event_date: null, event_time: null, event_location: null, price: null,
  meetings: [{ id: 'm', type: 'intro', meeting_date: '2026-12-10', meeting_time: '10:00:00' }],
}
const waiting: Customer = { ...met, id: '3', outcome: 'waiting', wait_until: '2026-12-25', meetings: [] }

describe('חיפוש לקוח', () => {
  const ids = (q: string) => searchCustomers([closed, met], q).map((c) => c.id)
  it('לפי חלק מהשם, ובכל סדר מילים', () => {
    expect(ids('יוס')).toEqual(['1'])
    expect(ids('כהן דנה')).toEqual(['2'])
    expect(ids('אין כזה')).toEqual([])
  })
  it('לפי ספרות מהטלפון, גם עם מקף', () => {
    expect(ids('050-123')).toEqual(['2'])
    expect(ids('4321')).toEqual(['1'])
  })
  it('לפי סוג האירוע, וגם שם וסוג יחד', () => {
    expect(ids('ברית')).toEqual(['1', '2'])
    expect(ids('יוסי ברית')).toEqual(['1'])
    expect(ids('חתונה')).toEqual([])
  })
})

describe('עריכת לקוח', () => {
  it('הוספת צלם שולחת רק את הצלם', () => {
    const form = { ...toForm(closed), photographer: ' אבי ' }
    expect(validateCustomer(form, closed, now)).toEqual({})
    expect(changes(form, closed)).toEqual({ job: { photographer: 'אבי' }, meeting: null })
  })
  it('בלי שינוי אין מה לשמור', () => {
    expect(changes(toForm(closed), closed)).toEqual({ job: {}, meeting: null })
    expect(changes(toForm(met), met)).toEqual({ job: {}, meeting: null })
  })
  it('אי אפשר למחוק פרט חובה של אירוע שנסגר', () => {
    const form = { ...toForm(closed), eventDate: '', eventTime: '', eventLocation: ' ', price: '' }
    expect(Object.keys(validateCustomer(form, closed, now)).sort())
      .toEqual(['eventDate', 'eventLocation', 'eventTime', 'price'])
  })
  it('דוחה טלפון שגוי', () => {
    expect(validateCustomer({ ...toForm(closed), phone: '050123456' }, closed, now).phone).toBeTruthy()
  })
  it('פגישה שעברה לא מפריעה לערוך, אבל אי אפשר להעביר אותה לעבר', () => {
    const form = { ...toForm(met), notes: 'היה נחמד' }
    expect(validateCustomer(form, met, now)).toEqual({})
    expect(validateCustomer({ ...form, meetingDate: '2026-12-11' }, met, now).meetingDate).toBeTruthy()
    const moved = { ...form, meetingDate: '2026-12-28' }
    expect(validateCustomer(moved, met, now)).toEqual({})
    expect(changes(moved, met).meeting).toEqual({ id: 'm', meeting_date: '2026-12-28' })
  })
  it('תאריך מוצג בצורה מוכרת', () => {
    expect(showDate('2027-06-15')).toBe('15.6.2027')
  })
})

describe('שלב 1: מה סוכם', () => {
  it('לקוח שעוד לא סגר מעדכן "מה סוכם", לא מצב', () => {
    expect(visible(toForm(waiting), waiting).stage1).toBe(true)
    expect(changes({ ...toForm(waiting), outcome: 'not_relevant' }, waiting).job).toEqual({ outcome: 'not_relevant' })
  })
  it('סגירת אירוע דורשת את פרטי האירוע ושולחת אותם יחד', () => {
    const form = { ...toForm(waiting), outcome: 'event_closed' }
    expect(Object.keys(validateCustomer(form, waiting, now)))
      .toEqual(['eventDate', 'eventTime', 'eventLocation', 'price'])
    const full = { ...form, eventDate: '2027-01-10', eventTime: '20:00', eventLocation: 'גן', price: '3000' }
    expect(validateCustomer(full, waiting, now)).toEqual({})
    expect(changes(full, waiting).job).toEqual({
      outcome: 'event_closed', event_date: '2027-01-10', event_time: '20:00', event_location: 'גן', price: 3000,
    })
  })
  it('קביעת פגישה ללקוח קיים יוצרת פגישה חדשה', () => {
    const form = { ...toForm(waiting), outcome: 'meeting_scheduled' }
    expect(Object.keys(validateCustomer(form, waiting, now)))
      .toEqual(['newMeetingType', 'newMeetingDate', 'newMeetingTime'])
    const full = { ...form, newMeetingType: 'intro', newMeetingDate: '2026-12-30', newMeetingTime: '18:00' }
    expect(changes(full, waiting)).toEqual({
      job: { outcome: 'meeting_scheduled' },
      meeting: { type: 'intro', meeting_date: '2026-12-30', meeting_time: '18:00' },
    })
  })
})

describe('שלב 2: מצב העבודה', () => {
  it('לקוח שסגר מעדכן מצב, לא "מה סוכם"', () => {
    expect(visible(toForm(closed), closed).stage1).toBe(false)
    expect(changes({ ...toForm(closed), status: 'photographed' }, closed).job).toEqual({ status: 'photographed' })
  })
  it('מוצגים רק הצעדים שמותרים, עם סימון של השלב הבא ושל החזרה', () => {
    expect(statusOptions('scheduled')).toEqual({
      scheduled: 'האירוע נקבע (המצב הנוכחי)', photographed: '← צולם (השלב הבא)', cancelled: 'האירוע בוטל',
    })
    expect(Object.values(statusOptions('photographed')))
      .toEqual(['צולם (המצב הנוכחי)', '← בעריכה (השלב הבא)', '↩ חזרה ל"האירוע נקבע" (תיקון טעות)'])
    expect(Object.keys(statusOptions('editing'))).toEqual(['editing', 'ready', 'photographed'])
    expect(Object.values(statusOptions('delivered'))).toEqual(['נמסר (המצב הנוכחי)', '↩ חזרה ל"מוכן" (תיקון טעות)'])
    expect(Object.values(statusOptions('cancelled')))
      .toEqual(['האירוע בוטל (המצב הנוכחי)', '↩ חזרה ל"האירוע נקבע" (תיקון טעות)'])
  })
})

describe('פנייה מהאתר', () => {
  const c = { id: '1', customer_name: 'לקוחה', phone: '0501234567', event_type: 'wedding', event_date: null, status: 'new', source: 'website' }
  it('מסומנת עד שהצלם בוחר מה סוכם', () => {
    expect(newFromWebsite({ ...c, outcome: null })).toBe(true)
    expect(newFromWebsite({ ...c, outcome: 'waiting' })).toBe(false)
    expect(newFromWebsite({ ...c, source: 'phone_whatsapp', outcome: null })).toBe(false)
  })
})

describe('הקישור לדרייב והרשימה "לשלוח הודעה"', () => {
  it('רק קישור אמיתי', () => {
    expect(isDriveLink('https://drive.google.com/drive/folders/abc')).toBe(true)
    expect(isDriveLink('drive.google.com/abc')).toBe(false)
    expect(isDriveLink('https://drive.google.com/a b')).toBe(false)
  })
  it('ברשימה רק עבודה מוכנה שעוד לא נשלחה עליה הודעה', () => {
    expect(needsReadyMessage({ status: 'ready', ready_message_sent_at: null })).toBe(true)
    expect(needsReadyMessage({ status: 'ready', ready_message_sent_at: '2026-12-22T16:30:00Z' })).toBe(false)
    expect(needsReadyMessage({ status: 'editing', ready_message_sent_at: null })).toBe(false)
  })
})

describe('שדה הקישור לדרייב', () => {
  const base = {
    id: '1', customer_name: 'לקוח', phone: '0501234567', event_type: 'wedding', event_date: '2099-01-01', status: 'ready',
    outcome: 'event_closed', wait_until: null, event_time: '19:00', event_location: 'אולם', price: 1, photographer: null,
    notes: null, meetings: [], drive_link: 'https://drive.google.com/x',
  }
  it('מוצג רק ב"מוכן" וב"נמסר", גם כשכבר נשמר קישור', () => {
    expect(visible(toForm(base), base).delivery).toBe(true)
    const editing = { ...base, status: 'editing' }
    expect(visible(toForm(editing), editing).delivery).toBe(false)
  })
  it('חזרה ל"בעריכה" לא מוחקת את הקישור', () => {
    expect(changes({ ...toForm(base), status: 'editing' }, base).job).toEqual({ status: 'editing' })
  })
})
