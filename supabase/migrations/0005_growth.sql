-- Growth + monetisation hooks: referral/source tracking, Pro waitlist, crew branding.
alter table public.profiles add column if not exists referred_by uuid references public.profiles on delete set null;
alter table public.profiles add column if not exists signup_source text;      -- e.g. instagram, tiktok, challenge, crew
alter table public.profiles add column if not exists pro_waitlist_at timestamptz;
alter table public.crews add column if not exists brand_color text check (brand_color ~ '^#[0-9a-fA-F]{6}$');
alter table public.crews add column if not exists logo_url text;
-- Challenge results: who challenged whom, so we can measure the viral loop.
create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references public.profiles on delete cascade,
  challenger_score int not null,
  challenger_device public.device not null,
  responder_user_id uuid references auth.users on delete cascade,
  responder_submission_id uuid references public.submissions on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.challenges enable row level security;
