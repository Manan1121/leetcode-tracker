# LeetCode Tracker

An interview-prep tracker. It imports your LeetCode solves, schedules each problem for review before you are likely to forget it, and tells you what to do today.

## What it does

- Today: a plan that fits your minutes per day. Full re-solves and new problems, budgeted for coding time.
- Spaced repetition with FSRS. Every solve and review is stored, and a problem's memory is recalculated from that history, so changing a rating or undoing one is exact.
- An optional interview date. More new patterns early, mostly reviews later, nothing new in the last week.
- A guide to each of 18 interview patterns, with a code template, and a quick drill for recognizing them.
- Your own study lists, pasted as links, numbers or titles. Select “Use only this list for my daily plan” to enable company-only mode. Today shows the active list and limits new questions, reviews, completed work and unrated solves to it, including when adding time. Empty or fully solved lists never fall back to unrelated questions. Turn the selection off to return to general practice.
- Library, progress and mock interviews.
- Import from a public LeetCode profile.
- A browser extension that logs each solve with code, failed attempts and time.
- Optional daily reminder and weekly summary by email.
- Export of your problems, reviews, lists and mocks as JSON. Account deletion in Settings.

## Local setup

You need Node.js 24 or later and Docker (or any PostgreSQL database).

```bash
npm install
docker compose up -d
cp .env.example .env        # then set NEXTAUTH_SECRET
npx prisma migrate deploy
npm run dev
```

Open http://localhost:3000.

## Upgrading an existing install

1. Back up the database first.
2. If it was created with `prisma db push` rather than migrations, run `npx prisma db push` instead of `npx prisma migrate deploy`.
3. Old reviews are converted to the new scheduler automatically the first time each user opens the app.

Google accounts are no longer linked to password accounts by matching email, because registration does not verify addresses.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `NEXTAUTH_URL` | Yes | Public address of the app, used for sign-in |
| `NEXTAUTH_SECRET` | Yes | Signs session tokens |
| `NEXT_PUBLIC_APP_URL` | Recommended | Address used in email links. Read at build time. Falls back to `NEXTAUTH_URL` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | Google sign-in. The button appears only when both are set |
| `RESEND_API_KEY` | For email | [Resend](https://resend.com) API key |
| `EMAIL_FROM` | For email | Sender on a domain verified in Resend. The default `onboarding@resend.dev` only delivers to your own Resend account address |
| `CRON_SECRET` | In production | Protects the reminder endpoint. Without it, production refuses every call |
| `REMINDER_SCHEDULE` | No | `hourly` if the cron runs every hour. Default `daily` |

For Google sign-in, add `<your app address>/api/auth/callback/google` as an authorised redirect URI.

## How scheduling works

- After each solve or review you rate it Again, Hard, Good or Easy. FSRS turns the history into an estimate of how likely you are to remember the problem on any day, and the date of the next review.
- Target recall (85%, 90% or 95%) sets how early that review comes. Higher means more reviews.
- Every review is a full coding attempt. Historical recall entries remain in history but do not affect scheduling, completed reviews, or study streaks. Grades describe needing the solution, needing hints, solving independently, or solving fluently.
- The share of new problems depends on the interview date: about 60% of your time more than 21 days out, 30% from 8 to 21 days, none in the last 7 days, where spare time goes to the weakest memories. Without a date the plan stays a steady mix.
- A pattern counts as solid with at least 3 problems you are predicted to recall (80% or better, with a week or more of stability).

All days are calendar days in the time zone set in Settings.

## LeetCode sync

- Add your username in Settings. Only the public profile is read; no password or cookie is ever asked for or stored.
- LeetCode lists only your latest 20 accepted submissions. If you solve more than that between syncs, log the older ones by hand.
- A synced solve counts as "Good" until you rate it.
- Sync runs from Settings, when you open Today if the last one is more than 10 minutes old, and during the reminder job.
- It uses LeetCode's unofficial GraphQL endpoint, which can change or be unavailable. Everything else keeps working when it is.

## Browser extension

The `extension` folder works in **Zen Browser, Firefox, Chrome, Edge and Brave** from a single Manifest V3 configuration, with no build step.

**Zen Browser / Firefox (quick load):**
1. Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and choose `extension/manifest.json`.
2. In the tracker, open Settings → **Browser extension** and create a connection code.
3. Click the extension icon (or open its Preferences), paste the code, and allow access to your tracker's address.
4. Reload any LeetCode tabs that were already open.
*(Temporary add-ons unload when Zen/Firefox quits. For a permanent install across restarts, run `npm run pack:extension` to create `leetcode-tracker-extension.zip` with `manifest.json` at the root, sign it for free as "On your own / self-distributed" on [addons.mozilla.org](https://addons.mozilla.org/developers/), and install the signed `.xpi` via `about:addons`.)*

**Chrome / Edge / Brave:**
1. Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select the `extension` folder.
2. In the tracker, open Settings → **Browser extension** and create a connection code.
3. Paste the code on the page the extension opened, and allow access to your tracker's address.
4. Reload any LeetCode tabs that were already open.

When LeetCode accepts a submission, a card appears on the page with your time and failed attempts, and you rate it there.

- It reads only the submit and result requests LeetCode's page makes. It sends nothing to LeetCode, and never sees your password.
- Time counts only while the problem's tab is visible and you've been active in the last 10 minutes. Compile errors don't count as failed attempts.
- If the tracker can't be reached, solves wait in the browser and are sent later.
- It works alongside username sync: the same submission is never counted twice. Keep sync on for solves made on other devices.
- Your saved solution is updated with the newest accepted code unless you edited it by hand. Each solve keeps its own code under History.
- A connection code works only for sending and rating solves and reading today's plan. The tracker stores a hash of it, and you can disconnect a browser in Settings.
- After updating the project, choose Reload on the extension in `chrome://extensions`.

## Password reset

Reset links are sent by email, so they need `RESEND_API_KEY`. Without it, the page says that resets are unavailable. Changing or resetting a password signs out every other session.

## Email reminders

`/api/cron/send-reminders` syncs each connected profile, then sends:

- the daily reminder, at most once per local day, only when the plan has something in it;
- the weekly summary, on Mondays in the user's time zone.

Each has its own switch in Settings. Every attempt is recorded in the `EmailLog` table.

`vercel.json` runs the job once a day at 09:00 UTC, which every Vercel plan allows. In that mode the hour chosen in Settings is ignored, so nobody is skipped. To respect it, run the job every hour and set `REMINDER_SCHEDULE=hourly`: either change the schedule in `vercel.json` to `0 * * * *` (needs a plan that allows hourly crons, such as Vercel Pro) or call the endpoint from another scheduler:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://your-app.example.com/api/cron/send-reminders
```

Users are processed one after another within a 60 second limit, which suits a small number of accounts.

## Tests and checks

```bash
npm test
npm run typecheck
npm run lint
```

## Problem catalogue

The built-in list of problems, their patterns and the Blind 75 flag is `src/data/catalog.json`. To change it, edit `scripts/patterns.json` or `scripts/blind75.txt`, then run `node scripts/build-catalog.mjs`. It fetches titles and difficulty from LeetCode.

## Deploying

On Vercel:

1. Import the repository.
2. Create a PostgreSQL database and set the environment variables above.
3. Apply the schema to it: `DATABASE_URL="<production url>" npx prisma migrate deploy`. The build does not do this. When upgrading, read the upgrade notes first.
4. Deploy.

Elsewhere: `npm run build`, then `npm start`, and schedule the reminder call yourself.
