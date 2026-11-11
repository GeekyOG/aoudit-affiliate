# aoudit Partners — affiliate programme app

A separate app for the Affiliate Partnership Programme
(`aoudit-web/Store_Management_System_Affiliate_Partnership_Programme.pdf`).
It uses the same backend (`aoudit-be`) as the admin app and storefront.

- **Affiliates** (`/`): apply, wait for approval, then copy their referral link
  and follow referrals, commissions, milestone progress and payouts.
- **Programme admin** (`/admin`): review applications, see each affiliate's
  performance, hold or release commissions, record payouts and see the
  subscription payments everything is calculated from.

## Run

```sh
cp .env.example .env.local   # point VITE_API_BASE_URL at the backend
npm install
npm run dev                  # http://localhost:5175
```

Create a platform admin (from `aoudit-be`):

```sh
node scripts/createPlatformAdmin.js admin@yourdomain.com '<password>' "Your Name"
```

## How the programme is applied

All rules live in `aoudit-be/src/config/affiliateProgramme.js` and
`aoudit-be/src/services/affiliateCommissions.js`.

| Customer activity | Reward |
|---|---|
| Registers through the link, no payment | Nothing |
| Monthly payment in the business's first 12 months | 25% of the amount paid |
| Monthly payment after those 12 months | Nothing |
| First annual subscription, paid in full | 20%, credited immediately |
| Every ₦300,000 of the payments above (monthly in the first 12 months, and first annual) | ₦50,000 bonus (cumulative, unlimited) |
| Annual renewal, or annual paid in instalments | Nothing |
| Refund or reversal | Commission reversed; if already paid out, a clawback is netted from the next payout; a milestone that's no longer reached is undone |

- The 12 months start at the business's first subscription payment and
  don't restart if it cancels and comes back.
- A referral counts only if the affiliate was **approved** when the business
  signed up, and the business owner's email isn't the affiliate's own.
- While an affiliate is **suspended**, new rewards are recorded as *withheld*
  until an admin releases them.
- Payouts are bank transfers made outside the system. The admin records the
  transfer, and every commission owed at that moment is marked paid.

## Backend setup (`aoudit-be/.env`)

| Variable | Purpose |
|---|---|
| `PLATFORM_PAYSTACK_SECRET_KEY` | Paystack account that collects subscription payments (falls back to `PAYSTACK_SECRET_KEY`) |
| `PAYSTACK_PLAN_<PLAN>_<INTERVAL>` | Optional Paystack plan codes (e.g. `PAYSTACK_PLAN_GROWTH_MONTHLY`) so subscriptions renew automatically. Without them, owners pay again from Billing each period |
| `AFFILIATE_SIGNUP_URL` | Signup page referral links point at, e.g. `https://app.aoudit.com/register` |
| `ADMIN_APP_URL` | Fallback return URL after a Paystack checkout |
| `AFFILIATE_MIN_PAYOUT` | Smallest balance that can be paid out (default 0) |

Set the platform Paystack account's webhook URL to
`https://<api-host>/api/platform/billing/webhook`. It handles `charge.success`
(first payments and renewals), `refund.processed`, `subscription.create` and
`subscription.disable` / `subscription.not_renew`.

Plan prices are in `aoudit-be/src/config/billingPlans.js`, copied from
`aoudit-web/lib/site.ts`, which marks them "suggested". Change both together.
