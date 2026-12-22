-- פנייה מהטופס בדף הנחיתה (החלטות מ-22.12).
-- מריצים פעם אחת ב-SQL Editor, אחרי קובץ 05.

begin;

-- ===== 1. סוג אירוע חדש: אירוע עסקי =====
alter table public.jobs drop constraint jobs_event_type_check;
alter table public.jobs add constraint jobs_event_type_check check (event_type in
  ('wedding', 'brit', 'bar_bat_mitzvah', 'henna', 'aliyah_latorah', 'business', 'other'));

-- ===== 2. בפנייה מהאתר תאריך האירוע הוא רשות =====
alter table public.jobs drop constraint website_lead_needs_event_date;

-- ===== 3. הפונקציה שהטופס הציבורי מפעיל =====
-- היא יכולה רק להוסיף פנייה חדשה עם המקור "אתר". היא לא מחזירה שום מידע,
-- ולכן אי אפשר להשתמש בה כדי לקרוא, לשנות או למחוק. הטבלאות עצמן נשארות סגורות.
-- security definer: הפונקציה רצה בהרשאות של מי שיצר אותה, ולכן יכולה להוסיף שורה
-- גם כשמי שהפעיל אותה לא מחובר. בגלל זה היא בודקת הכול בעצמה.
create function public.submit_contact(
  customer_name text,
  phone text,
  event_type text,
  event_date date default null,
  message text default null,
  website text default null  -- המלכודת: שדה מוסתר שרק תוכנות זבל ממלאות
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- תוכנת זבל: לא שומרים, ולא מגלים לה שזוהתה
  if coalesce(submit_contact.website, '') <> '' then
    return;
  end if;

  if submit_contact.phone is null or submit_contact.phone !~ '^05[0-9]{8}$' then
    raise exception 'invalid phone' using errcode = '23514';
  end if;
  if length(submit_contact.customer_name) > 100 or length(submit_contact.message) > 1000 then
    raise exception 'text too long' using errcode = '23514';
  end if;

  -- אותה פנייה שנשלחה פעמיים ברצף נשמרת פעם אחת
  if exists (select 1 from public.jobs j where j.source = 'website' and j.phone = submit_contact.phone
             and j.created_at > now() - interval '10 minutes') then
    return;
  end if;

  -- הגנה מהצפה: לכל היותר 20 פניות מהאתר בשעה
  if (select count(*) from public.jobs j where j.source = 'website' and j.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'too many requests' using errcode = '54000';
  end if;

  -- שאר הבדיקות (שם לא ריק, סוג אירוע, תאריך עתידי) נעשות בטבלה עצמה.
  -- "מה סוכם" נשאר ריק, ולכן הפנייה מתחילה ב"פנייה חדשה" וב"לא טופל"
  insert into public.jobs (customer_name, phone, event_type, source, event_date, notes)
  values (btrim(submit_contact.customer_name), submit_contact.phone, submit_contact.event_type, 'website',
          submit_contact.event_date, nullif(btrim(submit_contact.message), ''));
end;
$$;

-- ב-Supabase כל פונקציה חדשה פתוחה לכולם. סוגרים, ופותחים רק את מה שצריך
revoke all on function public.submit_contact(text, text, text, date, text, text) from public, anon, authenticated;
grant execute on function public.submit_contact(text, text, text, date, text, text) to anon, authenticated;

commit;
