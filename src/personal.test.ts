import { describe, expect, it } from 'vitest'
import { isCode, linkMessage, personalLink, progress, readyMessage, showMoment, showMomentTime, whatsappTo } from './personal'

describe('העמוד האישי', () => {
  it('פס ההתקדמות מסמן מה עבר, מה עכשיו ומה עוד לא', () => {
    expect(progress('editing').map((s) => s.state)).toEqual(['done', 'done', 'current', 'todo', 'todo'])
    expect(progress('delivered').map((s) => s.state)).toEqual(['done', 'done', 'done', 'done', 'current'])
    expect(progress('scheduled')[0]).toEqual({ step: 'scheduled', label: 'האירוע נקבע', state: 'current' })
  })

  it('רק קוד אקראי תקין נשלח לבסיס הנתונים', () => {
    expect(isCode('3f2b8c1e-9a4d-4e7b-8c2f-1a2b3c4d5e6f')).toBe(true)
    expect(isCode('0501234567')).toBe(false)
    expect(isCode('')).toBe(false)
  })

  it('הקישור מכיל רק את הקוד', () => {
    expect(personalLink('abc', 'https://twins-video.vercel.app')).toBe('https://twins-video.vercel.app/#/status/abc')
  })

  it('וואטסאפ נפתח למספר הבינלאומי, וההודעה בלי שם הלקוח', () => {
    const url = whatsappTo('052-123 4567', linkMessage('https://x/#/status/abc'))
    expect(url.startsWith('https://wa.me/972521234567?text=')).toBe(true)
    expect(decodeURIComponent(url.split('text=')[1])).toBe('שלום! כאן אפשר לעקוב אחרי מצב העבודה מהאירוע שלכם:\nhttps://x/#/status/abc')
  })

  it('התאריך מוצג לפי שעון ישראל', () => {
    expect(showMoment('2026-12-21T23:30:00Z')).toBe('22.12.2026')
  })
})

describe('הודעת "מוכן"', () => {
  it('בנוסח של ה-PRD, עם השם הפרטי בלבד', () => {
    expect(readyMessage(' דנה כהן ', 'https://drive.google.com/x '))
      .toBe('שלום דנה, העבודה מהאירוע שלך מוכנה! אפשר לצפות ולהוריד כאן: https://drive.google.com/x')
  })
  it('השעה מוצגת לפי שעון ישראל', () => {
    expect(showMomentTime('2026-12-22T16:30:00Z')).toBe('22.12.2026, 18:30')
  })
})
