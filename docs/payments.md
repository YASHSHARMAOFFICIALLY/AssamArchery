# Yearly fee with Razorpay

The code is ready and switched off. It switches on when the three secrets below exist, unless `YEARLY_FEE` is `off`. Checked against Razorpay's
documentation on 26 December 2026.

## How it works

1. A person fills in the registration form, and is then in their account with the button to pay. Whoever leaves can
   log in later and pay. They pay in Razorpay's window by UPI, card, net banking or wallet.
2. The office finds paid people under "Ready to check", and the others under "New, fee not paid". Approve appears only
   once the fee is paid. Someone who was approved before and sent back is approved again first, and pays after that.
3. Our server asks Razorpay whether the money arrived. What the browser says is never used.
4. The office decides:
   - **Approve**: the person gets a member ID, and the ID card opens, with "Valid up to".
   - **Send back for correction**: the fee stays valid. The person corrects the form and sends it again.
   - **Reject and return the fee**: final, and only for admins. The full fee goes back through Razorpay by itself,
     and the person gets an email. Deleting someone who was never approved returns the fee too.
5. If a refund fails, for example because the Razorpay account has too little balance, it is tried again every night,
   and the Health tab shows the reason. Razorpay cannot return a payment that is older than 6 months: send the money by
   bank transfer, and press "Returned by bank transfer" there.

Every membership ends on 31 December, whatever day it was paid. From 1 November, members can also pay for the next year.

Three things can report a payment: the return from the window, Razorpay's message (webhook), and a check every night.
All three use `settle` in `worker/payments.ts`, which counts an order only once. The night also looks for refunds
whose message never arrived.

A payment counts for the year it was made in, or for the year after the payment before it. If the first
approval is in a later year than the payment, it counts for the year of the approval. After every payment, refund and
approval the years are counted again from all payments that still stand, so nothing else may change `paid_until`.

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
4. Register a new person, pay with UPI ID `success@razorpay`, and approve them as an admin. Do the same with a second
   person and press "Reject and return the fee". The refund must appear in the Razorpay dashboard.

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
5. Register, pay one real fee, look for it in the dashboard, and check that the webhook shows a 200 answer. Then reject
   that person and check that the money goes back.

From this moment every approved member without a payment loses the ID card until they pay, and people who wait for
approval have to log in and pay first. Tell them before.
To switch the fee off again, run `npx wrangler secret put YEARLY_FEE` and type `off`. Delete that secret to switch it
on again. Keep the three Razorpay secrets: without them, refunds and payments already on their way stop.

## Everyday work

- Who has not paid: Members, list "Fee due". The download has the column "Fee paid up to".
- Who paid and waits: Members, list "Ready to check".
- Refund of an approved member: in the Razorpay dashboard, in full. The site takes the year back by itself. A partial refund changes nothing.
- The Health tab lists payments that failed, with the reason of the bank, and money that arrived but fits no
  membership. Look up the payment number in the Razorpay dashboard.

## Not built

- Fees paid in cash or by bank transfer cannot be entered.
- Reminders by email.
- The website does not hear when a bank refuses a refund that Razorpay had accepted. Look in the dashboard if someone asks.
- The ID card is drawn in the member's browser, so someone skilled can print one without paying, or change it. The
  card has nothing an official could check. The list "Fee due" in the office is what counts.
- If the fee or key changes while a member has the payment window open, and they also pay in a second tab, both
  payments count: the second one for the next year. Refund one in the dashboard.
- Someone whose year ended stays in the public lists and can be entered in tournaments.
- Browsers inside apps such as Instagram may not show the window. Open the site in Chrome or Safari.
