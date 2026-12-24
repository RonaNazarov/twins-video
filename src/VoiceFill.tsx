import { useEffect, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Icon } from './icons'
import { todayInIsrael } from './lead'
import { LANGUAGES, NOTHING_FOUND, voiceError, type AiFields, type Language } from './voice'

// זיהוי הדיבור שמובנה בדפדפן (Web Speech API). בכרום באנדרואיד הוא נקרא webkitSpeechRecognition
type Recognition = {
  lang: string; continuous: boolean; interimResults: boolean
  start(): void; stop(): void
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}
const Speech = (window as unknown as Record<string, (new () => Recognition) | undefined>).SpeechRecognition ??
  (window as unknown as Record<string, (new () => Recognition) | undefined>).webkitSpeechRecognition

/**
 * הקלטה ומילוי שדות: מדברים, רואים את הטקסט, מתקנים אם צריך, ולוחצים "מילוי השדות".
 * mode: 'new' לפנייה חדשה, 'before' או 'after' ללקוח קיים, לפני או אחרי שנסגר אירוע.
 */
export default function VoiceFill({ client, mode, current, onFill }: {
  client: SupabaseClient
  mode: 'new' | 'before' | 'after'
  current?: Record<string, string>
  onFill: (fields: AiFields) => number
}) {
  const [language, setLanguage] = useState<Language>('he')
  const [text, setText] = useState('')
  const [listening, setListening] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState('')
  const [doubts, setDoubts] = useState<string[]>([])
  const recognition = useRef<Recognition | null>(null)

  useEffect(() => () => recognition.current?.stop(), [])

  function start() {
    if (!Speech) return
    setFailed('')
    setMessage('')
    const before = text.trim()
    const rec = new Speech()
    rec.lang = LANGUAGES[language].code
    rec.continuous = true
    rec.interimResults = true
    // בכל פעם בונים מחדש את מה שנאמר בהקלטה הזו, ומוסיפים אחרי הטקסט שכבר היה
    rec.onresult = (e) => {
      const said = Array.from(e.results, (r) => r[0].transcript).join(' ').replace(/\s+/g, ' ').trim()
      setText(before ? `${before} ${said}` : said)
    }
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setFailed('צריך לאשר לדפדפן להשתמש במיקרופון')
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setFailed('ההקלטה נעצרה. אפשר לנסות שוב')
    }
    rec.onend = () => setListening(false)
    recognition.current = rec
    rec.start()
    setListening(true)
  }

  function stop() {
    recognition.current?.stop()
    setListening(false)
  }

  async function fill() {
    stop()
    setFailed('')
    setMessage('')
    setDoubts([])
    setBusy(true)
    // הפונקציה ב-Supabase שולחת את הטקסט ל-AI ומחזירה הצעה. היא לא שומרת כלום
    const { data, error } = await client.functions.invoke('fill-from-voice', {
      body: { text: text.trim(), mode, today: todayInIsrael(), current },
    })
    setBusy(false)
    if (error || !data?.fields) {
      let code: string | undefined
      try { code = (await (error as { context?: Response })?.context?.json())?.error } catch { /* אין פירוט */ }
      setFailed(voiceError(code))
      return
    }
    const count = onFill(data.fields as AiFields)
    const found = Array.isArray(data.fields.doubts) ? data.fields.doubts.filter((d: unknown) => typeof d === 'string') : []
    setDoubts(found.slice(0, 5))
    setMessage(count
      ? `מולאו ${count === 1 ? 'שדה אחד' : `${count} שדות`}, והם מסומנים בצהוב. כדאי לבדוק אותם לפני השמירה`
      : NOTHING_FOUND)
  }

  return (
    <section className="part voice" aria-label="הקלטה ומילוי שדות">
      <h2><Icon name="mic" /> הקלטה</h2>
      <p className="hint">מדברים, בודקים שהטקסט נכון, ולוחצים "מילוי השדות". שום דבר לא נשמר בלי "שמירה".</p>
      <div className="voice-row">
        <div className="langs" role="group" aria-label="שפת ההקלטה">
          {Object.entries(LANGUAGES).map(([key, { label }]) => (
            <button key={key} type="button" className="nav-btn" aria-pressed={language === key}
              disabled={listening} onClick={() => setLanguage(key as Language)}>{label}</button>
          ))}
        </div>
        {Speech ? (
          <button type="button" className={listening ? 'record on' : 'record'} onClick={listening ? stop : start} disabled={busy}>
            <Icon name="mic" /> {listening ? 'עצירה' : 'התחלת הקלטה'}
          </button>
        ) : (
          <p className="hint">הדפדפן הזה לא מזהה דיבור. אפשר להקליד את הטקסט, או לפתוח בכרום.</p>
        )}
      </div>
      <label htmlFor="voiceText" className="sr-only">הטקסט שזוהה</label>
      <textarea id="voiceText" rows={3} value={text} maxLength={3000} dir="auto"
        placeholder={listening ? 'מקשיב…' : 'הטקסט יופיע כאן. אפשר גם להקליד או לתקן'}
        onChange={(e) => setText(e.target.value)} />
      <div className="voice-row">
        <button type="button" className="secondary" onClick={fill} disabled={busy || !text.trim()}>
          <Icon name="edit" /> {busy ? 'ממלא…' : 'מילוי השדות'}
        </button>
        {text && !busy && <button type="button" className="link" onClick={() => { stop(); setText(''); setMessage(''); setDoubts([]) }}>ניקוי</button>}
      </div>
      {failed && <p className="error" role="alert">{failed}</p>}
      <p className="success" role="status">{message}</p>
      {doubts.length > 0 && (
        <div className="doubts">
          <strong>כדאי לבדוק:</strong>
          <ul>{doubts.map((d) => <li key={d}>{d}</li>)}</ul>
        </div>
      )}
    </section>
  )
}
