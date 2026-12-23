import { type GA4Config, type EventPayload } from '../types/common';
import { type GAPlatformAdapter } from '../types/platform';

/**
 * No-op adapter for server-side rendering environments.
 *
 * @remarks
 * Provides a safe implementation that does nothing, allowing the analytics
 * client to be used in SSR contexts without errors. All methods are no-ops.
 *
 * @public
 */
export class ServerNoopAdapter implements GAPlatformAdapter {
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  async load(_config: GA4Config): Promise<void> {
    // No-op implementation for server-side rendering
  }

  isReady(): boolean {
    return false;
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  async send(_payload: EventPayload): Promise<void> {
    // No-op implementation for server-side rendering
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  command(_config: GA4Config): void {
    // No-op implementation for server-side rendering
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  destroy(_config: GA4Config): void {
    // No-op implementation for server-side rendering
  }
}
