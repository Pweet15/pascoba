# PasCoba — Virtual Try-On for Small Fashion Sellers

HackTheFashion Global'26 entry (Track: E-Commerce Integration).

Indonesia's small fashion sellers sell through WhatsApp catalogs, where shoppers
guess how a garment will look and returns eat the margin. PasCoba gives those
sellers a virtual fitting room: a shopper uploads one consented photo, picks a
garment from the catalog, sees themselves wearing it via the **Clothsy AI
try-on API**, gets a size recommendation, saves the look, and orders on
WhatsApp in one tap.

## How it works

- `index.html` — mobile-first single-page app: catalog, size recommender
  (height/weight/fit), photo upload with explicit adult consent, lookbook
  (localStorage), WhatsApp ordering.
- `api/tryon.js` — Vercel serverless function holding the Clothsy integration
  server-side: uploads the shopper photo (`POST /api/v1/images`), creates the
  try-on (`POST /api/v1/tryons`, `consent: true`, idempotency key), polls for
  the result, and returns `resultUrl`. The API key is read from the
  `CLOTHSY_API_KEY` environment variable and never reaches the browser or repo.
- `garments/` — original sample-catalog illustrations (demo data).

## Run it

```bash
vercel deploy        # or any static host + serverless /api
vercel env add CLOTHSY_API_KEY   # paste the hackathon key when issued
```

Without `CLOTHSY_API_KEY` the app runs in a clearly labeled preview mode and
does not fake AI results.

## Responsible use

Only adult shoppers, only with explicit consent, results labeled
"AI-GENERATED TRY-ON". No minors, no deceptive content.
