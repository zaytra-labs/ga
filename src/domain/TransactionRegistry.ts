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
  private cleanupTimer?: ReturnType<typeof setTimeout>;
  private isCleared = false;

  constructor(
    ttlMs: number = DEFAULT_TTL_MS,
    private readonly storage?: TransactionStorage,
    private readonly storageKey: string = DEFAULT_STORAGE_KEY
  ) {
    this.ttlMs = ttlMs;
    this.load();
    this.scheduleCleanup();
  }

  has(transactionId: string): boolean {
    this.load();
    const timestamp = this.transactions.get(transactionId);
    if (!timestamp) {
      return false;
    }

    // Check if entry is expired
    if (Date.now() - timestamp > this.ttlMs) {
      this.transactions.delete(transactionId);
      this.persist();
      return false;
    }

    return true;
  }

  add(transactionId: string): void {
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
    this.isCleared = true;
    this.transactions.clear();
    if (this.cleanupTimer) {
      clearTimeout(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  guard(
    transactionId: string,
    warn: (message: string) => void = console.warn
  ): void {
    if (!this.claim(transactionId)) {
      warn(`[GA] duplicate transaction detected: ${transactionId}`);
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
        if (typeof timestamp === 'number' && !this.transactions.has(id)) {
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

  private scheduleCleanup(): void {
    if (this.isCleared) {
      return;
    }
    // Run cleanup every hour
    const timer = setTimeout(
      () => {
        if (!this.isCleared) {
          this.cleanup();
          this.scheduleCleanup();
        }
      },
      60 * 60 * 1000
    );
    this.cleanupTimer = timer;

    // Double-check cleared state after creating timer to prevent race condition
    // If clear() was called between the check and timer creation, clean up immediately
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (this.isCleared) {
      clearTimeout(timer);
      this.cleanupTimer = undefined;
    }
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [id, timestamp] of this.transactions.entries()) {
      if (now - timestamp > this.ttlMs) {
        this.transactions.delete(id);
      }
    }
    this.persist();
  }
}
