# SleepScores: who slept best?

A free daily sleep-score competition. Upload last night's Oura, WHOOP, Garmin, Apple Watch or Fitbit
screenshot; an AI reads it, you confirm, and you're ranked per device, in your crews, and in the weekly
championship. No prizes. You play for status, streaks and bragging rights.

## How it works

| Piece | Where |
|---|---|
| Competition rules: weekly average over 5+ nights, tie-breaks, streaks, badges, bounce-backs | `src/lib/scoring.ts` (tested) |
| Dates: wake-up date in the user's timezone, 48h late window, lock **Monday 12:00 Sydney** | `src/lib/time.ts` (tested) |
| AI screenshot reading (Claude vision, structured output) | `src/lib/extract.ts` |
| Approve or send to review (confidence, edits, date mismatch) | `src/lib/judge.ts` (tested) |
| Upload → confirm API (guests get one free try, private until they sign up) | `src/app/api/submissions/`, `src/lib/guest.ts` |
| Boards: today `/`, weekly `/week`, crews `/crews`, invite `/join/[code]` | `src/app/` |
| Share card (9:16) and brand graphics | `src/app/api/card/`, `src/app/api/graphics/` |
| Daily job: delete images, lock and snapshot the week, draft social posts | `src/app/api/cron/daily` + `vercel.json` |
| Admin review queue and social post approvals | `/admin` |
| Database, security rules, storage bucket | `supabase/migrations/0001_init.sql` |

The week lock is worked out from the clock rather than by a scheduled job, so it's exact even
though Vercel's free plan only runs the daily job about once a day.

## Setup

1. **Supabase** (Sydney region): run every file in `supabase/migrations/` in order in the SQL Editor.
   Enable the Email provider and **Allow anonymous sign-ins** (guest first upload). Set Site URL plus a
   Redirect URL of `<site>/auth/callback`. Before inviting testers, set up custom SMTP (e.g. Resend):
   Supabase's built-in email only sends to your own team's addresses.
2. `cp .env.example .env.local` and fill it in (Supabase URL, publishable/anon key, secret/service_role
   key, Anthropic API key, a random `CRON_SECRET`).
3. `npm install && npm run dev` → http://localhost:3000
4. Make yourself admin: sign up, then in the SQL Editor run
   `update profiles set is_admin = true where username = 'yourname';`
5. Deploy: import the repo in Vercel, add the same env vars, and set `NEXT_PUBLIC_SITE_URL`.

`REVIEW_ALL=true` (the default) holds every upload for review. Set it to `false` once the AI has
been checked against real screenshots; after that, only flagged uploads wait for review.

## Scripts

`npm run dev` · `npm test` · `npm run lint` · `npm run build`

## Not in v1

Prizes, payments, ads, auto-posting to social (the queue and graphics are ready; the platform
connections come next), native apps, Oura/WHOOP auto-sync.
