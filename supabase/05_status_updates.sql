-- עדכון מה סוכם ומצב העבודה ללקוח קיים, ומצב חדש "האירוע בוטל" (החלטות מ-21.12).
-- מריצים פעם אחת ב-SQL Editor, אחרי קובץ 04.

begin;

-- ===== 1. מצב חדש: האירוע בוטל =====
alter table public.jobs drop constraint jobs_status_check;
alter table public.jobs add constraint jobs_status_check check (status in
  ('new', 'scheduled', 'photographed', 'editing', 'ready', 'delivered', 'not_closed', 'cancelled'));

-- ===== 2. הפעולה האוטומטית, עם שני שלבים =====
-- שלב 1, לפני שנסגר אירוע: מעדכנים "מה סוכם", והמצב נקבע ממנו.
-- שלב 2, אחרי שנסגר: מעדכנים רק את מצב העבודה, צעד אחד קדימה או אחורה.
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

  if tg_op = 'INSERT' or new.outcome is distinct from old.outcome then
    -- אחרי שנסגר אירוע כבר לא משנים את "מה סוכם"
    if tg_op = 'UPDATE' and old.status not in ('new', 'not_closed') then
      raise exception 'outcome cannot change after the event was closed' using errcode = '23514';
    end if;
    -- פנייה מהאתר ו"מחכה לתשובה" הן "לא טופל". כל תשובה אחרת היא "טופל"
    if new.outcome is null or new.outcome = 'waiting' then
      new.handling_status := 'open';
    else
      new.handling_status := 'handled';
    end if;
    -- המצב נקבע לפי מה שסוכם
    new.status := case new.outcome
      when 'event_closed' then 'scheduled'
      when 'not_relevant' then 'not_closed'
      else 'new'
    end;
  elsif new.status is distinct from old.status and not (old.status, new.status) in (
    ('scheduled', 'photographed'), ('photographed', 'scheduled'),
    ('photographed', 'editing'), ('editing', 'photographed'),
    ('editing', 'ready'), ('ready', 'editing'),
    ('ready', 'delivered'), ('delivered', 'ready'),
    ('scheduled', 'cancelled'), ('cancelled', 'scheduled')
  ) then
    raise exception 'status cannot change from % to %', old.status, new.status using errcode = '23514';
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

-- ===== 3. עדכון לקוח ופגישה יחד =====
-- job: רק השדות שהשתנו. meeting: עם id מעדכן פגישה קיימת, בלי id יוצר פגישה חדשה.
-- אם משהו נכשל, שום דבר לא נשמר. הנעילה חלה גם כאן.
create function public.update_customer(job_id uuid, job jsonb, meeting jsonb default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  job_columns text[] := array['customer_name', 'phone', 'event_type', 'outcome', 'wait_until', 'event_date',
    'event_time', 'event_location', 'price', 'photographer', 'notes', 'status'];
  meeting_columns text[] := array['type', 'meeting_date', 'meeting_time'];
  columns text[];
  found_rows int;
begin
  if jsonb_typeof(meeting) = 'null' then
    meeting := null;
  end if;

  -- רק שדות שמותר לערוך. קוד אישי ותאריכי מערכת לא משתנים מכאן
  select array_agg(key) into columns from jsonb_object_keys(coalesce(job, '{}')) as key;
  if not coalesce(columns, '{}') <@ job_columns then
    raise exception 'field cannot be edited' using errcode = '42501';
  end if;
  if columns is not null then
    execute format(
      'update public.jobs set (%1$s) = (select %1$s from jsonb_populate_record(null::public.jobs, $1)) where id = $2',
      (select string_agg(format('%I', c), ', ') from unnest(columns) as c)
    ) using job, job_id;
    get diagnostics found_rows = row_count;
    if found_rows = 0 then
      raise exception 'customer not found' using errcode = 'P0002';
    end if;
  end if;

  if job ->> 'outcome' = 'meeting_scheduled' and (meeting is null or meeting ? 'id') then
    raise exception 'a new meeting is required' using errcode = '23514';
  end if;

  if meeting ? 'id' then
    select array_agg(key) into columns from jsonb_object_keys(meeting - 'id') as key;
    if not coalesce(columns, '{}') <@ meeting_columns then
      raise exception 'field cannot be edited' using errcode = '42501';
    end if;
    if columns is not null then
      execute format(
        'update public.meetings set (%1$s) = (select %1$s from jsonb_populate_record(null::public.meetings, $1)) where id = $2 and job_id = $3',
        (select string_agg(format('%I', c), ', ') from unnest(columns) as c)
      ) using meeting, (meeting ->> 'id')::uuid, job_id;
      get diagnostics found_rows = row_count;
      if found_rows = 0 then
        raise exception 'meeting not found' using errcode = 'P0002';
      end if;
    end if;
  elsif meeting is not null then
    if not exists (select 1 from public.jobs where id = job_id) then
      raise exception 'customer not found' using errcode = 'P0002';
    end if;
    insert into public.meetings (job_id, type, meeting_date, meeting_time)
    values (job_id, meeting ->> 'type', (meeting ->> 'meeting_date')::date, (meeting ->> 'meeting_time')::time);
  end if;
end;
$$;

revoke all on function public.update_customer(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.update_customer(uuid, jsonb, jsonb) to authenticated;

commit;
