import { describe, it, expect, beforeEach, vi } from 'vitest';
import { canTrack } from './canTrack';
import { DebugChannel } from './debugChannel';
import { AnalyticsStateSnapshot } from '../types/common';

describe('utils', () => {
  describe('canTrack', () => {
    let baseState: AnalyticsStateSnapshot;

    beforeEach(() => {
      baseState = {
        status: 'ready',
        disabled: false,
        measurementId: 'G-TEST123',
        isReady: true,
      };

      // Mock window
      global.window = {} as any;
    });

    it('returns true when ready and enabled', () => {
      expect(canTrack(baseState)).toBe(true);
    });

    it('returns false when disabled', () => {
      const state = { ...baseState, disabled: true };
      expect(canTrack(state)).toBe(false);
    });

    it('returns false when destroyed', () => {
      const state = { ...baseState, status: 'destroyed' as const };
      expect(canTrack(state)).toBe(false);
    });

    it('returns false when not ready', () => {
      const state = { ...baseState, isReady: false };
      expect(canTrack(state)).toBe(false);
    });

    it('returns false in server environment', () => {
      global.window = undefined as any;
      expect(canTrack(baseState)).toBe(false);
    });

    it('returns false when status is idle', () => {
      const state = { ...baseState, status: 'idle' as const, isReady: false };
      expect(canTrack(state)).toBe(false);
    });

    it('returns false when status is loading', () => {
      const state = {
        ...baseState,
        status: 'loading' as const,
        isReady: false,
      };
      expect(canTrack(state)).toBe(false);
    });
  });

  describe('DebugChannel', () => {
    let channel: DebugChannel;

    beforeEach(() => {
      channel = new DebugChannel();
    });

    it('emits events to subscribers', () => {
      const listener = vi.fn();
      channel.subscribe(listener);

      channel.emit({ type: 'ready' });

      expect(listener).toHaveBeenCalledWith({ type: 'ready' });
    });

    it('emits events to multiple subscribers', () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();

      channel.subscribe(listener1);
      channel.subscribe(listener2);

      channel.emit({ type: 'ready' });

      expect(listener1).toHaveBeenCalledWith({ type: 'ready' });
      expect(listener2).toHaveBeenCalledWith({ type: 'ready' });
    });

    it('unsubscribes correctly', () => {
      const listener = vi.fn();
      const unsubscribe = channel.subscribe(listener);

      channel.emit({ type: 'ready' });
      expect(listener).toHaveBeenCalledTimes(1);

      unsubscribe();
      channel.emit({ type: 'ready' });
      expect(listener).toHaveBeenCalledTimes(1); // Still 1, not called again
    });

    it('emits flush events', () => {
      const listener = vi.fn();
      channel.subscribe(listener);

      channel.emit({ type: 'flush', count: 5 });

      expect(listener).toHaveBeenCalledWith({ type: 'flush', count: 5 });
    });

    it('emits error events', () => {
      const listener = vi.fn();
      channel.subscribe(listener);

      const error = new Error('Test error');
      channel.emit({ type: 'error', error });

      expect(listener).toHaveBeenCalledWith({ type: 'error', error });
    });

    it('emits event payload events', () => {
      const listener = vi.fn();
      channel.subscribe(listener);

      const payload = {
        name: 'page_view',
        measurementId: 'G-TEST123',
        params: { page_path: '/' },
      };
      channel.emit({ type: 'event', payload });

      expect(listener).toHaveBeenCalledWith({ type: 'event', payload });
    });

    it('handles listener errors gracefully', () => {
      const failingListener = vi.fn(() => {
        throw new Error('Listener error');
      });
      const workingListener = vi.fn();

      channel.subscribe(failingListener);
      channel.subscribe(workingListener);

      // Should not throw
      expect(() => channel.emit({ type: 'ready' })).not.toThrow();

      // Both listeners should be called
      expect(failingListener).toHaveBeenCalled();
      expect(workingListener).toHaveBeenCalled();
    });

    it('allows multiple subscriptions and unsubscriptions', () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();
      const listener3 = vi.fn();

      const unsub1 = channel.subscribe(listener1);
      const unsub2 = channel.subscribe(listener2);
      const unsub3 = channel.subscribe(listener3);

      channel.emit({ type: 'ready' });
      expect(listener1).toHaveBeenCalledTimes(1);
      expect(listener2).toHaveBeenCalledTimes(1);
      expect(listener3).toHaveBeenCalledTimes(1);

      unsub2();
      channel.emit({ type: 'ready' });
      expect(listener1).toHaveBeenCalledTimes(2);
      expect(listener2).toHaveBeenCalledTimes(1); // Not called
      expect(listener3).toHaveBeenCalledTimes(2);

      unsub1();
      unsub3();
      channel.emit({ type: 'ready' });
      expect(listener1).toHaveBeenCalledTimes(2);
      expect(listener2).toHaveBeenCalledTimes(1);
      expect(listener3).toHaveBeenCalledTimes(2);
    });

    it('does not call unsubscribed listener even if subscribed multiple times', () => {
      const listener = vi.fn();

      const unsub1 = channel.subscribe(listener);
      channel.subscribe(listener); // Subscribe again (Set prevents duplicates)

      channel.emit({ type: 'ready' });
      expect(listener).toHaveBeenCalledTimes(1); // Called once (Set has only one instance)

      unsub1();
      channel.emit({ type: 'ready' });
      expect(listener).toHaveBeenCalledTimes(1); // Not called (unsubscribed)
    });

    it('handles rapid emissions', () => {
      const listener = vi.fn();
      channel.subscribe(listener);

      for (let i = 0; i < 100; i++) {
        channel.emit({ type: 'flush', count: i });
      }

      expect(listener).toHaveBeenCalledTimes(100);
    });
  });
});
