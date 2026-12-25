-- SleepScores v1 schema. Run in Supabase SQL editor (or `supabase db push`).

-- Profiles -------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  timezone text not null default 'Australia/Sydney',
  country text,                                   -- ISO-3166 alpha-2, optional
  is_admin boolean not null default false,
  consented_at timestamptz,                       -- privacy + public display consent
  age_confirmed boolean not null default false,   -- 16+
  feature_opt_in boolean not null default false,  -- may appear in brand posts (off by default)
  plan text not null default 'free',              -- monetisation hook, unused in v1
  created_at timestamptz not null default now()
);

-- Crews (private friend leagues) ----------------------------------------
create table public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  slug text unique not null check (slug ~ '^[a-z0-9-]{3,40}$'),
  invite_code text unique not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  owner_id uuid not null references public.profiles on delete cascade,
  is_paid boolean not null default false,         -- monetisation hook (business/gym crews)
  sponsor_id uuid,                                -- monetisation hook
  created_at timestamptz not null default now()
);

create table public.crew_members (
  crew_id uuid references public.crews on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);

-- Submissions -----------------------------------------------------------
create type public.device as enum ('oura', 'whoop', 'garmin', 'apple', 'fitbit');
create type public.submission_status as enum ('draft', 'review', 'approved', 'rejected');

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  device public.device,
  score int check (score between 0 and 100),
  wake_date date,
  duration_minutes int check (duration_minutes between 0 and 1440),
  week_start date,                                -- Monday of the wake-up week (set by the app)
  status public.submission_status not null default 'draft',
  flags text[] not null default '{}',             -- e.g. low_confidence, edited, date_mismatch
  ai_raw jsonb,                                   -- what the AI read (for review)
  ai_confidence real,
  image_path text,                                -- storage path; nulled when image deleted
  image_hash text unique,                         -- sha256 duplicate check
  rough_night boolean not null default false,     -- opt-in "Rough Night" callout
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  reviewed_by uuid references public.profiles
);
-- One counted entry per person per night.
create unique index submissions_one_per_night on public.submissions (user_id, wake_date)
  where status in ('review', 'approved');
create index submissions_board on public.submissions (week_start, device) where status = 'approved';

-- Weekly results snapshot (written after Monday lock) ---------------------
create table public.weekly_results (
  week_start date not null,
  board text not null,                            -- 'device:oura' | 'crew:<uuid>' | 'country:AU:oura'
  user_id uuid not null references public.profiles on delete cascade,
  rank int,
  nights int not null,
  average numeric(5,2) not null,
  badges text[] not null default '{}',
  primary key (week_start, board, user_id)
);

-- Social content queue -----------------------------------------------------
create type public.post_status as enum ('draft', 'approved', 'posted', 'skipped', 'failed');
create table public.social_posts (
  id uuid primary key default gen_random_uuid(),
  kind text not null,                             -- daily | weekly | reminder
  for_date date not null,
  image_url text not null,                        -- our own graphic route
  caption text not null,
  status public.post_status not null default 'draft',
  scheduled_for timestamptz,
  platforms text[] not null default '{instagram,facebook,threads}',
  results jsonb not null default '{}',            -- per-platform post ids / errors
  created_at timestamptz not null default now(),
  unique (kind, for_date)
);

-- Monetisation hook (unused in v1) ---------------------------------------
create table public.sponsors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  link_url text,
  active_from date,
  active_to date
);

-- Row-level security -------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.submissions enable row level security;
alter table public.weekly_results enable row level security;
alter table public.social_posts enable row level security;
alter table public.sponsors enable row level security;

create function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select is_admin from profiles where id = auth.uid()), false) $$;

create function public.in_crew(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from crew_members where crew_id = c and user_id = auth.uid()) $$;

-- Boards are public by username (consented at signup).
create policy "profiles readable" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert with check (id = auth.uid() and is_admin = false);
create policy "own profile update" on public.profiles for update using (id = auth.uid());
-- Stop users granting themselves admin or a paid plan.
create function public.protect_profile_columns() returns trigger language plpgsql as $$
begin
  -- Signed-in non-admins can't change these. SQL editor / service role (no auth.uid()) can.
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.plan := old.plan;
  end if;
  return new;
end $$;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_columns();

create policy "approved scores public" on public.submissions for select
  using (status = 'approved' or user_id = auth.uid() or public.is_admin());
-- Writes go through the server (service role) so checks can't be bypassed;
-- users may delete their own submissions.
create policy "own delete" on public.submissions for delete using (user_id = auth.uid());
create policy "admin update" on public.submissions for update using (public.is_admin());

create policy "crew visible to members" on public.crews for select using (public.in_crew(id) or owner_id = auth.uid() or public.is_admin());
create policy "crew create" on public.crews for insert with check (owner_id = auth.uid());
create policy "crew owner update" on public.crews for update using (owner_id = auth.uid());
create policy "crew owner delete" on public.crews for delete using (owner_id = auth.uid());

create policy "members visible to members" on public.crew_members for select using (public.in_crew(crew_id) or public.is_admin());
create policy "leave crew" on public.crew_members for delete using (user_id = auth.uid());

create policy "results public" on public.weekly_results for select using (true);
create policy "posts admin" on public.social_posts for all using (public.is_admin());
create policy "sponsors public" on public.sponsors for select using (true);

-- Storage: private bucket for screenshots, deleted within 48h by the cleanup job.
insert into storage.buckets (id, name, public) values ('screenshots', 'screenshots', false)
  on conflict (id) do nothing;
