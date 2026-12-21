-- יום 1: שתי הטבלאות, בדיקות התקינות והנעילה.
-- מריצים פעם אחת ב-Supabase: SQL Editor > New query > הדבקה > Run.
-- הכול בתוך begin/commit: אם שורה אחת נכשלת, שום דבר לא נוצר.

begin;

-- ===== 1. טבלת עבודות: שורה לכל פנייה =====
create table public.jobs (
  id                    uuid primary key default gen_random_uuid(),
  created_at            timestamptz not null default now(),

  customer_name         text not null check (btrim(customer_name) <> ''),
  phone                 text not null check (phone ~ '^05[0-9]{8}$'),
  no_whatsapp           boolean not null default false,
  event_type            text not null check (event_type in
                          ('wedding', 'brit', 'bar_bat_mitzvah', 'henna', 'aliyah_latorah', 'other')),
  source                text not null check (source in ('website', 'phone_whatsapp')),

  -- מה סוכם, ומעקב אחרי מי שלא ענה
  outcome               text check (outcome in
                          ('meeting_scheduled', 'event_closed', 'waiting', 'not_relevant')),
  wait_until            date,
  requested_date        date,
  handling_status       text not null default 'open' check (handling_status in ('open', 'handled')),
  handled_at            timestamptz,

  -- פרטי האירוע
  event_date            date,
  event_time            time,
  event_location        text,
  photographer          text,
  price                 numeric(10, 2) check (price >= 0),

  -- מצב העבודה והמסירה
  status                text not null default 'new' check (status in
                          ('new', 'scheduled', 'photographed', 'editing', 'ready', 'delivered', 'not_closed')),
  status_updated_at     timestamptz not null default now(),
  expected_delivery     date,
  drive_link            text,
  ready_message_sent_at timestamptz,
  personal_code         uuid not null unique default gen_random_uuid(),
  notes                 text,

  -- כללים שמערבים כמה שדות
  constraint phone_lead_needs_outcome
    check (source <> 'phone_whatsapp' or outcome is not null),
  constraint waiting_needs_date
    check (outcome is distinct from 'waiting' or wait_until is not null),
  constraint website_lead_needs_event_date
    check (source <> 'website' or event_date is not null),
  constraint scheduled_event_needs_details
    check (status in ('new', 'not_closed') or (
      event_date is not null
      and event_time is not null
      and coalesce(btrim(event_location), '') <> ''
      and coalesce(btrim(photographer), '') <> ''
    )),
  constraint ready_message_needs_drive_link
    check (ready_message_sent_at is null or coalesce(btrim(drive_link), '') <> '')
);

-- ===== 2. טבלת פגישות: כל פגישה מקושרת לעבודה =====
create table public.meetings (
  id            uuid primary key default gen_random_uuid(),
  created_at    timestamptz not null default now(),
  job_id        uuid not null references public.jobs (id),
  type          text not null check (type in ('intro', 'book_shoot')),
  meeting_date  date not null,
  meeting_time  time not null,
  status        text not null default 'scheduled' check (status in ('scheduled', 'held', 'cancelled'))
);

create index meetings_job_id_idx on public.meetings (job_id);

-- ===== 3. פעולות שהמערכת עושה לבד לפני כל שמירה =====
create function public.jobs_before_save() returns trigger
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
  if new.requested_date < today and (tg_op = 'INSERT' or new.requested_date is distinct from old.requested_date) then
    raise exception 'requested_date must be in the future' using errcode = '23514';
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

create trigger jobs_before_save before insert or update on public.jobs
  for each row execute function public.jobs_before_save();

create function public.meetings_before_save() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (tg_op = 'INSERT'
      or new.meeting_date is distinct from old.meeting_date
      or new.meeting_time is distinct from old.meeting_time)
     and (new.meeting_date + new.meeting_time) <= (now() at time zone 'Asia/Jerusalem') then
    raise exception 'meeting must be in the future' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger meetings_before_save before insert or update on public.meetings
  for each row execute function public.meetings_before_save();

-- ===== 4. הנעילה =====
-- RLS: כל שורה נבדקת בכל בקשה. בלי כלל שמתיר, הגישה חסומה.
alter table public.jobs enable row level security;
alter table public.meetings enable row level security;

-- מי שלא מחובר (anon) לא מקבל שום הרשאה. מי שמחובר יכול לקרוא, להוסיף ולעדכן.
-- אין הרשאת מחיקה, כי אין במערכת פעולה כזו.
revoke all on public.jobs, public.meetings from public, anon, authenticated;
grant select, insert, update on public.jobs, public.meetings to authenticated;

-- "מחובר" לא מספיק: נדרש גם הסימון studio, שרק מנהל הפרויקט יכול לתת (קובץ 02).
create policy "studio only" on public.jobs for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'studio')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'studio');

create policy "studio only" on public.meetings for all to authenticated
  using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'studio')
  with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'studio');

commit;
