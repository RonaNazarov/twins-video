import { describe, expect, it } from 'vitest'
import { addDays, dayCount, dayDots, groupByDay, pickDay, shortDate, showPhone, toItems, weekDays, weekLabel, weekStart, type CalendarItem } from './calendar'

describe('היומן השבועי', () => {
  it('השבוע מתחיל ביום ראשון', () => {
    expect(weekStart('2026-12-24')).toBe('2026-12-20') // חמישי
    expect(weekStart('2026-12-20')).toBe('2026-12-20') // ראשון
    expect(weekStart('2026-12-26')).toBe('2026-12-20') // שבת
  })

  it('מעבר בין חודשים ושנים', () => {
    expect(weekDays('2026-12-27')).toEqual(
      ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
    expect(addDays('2026-12-20', -7)).toBe('2026-12-13')
    expect(weekStart('2027-03-28')).toBe('2027-03-28') // בשבוע של המעבר לשעון קיץ
  })

  it('תצוגה קצרה של תאריך וטלפון', () => {
    expect(shortDate('2027-01-02')).toBe('2.1')
    expect(showPhone('0527654321')).toBe('052-7654321')
  })

  it('אירועים ופגישות יחד, לפי השעה בכל יום', () => {
    const items = toItems(
      [{ id: 'j1', customer_name: 'יוסי', phone: '0527654321', event_type: 'wedding', event_date: '2026-12-27',
        event_time: '19:00:00', event_location: 'אולם', photographer: 'אבי' }],
      [{ id: 'm1', type: 'intro', meeting_date: '2026-12-27', meeting_time: '10:30:00',
        jobs: { id: 'j2', customer_name: 'דנה', phone: '0501234567' } }],
    )
    const [sunday, monday] = groupByDay(items, weekDays('2026-12-27'))
    expect(sunday.items.map((i) => `${i.time} ${i.title} ${i.name}`)).toEqual(['10:30 פגישת היכרות דנה', '19:00 חתונה יוסי'])
    expect(sunday.items[0].customerId).toBe('j2')
    expect(sunday.items[1]).toMatchObject({ kind: 'event', location: 'אולם', photographer: 'אבי' })
    expect(monday.items).toEqual([])
  })
})

describe('רצועת השבוע בטלפון', () => {
  const item = (kind: 'event' | 'meeting', n: number): CalendarItem => ({
    key: `${kind}-${n}`, kind, day: '2026-12-25', time: '10:00', title: '', customerId: '', name: '', phone: '',
    location: null, photographer: null,
  })

  it('תווית השבוע', () => {
    expect(weekLabel('2026-12-20')).toBe('20-26')
    expect(weekLabel('2026-12-27')).toBe('27.12-2.1')
  })

  it('נקודה לכל פגישה ואירוע, עד 3', () => {
    expect(dayDots([])).toEqual({ dots: [], more: false })
    expect(dayDots([item('meeting', 1), item('event', 2)])).toEqual({ dots: ['meeting', 'event'], more: false })
    const four = [item('event', 1), item('event', 2), item('meeting', 3), item('meeting', 4)]
    expect(dayDots(four)).toEqual({ dots: ['event', 'event', 'meeting'], more: true })
  })

  it('כמה יש ביום', () => {
    expect(dayCount([])).toBe('')
    expect(dayCount([item('meeting', 1), item('event', 2)])).toBe('פגישה אחת · אירוע אחד')
    expect(dayCount([item('event', 1), item('event', 2)])).toBe('2 אירועים')
  })

  it('היום שנבחר כשעוברים שבוע', () => {
    expect(pickDay('2026-12-20', '2026-12-25')).toBe('2026-12-25')
    expect(pickDay('2026-12-27', '2026-12-25')).toBe('2026-12-27')
  })
})
