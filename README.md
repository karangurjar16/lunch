# Office Lunch

A shared lunch tracker for the office. It has no login and everyone sees everything.

- **Order page (`/`)**: today's date is selected by default. Pick a person from the dropdown and click **Order**. People from other teams, and guests, can type their name under "Not in the list?" and order in one step. Anyone can remove any order, and anyone can add people to or remove people from the dropdown list.
- **History & log (`/history`)**: a month view with a day-wise table (who ordered on each day), a per-person count, a CSV download, and the full change log.
- **Change log**: records every change (an order placed or removed, a person added or removed) with the time it happened.

Removing a person only hides them from the dropdown. Their past orders stay in the history. Adding the same name again brings the person back.

## Stack

- Next.js 15 (App Router, server actions), deployed on Vercel
- Neon Postgres (free tier), using the `@neondatabase/serverless` driver
- The tables are created automatically on the first request: `people`, `lunch_orders`, `change_log`
- India time (Asia/Kolkata) is built in for "today" and all log times
- Default people in the dropdown: Karan, Heet, Jenil, Dhariya (`DEFAULT_PEOPLE` in `lib/db.ts`). They are added once. If someone removes one, it stays removed until it is added back.

## Run locally

```powershell
cd C:\Users\KARANGURJAR\projects\lunch-tracker
npm install
npm run dev        # http://localhost:3000
```

`.env.local` holds only `DATABASE_URL` (Neon). If you remove `DATABASE_URL`, local runs use a built-in file database in `.data/` instead. That is handy for testing without touching real data.

`node scripts/check-db.mjs` checks that the Neon connection works (read-only).

## Deploy to Vercel

1. Push this folder to a **private** GitHub repo. `.env.local` is git-ignored, so the database password is not pushed.
2. In Vercel, click **Add New > Project**, import the repo, and keep the Next.js defaults.
3. Under **Environment Variables**, add one variable: `DATABASE_URL` = your Neon connection string.
4. Click Deploy, then share the URL with the team.

## Note

There is no login, so anyone who has the URL can change orders. The change log is what keeps it transparent. Share the link only inside the office.
