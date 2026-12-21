import { describe, expect, it } from 'vitest'
import { EMPTY_LEAD, leadToMeeting, leadToRow, todayInIsrael, validateLead } from './lead'

const today = new Date('2026-12-21T10:00:00Z') // 12:00 בישראל
const good = { ...EMPTY_LEAD, name: 'דנה', phone: '050-123 4567', eventType: 'wedding', outcome: 'not_relevant' }
const meeting = { ...good, outcome: 'meeting_scheduled', meetingType: 'intro', meetingDate: '2026-12-28', meetingTime: '10:00' }
const closed = { ...good, outcome: 'event_closed', eventDate: '2027-06-15', eventTime: '19:00', eventLocation: 'אולם', price: '4500' }

describe('קליטת פנייה', () => {
  it('מקבלת פנייה תקינה ומנקה את הטלפון', () => {
    expect(validateLead(good, today)).toEqual({})
    expect(leadToRow(good).phone).toBe('0501234567')
  })
  it('מסמנת את כל שדות החובה הריקים', () => {
    expect(Object.keys(validateLead(EMPTY_LEAD, today))).toEqual(['name', 'phone', 'eventType', 'outcome'])
  })
  it.each(['050123456', '05012345678', '0312345678', '05012x4567'])('דוחה טלפון %s', (phone) => {
    expect(validateLead({ ...good, phone }, today).phone).toBeTruthy()
  })
  it('"מחכה לתשובה" דורש תאריך שלא עבר', () => {
    const waiting = { ...good, outcome: 'waiting' }
    expect(validateLead(waiting, today).waitUntil).toBeTruthy()
    expect(validateLead({ ...waiting, waitUntil: '2026-12-20' }, today).waitUntil).toBeTruthy()
    expect(validateLead({ ...waiting, waitUntil: '2026-12-28' }, today)).toEqual({})
  })
  it('"נקבעה פגישה" דורש סוג, תאריך ושעה', () => {
    expect(validateLead(meeting, today)).toEqual({})
    expect(Object.keys(validateLead({ ...good, outcome: 'meeting_scheduled' }, today)))
      .toEqual(['meetingType', 'meetingDate', 'meetingTime'])
    expect(leadToMeeting(meeting)).toEqual({ type: 'intro', meeting_date: '2026-12-28', meeting_time: '10:00' })
    expect(leadToMeeting(closed)).toBeNull()
  })
  it('דוחה פגישה שכבר עברה, גם באותו יום', () => {
    expect(validateLead({ ...meeting, meetingDate: '2026-12-20' }, today).meetingDate).toBeTruthy()
    expect(validateLead({ ...meeting, meetingDate: '2026-12-21', meetingTime: '11:59' }, today).meetingTime).toBeTruthy()
    expect(validateLead({ ...meeting, meetingDate: '2026-12-21', meetingTime: '12:30' }, today)).toEqual({})
  })
  it('"נסגר אירוע" דורש תאריך, שעה, מקום ומחיר, אבל לא צלם', () => {
    expect(validateLead(closed, today)).toEqual({})
    expect(Object.keys(validateLead({ ...good, outcome: 'event_closed' }, today)))
      .toEqual(['eventDate', 'eventTime', 'eventLocation', 'price'])
    expect(validateLead({ ...closed, eventDate: '2026-12-20' }, today).eventDate).toBeTruthy()
    expect(validateLead({ ...closed, price: '-5' }, today).price).toBeTruthy()
  })
  it('שומרת פרטי אירוע רק כשנסגר אירוע', () => {
    expect(leadToRow(closed).price).toBe(4500)
    const changedMind = leadToRow({ ...closed, outcome: 'not_relevant' })
    expect([changedMind.price, changedMind.event_date, changedMind.event_location]).toEqual([null, null, null])
  })
  it('היום מחושב לפי שעון ישראל', () => {
    expect(todayInIsrael(new Date('2026-12-21T22:30:00Z'))).toBe('2026-12-22')
  })
})
