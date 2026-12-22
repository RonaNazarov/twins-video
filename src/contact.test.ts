import { describe, expect, it } from 'vitest'
import { EMPTY_CONTACT, contactToParams, validateContact } from './contact'

const now = new Date('2026-12-22T10:00:00+02:00')
const valid = { ...EMPTY_CONTACT, name: 'לקוחה בדויה', phone: '052-123 4567', eventType: 'wedding' }

describe('הטופס בדף הנחיתה', () => {
  it('שם, טלפון וסוג אירוע מספיקים', () => {
    expect(validateContact(valid, now)).toEqual({})
  })

  it('שדות החובה מסומנים', () => {
    expect(Object.keys(validateContact(EMPTY_CONTACT, now))).toEqual(['name', 'phone', 'eventType'])
  })

  it('תאריך הוא רשות, אבל אם נבחר הוא עתידי', () => {
    expect(validateContact({ ...valid, eventDate: '2026-12-22' }, now)).toEqual({})
    expect(validateContact({ ...valid, eventDate: '2026-12-21' }, now).eventDate).toBe('יש לבחור תאריך עתידי')
  })

  it('טקסט ארוך מדי נעצר', () => {
    expect(validateContact({ ...valid, message: 'א'.repeat(1001) }, now).message).toBeDefined()
  })

  it('נשלחים רק הפרטים שהפונקציה מקבלת, בלי רווחים מיותרים', () => {
    expect(contactToParams({ ...valid, name: ' לקוחה ', message: '  ' })).toEqual({
      customer_name: 'לקוחה', phone: '0521234567', event_type: 'wedding', event_date: null, message: null, website: null,
    })
  })
})
