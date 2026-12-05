# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

Changes on `shopana-internal` since `v0.0.1-alpha`. No new package version has been
published as part of this branch.

### Added

- `GA4Config.gtagConfig` for parameters passed to `gtag('config')`, separate from
  per-event `defaultParams`.
- Optional initial Consent Mode v2 state and `updateConsent`, `setUserId`, and
  `setUserProperties` on both `AnalyticsClient` and `GATracker`.
- Optional platform adapter `command` method for consent and identity commands;
  the server adapter safely ignores these commands.
- `AnalyticsClient.getConfig()` for reading the current configuration.
- `useLocationPageView(locationKey, getParams)` for routers without route events,
  including non-null location changes, callback-based parameters, and suppression
  of repeated current keys during StrictMode effect replay.
- `PageEventParams.extraParams` for custom page-view parameters.
- `TransactionRegistry.claim()` and optional storage support, exposed through
  `GA4Config.transactionStorage`, to retain purchase IDs across page reloads.
- Regression coverage for ecommerce sanitization, item and page parameter
  validation, the gtag command shim, stored transaction claims, and StrictMode
  provider lifecycle behavior.
- An integration guide with routing examples, consent and identity APIs, purchase
  persistence semantics, adapter lifecycle, and delivery troubleshooting.

### Changed

- `defaultParams` now apply to events only. Move tag-level options such as
  `send_page_view` and `debug_mode` to `gtagConfig` before adopting this branch.
- `CommerceTracker.purchase()` now suppresses duplicate transaction IDs for the
  default 24-hour TTL instead of only warning, and requests an immediate queue
  flush. Claims happen before event validation and are retained on failure;
  suppression does not guarantee delivery or atomicity across tabs.
- README examples now use the actual `title`/`path`/`location` page inputs and
  `transactionId` purchase input, mount hooks beneath the provider, and explain
  how to avoid duplicate automatic page views.
- Documentation repository links now point to `zaytra-labs/ga`.

### Fixed

- Preserve flat ecommerce `items` objects and their primitive custom fields
  through sanitization and validation, with up to 200 items per event.
- Apply parameter-specific string limits: 1,000 characters for `page_location`,
  420 for `page_referrer`, and 300 for `page_title`, retaining the 100-character
  limit for ordinary string parameters.
- Queue `gtag` shim calls as `Arguments` objects instead of arrays so the Google
  tag can process them.
- Keep the mounted analytics client alive during StrictMode effect replay and
  handle provider initialization rejections through the existing error channel.

## [0.0.1-alpha] - 2025-11-19

### Added

- Initial alpha release
- Type-safe Google Analytics 4 (GA4) tracking library
- React and Next.js support with hooks (`useGATracker`, `useAutoPageView`, `useGADebugStream`)
- Ecommerce tracking (purchases, add to cart, remove from cart)
- Event batching and retry logic with exponential backoff
- SSR compatibility with automatic platform detection (browser/server)
- Transaction registry to prevent duplicate purchase tracking
- Comprehensive test coverage (208 tests)
- Event validation and sanitization
- Debug stream for development
- Support for page tracking, engagement, auth events, content tracking, video tracking, and error tracking

### Fixed

- Unhandled promise rejections in RetryController tests
- Code formatting issues

[Unreleased]: https://github.com/zaytra-labs/ga/compare/v0.0.1-alpha...shopana-internal
[0.0.1-alpha]: https://github.com/zaytra-labs/ga/releases/tag/v0.0.1-alpha
