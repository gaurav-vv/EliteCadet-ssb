-- SSB Academy — T093 (part 1 of 2): academy-owned content.
-- Run on its own in the Supabase SQL Editor, AFTER 0026 and BEFORE 0028
-- (Postgres can't use a new enum value in the transaction that adds it).
alter type public.content_owner add value if not exists 'academy';
