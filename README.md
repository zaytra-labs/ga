# @shopana/ga

A TypeScript library for sending Google Analytics 4 events from React applications.
It provides a browser `gtag.js` adapter, an SSR no-op adapter, typed event builders,
React hooks, an event queue, and retries for adapter errors.

[![CI](https://github.com/zaytra-labs/ga/actions/workflows/ci.yml/badge.svg)](https://github.com/zaytra-labs/ga/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

## Installation

```sh
npm install @shopana/ga
# or
yarn add @shopana/ga
```

React is a peer dependency. The package declares React `>=16.8.0` and Node.js
`>=18.0.0`; its development dependencies currently use React 19.2.0. The package
version remains `0.0.1-alpha`. Changes on `shopana-internal` are described under
[Unreleased](CHANGELOG.md#unreleased); the branch is not a new npm release.

## Quick start

Mount one provider above all analytics consumers. The following example tracks
page views explicitly, using route values supplied by the application:

```tsx
import type { ReactNode } from 'react';
import type { GA4Config } from '@shopana/ga';
import { GAProvider, useLocationPageView } from '@shopana/ga/react';

const config: GA4Config = {
  measurementId: 'G-XXXXXXXXXX',
  gtagConfig: { send_page_view: false },
  defaultParams: { app_version: '1.0.0' },
};

function PageViews({ pathname, search }: { pathname: string; search: string }) {
  useLocationPageView(pathname + search, () => ({
    path: pathname,
    location: window.location.href,
    title: document.title,
  }));
  return null;
}

export function Analytics({
  pathname,
  search,
  children,
}: {
  pathname: string;
  search: string;
  children: ReactNode;
}) {
  return (
    <GAProvider config={config}>
      <PageViews pathname={pathname} search={search} />
      {children}
    </GAProvider>
  );
}
```

Replace the measurement ID with your web stream's ID and update `pathname` and
`search` from your router. Hooks must run in a **child of `GAProvider`**, rather
than in the component that returns the provider.

For explicit page views, also disable **Page changes based on browser history
events** in the stream's Enhanced Measurement settings. `send_page_view: false`
only disables the page view sent by `gtag('config')`; it does not disable history
tracking. Use one page-view mechanism per application. See
[Google's page-view guidance](https://developers.google.com/analytics/devguides/collection/ga4/views).

See the [integration guide](docs/integration.md) for Next.js, consent updates,
purchase persistence, custom adapters, and troubleshooting.

## Track events

### Page views and purchases

The tracker accepts `title`, `path`, `location`, `referrer`, and `transactionId`.
It maps them to GA4 wire parameters such as `page_title` and `transaction_id`.
Do not pass those wire names in place of the typed input fields.

```tsx
import { useGATracker } from '@shopana/ga/react';

export function PurchaseButton() {
  const tracker = useGATracker();

  async function trackConfirmedPurchase() {
    await tracker.purchase({
      transactionId: 'order-123',
      currency: 'USD',
      value: 29.99,
      items: [
        {
          item_id: 'sku-123',
          item_name: 'Product name',
          price: 29.99,
          quantity: 1,
        },
      ],
    });
  }

  // In an application, call this after the order is successfully confirmed.
  return (
    <button onClick={() => void trackConfirmedPurchase().catch(console.error)}>
      Track confirmed purchase
    </button>
  );
}
```

`purchase()` requests a flush as soon as the client is ready. Concurrent calls
with the same transaction ID share the result. A successful handoff to the adapter
suppresses repeats for 24 hours. You can retry failed attempts.
Persistence across reloads is opt-in via
`transactionStorage`. This is a local duplicate guard, not a delivery guarantee;
see [purchase semantics](docs/integration.md#purchase-deduplication).

### Custom parameters

Use `extraParams` with typed event helpers. Use `trackEvent` for a custom event
whose parameters already use their final GA4 names:

```tsx
import { useGATracker, useLocationPageView } from '@shopana/ga/react';

export function ProductAction() {
  const tracker = useGATracker();
  useLocationPageView('/products/sku-123', () => ({
    path: '/products/sku-123',
    location: window.location.href,
    title: 'Product name',
    extraParams: { page_type: 'product' },
  }));

  return (
    <button
      onClick={() => {
        void tracker
          .trackEvent('size_guide_open', { placement: 'product_page' })
          .catch(console.error);
      }}
    >
      Open size guide
    </button>
  );
}
```

`extraParams` are merged after the event builder's standard fields and can
override them. Event parameters override `defaultParams` with the same name.

## Configuration

| Option               | Behavior                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `measurementId`      | Required web stream ID, for example `G-XXXXXXXXXX`.                                                                                   |
| `defaultParams`      | Parameters merged into every library event.                                                                                           |
| `gtagConfig`         | Parameters passed only to `gtag('config', id, params)`, for example `send_page_view` or `debug_mode`.                                 |
| `consent`            | Optional initial consent state, queued before the adapter's first config command. No consent default is supplied when omitted.        |
| `transactionStorage` | Optional `getItem`/`setItem` storage for purchase IDs; memory only when omitted.                                                      |
| `disabled`           | Defaults to `false`; skips initialization and sending. It does not unload an already initialized Google tag.                          |
| `dataLayerName`      | Defaults to `dataLayer`. The adapter reuses an existing `window.gtag`/`window.dataLayer`; this is not isolated tracking per provider. |
| `features.batching`  | `enabled: true`, `size: 10`, `timeoutMs: 1500`.                                                                                       |
| `features.retries`   | `enabled: true`, `maxAttempts: 3`, `delayMs: 500`, `jitterRatio: 0.2`. `maxAttempts` counts retries after the initial attempt.        |

Batching is a local queue: each event is still passed individually to the adapter.
Retries apply when the adapter throws or rejects. The browser adapter hands events
to `gtag`; it does not inspect Google's HTTP response or retry rejected collection
requests. A resolved tracking promise means the adapter accepted the call, not
that GA4 has processed it.

## API overview

### React exports: `@shopana/ga/react`

| Export                                | Purpose                                                                                                                    |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `GAProvider`                          | Owns the client lifecycle and provides context. Supports `config`, `hooks`, and `adapterFactory`.                          |
| `useGATracker()`                      | Returns the high-level tracker; requires a provider.                                                                       |
| `useAnalyticsClient()`                | Returns the underlying client; requires a provider.                                                                        |
| `useLocationPageView(key, getParams)` | Tracks on a new non-null key. Repeated current keys are skipped; `null` pauses tracking.                                   |
| `useAutoPageView(router)`             | Tracks the initial page and `routeChangeComplete` events when `router.events.on` exists. Without that API it does nothing. |
| `useGADebugStream(limit = 50)`        | Returns a rolling buffer of local debug events. It does not enable GA4 DebugView.                                          |
| `GAContext`                           | Direct access to the client, tracker, and debug channel.                                                                   |

### Tracker methods

| Area                 | Methods                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------------- |
| Pages                | `pageView`                                                                                           |
| Products and lists   | `viewItem`, `viewItemList`, `selectItem`                                                             |
| Cart and checkout    | `addToCart`, `removeFromCart`, `viewCart`, `beginCheckout`, `addShippingInfo`, `addPaymentInfo`      |
| Purchases            | `purchase`                                                                                           |
| Promotions and leads | `viewPromotion`, `selectPromotion`, `addToWishlist`, `generateLead`                                  |
| Content              | `search`, `share`                                                                                    |
| Video                | `videoStart`, `videoProgress`, `videoComplete`                                                       |
| Other events         | `trackAuth('login' \| 'sign_up', params)`, `engagement`, `exception`, `timingComplete`, `trackEvent` |
| Identity and consent | `setUserId`, `setUserProperties`, `updateConsent`                                                    |
| Lifecycle            | `getAnalyticsClient`, `destroy`                                                                      |

Typed inputs and their required fields are defined in
[`src/types/events.ts`](src/types/events.ts). `trackPurchase` is deprecated; use
`purchase` instead. `tracker.destroy()` cleans up the purchase registry;
`client.destroy()` handles the client's queue, retries, and adapter.

### Client methods

`AnalyticsClient` exposes `init()`, `track(payload, options?)`, `flush(options?)`,
`getConfig()`, `updateConfig(patch)`, `getState()`, `getDebugChannel()`,
`updateConsent(state)`, `setUserId(id)`, `setUserProperties(properties)`, and
`destroy()`.

`track` queues events until initialization and batching allow a send.
`{ forceFlush: true }` drains the queue once the adapter is ready.
`{ skipQueue: true }` requires a ready client and otherwise rejects.
Disabled clients ignore new events. Disabling a client rejects queued events.

## Validation and sanitization

Events are sanitized before validation. Ecommerce `items` remain an array of flat
objects, including custom primitive item fields. Sensitive key patterns are
removed at both event and item level, dates become ISO strings, and unsupported
objects and non-finite numbers are dropped.

| Value                                    | Library limit              |
| ---------------------------------------- | -------------------------- |
| Event name                               | 40 characters              |
| Event parameter name                     | 40 characters              |
| Ordinary string parameter or item string | 100 characters             |
| `page_title`                             | 300 characters             |
| `page_referrer`                          | 420 characters             |
| `page_location`                          | 1,000 characters           |
| `items`                                  | 200 flat objects per event |

Overlong strings are rejected, not truncated. The validator is not a complete
implementation of every GA4 rule. Sensitive-key filtering is not general PII
redaction and does not apply to `gtagConfig`, consent, or identity commands.
Only send parameters intended for analytics. See
[Google's collection limits](https://support.google.com/analytics/answer/9267744).

## Development

From a standalone checkout of this repository:

```sh
npm ci
npm run build
npm run type-check
npm run lint
npm run format:check
npm test
```

`format:check` covers `src/**/*.{ts,tsx,json,md}`. Check repository documentation
separately after editing it:

```sh
./node_modules/.bin/prettier --check --ignore-path /dev/null README.md CHANGELOG.md 'docs/**/*.md'
```

`npm run test:coverage` generates the coverage report. CI checks lint, formatting,
types, tests on Node.js 18 and 20, build output, and coverage. See
[the CI workflow](.github/workflows/ci.yml).

When working in Shopana storefront's `vendor/ga` checkout, install dependencies
from the storefront root and use its `yarn build:ga` script. That script compiles
the library and fixes emitted ESM import paths for the storefront runtime.

## License and project links

[Apache-2.0](LICENSE) · [Changelog](CHANGELOG.md) ·
[Repository](https://github.com/zaytra-labs/ga) ·
[Issues](https://github.com/zaytra-labs/ga/issues)
