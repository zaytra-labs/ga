import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EventQueue } from './EventQueue';
import { PendingEvent } from '../types/core';
import { DebugChannel } from '../utils/debugChannel';

const createPendingEvent = (name = 'event'): PendingEvent => ({
  payload: { name, measurementId: 'G-TEST' },
  resolve: vi.fn(),
  reject: vi.fn<(error: Error) => void>(),
});

describe('EventQueue', () => {
  const send = vi.fn<(payload: PendingEvent['payload']) => Promise<void>>();
  const onEvent = vi.fn();
  const onFlush = vi.fn();
  const handleError = vi.fn();
  const debugEmit = vi.fn();
  const debugChannel: DebugChannel = {
    emit: debugEmit,
    subscribe: vi.fn(),
    listeners: new Set(),
  } as unknown as DebugChannel;

  const createQueue = (overrides = {}) =>
    new EventQueue(
      {
        batchSize: 2,
        batchTimeoutMs: 10,
        batchingEnabled: true,
        ...overrides,
      },
      {
        send,
        onEvent,
        onFlush,
        debugChannel,
        handleError,
      }
    );

  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue(undefined);
    onEvent.mockReset();
    onFlush.mockReset();
    handleError.mockReset();
    debugEmit.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('flushes queued events via provided send function', async () => {
    const queue = createQueue();
    const event = createPendingEvent('first');

    queue.enqueue(event);
    await queue.flush({ force: true });

    expect(send).toHaveBeenCalledWith(event.payload);
    expect(event.resolve).toHaveBeenCalledTimes(1);
    expect(onEvent).toHaveBeenCalledWith(event.payload);
    expect(onFlush).toHaveBeenCalledWith(1);
    expect(debugChannel.emit).toHaveBeenCalledWith({
      type: 'event',
      payload: event.payload,
    });
    expect(debugChannel.emit).toHaveBeenCalledWith({ type: 'flush', count: 1 });
  });

  it('processes batches up to configured size and schedules next flush', async () => {
    vi.useFakeTimers();
    const queue = createQueue({ batchSize: 1, batchTimeoutMs: 5 });
    const first = createPendingEvent('first');
    const second = createPendingEvent('second');

    queue.enqueue(first);
    queue.enqueue(second);

    await queue.flush();

    expect(send).toHaveBeenCalledTimes(1);
    expect(first.resolve).toHaveBeenCalledTimes(1);
    expect(second.resolve).not.toHaveBeenCalled();

    await vi.runOnlyPendingTimersAsync();

    expect(send).toHaveBeenCalledTimes(2);
    expect(second.resolve).toHaveBeenCalledTimes(1);
  });

  it('flushes immediately when batching is disabled', async () => {
    const queue = createQueue({ batchingEnabled: false });
    const payload = createPendingEvent('immediate');

    const flushPromise = new Promise<void>((resolve, reject) => {
      queue.enqueue({
        payload: payload.payload,
        resolve: () => resolve(),
        reject: (error: Error) => reject(error),
      });
    });

    await flushPromise;

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('invokes handleError and rejects pending events on failure', async () => {
    const queue = createQueue();
    const event = createPendingEvent('error');
    const failure = new Error('network');

    send.mockRejectedValueOnce(failure);

    await queue.flush({ force: true }); // Should be a no-op without events
    queue.enqueue(event);
    await queue.flush({ force: true });

    expect(event.reject).toHaveBeenCalledWith(failure);
    expect(handleError).toHaveBeenCalledWith(failure);
  });

  it('updates batching behavior via updateSettings', async () => {
    const queue = createQueue();
    const event = createPendingEvent('update');

    queue.updateSettings({ batchingEnabled: false });

    const immediateFlush = new Promise<void>((resolve, reject) => {
      queue.enqueue({
        payload: event.payload,
        resolve: () => resolve(),
        reject: (error: Error) => reject(error),
      });
    });

    await immediateFlush;
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('rejects pending events when queue is cleared', async () => {
    const queue = createQueue();
    const event = createPendingEvent('cleared');

    queue.enqueue(event);
    queue.clear();

    expect(event.reject).toHaveBeenCalledWith(expect.any(Error));
    expect(event.reject).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Queue cleared' })
    );
  });

  it('processes events sequentially when sequentialProcessing is enabled', async () => {
    const queue = createQueue({ sequentialProcessing: true });
    const executionOrder: number[] = [];

    send.mockImplementation(async (payload) => {
      const eventNum = parseInt(payload.name.replace('event', ''));
      executionOrder.push(eventNum);
      await new Promise((resolve) => setTimeout(resolve, 10 - eventNum)); // Reverse delay
    });

    const event1 = createPendingEvent('event1');
    const event2 = createPendingEvent('event2');

    queue.enqueue(event1);
    queue.enqueue(event2);
    await queue.flush({ force: true });

    // With sequential processing, order should be preserved despite different delays
    expect(executionOrder).toEqual([1, 2]);
  });

  it('processes events in parallel when sequentialProcessing is disabled', async () => {
    const queue = createQueue({ sequentialProcessing: false });
    const executionOrder: number[] = [];
    const completionOrder: number[] = [];

    send.mockImplementation(async (payload) => {
      const eventNum = parseInt(payload.name.replace('event', ''));
      executionOrder.push(eventNum);
      await new Promise((resolve) =>
        setTimeout(resolve, eventNum === 1 ? 20 : 5)
      );
      completionOrder.push(eventNum);
    });

    const event1 = createPendingEvent('event1');
    const event2 = createPendingEvent('event2');

    queue.enqueue(event1);
    queue.enqueue(event2);
    await queue.flush({ force: true });

    // Both should start execution
    expect(executionOrder).toEqual([1, 2]);
    // But event2 completes first due to shorter delay
    expect(completionOrder).toEqual([2, 1]);
  });

  describe('race conditions', () => {
    it('prevents duplicate timers when scheduleFlush is called concurrently', async () => {
      vi.useFakeTimers();
      const queue = createQueue({
        batchTimeoutMs: 100,
        batchSize: 10, // Set batch size to handle all events in one flush
      });
      const events = Array.from({ length: 10 }, (_, i) =>
        createPendingEvent(`event${i}`)
      );

      // Enqueue multiple events rapidly to trigger concurrent scheduleFlush calls
      events.forEach((event) => queue.enqueue(event));

      // All events should schedule only one timer
      expect(vi.getTimerCount()).toBe(1);

      // Advance timer and verify flush happens once
      await vi.advanceTimersByTimeAsync(100);
      expect(send).toHaveBeenCalledTimes(events.length);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('handles concurrent flush calls correctly', async () => {
      const queue = createQueue({ batchSize: 5 });
      const events = Array.from({ length: 10 }, (_, i) =>
        createPendingEvent(`event${i}`)
      );

      events.forEach((event) => queue.enqueue(event));

      // Trigger multiple concurrent flush calls
      const flushPromises = [
        queue.flush({ force: true }),
        queue.flush({ force: true }),
        queue.flush({ force: true }),
      ];

      await Promise.all(flushPromises);

      // All events should be processed exactly once
      expect(send).toHaveBeenCalledTimes(events.length);
      events.forEach((event) => {
        expect(event.resolve).toHaveBeenCalledTimes(1);
      });
    });

    it('prevents race condition between scheduleFlush and clearFlushTimer', async () => {
      vi.useFakeTimers();
      const queue = createQueue({ batchTimeoutMs: 100 });
      const event1 = createPendingEvent('event1');
      const event2 = createPendingEvent('event2');

      queue.enqueue(event1);
      expect(vi.getTimerCount()).toBe(1);

      // Clear timer while it's scheduled
      queue.clear();

      // Enqueue another event - should schedule new timer
      queue.enqueue(event2);
      expect(vi.getTimerCount()).toBe(1);

      await vi.advanceTimersByTimeAsync(100);
      expect(send).toHaveBeenCalledTimes(1);
      expect(send).toHaveBeenCalledWith(event2.payload);
    });
  });
});
