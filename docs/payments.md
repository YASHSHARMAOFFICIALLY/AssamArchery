# Yearly fee with Razorpay

The code is ready and switched off. It switches on when the three secrets below exist. Checked against Razorpay's
documentation on 26 December 2026.

## How it works

1. A person registers for free. The association approves them.
2. The member logs in, presses Pay, and pays in Razorpay's window by UPI, card, net banking or wallet.
3. Our server asks Razorpay whether the money arrived. What the browser says is never used.
4. The ID card opens, with "Valid up to". Every membership ends on 31 December, whatever day it was
   paid: a fee paid on 30 December ends the next day. From 1 November, members can also pay for the next year.

Three things can report a payment: the return from the window, Razorpay's message (webhook), and a check every night.
All three use `settle` in `worker/payments.ts`, which counts an order only once. The night also looks for refunds
whose message never arrived.

A payment counts for the year it was made in, or for the year after the payment before it. After every payment and
refund the years are counted again from all payments that still stand, so nothing else may change `paid_until`.

| Role | Rupees a year |
|---|---|
| Archer | 200 |
| Coach | 400 |
| Team official | 300 |
| Technical official | 400 |
| Escort / Attendant | 100 |
| Fan | 100 |
| Executive member | 1000 |

To change a fee, edit `src/lib/fees.ts` and release.

## 1. The association opens the account

The account must belong to the association, not to a developer. As a society it needs, according to Razorpay:

- Society registration certificate and the society's PAN card
- Bank account number and IFSC code of the society
- PAN card and address proof of the authorised signatory, both of the same person
- Power of attorney for the signatory, and a declaration of beneficial owners

Upload these only in the Razorpay dashboard. Never put them in this repository, which is public.

Razorpay also checks the website before it allows real payments. It asks for these links:
About us `/about`, contact `/contact`, prices `/fees`, terms `/terms`, privacy `/privacy-policy`, refunds `/refund-policy`,
a sample invoice, and a test login, because paying needs a login. The fee, refund, terms and privacy pages still say
"Draft": the association must approve them first.

## 2. Try it with test keys

Test keys work before the documents are checked, and move no money.

1. Razorpay dashboard, Test Mode, Account & Settings, API Keys, Generate Key.
2. Put the keys in `.dev.vars.razorpay`, which Git ignores:

   ```
   RAZORPAY_KEY_ID="rzp_test_..."
   RAZORPAY_KEY_SECRET="..."
   RAZORPAY_WEBHOOK_SECRET="any long random text"
   ```

3. `npm run dev:login -- --env-file .dev.vars --env-file .dev.vars.razorpay`
4. Log in as an approved member of the test database and pay with UPI ID `success@razorpay`.

Razorpay cannot send messages to localhost, so the return from the window does the work here.

This step is required before going live, because the automatic checks use a stand-in for Razorpay's window. Keep the
browser console open: a line about "Content Security Policy" means that `RAZORPAY_SOURCES` in `worker/index.ts` needs
one more address. Also close the window once, pay again, and refund that payment.

Two things rest only on Razorpay's documentation, so try them here too:

- Send `POST /v1/orders` twice with the same `receipt` and `unique_receipt: true`. Both answers must have the same
  order id. Otherwise a member whose first answer was lost cannot pay.
- Pay while the site is stopped, refund it in the dashboard, start the site and press Pay. A new order must open.

## 3. Go live

1. Dashboard, **Live Mode**, Account & Settings, Payment Capture: automatic. Otherwise payments are sent back.
2. API Keys: generate a live key.
3. Developers, Webhooks, Add: `https://<site>/api/payment/webhook`, a long random secret, an alert email address,
   and the events `payment.captured`, `payment.failed`, `order.paid` and `refund.processed`.
4. Release the code, then add the secrets:

   ```bash
   npx wrangler secret put RAZORPAY_KEY_SECRET
   npx wrangler secret put RAZORPAY_WEBHOOK_SECRET
   npx wrangler secret put RAZORPAY_KEY_ID
   ```

   Never use a test key here: test payments would open real ID cards.
5. Pay one real fee, look for it in the dashboard, and check that the webhook shows a 200 answer. Then refund it in
   the dashboard and check that the ID card closes.

From this moment every approved member without a payment loses the ID card until they pay. Tell members first.
To switch the fee off again, delete the secret `RAZORPAY_KEY_ID`. Keep `RAZORPAY_WEBHOOK_SECRET`: payments and
refunds already on their way are then still recorded.

## Everyday work

- Who has not paid: Members, list "Fee due". The download has the column "Fee paid up to".
- Refund: in the Razorpay dashboard, in full. The site takes the year back by itself. A partial refund changes nothing.
- The Health tab lists payments that failed, with the reason of the bank, and money that arrived but fits no
  membership. Look up the payment number in the Razorpay dashboard.

## Not built

- Fees paid in cash or by bank transfer cannot be entered.
- Reminders by email. They need a domain first.
- The ID card is drawn in the member's browser, so someone skilled can print one without paying, or change it. The
  card has nothing an official could check. The list "Fee due" in the office is what counts.
- If the fee or key changes while a member has the payment window open, and they also pay in a second tab, both
  payments count: the second one for the next year. Refund one in the dashboard.
- Someone whose year ended stays in the public lists and can be entered in tournaments.
- Browsers inside apps such as Instagram may not show the window. Open the site in Chrome or Safari.
