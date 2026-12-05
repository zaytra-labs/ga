import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { AnalyticsClient } from '../core/AnalyticsClient';
import { type AnalyticsClientOptions } from '../types/core';
import { type AnalyticsClientHooks, type GA4Config } from '../types/common';
import { createPlatformAdapter } from '../platform/createAdapter';
import { type GAPlatformAdapter } from '../types/platform';
import { GATracker } from '../trackers/GATracker';
import { DebugChannel } from '../utils/debugChannel';
import { GAContext } from './context';

/**
 * Props for GAProvider component.
 * @public
 */
export interface GAProviderProps {
  /**
   * GA4 configuration.
   */
  config: GA4Config;
  /**
   * React children.
   */
  children: ReactNode;
  /**
   * Optional factory function for creating platform adapter.
   * @defaultValue createPlatformAdapter
   */
  adapterFactory?: () => GAPlatformAdapter;
  /**
   * Optional lifecycle hooks.
   */
  hooks?: AnalyticsClientHooks;
}

/**
 * React provider component for Google Analytics.
 *
 * @remarks
 * Initializes and manages the analytics client lifecycle. Automatically
 * initializes on mount and destroys on unmount. Provides analytics client,
 * tracker, and debug channel via context.
 *
 * @example
 * ```tsx
 * <GAProvider config={{ measurementId: 'G-XXXXXXXXXX' }}>
 *   <App />
 * </GAProvider>
 * ```
 *
 * @public
 */
export const GAProvider = ({
  config,
  children,
  adapterFactory,
  hooks,
}: GAProviderProps) => {
  const adapter = useMemo(
    () => (adapterFactory ? adapterFactory() : createPlatformAdapter()),
    [adapterFactory]
  );

  const debugChannel = useMemo(() => new DebugChannel(), []);

  // Store client and previous values in refs to prevent unnecessary recreation
  const clientRef = useRef<AnalyticsClient | null>(null);
  const configRef = useRef<GA4Config>(config);
  const hooksRef = useRef<AnalyticsClientHooks | undefined>(hooks);
  const adapterRef = useRef<GAPlatformAdapter>(adapter);
  const mountedClientRef = useRef<AnalyticsClient | null>(null);

  const client = useMemo(() => {
    // Helper function to safely compare features objects
    const featuresEqual = (
      a: typeof config.features,
      b: typeof config.features
    ): boolean => {
      if (a === b) {
        return true;
      }
      if (!a || !b) {
        return false;
      }

      // Compare batching settings
      const aBatching = a.batching;
      const bBatching = b.batching;
      if (aBatching?.enabled !== bBatching?.enabled) {
        return false;
      }
      if (aBatching?.size !== bBatching?.size) {
        return false;
      }
      if (aBatching?.timeoutMs !== bBatching?.timeoutMs) {
        return false;
      }

      // Compare retries settings
      const aRetries = a.retries;
      const bRetries = b.retries;
      if (aRetries?.enabled !== bRetries?.enabled) {
        return false;
      }
      if (aRetries?.maxAttempts !== bRetries?.maxAttempts) {
        return false;
      }
      if (aRetries?.delayMs !== bRetries?.delayMs) {
        return false;
      }
      if (aRetries?.jitterRatio !== bRetries?.jitterRatio) {
        return false;
      }

      return true;
    };

    // Check if critical config values changed
    const configChanged =
      configRef.current.measurementId !== config.measurementId ||
      configRef.current.disabled !== config.disabled ||
      !featuresEqual(configRef.current.features, config.features);

    // Check if hooks changed by comparing function references
    const hooksChanged =
      hooksRef.current?.onReady !== hooks?.onReady ||
      hooksRef.current?.onEvent !== hooks?.onEvent ||
      hooksRef.current?.onError !== hooks?.onError ||
      hooksRef.current?.onFlush !== hooks?.onFlush;

    // Check if adapter changed
    const adapterChanged = adapterRef.current !== adapter;

    // Create new client only if critical dependencies changed
    if (!clientRef.current || configChanged || hooksChanged || adapterChanged) {
      const options: AnalyticsClientOptions = {
        hooks,
        debugChannel,
      };
      clientRef.current = new AnalyticsClient(adapter, config, options);
      configRef.current = config;
      hooksRef.current = hooks;
      adapterRef.current = adapter;
    } else if (config !== configRef.current) {
      // Update config in existing client for non-critical changes
      clientRef.current.updateConfig(config);
      configRef.current = config;
    }
    return clientRef.current;
  }, [adapter, config, hooks, debugChannel]);

  useEffect(() => {
    mountedClientRef.current = client;
    void client.init().catch(() => {
      // Errors reach the client's onError hook and debug channel.
    });
    return () => {
      mountedClientRef.current = null;
      // StrictMode unmounts and remounts at once with the same client: destroy it
      // only when no effect took it back before the next task.
      setTimeout(() => {
        if (mountedClientRef.current !== client) {
          client.destroy();
        }
      }, 0);
    };
  }, [client]);

  const tracker = useMemo(() => new GATracker(client), [client]);

  const value = useMemo(
    () => ({
      client,
      tracker,
      debugChannel,
    }),
    [client, tracker, debugChannel]
  );

  return <GAContext.Provider value={value}>{children}</GAContext.Provider>;
};
