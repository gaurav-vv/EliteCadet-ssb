# Production runbook — pilot launch (T100 / T109)

What has to happen outside the code before the pilot academy starts. Each step names who does it.
Nothing here needs code changes; the code side is done and verified offline.

## 1. Accounts and keys (owner)

| Service | What | Where the key goes |
|---|---|---|
| Supabase (Mumbai, `ap-south-1`) | One **staging** and one **production** project | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` in the web host; `DATABASE_URL` (session pooler, port 5432) in the worker host |
| Anthropic | API key with a monthly spend limit set in the console | `ANTHROPIC_API_KEY` in the **worker host only**, never the web app |
| Web host (e.g. Vercel) | The Next.js app | Supabase vars above + `NEXT_PUBLIC_SITE_URL` (e.g. `https://app.example.com`) |
| Worker host (e.g. Railway/Render, Mumbai) | `worker/` as a long-running service | `DATABASE_URL`, `ANTHROPIC_API_KEY`, optional `AI_*` settings (see `worker/README.md`) |
| SMTP (e.g. Resend, SES, Postmark) | Account emails: invites, password reset | Supabase → Authentication → SMTP settings |
| LiveKit Cloud (India region) | Video rooms for online sessions | `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` in the web host; in LiveKit → Settings → Webhooks add `<site>/api/livekit/webhook` (attendance) |

Keys go into the hosts' settings or `.env.local` — never into chat, commits or screenshots.

## 2. Database

1. In the SQL Editor, run `supabase/migrations/0001` … `0031` **in order**. `0004` and `0027` each run
   on their own (they add an enum value). `0028` creates the private `materials` Storage bucket and
   its rules; check under Storage that `materials` exists and is **not** public. Projects that already ran `0001–0004` use
   `supabase/catchup/production_catchup_0005_0015.sql` first, then `0016` onward.
2. **Database → Extensions:** enable `pg_cron`, then re-run the last block of `0025` (the `do $$ … cron.schedule …`)
   so the AI Mentor retention purge runs daily at 02:00 IST. Check with `select * from cron.job;`.
3. Create the first Super Admins with `supabase/snippets/grant_super_admin.sql` (two people, so lesson
   reviews have someone other than the author to approve).
4. **Backups:** Supabase Pro plan → enable Point-in-Time Recovery (7 days minimum). Do one restore
   rehearsal into the staging project before the pilot and note the time it took in `status.md`.

## 3. Authentication settings (Supabase → Authentication)

- **URL configuration:** Site URL = `NEXT_PUBLIC_SITE_URL`; add `<site>/auth/callback` and
  `<site>/reset-password` to the redirect allow-list. Nothing else.
- **Rate limits:** keep the defaults or lower; turn on **CAPTCHA** (hCaptcha or Turnstile) for sign-up
  and password reset before the site is public.
- **Email confirmation:** decide on/off (currently off by decision, status.md B2).
- Suspending a user in the app also blocks their sign-in here (needs the service-role key in the web host).

## 4. Monitoring

- **Web app:** the host's logs and uptime check on `/` and `/login`.
- **Worker:** alert if the process restarts repeatedly or logs `job crashed`. Weekly:
  `select status, count(*) from ai_jobs where created_at > now() - interval '7 days' group by 1;`
  — a growing `dead` count means AI feedback is failing.
- **AI cost:** `select date_trunc('day', created_at), sum(cost_micro_usd)/1e6 as usd from ai_usage group by 1 order by 1 desc;`
  plus the Anthropic console spend limit.
- **Database:** Supabase → Reports (CPU, connections) and the security/performance advisors.

## 5. Legal (owner + legal review) — blocks the pilot

- Fill every `[placeholder]` in `app/(public)/privacy/page.tsx` and `app/(public)/terms/page.tsx`
  (legal entity, address, Grievance Officer, providers, retention after closure, jurisdiction).
- Have them reviewed for the DPDP Act 2023 (children's data, s.9).
- Give the pilot academy a **guardian consent form** to collect for every student under 18; their
  Academy Admin records each one on the student's page.

## 6. Smoke test on staging (owner + engineer)

1. Sign up as a student aged 16 → asked for date of birth → paused; as the Academy Admin, record consent → student can start.
2. Student: onboarding, diagnostic, a TAT test (AI feedback arrives), an AI interview, a lesson, an AI Mentor question with "Why?".
3. Mentor: review an assessment with ratings, open a session briefing, answer an escalated question.
   Schedule an online session starting in 10 minutes; mentor and a student join the room from two
   browsers (camera, mic, screen share, chat); the mentor mutes and removes the student; the
   student shows as present in attendance.
   Upload a PDF to a mentor content item, publish it to the batch, open it as the student and confirm
   another academy's student gets "not available".
4. Academy Admin: suspend a student → they can't sign in; reactivate.
5. Run the logged-in e2e suite against staging (T100).
