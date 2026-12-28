# Full Moon
Vercel runs the pages and the API, Supabase holds the data and the five-minute timer, Gmail sends the emails (GMAIL_USER, GMAIL_APP_PASSWORD). Without those two, it falls back to Resend.
Vercel environment variables: POSTGRES_URL (set by Supabase's Vercel integration), MOON_SECRET (32+ random characters),
RESEND_API_KEY, SITE (https://your-address), FROM (Full Moon <moon@your-address>).
Keep a safe copy of MOON_SECRET: without it every note is unreadable, and changing it does the same.
Test: `npm install`, `npm test` in one window, `node test/flow.mjs` in another.
Moon imagery: NASA LRO color and elevation maps. Typeface: Jost (SIL Open Font License).
