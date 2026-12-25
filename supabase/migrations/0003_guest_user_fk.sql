-- Guests upload before they have a profile, so submissions point at the auth user instead.
-- Deleting an account still deletes its submissions (cascade).
alter table public.submissions drop constraint if exists submissions_user_id_fkey;
alter table public.submissions
  add constraint submissions_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade;
