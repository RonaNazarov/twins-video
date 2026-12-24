// פונקציה שרצה אצל Supabase (Edge Function) ולא בדפדפן, כדי שהמפתח של Claude יישאר סודי.
// היא מקבלת את הטקסט שאבא אמר, ומחזירה הצעה למילוי השדות. היא לא שומרת כלום בבסיס הנתונים.
//
// מה צריך להגדיר ב-Supabase (Edge Functions ← Secrets): ANTHROPIC_API_KEY.
// SUPABASE_URL ו-SUPABASE_ANON_KEY מוגדרים שם לבד.
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

const MODEL = 'claude-opus-5-6'
const MAX_TEXT = 3000

// אותם ערכים כמו ב-src/lead.ts ו-src/customer.ts. "" אומר: לא נאמר
const EVENT_TYPES = ['wedding', 'brit', 'bar_bat_mitzvah', 'henna', 'aliyah_latorah', 'business', 'other']
const OUTCOMES = ['meeting_scheduled', 'event_closed', 'waiting', 'not_relevant']
const MEETING_TYPES = ['intro', 'book_shoot']
const STATUSES = ['scheduled', 'photographed', 'editing', 'ready', 'delivered', 'cancelled']

const text = { type: 'string' }
const oneOf = (values: string[]) => ({ type: 'string', enum: ['', ...values] })
const FIELDS = {
  name: text, phone: text, eventType: oneOf(EVENT_TYPES), outcome: oneOf(OUTCOMES), status: oneOf(STATUSES),
  waitUntil: text, meetingType: oneOf(MEETING_TYPES), meetingDate: text, meetingTime: text,
  eventDate: text, eventTime: text, eventLocation: text, price: text, photographer: text, notes: text,
  doubts: { type: 'array', items: text },
}
// התבנית שהתשובה חייבת להתאים לה (Structured Outputs)
const SCHEMA = { type: 'object', properties: FIELDS, required: Object.keys(FIELDS), additionalProperties: false }

const SYSTEM = `אתה עוזר לצלם בסטודיו לצילום אירועים למלא טופס של לקוח.
תקבל טקסט שהצלם אמר בקול, אחרי זיהוי דיבור. הוא מדבר בעברית, ברוסית, או בשתיהן מעורבב. זיהוי הדיבור עלול לשבש מילים.
החזר את השדות לפי התבנית. כללים:
- ממלאים רק מה שנאמר במפורש. כל שדה שלא נאמר, או שאתה לא בטוח בו, נשאר "" (מחרוזת ריקה). לא מנחשים.
- כל דבר שלא בטוח בו, או שנשמע משובש, כתוב ב-doubts כמשפט קצר בעברית. אם הכול ברור, doubts ריק.
- שם הלקוח וצלם האירוע: באותיות עבריות. מקום האירוע: בעברית, כפי שנאמר.
- טלפון: ספרות בלבד, בלי רווחים או מקפים.
- תאריכים בצורה YYYY-MM-DD, שעות בצורה HH:MM (24 שעות). חשב תאריכים כמו "מחר" או "יום שלישי הבא" לפי התאריך של היום שתקבל. אם החודש או היום לא ברורים, השאר ריק וכתוב ב-doubts.
- price: המחיר שסוכם בשקלים, מספר בלבד. "שמונה אלף" הוא 8000.
- eventType: wedding חתונה, brit ברית, bar_bat_mitzvah בר/בת מצווה, henna חינה, aliyah_latorah עלייה לתורה, business אירוע עסקי, other אחר.
- outcome (מה סוכם עם לקוח שעוד לא סגר): meeting_scheduled נקבעה פגישה, event_closed נסגר אירוע (סגרו תאריך ומחיר), waiting מחכה לתשובה (הלקוח יחזור עם תשובה), not_relevant לא רלוונטי.
- waitUntil: עד מתי מחכים לתשובה, רק כש-outcome הוא waiting.
- meetingType: intro פגישת היכרות, book_shoot צילומי בוק.
- status (רק אחרי שנסגר אירוע): scheduled האירוע נקבע, photographed צולם, editing בעריכה, ready מוכן, delivered נמסר, cancelled האירוע בוטל.
- notes: מידע חשוב שנאמר ואין לו שדה, בעברית, קצר. אל תכתוב בהערות תעודת זהות, כתובת מגורים או פרטי תשלום, גם אם נאמרו.`

const MODES = {
  new: 'זו פנייה חדשה. status תמיד "".',
  before: 'זה לקוח קיים שעוד לא סגר אירוע. status תמיד "". החזר רק מה שהשתנה לעומת הפרטים הנוכחיים; מה שלא השתנה נשאר "". notes: רק מה שצריך להוסיף להערות הקיימות.',
  after: 'זה לקוח קיים שכבר סגר אירוע. outcome ו-waitUntil תמיד "". החזר רק מה שהשתנה לעומת הפרטים הנוכחיים; מה שלא השתנה נשאר "". notes: רק מה שצריך להוסיף להערות הקיימות.',
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const anthropic = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return reply({ error: 'method' }, 405)

  // רק המשתמש המאושר של הסטודיו. "מחובר" לבד לא מספיק (כלל אבטחה 2)
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!)
  const { data } = await supabase.auth.getUser(token)
  if (data.user?.app_metadata?.role !== 'studio') return reply({ error: 'not_allowed' }, 403)

  let body: { text?: unknown; mode?: unknown; today?: unknown; current?: unknown }
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'bad_request' }, 400)
  }
  const said = typeof body.text === 'string' ? body.text.trim() : ''
  const mode = typeof body.mode === 'string' && body.mode in MODES ? body.mode as keyof typeof MODES : null
  const today = typeof body.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : null
  if (!said || said.length > MAX_TEXT || !mode || !today) return reply({ error: 'bad_request' }, 400)
  // הפרטים הנוכחיים של לקוח קיים: רק טקסט קצר בכל שדה
  const current = mode === 'new' || typeof body.current !== 'object' || !body.current ? {} :
    Object.fromEntries(Object.entries(body.current).filter(([k, v]) => k in FIELDS && typeof v === 'string' && v.length <= 1000))

  const weekday = new Date(`${today}T12:00:00Z`).toLocaleDateString('he-IL', { weekday: 'long', timeZone: 'UTC' })
  const prompt = [
    `התאריך של היום: ${today} (${weekday}).`,
    MODES[mode],
    mode === 'new' ? '' : `הפרטים הנוכחיים של הלקוח:\n${JSON.stringify(current)}`,
    `מה שהצלם אמר:\n<said>\n${said}\n</said>`,
  ].filter(Boolean).join('\n\n')

  try {
    const response = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // אם Claude מסרב, הבקשה עוברת לבד למודל גיבוי
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      // משימה פשוטה: מעט חשיבה, תשובה מהירה
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }],
    })
    if (response.stop_reason !== 'end_turn') return reply({ error: 'no_result' }, 502)
    const last = response.content.filter((b) => b.type === 'text').at(-1)
    if (!last || last.type !== 'text') return reply({ error: 'no_result' }, 502)
    // לא שומרים את הטקסט ולא את התשובה. רק מחזירים לדפדפן
    return reply({ fields: JSON.parse(last.text) })
  } catch (error) {
    console.error('fill-from-voice failed', error instanceof Error ? error.name : 'unknown')
    return reply({ error: 'ai_failed' }, 502)
  }
})
