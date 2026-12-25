-- Guest (try-before-signup) uploads. Run once in the SQL Editor after 0001.
-- 'guest' = confirmed by an unclaimed guest: never shown publicly until they sign up.
alter type public.submission_status add value if not exists 'guest';
alter table public.submissions add column if not exists guest_ip_hash text;
create index if not exists submissions_guest_ip on public.submissions (guest_ip_hash, created_at) where guest_ip_hash is not null;
