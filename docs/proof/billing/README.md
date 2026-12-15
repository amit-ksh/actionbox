# Paddle billing: preview end-to-end test (2026-12-15)

Preview deploy `54dibhq0bt` (via aws-amplify skill), Paddle **sandbox**.

1. Throwaway verified user signed in, opened `/billing`, clicked **Go Pro**; Paddle overlay checkout loaded with styles (CSP `*.paddle.com` fix).
2. Paid with test card 4242 4242 4242 4242 (US, 10001): $12.00 + $1.06 tax. `/billing` showed **Pro** 12 s later (`1-pro-after-checkout.png`).
3. **Manage subscription** opened `sandbox-customer-portal.paddle.com` with the active subscription (`2-paddle-portal.png`).
4. Cancelled `sub_01m9vndfqfp0dq5y69brb6j28v` immediately via the Paddle sandbox API; `/billing` showed **Free** with Go Pro / Go annual (`3-free-after-cancel.png`).
5. Webhook log: `subscription.created`, `subscription.activated`, `transaction.completed`, `subscription.canceled`, `subscription.updated`, all delivered on the first attempt.
6. Test user deleted from preview; no browser console errors throughout.
