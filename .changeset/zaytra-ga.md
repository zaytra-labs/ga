---
"@zaytra/ga": patch
---

Install `@zaytra/ga` and update imports from `@shopana/ga` and `@shopana/ga/react` to `@zaytra/ga` and `@zaytra/ga/react`. Both entry points now support ES modules and CommonJS in Node.js.

- Use `useLocationPageView` for SPA navigation and `extraParams` for page metadata. Failed page views can be retried with corrected parameters.
- Configure Consent Mode v2 with `consent` and `updateConsent`. Use `setUserId` and `setUserProperties` to update identity between events. Custom adapters can implement `command` to receive these updates.
- Ecommerce events retain flat item fields for up to 200 items. Page location, referrer and title support 1,000, 420 and 300 characters respectively.
- Events wait for initialization, and disabling tracking discards queued events. React StrictMode effect replay keeps the mounted client alive.
- Concurrent purchases with the same transaction ID share the pending send. After a successful adapter handoff, the tracker suppresses duplicates for 24 hours. Use `transactionStorage` to persist completed IDs across reloads. Failed attempts can be retried.

### Upgrade notes

Move tag settings such as `send_page_view` and `debug_mode` from `defaultParams` to `gtagConfig`. The library now applies `defaultParams` only to events.
