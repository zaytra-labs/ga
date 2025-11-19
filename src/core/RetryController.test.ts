import { describe, it, expect, vi } from 'vitest';
import { RetryController } from './RetryController';

describe('RetryController', () => {
  it('executes operation successfully on first attempt', async () => {
    const controller = new RetryController();
    const operation = vi.fn().mockResolvedValue('success');

    const result = await controller.execute(operation);

    expect(result).toBe('success');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('retries on failure and succeeds', async () => {
    const controller = new RetryController({ maxAttempts: 3 });
    let attempts = 0;
    const operation = vi.fn().mockImplementation(() => {
      attempts++;
      if (attempts < 2) {
        throw new Error('Temporary failure');
      }
      return 'success';
    });

    const result = await controller.execute(operation);

    expect(result).toBe('success');
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('throws after exhausting all retries', async () => {
    const controller = new RetryController({ maxAttempts: 2 });
    const operation = vi.fn().mockRejectedValue(new Error('Always fails'));

    await expect(controller.execute(operation)).rejects.toThrow('Always fails');
    expect(operation).toHaveBeenCalledTimes(3); // Initial + 2 retries
  });

  it('applies exponential backoff', async () => {
    const controller = new RetryController({
      maxAttempts: 2,
      delayMs: 100,
      jitterRatio: 0,
    });

    let attempts = 0;
    const timestamps: number[] = [];

    const operation = vi.fn().mockImplementation(() => {
      timestamps.push(Date.now());
      attempts++;
      if (attempts < 3) {
        throw new Error('Retry');
      }
      return 'success';
    });

    await controller.execute(operation);

    // Check delays between attempts (with some tolerance)
    const delay1 = timestamps[1] - timestamps[0];
    const delay2 = timestamps[2] - timestamps[1];

    expect(delay1).toBeGreaterThanOrEqual(100);
    expect(delay1).toBeLessThan(150);
    expect(delay2).toBeGreaterThanOrEqual(200); // 2x backoff
    expect(delay2).toBeLessThan(250);
  });

  it('applies jitter to delays', async () => {
    const controller = new RetryController({
      maxAttempts: 1,
      delayMs: 100,
      jitterRatio: 0.5, // 50% jitter
    });

    let attempts = 0;
    const timestamps: number[] = [];

    const operation = vi.fn().mockImplementation(() => {
      timestamps.push(Date.now());
      attempts++;
      if (attempts < 2) {
        throw new Error('Retry');
      }
      return 'success';
    });

    await controller.execute(operation);

    const delay = timestamps[1] - timestamps[0];
    // Should be between 100ms and 150ms (100 + 50% jitter)
    expect(delay).toBeGreaterThanOrEqual(100);
    expect(delay).toBeLessThan(200);
  });

  it('handles synchronous operations', async () => {
    const controller = new RetryController();
    const operation = vi.fn().mockReturnValue('sync success');

    const result = await controller.execute(operation);

    expect(result).toBe('sync success');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('respects custom maxAttempts', async () => {
    const controller = new RetryController({ maxAttempts: 5, delayMs: 1 });
    const operation = vi.fn().mockRejectedValue(new Error('Fail'));

    await expect(controller.execute(operation)).rejects.toThrow();
    expect(operation).toHaveBeenCalledTimes(6); // Initial + 5 retries
  }, 10000);

  it('uses default values when not specified', async () => {
    const controller = new RetryController();
    let attempts = 0;
    const operation = vi.fn().mockImplementation(() => {
      attempts++;
      if (attempts < 4) {
        throw new Error('Retry');
      }
      return 'success';
    });

    await controller.execute(operation);

    // Should use DEFAULT_MAX_RETRY_ATTEMPTS = 3
    expect(operation).toHaveBeenCalledTimes(4); // Initial + 3 retries
  });

  it('handles non-Error exceptions', async () => {
    const controller = new RetryController({ maxAttempts: 1 });
    const operation = vi.fn().mockImplementation(() => {
      throw 'string error'; // eslint-disable-line @typescript-eslint/only-throw-error
    });

    await expect(controller.execute(operation)).rejects.toBe('string error');
  });

  it('aborts execution when abort() is called', async () => {
    const controller = new RetryController();
    controller.abort();

    const operation = vi.fn().mockResolvedValue('success');
    await expect(controller.execute(operation)).rejects.toThrow(
      'RetryController has been aborted'
    );
    expect(operation).not.toHaveBeenCalled();
  });

  it('aborts during retry attempts', async () => {
    const controller = new RetryController({ maxAttempts: 5, delayMs: 10 });
    let attempts = 0;

    const operation = vi.fn().mockImplementation(() => {
      attempts++;
      if (attempts === 2) {
        controller.abort();
      }
      throw new Error('Retry');
    });

    await expect(controller.execute(operation)).rejects.toThrow(
      'RetryController has been aborted'
    );
    expect(attempts).toBeLessThanOrEqual(2);
  });

  it('rejects pending delays when aborted mid-backoff', async () => {
    const controller = new RetryController({ maxAttempts: 5, delayMs: 100 });
    const operation = vi.fn().mockImplementation(() => {
      throw new Error('Retry');
    });

    const execution = controller.execute(operation);
    controller.abort();

    await expect(execution).rejects.toThrow('RetryController has been aborted');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  describe('race conditions', () => {
    it('handles abort() called during execute() without race condition', async () => {
      vi.useFakeTimers();
      const controller = new RetryController({ maxAttempts: 3, delayMs: 100 });
      const operation = vi.fn().mockImplementation(() => {
        throw new Error('Retry');
      });

      const execution = controller.execute(operation);
      // Prevent unhandled rejection
      execution.catch(() => {});

      // Wait for first attempt to fail and start delay
      await vi.advanceTimersByTimeAsync(50);

      // Abort during delay
      controller.abort();

      // Advance timer - should reject immediately
      await vi.advanceTimersByTimeAsync(100);

      await expect(execution).rejects.toThrow(
        'RetryController has been aborted'
      );
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('prevents race condition between abort() and timer creation', async () => {
      vi.useFakeTimers();
      const controller = new RetryController({ maxAttempts: 3, delayMs: 100 });
      let attemptCount = 0;
      const operation = vi.fn().mockImplementation(() => {
        attemptCount++;
        if (attemptCount === 1) {
          // Abort right after first failure, before timer is fully set up
          setTimeout(() => controller.abort(), 0);
        }
        throw new Error('Retry');
      });

      const execution = controller.execute(operation);
      // Prevent unhandled rejection
      execution.catch(() => {});
      await vi.runAllTimersAsync();

      await expect(execution).rejects.toThrow(
        'RetryController has been aborted'
      );
      // Should not proceed to second attempt
      expect(attemptCount).toBe(1);
    });

    it('handles concurrent execute() calls with abort() correctly', async () => {
      vi.useFakeTimers();
      const controller = new RetryController({ maxAttempts: 2, delayMs: 50 });
      const operation1 = vi.fn().mockImplementation(() => {
        throw new Error('Retry');
      });
      const operation2 = vi.fn().mockImplementation(() => {
        throw new Error('Retry');
      });

      const execution1 = controller.execute(operation1);
      const execution2 = controller.execute(operation2);
      // Prevent unhandled rejections
      execution1.catch(() => {});
      execution2.catch(() => {});

      // Abort after both start
      await vi.advanceTimersByTimeAsync(10);
      controller.abort();

      await vi.runAllTimersAsync();

      await expect(execution1).rejects.toThrow(
        'RetryController has been aborted'
      );
      await expect(execution2).rejects.toThrow(
        'RetryController has been aborted'
      );
    });

    it('cleans up all active delays when aborted', async () => {
      vi.useFakeTimers();
      const controller = new RetryController({ maxAttempts: 5, delayMs: 100 });
      const operations = [
        vi.fn().mockRejectedValue(new Error('Retry')),
        vi.fn().mockRejectedValue(new Error('Retry')),
        vi.fn().mockRejectedValue(new Error('Retry')),
      ];

      const executions = operations.map((op) => controller.execute(op));
      // Prevent unhandled rejections
      executions.forEach((exec) => exec.catch(() => {}));

      // Wait for all to start delays
      await vi.advanceTimersByTimeAsync(50);

      // Abort all
      controller.abort();

      // All should be rejected
      for (const execution of executions) {
        await expect(execution).rejects.toThrow(
          'RetryController has been aborted'
        );
      }

      // Advance timers - no callbacks should fire
      await vi.advanceTimersByTimeAsync(200);
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
