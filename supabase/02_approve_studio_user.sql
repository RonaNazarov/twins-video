-- מסמן את המשתמש של הסטודיו כמאושר. מריצים אחרי שיוצרים אותו ב-Authentication > Users.
-- מחליפים את הכתובת רק בחלון של Supabase, ולא בקובץ הזה.
-- בתוצאה צריכה להופיע שורה אחת. אם אין שורות, כתובת המייל לא נכונה.

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "studio"}'::jsonb
where email = 'STUDIO_EMAIL_HERE'
returning email, raw_app_meta_data ->> 'role' as role;
