const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_STORAGE_KEY = 'shopana_ga_transactions';

/**
 * Where transaction IDs are kept, e.g. `window.localStorage` to survive reloads.
 * @public
 */
export type TransactionStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Remembers purchase transaction IDs for a TTL so that a purchase is sent once.
 *
 * @remarks
 * Kept in memory by default. With a storage, IDs survive reloads of the page that
 * tracks the purchase (an order confirmation page opened again).
 *
 * @public
 */
export class TransactionRegistry {
  private readonly transactions = new Map<string, number>();
  private readonly ttlMs: number;

  constructor(
    ttlMs: number = DEFAULT_TTL_MS,
    private readonly storage?: TransactionStorage,
    private readonly storageKey: string = DEFAULT_STORAGE_KEY
  ) {
    this.ttlMs = ttlMs;
  }

  has(transactionId: string): boolean {
    this.refresh();
    return this.transactions.has(transactionId);
  }

  add(transactionId: string): void {
    // Another tracker may have completed a purchase since our last read.
    this.refresh();
    this.transactions.set(transactionId, Date.now());
    this.persist();
  }

  /**
   * Records a transaction ID.
   *
   * @returns `true` the first time within the TTL, `false` for a duplicate.
   */
  claim(transactionId: string): boolean {
    if (this.has(transactionId)) {
      return false;
    }
    this.add(transactionId);
    return true;
  }

  clear(): void {
    this.transactions.clear();
  }

  guard(
    transactionId: string,
    warn: (message: string) => void = console.warn
  ): void {
    if (!this.claim(transactionId)) {
      warn(`[GA] duplicate transaction detected: ${transactionId}`);
    }
  }

  // Prune on access instead of starting timers during React rendering.
  private refresh(): void {
    this.load();
    const now = Date.now();
    for (const [id, timestamp] of this.transactions) {
      if (now - timestamp > this.ttlMs) {
        this.transactions.delete(id);
      }
    }
  }

  private load(): void {
    if (!this.storage) {
      return;
    }
    try {
      const raw = this.storage.getItem(this.storageKey);
      const stored: unknown = raw ? JSON.parse(raw) : {};
      if (typeof stored !== 'object' || stored === null) {
        return;
      }
      for (const [id, timestamp] of Object.entries(stored)) {
        if (
          typeof timestamp === 'number' &&
          Number.isFinite(timestamp) &&
          timestamp > (this.transactions.get(id) ?? -Infinity)
        ) {
          this.transactions.set(id, timestamp);
        }
      }
    } catch {
      // Unavailable or corrupted storage: the in-memory registry still applies.
    }
  }

  private persist(): void {
    if (!this.storage) {
      return;
    }
    try {
      this.storage.setItem(
        this.storageKey,
        JSON.stringify(Object.fromEntries(this.transactions))
      );
    } catch {
      // Storage full or blocked: the in-memory registry still applies.
    }
  }
}
