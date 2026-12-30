# PaaniLink

Academic project for water tanker bookings in Karachi. Next.js App Router, React, TypeScript, PostgreSQL and responsive CSS. The server-rendered page loads records scoped to the signed-in account. Server Actions handle authentication, permissions and database transactions. The frontend and backend deploy together. No JSON Server or separate API process is needed.

![Customer dashboard](docs/desktop.png)

[Mobile dashboard preview](docs/mobile.png)

## Local setup with Neon

1. Install Node.js 24 with npm. Extract the ZIP and open the folder containing package.json in VS Code.
2. Create a project at [Neon](https://console.neon.tech/). Use an empty database or dedicated demo branch. Under Connect, select the database and copy its pooled PostgreSQL connection string, including SSL parameters.
3. Copy .env.example to .env.local. On Windows PowerShell use `Copy-Item .env.example .env.local`. On macOS or Linux use `cp .env.example .env.local`. Replace the entire DATABASE_URL value with your connection string. Keep DEMO_MODE=true for this private demo. Never commit .env.local.
4. Run these commands in the project directory.

```sh
npm ci
npm run db:demo
npm run dev
```

5. Open [localhost:3000](http://localhost:3000). Select a role shortcut or enter credentials. The demo command creates tables and sample data and expects an empty users table. Run it once. On future launches use `npm run dev`. Changes persist in Neon. To start over, point .env.local to a fresh empty database and run the demo command again.

## Demo logins

All sample accounts use `Paani@2026`. These are public credentials. Use fictional data only.

| Role | Email | Scope |
| --- | --- | --- |
| Customer | customer@paanilink.test | Ayesha's bookings |
| Administrator | admin@paanilink.test | All zones |
| Zone Officer | officer@paanilink.test | Gulshan |
| Hydrant Operator | operator@paanilink.test | Gulshan Hydrant |
| Driver | driver@paanilink.test | Omar Raza, starts with an active trip |
| Driver | driver2@paanilink.test | Ali Abbas, initially free |

For North Nazimabad use officer2 or operator2 before @paanilink.test. For Clifton use officer3 or operator3.

## Walkthrough

Open a row to see its details and available actions. Sign out between roles, or use separate browser profiles and refresh to see other users' changes.

1. As customer, book 1,000 gallons in Gulshan. Save the booking ID. Cancellation is available while Pending or Approved.
2. As administrator, open the pending booking and approve it. Under Staff you can add drivers, operators or officers and change account availability. Add tankers and hydrants in their respective sections.
3. As operator, open the approved booking, choose an available tanker and Ali Abbas, then assign. Reopen the row to record filling and again to record departure. A tanker and driver each handle one active booking at a time.
4. As driver2, start the trip and mark it delivered. To test a failed delivery, use Report failure and enter a reason instead.
5. As customer, confirm delivery or report a dispute. As officer, review Disputes and enter the resolution. Officers and administrators can grant or reject subsidy requests.
6. In administrator Billing, mark a delivered, confirmed or resolved bill paid or unpaid. Customers can view their bills.

## Vercel

Run `npm run build` and `npm start` to check the production build locally. Stop the dev server first. Push the extracted project to a private Git repository without .env.local, node_modules or .next. Import the repository in [Vercel](https://vercel.com/new). Choose the folder containing package.json, Next.js and Node 24. Use the default build settings. Set DATABASE_URL in the project's environment variables. Keep it server-only. Use separate databases for preview and production. Initialize each database locally with the commands above or below before using it. Deploy and check sign-in. Redeploy after changing environment variables.

For a restricted classroom demo, protect access to the deployment and set DEMO_MODE=true. **Turning off shortcuts does not remove seeded accounts.** Never expose the seeded database to public traffic.

For an unseeded deployment use a fresh database, DEMO_MODE=false, and `npm run db:init`. Temporarily set ADMIN_PASSWORD in .env.local to a unique password of at least 12 characters and at most 72 bytes. Run `npm run db:admin -- admin@example.com "Service Admin"` with your own email and name. Remove ADMIN_PASSWORD afterward. Sign in and create hydrants, tankers and staff. Customers can self-register.

## Scope and checks

- Sample rules use Karachi dates, requested time windows and a rate of Rs. 2 per gallon. A granted subsidy halves future charges in that zone. Cancelled or failed trips have zero charges. Resolution records an officer's decision. Billing tracks manual payments. Tracking is status-based without live GPS.
- This is a midterm application. Before real use add login rate limits, account recovery, audit logging, monitoring, a retention policy and paginated history. Review local tariff and dispute policies.
- Run `npm run check` for type checking. For the browser test use a fresh disposable demo database and run the app on localhost:3000. In a second terminal run `npx playwright install chromium` followed by `npm test`. It changes sample records.
- app/page.tsx loads dashboard data. app/ui.tsx provides forms and navigation. app/actions.ts validates changes. lib/db.ts handles connections and sessions. scripts/schema.sql and scripts/setup.mjs initialize PostgreSQL. public/karachi.svg is the original tanker illustration.

