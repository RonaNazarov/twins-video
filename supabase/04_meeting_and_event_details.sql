-- קביעת פגישה וסגירת אירוע מתוך טופס הקליטה (החלטות מ-21.12).
-- מריצים פעם אחת ב-SQL Editor, אחרי קובץ 03.

begin;

-- ===== 1. אירוע שנקבע חייב תאריך, שעה, מקום ומחיר. צלם הוא רשות =====
alter table public.jobs drop constraint scheduled_event_needs_details;
alter table public.jobs add constraint scheduled_event_needs_details
  check (status in ('new', 'not_closed') or (
    event_date is not null
    and event_time is not null
    and coalesce(btrim(event_location), '') <> ''
    and price is not null
  ));

-- ===== 2. "נסגר אירוע" מעביר לבד את המצב ל"האירוע נקבע" =====
-- אותה פעולה אוטומטית כמו קודם, בתוספת הכלל הזה
create or replace function public.jobs_before_save() returns trigger
language plpgsql set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Jerusalem')::date;
begin
  -- תאריך נבדק רק כשהוא חדש או השתנה, כדי שאפשר יהיה לעדכן עבודה אחרי האירוע
  if new.event_date < today and (tg_op = 'INSERT' or new.event_date is distinct from old.event_date) then
    raise exception 'event_date must be in the future' using errcode = '23514';
  end if;
  if new.wait_until < today and (tg_op = 'INSERT' or new.wait_until is distinct from old.wait_until) then
    raise exception 'wait_until must be in the future' using errcode = '23514';
  end if;

  -- פנייה מהאתר ו"מחכה לתשובה" הן "לא טופל". כל תשובה אחרת היא "טופל"
  if tg_op = 'INSERT' or new.outcome is distinct from old.outcome then
    if new.outcome is null or new.outcome = 'waiting' then
      new.handling_status := 'open';
    else
      new.handling_status := 'handled';
    end if;
    if new.outcome = 'not_relevant' then
      new.status := 'not_closed';
    end if;
    if new.outcome = 'event_closed' and new.status = 'new' then
      new.status := 'scheduled';
    end if;
  end if;

  -- חותמות זמן
  if new.handling_status = 'open' then
    new.handled_at := null;
  elsif tg_op = 'INSERT' or old.handling_status = 'open' then
    new.handled_at := now();
  else
    new.handled_at := old.handled_at;
  end if;

  if tg_op = 'INSERT' or new.status is distinct from old.status then
    new.status_updated_at := now();
  else
    new.status_updated_at := old.status_updated_at;
  end if;

  return new;
end;
$$;

-- ===== 3. שמירת לקוח ופגישה יחד =====
-- אם אחת השמירות נכשלת, גם השנייה מתבטלת.
-- הפונקציה פועלת עם ההרשאות של מי שקרא לה, ולכן הנעילה חלה גם כאן.
create function public.save_lead(lead jsonb, meeting jsonb default null) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_job_id uuid;
begin
  if jsonb_typeof(meeting) = 'null' then
    meeting := null;
  end if;
  if (lead ->> 'outcome' = 'meeting_scheduled') <> (meeting is not null) then
    raise exception 'meeting details must match the outcome' using errcode = '23514';
  end if;

  insert into public.jobs (
    source, customer_name, phone, event_type, outcome, wait_until,
    event_date, event_time, event_location, price, photographer, notes
  ) values (
    'phone_whatsapp',
    lead ->> 'customer_name',
    lead ->> 'phone',
    lead ->> 'event_type',
    lead ->> 'outcome',
    (lead ->> 'wait_until')::date,
    (lead ->> 'event_date')::date,
    (lead ->> 'event_time')::time,
    lead ->> 'event_location',
    (lead ->> 'price')::numeric,
    lead ->> 'photographer',
    lead ->> 'notes'
  ) returning id into new_job_id;

  if meeting is not null then
    insert into public.meetings (job_id, type, meeting_date, meeting_time)
    values (
      new_job_id,
      meeting ->> 'type',
      (meeting ->> 'meeting_date')::date,
      (meeting ->> 'meeting_time')::time
    );
  end if;

  return new_job_id;
end;
$$;

revoke all on function public.save_lead(jsonb, jsonb) from public, anon;
grant execute on function public.save_lead(jsonb, jsonb) to authenticated;

commit;
