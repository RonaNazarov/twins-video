-- העמוד האישי של הלקוח (PRD יכולת 8, החלטה 4, כלל אבטחה 5).
-- מריצים פעם אחת ב-SQL Editor, אחרי קובץ 06.

begin;

-- הפונקציה שהעמוד האישי מפעיל. גם מי שלא מחובר יכול להפעיל אותה.
-- היא מקבלת את הקוד האישי, ומחזירה רק שני דברים: המצב ומתי הוא עודכן.
-- אין בה שם, טלפון, מחיר, קישור לדרייב, וגם לא את הקוד עצמו.
-- security definer: רצה בהרשאות של מי שיצר אותה, כדי לקרוא שורה אחת בלי לפתוח את הטבלה.
--
-- תשובה ריקה ("הקישור לא פעיל") בכל אחד מהמקרים, בלי לגלות איזה מהם:
--   הקוד לא קיים / האירוע עוד לא נסגר / האירוע בוטל / עברו יותר מ-30 יום מאז "נמסר"
create function public.job_status(code uuid)
returns table (status text, status_updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select j.status, j.status_updated_at
  from public.jobs j
  where j.personal_code = job_status.code
    and j.status in ('scheduled', 'photographed', 'editing', 'ready', 'delivered')
    and not (j.status = 'delivered' and j.status_updated_at < now() - interval '30 days');
$$;

-- ב-Supabase כל פונקציה חדשה פתוחה לכולם. סוגרים, ופותחים רק את מה שצריך
revoke all on function public.job_status(uuid) from public, anon, authenticated;
grant execute on function public.job_status(uuid) to anon, authenticated;

commit;
