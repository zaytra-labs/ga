import {
  type EventPayload,
  type GA4Config,
  type GtagCommand,
} from './common';

/**
 * Platform adapter interface for Google Analytics.
 *
 * @remarks
 * Abstracts platform-specific implementation details (browser vs server).
 * Implementations handle loading GA script, sending events, and cleanup.
 *
 * @public
 */
export interface GAPlatformAdapter {
  /**
   * Loads the platform adapter and initializes GA.
   *
   * @param config - GA4 configuration.
   * @returns Promise that resolves when loading completes.
   */
  load(config: GA4Config): Promise<void>;
  /**
   * Checks if the adapter is ready to send events.
   *
   * @returns True if ready, false otherwise.
   */
  isReady(): boolean;
  /**
   * Sends an event to Google Analytics.
   *
   * @param payload - Event payload to send.
   * @returns Promise that resolves when event is sent.
   */
  send(payload: EventPayload): Promise<void>;
  /**
   * Destroys the adapter and cleans up resources.
   *
   * @param config - GA4 configuration.
   */
  destroy(config: GA4Config): void;
  /**
   * Sends a gtag command other than an event (`consent`, `set`). It may run before
   * `load` completes: the command is queued until the script processes it.
   *
   * @param config - GA4 configuration.
   * @param command - gtag command.
   * @param args - Command arguments.
   */
  command?(config: GA4Config, command: GtagCommand, ...args: unknown[]): void;
}

/**
 * Factory function type for creating platform adapters.
 * @public
 */
export type GAPlatformAdapterFactory = () => GAPlatformAdapter;

// Window interface with dataLayer and gtag is already declared in src/types/core.ts
// No need to redeclare it here
