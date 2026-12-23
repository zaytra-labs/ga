import {
  type GA4Config,
  type EventPayload,
  type GtagCommand,
} from '../types/common';
import { AdapterError } from './errors';
import { type GAPlatformAdapter } from '../types/platform';
import { validateMeasurementId } from '../utils/validation';

const GTAG_BASE_URL = 'https://www.googletagmanager.com/gtag/js?id=';
interface ScriptEntry {
  script: HTMLScriptElement;
  owners: Set<BrowserGtagAdapter>;
  loaded: Promise<void>;
  cancel: () => void;
}
const scriptRegistry = new Map<string, ScriptEntry>();
/** Consent Mode default is set once per page, before the first `config`. */
let consentDefaultSent = false;

/**
 * Browser platform adapter for Google Analytics using gtag.js.
 *
 * @remarks
 * Handles loading the gtag.js script, initializing dataLayer, and sending
 * events via the gtag function. Manages script loading to prevent duplicate
 * loads for the same measurement ID.
 *
 * @public
 */
export class BrowserGtagAdapter implements GAPlatformAdapter {
  /**
   * Loads the gtag.js script and initializes Google Analytics.
   *
   * @param config - GA4 configuration.
   * @returns Promise that resolves when script is loaded.
   * @throws {AdapterError} If script loading fails or DOM is not available.
   *
   * @remarks
   * Prevents duplicate script loads for the same measurement ID by maintaining
   * a registry of loading promises. Initializes dataLayer and configures GA
   * after script loads.
   */
  async load(config: GA4Config): Promise<void> {
    this.assertDomAvailable(config);

    // Validate measurementId before using it in URL
    validateMeasurementId(config.measurementId);

    const existing = scriptRegistry.get(config.measurementId);
    if (existing) {
      existing.owners.add(this);
      return existing.loaded;
    }

    const script = document.createElement('script');
    script.async = true;
    script.src = `${GTAG_BASE_URL}${encodeURIComponent(config.measurementId)}`;
    let cancel!: () => void;
    const loaded = new Promise<void>((resolve, reject) => {
      cancel = () =>
        reject(new Error('Google Analytics script load cancelled'));
      script.onload = () => {
        this.bootstrapGtag(config);
        resolve();
      };
      script.onerror = () => {
        scriptRegistry.delete(config.measurementId);
        script.remove();
        reject(
          new AdapterError(
            'Failed to load Google Analytics script',
            config.measurementId,
            'load'
          )
        );
      };
    });

    this.bootstrapDataLayer(config);
    document.head.appendChild(script);
    scriptRegistry.set(config.measurementId, {
      script,
      loaded,
      cancel,
      owners: new Set([this]),
    });
    return loaded;
  }

  /**
   * Checks if gtag is ready to send events.
   *
   * @returns True if gtag function is available, false otherwise.
   */
  isReady(): boolean {
    return typeof window !== 'undefined' && typeof window.gtag === 'function';
  }

  /**
   * Sends an event to Google Analytics via gtag.
   *
   * @param payload - Event payload to send.
   * @returns Promise that resolves when event is sent.
   * @throws {AdapterError} If gtag is not ready.
   *
   * @remarks
   * Includes send_to parameter to ensure event is sent to the correct
   * measurement ID when multiple IDs are configured.
   */
  // eslint-disable-next-line @typescript-eslint/require-await
  async send(payload: EventPayload): Promise<void> {
    // Capture gtag reference atomically to prevent race conditions
    const gtag = typeof window !== 'undefined' ? window.gtag : undefined;
    if (typeof gtag !== 'function') {
      const measurementId = payload.measurementId ?? 'unknown';
      throw new AdapterError('gtag is not ready', measurementId, 'send');
    }
    // Include send_to parameter to ensure event is sent to the correct measurement ID
    // This is critical when multiple measurement IDs are configured
    // Note: If payload.params already contains send_to, it will be overridden to ensure
    // the event is sent to the measurementId specified in the payload
    const eventParams = payload.measurementId
      ? { ...payload.params, send_to: payload.measurementId }
      : payload.params;
    gtag('event', payload.name, eventParams);
  }

  /**
   * Sends a gtag command other than an event, queued in the dataLayer until
   * gtag.js processes it.
   *
   * @param config - GA4 configuration.
   * @param command - gtag command (`consent`, `set`).
   * @param args - Command arguments.
   */
  command(config: GA4Config, command: GtagCommand, ...args: unknown[]): void {
    if (typeof window === 'undefined') {
      return;
    }
    this.bootstrapDataLayer(config);
    window.gtag?.(command, ...args);
  }

  /**
   * Destroys the adapter and removes the script tag.
   *
   * @param config - GA4 configuration.
   * @remarks
   * Removes the script element from the DOM. Does not remove gtag and
   * dataLayer globals as they may be used by other GA scripts on the page.
   */
  destroy(config: GA4Config): void {
    const entry = scriptRegistry.get(config.measurementId);
    if (!entry?.owners.delete(this) || entry.owners.size > 0) {
      return;
    }
    scriptRegistry.delete(config.measurementId);
    entry.script.onload = null;
    entry.script.onerror = null;
    entry.script.remove();
    entry.cancel();

    // Note: We intentionally don't remove gtag and dataLayer globals
    // as they might be used by other GA scripts or properties on the page
    // that we don't manage. Removing them could break other analytics.
  }

  private bootstrapDataLayer(config: GA4Config) {
    if (typeof window === 'undefined') {
      return;
    }
    const dataLayerName = config.dataLayerName ?? 'dataLayer';

    // Use safer type checking with proper type guards
    const windowWithDataLayer = window as unknown as {
      [key: string]: unknown;
      dataLayer?: unknown[];
    };

    const existingDataLayer = windowWithDataLayer[dataLayerName];
    let dataLayer: unknown[];

    if (Array.isArray(existingDataLayer)) {
      dataLayer = existingDataLayer;
    } else {
      dataLayer = [];
      windowWithDataLayer[dataLayerName] = dataLayer;
    }

    // Set dataLayer on window for compatibility
    // Only set if it doesn't exist or if existing one is not an array
    const existingWindowDataLayer = window.dataLayer;
    if (!existingWindowDataLayer || !Array.isArray(existingWindowDataLayer)) {
      window.dataLayer = dataLayer as Array<Record<string, unknown>>;
    } else {
      // If window.dataLayer exists and is an array, use it instead
      dataLayer = existingWindowDataLayer;
    }

    if (typeof window.gtag !== 'function') {
      // gtag.js reads only Arguments objects from the dataLayer: an array pushed
      // here would be ignored, so the shim pushes `arguments` as Google's snippet does.
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        dataLayer.push(arguments);
      } as NonNullable<Window['gtag']>;
    }

    if (config.consent && !consentDefaultSent) {
      consentDefaultSent = true;
      window.gtag('consent', 'default', config.consent);
    }
  }

  private bootstrapGtag(config: GA4Config) {
    if (typeof window === 'undefined' || typeof window.gtag !== 'function') {
      return;
    }

    window.gtag('js', new Date());
    window.gtag('config', config.measurementId, config.gtagConfig ?? {});
  }

  private assertDomAvailable(config: GA4Config) {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      throw new AdapterError(
        'DOM is not available',
        config.measurementId,
        'load'
      );
    }
  }
}
