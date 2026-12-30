# MANAB-IBO — Phase 5: Payment Webhooks, Mail Delivery, Accessibility & Caching

**Status:** complete and verified. Payment providers now have real
signature-verified webhook machinery in both backends — but remain
**disabled by default** and only activate when a secret is configured
server-side. Password-reset e-mail delivery is wired (file outbox for the
reference backend, SPA-aware Laravel notification), heading/button
accessibility violations found by audit are fixed, and static assets gained
revalidation caching.

**Date:** 30 December 2026 (Africa/Lagos) · **Branch:** `arena/bfccc913-mibos`

---

## 1. Payment webhooks (verification machinery)

New endpoint (both backends, identical behaviour):

```
POST /api/payments/webhook/{provider}
```

- **No session/CSRF** — provider-to-server call authenticated purely by
  signature over the **raw request body** (Laravel: CSRF exception
  registered; Node: handler sits outside the session-gated section).
- **Enablement rule:** if the provider's secret env var is unset, or no
  verification spec exists for it → `503 Payment provider not configured.`
  The providers list reflects this honestly: `enabled` flips to `true`
  only when a secret is configured **and** a verification spec exists
  (UI never claims otherwise). Secrets for ERCAS/ErranPay do not enable them.
- **Specs implemented:**
  - **Paystack** — `x-paystack-signature` = hex HMAC-SHA512(raw body,
    secret); event `charge.success` → `data.reference`, amount in kobo.
  - **Flutterwave** — `verif-hash` header equals the secret hash verbatim;
    `data.status === 'successful'` → `data.tx_ref`, amount in NGN.
  - **Moniepoint** — hex HMAC-SHA256 over raw body; header name via
    `MONIEPOINT_SIGNATURE_HEADER` (default `x-moniepoint-signature`,
    confirm against the live dashboard docs before enabling);
    reference from `transactionReference | reference | txRef`.
  - **ERCAS / ErranPay** — no confirmed public signature scheme yet →
    always `503`. No invented behaviour.
- **Outcomes:** bad signature → `401`; malformed JSON → `400`; unknown
  reference / irrelevant event → `200 {received:true, ignored:true}`
  (providers stop retrying); amount mismatch vs the recorded payment →
  `422`; match → payment `pending → confirmed`, `200 {received:true,
  status:'confirmed', ref}`.
- **Config (env only, never in code/UI):** `PAYSTACK_SECRET_KEY`,
  `FLUTTERWAVE_SECRET_HASH`, `MONIEPOINT_SECRET_KEY`, `ERCASPAY_SECRET_KEY`,
  `ERRANPAY_SECRET_KEY` (placeholders added to `laravel/.env.example`).

## 2. Reset e-mail delivery

- **Reference backend:** new `server/mailer.js` — `sendResetEmail()` writes
  each message (subject, body, reset link with prefilled token) as a JSON
  line to an outbox file (`MIBOS_OUTBOX` env or `server/outbox.jsonl`,
  git-ignored — it contains live tokens). This is a **development
  transport**; production must swap in SMTP (Laravel's mailer does this).
  The dev-only token echo in the forgot response is unchanged.
- **Laravel:** `App\Notifications\ResetPasswordNotification` — the stock
  broker link points at a web route that doesn't exist in this SPA, so the
  notification builds `/#/reset-password?token=…&email=…` instead;
  `User::sendPasswordResetNotification()` overridden to use it. Works with
  the `log` mailer today and `smtp` in production (`.env` `MAIL_*`).

## 3. Accessibility audit + fixes

A jsdom audit across 11 views (public site, auth, dashboard, POS,
products, customers, reports, settings) ran **202 checks**: form-control
labelling, image alt, button accessible names, heading outline, positive
tabindex, dead links, `lang`. Initial run: **15 violations**. Fixed:

- Icon-only **Delete** button in the products table lacked an accessible
  name → `aria-label="Delete {name}"`.
- Card titles jumped `h1 → h3` on dashboard/POS/reports/settings/pricing →
  demoted to `h2` (21 headings), with CSS rules extended
  (`.card-header h2`, `.price-card h2`, `.site-footer h3`) so visuals are
  pixel-identical.
- Footer column headings `h5` after `h2` sections → `h3`; POS empty-cart
  `h4` → `h3`.

Re-run: **0 violations**. (Real-browser assistive-tech pass still
recommended before pilot; this audit covers structural semantics.)

## 4. Static caching (performance)

Node reference server now serves `Last-Modified` and honours
`If-Modified-Since` with `304`s; the HTML shell and service worker stay
`no-store`, while JS/CSS/manifest use `no-cache` so deploys revalidate on
reload. Images retain `Cache-Control: public, max-age=3600`. The SPA service
worker primes a new shell version with HTTP-cache bypass and uses network-first
requests with cached responses only as an offline fallback; it never caches
`/api/`. (Laravel/php-fpm gets equivalent behaviour from the web server.)

## 5. Verification evidence (all suites green)

| Suite | Result |
|---|---|
| Phase 5 API: no-secret 503 + all-disabled; outbox write with token-matching link; icon `max-age`/`Last-Modified`/304; HTML `no-store`; secret instance: providers flip correctly, POS pending → bad sig 401 → good sig confirmed → amount-mismatch 422 → unknown-ref ignored → Flutterwave hash path → spec-less provider 503 | ✅ **22/22** |
| Accessibility audit (11 views) | ✅ **202 checks, 0 violations** (was 15) |
| Phase 2 API · Phase 4 API (21) · Phase 3 hardening (13) · Phase 3 E2E (17) · Phase 4 UI reset (9) · Phase 2 live frontend · Phase 1 DOM · demo-account regression | ✅ ALL PASSED |

Follow-up provider-enablement regression: both backends now require the
same webhook spec as the webhook route before reporting `enabled:true`.
The focused Node production-mode harness passed **7/7 checks**, and the
updated Laravel PHPUnit suite passed **26 tests, 156 assertions**.

Laravel receives the mirrored implementation (`PaymentWebhookController`,
dynamic provider status, CSRF exception, reset notification, config/env,
and feature tests for unconfigured webhooks, Paystack confirmation, and
verified-spec provider enablement). Native PHP remains unavailable in the
sandbox; the complete Laravel suite also passes under PHP-WASM with
**26 tests, 156 assertions**.

## 6. To enable a provider in production (checklist)

1. Set the provider secret in `.env` (server-side only).
2. Register the webhook URL `https://{domain}/api/payments/webhook/{provider}`
   in the provider dashboard (HTTPS required in practice).
3. Send a real test charge; confirm the payment flips `pending → confirmed`
   and check logs for `401/422` anomalies.
4. Confirm Moniepoint's signature header name against current docs before
   enabling it; ERCAS/ErranPay stay off until their specs are confirmed.
