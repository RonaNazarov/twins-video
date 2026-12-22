// הכללים של הטופס "צרו קשר" בדף הנחיתה. אותן בדיקות קיימות גם בבסיס הנתונים (קובץ 06).
import { PHONE_ERROR, cleanPhone, isPhone, todayInIsrael } from './lead'

export const EMPTY_CONTACT = { name: '', phone: '', eventType: '', eventDate: '', message: '', trap: '' }

export type Contact = typeof EMPTY_CONTACT
export type ContactErrors = Partial<Record<keyof Contact, string>>

export const NAME_MAX = 100
export const MESSAGE_MAX = 1000

export function validateContact(c: Contact, now = new Date()): ContactErrors {
  const errors: ContactErrors = {}
  if (!c.name.trim()) errors.name = 'יש למלא שם'
  else if (c.name.trim().length > NAME_MAX) errors.name = 'השם ארוך מדי'
  if (!isPhone(c.phone)) errors.phone = PHONE_ERROR
  if (!c.eventType) errors.eventType = 'יש לבחור סוג אירוע'
  if (c.eventDate && c.eventDate < todayInIsrael(now)) errors.eventDate = 'יש לבחור תאריך עתידי'
  if (c.message.trim().length > MESSAGE_MAX) errors.message = `אפשר לכתוב עד ${MESSAGE_MAX} תווים`
  return errors
}

/** הפרטים שנשלחים לפונקציה submit_contact. trap הוא המלכודת לתוכנות זבל */
export function contactToParams(c: Contact) {
  return {
    customer_name: c.name.trim(),
    phone: cleanPhone(c.phone),
    event_type: c.eventType,
    event_date: c.eventDate || null,
    message: c.message.trim() || null,
    website: c.trap || null,
  }
}
