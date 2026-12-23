# Integration guide

[Back to README](../README.md)

## Choose a page-view strategy

Use either Google-managed automatic page views or explicit library events. For
explicit tracking, set `gtagConfig.send_page_view` to `false` on initialization
and disable **Page changes based on browser history events** in GA4's Enhanced
Measurement settings. Do not mount both page-view hooks for the same routes.
[Google documents both settings here](https://developers.google.com/analytics/devguides/collection/ga4/views).

The typed `pageView` input uses `title`, `path`, `location`, `referrer`, `language`,
and `extraParams`. The builder maps these to GA4 parameter names. Supply a full
`location` URL when possible; if omitted, the builder uses `path` as
`page_location`. Arbitrary top-level fields such as `page_title` are not forwarded
by that builder.

### Routers without route events

`useLocationPageView(locationKey, getParams)` works with React Router, TanStack
Router, or any component that receives an updated route value:

```tsx
import { useLocationPageView } from '@zaytra/ga/react';

export function RouteAnalytics({
  pathname,
  search,
  ready,
}: {
  pathname: string;
  search: string;
  ready: boolean;
}) {
  useLocationPageView(ready ? pathname + search : null, () => ({
    path: pathname,
    location: window.location.href,
    title: document.title,
    extraParams: { page_type: 'catalog' },
  }));
  return null;
}
```

Mount this inside `GAProvider`. A new key triggers a page view; the current key is
remembered for that hook instance, including React StrictMode effect replay.
Navigating A → B → A tracks A again. `null` skips tracking and retains the last
tracked key, so null → the same previous key does not force another page view.
Changing only the callback or metadata does not repeat a successful page view.
After rejection, a new callback with corrected parameters can retry the same key.
Use `null` until route metadata is ready if the event needs it.

### Next.js Pages Router

Mount the provider in `pages/_app.tsx` and track a router key from a child
component. Wait for `router.isReady` before reading the initial route:

```tsx
import { useRouter } from 'next/router';
import { useLocationPageView } from '@zaytra/ga/react';

export function PageViews() {
  const router = useRouter();
  useLocationPageView(router.isReady ? router.asPath : null, () => ({
    path: router.asPath,
    location: window.location.href,
    title: document.title,
  }));
  return null;
}
```

For integrations with a stable event-emitting router object,
`useAutoPageView(router)` is also available. It subscribes to
`routeChangeComplete` and tracks the initial route after a microtask. It uses
`router.currentPath` for the initial event, falling back to
`window.location.pathname`; it does not read Next.js's `asPath` automatically.
The hook does nothing without `router.events.on`. Avoid constructing a new router
wrapper on every render: a changed object causes a new subscription and initial
event. Use `useLocationPageView` for explicit route and metadata control, as above.

### Next.js App Router

Keep the root layout as a server component and render a client analytics boundary
inside its body. The client boundary supplies `GAProvider`; mount the following
component beneath it, inside a React `Suspense` boundary because it uses
`useSearchParams`:

```tsx
'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useLocationPageView } from '@zaytra/ga/react';

export function PageViews() {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params?.toString();
  const key = pathname === null ? null : pathname + (query ? `?${query}` : '');

  useLocationPageView(key, () => ({
    path: pathname ?? '/',
    location: window.location.href,
    title: document.title,
  }));
  return null;
}
```

The hook reads browser globals inside an effect callback, not during server
rendering. `createPlatformAdapter()` selects `BrowserGtagAdapter` in the browser
and `ServerNoopAdapter` on the server. SSR does not send analytics to Google;
there is no server-side Measurement Protocol transport in the built-in adapters.

## Consent and user identity

Configure the initial consent state on the provider before initialization:

```tsx
import type { ReactNode } from 'react';
import type { GA4Config } from '@zaytra/ga';
import { GAProvider } from '@zaytra/ga/react';

const config: GA4Config = {
  measurementId: 'G-XXXXXXXXXX',
  gtagConfig: { send_page_view: false },
  consent: {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    wait_for_update: 500,
  },
};

export function Analytics({ children }: { children: ReactNode }) {
  return <GAProvider config={config}>{children}</GAProvider>;
}
```

The browser adapter sends a default consent command once per loaded library module
on the page, before its first config command. With no `consent` option, it sends
no default command. A provider rerender does not establish a new consent default;
apply later choices with `updateConsent`:

```tsx
import { useGATracker } from '@zaytra/ga/react';

export function ConsentAction() {
  const tracker = useGATracker();
  return (
    <button
      onClick={() => {
        tracker.updateConsent({ analytics_storage: 'granted' });
      }}
    >
      Allow analytics
    </button>
  );
}
```

The same tracker exposes `setUserId('internal-user-id')` and
`setUserProperties({ customer_tier: 'standard' })`. Pass `null` to `setUserId` to
clear it; set an individual user property to `null` to clear that property. These
commands also exist on `AnalyticsClient` and may be queued before script loading
finishes. An optional custom adapter must implement `command` to support them.
They are ignored when the client is disabled or destroyed.

On one client, identity changes wait for earlier sends and retries to finish.
Later events wait for the identity change, including events with `skipQueue`.
Consent updates take effect immediately. Multiple clients still share global
`gtag` state. Use a non-personal user
identifier and avoid including credentials or personal data in command values.
The library does not persist consent choices or implement a consent banner.

`defaultParams` are merged into library events only. Move Google tag configuration
such as `send_page_view` or `debug_mode` to `gtagConfig` when upgrading from the alpha release.
`updateConfig()` changes the client's configuration; it does not reissue
`gtag('config')` on an already loaded adapter. Set initial tag configuration before
initialization and use the explicit consent/identity methods for later updates.

## Purchase deduplication

Call `tracker.purchase({ transactionId, items, ... })` after order confirmation.
Concurrent calls on the same tracker for one transaction ID share the pending
send and its outcome. Purchases request a flush as soon as the client is ready.
Only a successful handoff to the adapter starts the 24-hour duplicate window.
Repeated IDs during that window resolve without sending and log a warning.
A failed attempt can be retried with the same ID. Disabled clients ignore new
purchases. Disabling a client rejects queued events.

For deduplication across reloads, provide browser storage explicitly:

```tsx
import { useMemo, type ReactNode } from 'react';
import type { GA4Config } from '@zaytra/ga';
import { GAProvider } from '@zaytra/ga/react';

export function PersistentAnalytics({ children }: { children: ReactNode }) {
  const config = useMemo<GA4Config>(() => {
    let transactionStorage: GA4Config['transactionStorage'];
    try {
      if (typeof window !== 'undefined') {
        transactionStorage = window.localStorage;
      }
    } catch {
      // Storage access can be blocked; retain the in-memory duplicate guard.
    }
    return {
      measurementId: 'G-XXXXXXXXXX',
      gtagConfig: { send_page_view: false },
      transactionStorage,
    };
  }, []);

  return <GAProvider config={config}>{children}</GAProvider>;
}
```

The storage contract is `Pick<Storage, 'getItem' | 'setItem'>`. The default key is
`shopana_ga_transactions`; transaction IDs are not namespaced by measurement ID.
Supply a namespaced storage wrapper when unrelated properties share an origin.
Storage read, parse, or write failures fall back to the in-memory registry.
The tracker prunes expired IDs on access and merges stored IDs before writing.
`tracker.destroy()` clears its in-memory registry and leaves persisted IDs
available for a later tracker.

Pending attempts live in memory only. Independent tabs can race, and a reload
before the adapter finishes can repeat a purchase. A successful `gtag` call
does not acknowledge ingestion by Google. Raw
`client.track({ name: 'purchase', ... })` and the event builder alone do not provide
the tracker's suppression behavior.

## Client lifecycle and adapters

For code without a React provider, initialize the client explicitly and destroy
both the tracker and client when finished:

```typescript
import { AnalyticsClient, createPlatformAdapter, GATracker } from '@zaytra/ga';

export async function trackStandalonePage() {
  const client = new AnalyticsClient(createPlatformAdapter(), {
    measurementId: 'G-XXXXXXXXXX',
    gtagConfig: { send_page_view: false },
  });
  const tracker = new GATracker(client);
  try {
    await client.init();
    await tracker.pageView({ path: '/', location: 'https://example.com/' });
  } finally {
    tracker.destroy();
    client.destroy();
  }
}
```

The provider initializes on mount, routes initialization errors through the
client's error hook/debug channel, and defers destruction by one task to tolerate
StrictMode effect replay. Use stable `adapterFactory` and lifecycle hook
references; changes to these, the measurement ID, `disabled`, or feature settings
can recreate the client.

A custom adapter implements `load(config)`, `isReady()`, `send(payload)`, and
`destroy(config)`. Implement the optional `command(config, command, ...args)` for
consent and identity. Browser commands use the canonical `Arguments`-object
`gtag` shim, and event sends include `send_to` for the event's measurement ID.
Script loading is shared by measurement ID within the loaded library module.

## Debugging and verification

- Attach `hooks.onError` to observe script-load or adapter errors.
- Inspect `useAnalyticsClient().getState()` for `idle`, `loading`, `ready`, or
  `destroyed` and its `disabled` flag.
- Use `useGADebugStream()` for local `ready`, `event`, `flush`, and `error` messages.
- For GA4 DebugView, initialize with `gtagConfig: { debug_mode: true }`; the local
  debug stream alone does not enable it. Leave this off for ordinary traffic.
- Inspect browser requests for the expected measurement ID. A successful
  collection response is not proof that the event appears in reports.
- Confirm events in GA4 Realtime or DebugView before relying on standard reports.
  Standard reporting can take 24–48 hours to process data; see
  [Google's collection verification guide](https://support.google.com/analytics/answer/9333790).

If page views are duplicated, check for both a hook and Enhanced Measurement
history tracking, multiple page-view components, or another installed Google tag.
If ecommerce values are absent, check `items`, `currency`, numeric values, and the
`transactionId` input rather than passing `transaction_id` to `purchase()`.
