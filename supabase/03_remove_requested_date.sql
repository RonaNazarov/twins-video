-- מסיר מטבלת העבודות את השדה "היום שהלקוח ביקש" (החלטה מ-21.12).
-- מריצים פעם אחת ב-SQL Editor, אחרי קובץ 01. מה שנשמר בשדה הזה נמחק.

begin;

-- הפעולה האוטומטית בדקה גם את השדה הזה, ולכן מחליפים אותה בגרסה בלעדיו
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

alter table public.jobs drop column requested_date;

commit;
