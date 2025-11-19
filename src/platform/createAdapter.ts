import { BrowserGtagAdapter } from './browserGtag';
import { ServerNoopAdapter } from './serverNoop';
import { type GAPlatformAdapter } from '../types/platform';

/**
 * Creates a platform adapter based on the current environment.
 *
 * @returns Platform adapter instance.
 * @remarks
 * Returns BrowserGtagAdapter in browser environments, ServerNoopAdapter
 * in server-side environments (SSR).
 *
 * @example
 * ```typescript
 * const adapter = createPlatformAdapter();
 * const client = new AnalyticsClient(adapter, config);
 * ```
 *
 * @public
 */
export function createPlatformAdapter(): GAPlatformAdapter {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return new ServerNoopAdapter();
  }
  return new BrowserGtagAdapter();
}
