# MTCDATA — SMEPlug backend foundation

This branch contains a **read-only** server-side connection to SMEPlug for networks and data plans. The SMEPlug private key is read only from the Netlify environment; it is never sent to the browser.

## Current function

Netlify Function: `/.netlify/functions/smeplug`

All requests require a valid Firebase Authentication ID token in:

`Authorization: Bearer <Firebase ID token>`

Supported GET resources:

- `?resource=networks` — SMEPlug network list.
- `?resource=plans` — SMEPlug data plans.
- `?resource=wallet` — SMEPlug wallet balance; requires Firebase custom claim `admin: true`.

## Required Netlify environment variables

Set these in the Netlify site's environment variable settings (do not commit values):

- `FIREBASE_SERVICE_ACCOUNT` — the complete Firebase service-account JSON, stored as a secret environment variable. This is also used by the existing admin function.
- `SMEPLUG_PRIVATE_KEY` — the SMEPlug private API key.

Never paste either value into chat, HTML, GitHub files, screenshots, or client-side JavaScript. If a key has ever been exposed publicly, rotate it with its provider.

## Not enabled yet

The function intentionally does **not** expose data purchase, airtime purchase, bank transfer, or VTU endpoints yet. The current site does not have a verified payment gateway and trusted payment-confirmation flow. Enabling vending before payment verification, idempotency, transaction reconciliation, webhook authentication, and Firestore security rules are ready could cause unpaid orders or duplicate charges.

Before enabling purchases, complete and test:

1. A trusted payment provider and server-verified payment callback.
2. Server-created order records with unique references and idempotency checks.
3. SMEPlug transaction requery and verified webhook handling. Confirm SMEPlug's webhook authentication/signature method first; do not trust arbitrary public POST requests.
4. Firestore rules that prevent customers from changing their own payment or transaction status.
5. A test environment or low-risk provider-approved test procedure.

## Deployment note

This is source code only. It has not been deployed or connected to live SMEPlug credentials. Netlify production deploys were paused in the account at the last check; do not assume this function is live until a successful deployment is shown in Netlify.
