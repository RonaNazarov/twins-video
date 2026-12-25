// בדיקת אבטחה: מנסה לגשת ל-Supabase האמיתי עם המפתח הציבורי ובלי התחברות.
// הכול אמור להיחסם. הרצה: npm run check-security
const url = process.env.VITE_SUPABASE_URL ?? ''
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''

let role = ''
try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role } catch { /* מפתח בפורמט החדש */ }
if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url)) stop('כתובת הפרויקט ב-.env.local חסרה או לא תקינה')
if (key.startsWith('sb_secret_') || role === 'service_role') stop('ב-.env.local יש מפתח סודי! צריך את הציבורי')
if (!key.startsWith('sb_publishable_') && role !== 'anon') stop('המפתח הציבורי ב-.env.local חסר או לא תקין')

function stop(message) { console.error(message); process.exit(1) }

const call = async (path, method = 'GET', body) => {
  const res = await fetch(url.replace(/\/$/, '') + path, {
    method,
    headers: { apikey: key, 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  return { status: res.status, body: await res.json().catch(() => null) }
}

let failed = 0
const report = (name, ok, detail) => {
  if (!ok) failed++
  console.log(ok ? '✓' : '✗', name, ok ? '' : detail)
}

const settings = await call('/auth/v1/settings')
report('החיבור עובד', settings.status === 200, settings.status)
report('ההרשמה העצמאית כבויה', settings.body?.disable_signup === true, settings.body?.disable_signup)
report('התחברות במייל פעילה', settings.body?.external?.email === true, settings.body?.external?.email)

const nobody = '?id=eq.00000000-0000-0000-0000-000000000000'
const lead = { customer_name: 'בדיקת אבטחה', phone: '0500000000', event_type: 'other', source: 'phone_whatsapp', outcome: 'not_relevant' }
for (const table of ['jobs', 'meetings']) {
  const attempts = {
    'קריאה': ['GET', ''],
    'הוספה': ['POST', '', table === 'jobs' ? lead : {}],
    'שינוי': ['PATCH', nobody, { status: 'cancelled' }],
    'מחיקה': ['DELETE', nobody],
  }
  for (const [name, [method, query, body]] of Object.entries(attempts)) {
    const res = await call(`/rest/v1/${table}${query}`, method, body)
    // 42501 = אין הרשאה. כל תשובה אחרת, גם שגיאה אחרת, אינה הוכחה לחסימה
    report(`${table}: ${name} בלי התחברות נחסמת`, res.body?.code === '42501', `${res.status} ${res.body?.code ?? ''} ${res.body?.message ?? ''}`)
  }
}

const rpc = await call('/rest/v1/rpc/save_lead', 'POST', { lead, meeting: null })
report('שמירת פנייה בלי התחברות נחסמת', rpc.body?.code === '42501', `${rpc.status} ${rpc.body?.code ?? ''} ${rpc.body?.message ?? ''}`)
const edit = await call('/rest/v1/rpc/update_customer', 'POST', { job_id: '00000000-0000-0000-0000-000000000000', job: { notes: 'x' }, meeting: null })
report('עדכון לקוח בלי התחברות נחסם', edit.body?.code === '42501', `${edit.status} ${edit.body?.code ?? ''} ${edit.body?.message ?? ''}`)

// הטופס בדף הנחיתה: הפונקציה פתוחה לכולם, אבל בודקת בעצמה. שולחים טלפון לא תקין,
// כדי לוודא שהיא פועלת ודוחה, בלי להוסיף פנייה אמיתית ובלי לשלוח מייל לצלם
const contact = await call('/rest/v1/rpc/submit_contact', 'POST', { customer_name: 'בדיקת אבטחה', phone: '123', event_type: 'other' })
report('הטופס בדף הנחיתה דוחה טלפון לא תקין', contact.body?.code === '23514', `${contact.status} ${contact.body?.code ?? ''} ${contact.body?.message ?? ''}`)

const sent = await call('/rest/v1/rpc/mark_ready_message_sent', 'POST', { job_id: '00000000-0000-0000-0000-000000000000' })
report('סימון "ההודעה נשלחה" בלי התחברות נחסם', sent.body?.code === '42501', `${sent.status} ${sent.body?.code ?? ''} ${sent.body?.message ?? ''}`)

// העמוד האישי: קוד מומצא מחזיר תשובה ריקה, בלי לגלות שום דבר
const status = await call('/rest/v1/rpc/job_status', 'POST', { code: crypto.randomUUID() })
report('העמוד האישי עם קוד מומצא לא מחזיר כלום', status.status === 200 && Array.isArray(status.body) && status.body.length === 0, `${status.status} ${JSON.stringify(status.body)}`)

// פונקציית ההקלטה: בלי התחברות היא חייבת להיחסם, כדי שזרים לא ישתמשו במפתח של Claude.
// שולחים רק את המפתח הציבורי, כמו מי שלא מחובר. ב-Supabase שער הכניסה דוחה (401), או שהפונקציה עצמה דוחה (403)
const voice = await fetch(url.replace(/\/$/, '') + '/functions/v1/fill-from-voice', {
  method: 'POST',
  headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' },
  body: JSON.stringify({ text: 'בדיקת אבטחה', mode: 'new', today: '2026-12-25' }),
})
report('פונקציית ההקלטה בלי התחברות נחסמת', voice.status === 401 || voice.status === 403, `${voice.status} ${await voice.text()}`)

console.log(failed ?`${failed} בדיקות נכשלו` : 'כל הבדיקות עברו')
process.exitCode = failed ? 1 : 0
