# Registration and payments

## Run locally (Node 22.13+ or 24)
1. Set up YOUPI-PG separately, following its docs/INSTALLATION.md. Create a merchant, set your UPI ID,
   and copy the merchant ID, API key and webhook secret. Add the site origin to
   YOUPI_ALLOWED_ORIGINS and YOUPI_ALLOWED_RETURN_ORIGINS.
2. `cd server && cp .env.example .env`, fill it in, then `npm install && npm start`.
3. In the project root: `npm install && npm run dev`.
4. Open /?admin, set each event's fee and team size, and tick Open. All events start closed.

Set the merchant webhook URL to `<this server>/api/webhook`. The gateway blocks private addresses,
so use a public HTTPS test URL.

## Verifying payments
A submitted UTR or UPI alert only marks a payment REVIEW. PAID needs a signed RECONCILED webhook,
or an organiser pressing Verify after finding the UTR and amount in the bank statement.
Cash/counter SUCCESS events are never auto-approved.

## Deploy
- Host this server with a persistent disk, behind HTTPS. Serve /api on the site's domain,
  or build the site with VITE_API_URL set to the server's address.
- SITE_URL must be the site's exact origin.
- Back up daily: `sqlite3 data/ez.db ".backup backup.db"`, and store the copy elsewhere.
- Behind a proxy, all visitors share one rate limit; rate-limit at the proxy and raise the limit here.

## Before real money
YOUPI-PG states it is experimental and not approved for production, and suggests at most 20 payments
a day per receiving account for experiments. For live collection, use an authorised payment provider
and get the college's sign-off on handling participant data.
