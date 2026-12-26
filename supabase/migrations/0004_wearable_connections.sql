-- Wearable connections (Oura first). Tokens are encrypted by the app (TOKEN_KEY) and the
-- table has no RLS policies, so only the server (service role) can read it.
create table if not exists public.wearable_connections (
  user_id uuid not null references auth.users on delete cascade,
  provider text not null check (provider in ('oura', 'whoop', 'garmin', 'fitbit')),
  access_token text not null,          -- encrypted
  refresh_token text,                  -- encrypted
  expires_at timestamptz,
  status text not null default 'active' check (status in ('active', 'revoked', 'error')),
  last_error text,
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz,
  primary key (user_id, provider)
);
alter table public.wearable_connections enable row level security;

-- Where a score came from; API scores are "verified".
alter table public.submissions add column if not exists source text not null default 'photo'
  check (source in ('photo', 'oura', 'whoop', 'garmin', 'fitbit'));
