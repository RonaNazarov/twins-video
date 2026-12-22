-- הודעת "מוכן" עם הקישור לדרייב (PRD יכולת 9).
-- מריצים פעם אחת ב-SQL Editor, אחרי קובץ 07.

begin;

-- ===== 1. הקישור לדרייב הוא קישור אמיתי =====
alter table public.jobs add constraint drive_link_is_link
  check (drive_link is null or (drive_link ~ '^https://\S+$' and length(drive_link) <= 500));

-- ===== 2. אם העבודה חוזרת אחורה מ"מוכן" (תיקון טעות), הסימון "ההודעה נשלחה" מתבטל =====
-- כשהיא תהיה מוכנה שוב, הלקוח יחזור לרשימה "לשלוח הודעה"
create function public.jobs_ready_message() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status not in ('ready', 'delivered') then
    new.ready_message_sent_at := null;
  end if;
  return new;
end;
$$;

create trigger jobs_ready_message before update on public.jobs
  for each row execute function public.jobs_ready_message();

-- ===== 3. סימון "ההודעה נשלחה" =====
-- המערכת לא רואה מה קורה בוואטסאפ, ולכן הצלם מסמן בעצמו אחרי ששלח.
-- עובד רק כשהעבודה "מוכנה" ויש קישור לדרייב. הנעילה של הטבלה חלה גם כאן.
create function public.mark_ready_message_sent(job_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  found_rows int;
begin
  update public.jobs set ready_message_sent_at = now()
  where id = mark_ready_message_sent.job_id and status = 'ready' and coalesce(btrim(drive_link), '') <> '';
  get diagnostics found_rows = row_count;
  if found_rows = 0 then
    raise exception 'job is not ready or has no drive link' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.mark_ready_message_sent(uuid) from public, anon;
grant execute on function public.mark_ready_message_sent(uuid) to authenticated;

-- ===== 4. עריכת לקוח: מותר לשמור גם את הקישור לדרייב =====
-- זו אותה פונקציה מקובץ 05. השינוי היחיד: 'drive_link' נוסף לרשימת השדות שמותר לערוך
create or replace function public.update_customer(job_id uuid, job jsonb, meeting jsonb default null) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  job_columns text[] := array['customer_name', 'phone', 'event_type', 'outcome', 'wait_until', 'event_date',
    'event_time', 'event_location', 'price', 'photographer', 'notes', 'status', 'drive_link'];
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


commit;
