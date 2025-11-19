const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export class TransactionRegistry {
  private readonly transactions = new Map<string, number>();
  private readonly ttlMs: number;
  private cleanupTimer?: ReturnType<typeof setTimeout>;
  private isCleared = false;

  constructor(ttlMs: number = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs;
    this.scheduleCleanup();
  }

  has(transactionId: string): boolean {
    const timestamp = this.transactions.get(transactionId);
    if (!timestamp) {
      return false;
    }

    // Check if entry is expired
    if (Date.now() - timestamp > this.ttlMs) {
      this.transactions.delete(transactionId);
      return false;
    }

    return true;
  }

  add(transactionId: string): void {
    this.transactions.set(transactionId, Date.now());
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
    if (this.has(transactionId)) {
      warn(`[GA] duplicate transaction detected: ${transactionId}`);
    } else {
      this.add(transactionId);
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
  }
}
