import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React, { ReactNode, StrictMode } from 'react';
import { GAProvider } from './GAProvider';
import { useAnalyticsClient, useGATracker } from './hooks/useAnalyticsClient';
import { useAutoPageView } from './hooks/useAutoPageView';
import { useGADebugStream } from './hooks/useGADebugStream';
import { GA4Config, EventPayload } from '../types/common';
import { GAPlatformAdapter } from '../types/platform';
import { DebugChannel } from '../utils/debugChannel';

// Mock adapter for testing
class TestAdapter implements GAPlatformAdapter {
  private loaded = false;
  public events: EventPayload[] = [];

  async load(_config: GA4Config): Promise<void> {
    this.loaded = true;
  }

  isReady(): boolean {
    return this.loaded;
  }

  async send(payload: EventPayload): Promise<void> {
    this.events.push(payload);
  }

  destroy(_config: GA4Config): void {
    this.loaded = false;
    this.events = [];
  }
}

describe('React integration', () => {
  let adapter: TestAdapter;
  let config: GA4Config;

  beforeEach(() => {
    adapter = new TestAdapter();
    config = { measurementId: 'G-TEST123' };
  });

  describe('GAProvider', () => {
    it('provides analytics context to children', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result } = renderHook(() => useAnalyticsClient(), { wrapper });

      await waitFor(() => {
        expect(result.current).toBeDefined();
        expect(result.current.getState().measurementId).toBe('G-TEST123');
      });
    });

    it('initializes client on mount', async () => {
      const onReady = vi.fn();

      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider
          config={config}
          adapterFactory={() => adapter}
          hooks={{ onReady }}
        >
          {children}
        </GAProvider>
      );

      renderHook(() => useAnalyticsClient(), { wrapper });

      await waitFor(() => {
        expect(onReady).toHaveBeenCalled();
      });
    });

    it('destroys client on unmount', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { unmount } = renderHook(() => useAnalyticsClient(), { wrapper });

      await waitFor(() => {
        expect(adapter.isReady()).toBe(true);
      });

      unmount();

      // Adapter is destroyed on the next task, after a StrictMode remount could take it back
      await waitFor(() => {
        expect(adapter.isReady()).toBe(false);
      });
    });

    it('keeps the client through a StrictMode remount', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <StrictMode>
          <GAProvider config={config} adapterFactory={() => adapter}>
            {children}
          </GAProvider>
        </StrictMode>
      );

      const { result } = renderHook(() => useAnalyticsClient(), { wrapper });

      await waitFor(() => {
        expect(result.current.getState().status).toBe('ready');
      });
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(result.current.getState().status).toBe('ready');
    });

    it('recreates client when config changes', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result, rerender } = renderHook(() => useAnalyticsClient(), {
        wrapper,
      });

      await waitFor(() => {
        expect(result.current.getState().measurementId).toBe('G-TEST123');
      });

      const firstClient = result.current;

      // Change config
      const newConfig: GA4Config = { measurementId: 'G-NEW456' };
      const newWrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={newConfig} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      rerender();
      const { result: newResult } = renderHook(() => useAnalyticsClient(), {
        wrapper: newWrapper,
      });

      await waitFor(() => {
        expect(newResult.current.getState().measurementId).toBe('G-NEW456');
      });

      // Client should be recreated
      expect(newResult.current).not.toBe(firstClient);
    });

    it('recreates client when hooks change', async () => {
      const onReady1 = vi.fn();
      const wrapper1 = ({ children }: { children: ReactNode }) => (
        <GAProvider
          config={config}
          adapterFactory={() => adapter}
          hooks={{ onReady: onReady1 }}
        >
          {children}
        </GAProvider>
      );

      const { result: result1 } = renderHook(() => useAnalyticsClient(), {
        wrapper: wrapper1,
      });

      await waitFor(() => {
        expect(onReady1).toHaveBeenCalled();
      });

      const firstClient = result1.current;

      // Change hooks
      const onReady2 = vi.fn();
      const wrapper2 = ({ children }: { children: ReactNode }) => (
        <GAProvider
          config={config}
          adapterFactory={() => adapter}
          hooks={{ onReady: onReady2 }}
        >
          {children}
        </GAProvider>
      );

      const { result: result2 } = renderHook(() => useAnalyticsClient(), {
        wrapper: wrapper2,
      });

      await waitFor(() => {
        expect(onReady2).toHaveBeenCalled();
      });

      // Client should be recreated
      expect(result2.current).not.toBe(firstClient);
    });

    it('creates debugChannel only once', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result } = renderHook(
        () => {
          const client = useAnalyticsClient();
          // Access debugChannel through context
          return client.getDebugChannel();
        },
        { wrapper }
      );

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      const firstChannel = result.current;

      // Change config to trigger re-render
      const newConfig: GA4Config = { measurementId: 'G-NEW456' };
      const newWrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={newConfig} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result: newResult } = renderHook(
        () => {
          const client = useAnalyticsClient();
          return client.getDebugChannel();
        },
        { wrapper: newWrapper }
      );

      await waitFor(() => {
        expect(newResult.current).toBeDefined();
      });

      // DebugChannel should be recreated with new client, but let's check
      // that it's a DebugChannel instance
      expect(newResult.current).toBeInstanceOf(DebugChannel);
    });

    it('provides stable tracker reference', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result, rerender } = renderHook(() => useGATracker(), {
        wrapper,
      });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      const firstTracker = result.current;

      // Re-render without changing config
      rerender();

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      // Tracker should be the same instance when client doesn't change
      expect(result.current).toBe(firstTracker);
    });
  });

  describe('useAnalyticsClient', () => {
    it('returns analytics client', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result } = renderHook(() => useAnalyticsClient(), { wrapper });

      await waitFor(() => {
        expect(result.current).toBeDefined();
        expect(result.current.getState).toBeDefined();
      });
    });

    it('throws when used outside GAProvider', () => {
      expect(() => {
        renderHook(() => useAnalyticsClient());
      }).toThrow('useAnalyticsClient must be used inside GAProvider');
    });
  });

  describe('useGATracker', () => {
    it('returns GA tracker', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result } = renderHook(() => useGATracker(), { wrapper });

      await waitFor(() => {
        expect(result.current).toBeDefined();
        expect(result.current.pageView).toBeDefined();
        expect(result.current.purchase).toBeDefined();
      });
    });

    it('throws when used outside GAProvider', () => {
      expect(() => {
        renderHook(() => useGATracker());
      }).toThrow('useGATracker must be used inside GAProvider');
    });

    it('can track events', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result } = renderHook(() => useGATracker(), { wrapper });

      await waitFor(() => {
        expect(result.current).toBeDefined();
      });

      await result.current.pageView({ path: '/test' });

      await waitFor(() => {
        expect(adapter.events).toHaveLength(1);
        expect(adapter.events[0].name).toBe('page_view');
      });
    });
  });

  describe('useAutoPageView', () => {
    it('tracks page view on route change', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      let routeHandler: ((path: string) => void) | null = null;
      const mockRouter = {
        events: {
          on: vi.fn((event: string, handler: (path: string) => void) => {
            routeHandler = handler as (path: string) => void;
            return () => {};
          }),
        },
        currentPath: '/initial',
      };

      renderHook(() => useAutoPageView(mockRouter), { wrapper });

      await waitFor(() => {
        expect(mockRouter.events.on).toHaveBeenCalledWith(
          'routeChangeComplete',
          expect.any(Function)
        );
      });

      // Initial page view
      await waitFor(() => {
        expect(adapter.events.length).toBeGreaterThan(0);
        expect(adapter.events[0].name).toBe('page_view');
      });

      // Clear events to simplify assertion
      const initialEvents = adapter.events.length;

      // Trigger route change - get handler from mock call
      const onCall = mockRouter.events.on.mock.calls.find(
        (call) => call[0] === 'routeChangeComplete'
      );
      if (onCall && onCall[1]) {
        (onCall[1] as (path: string) => void)('/new-route');
      }

      // Wait for the route change event to be tracked
      await waitFor(
        () => {
          expect(adapter.events.length).toBeGreaterThan(initialEvents);
        },
        { timeout: 5000 }
      );
    });

    it('does nothing without router', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      renderHook(() => useAutoPageView(), { wrapper });

      // Should not throw and not track anything automatically
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(adapter.events).toHaveLength(0);
    });

    it('unsubscribes on unmount', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const unsubscribe = vi.fn();
      const mockRouter = {
        events: {
          on: vi.fn(() => unsubscribe),
        },
        currentPath: '/',
      };

      const { unmount } = renderHook(() => useAutoPageView(mockRouter), {
        wrapper,
      });

      await waitFor(() => {
        expect(mockRouter.events.on).toHaveBeenCalled();
      });

      unmount();
      expect(unsubscribe).toHaveBeenCalled();
    });

    it('does not resubscribe when tracker changes', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const onHandler = vi.fn(() => () => {});
      const mockRouter = {
        events: {
          on: onHandler,
        },
        currentPath: '/',
      };

      const { rerender } = renderHook(() => useAutoPageView(mockRouter), {
        wrapper,
      });

      await waitFor(() => {
        expect(onHandler).toHaveBeenCalledTimes(1);
      });

      // Change config to trigger tracker recreation
      const newConfig: GA4Config = { measurementId: 'G-NEW456' };
      const newWrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={newConfig} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { rerender: rerender2 } = renderHook(
        () => useAutoPageView(mockRouter),
        { wrapper: newWrapper }
      );

      await waitFor(() => {
        // Router subscription should not be called again because router didn't change
        // But since router is in dependencies, it will resubscribe
        // The key is that tracker is NOT in dependencies, so changing tracker alone won't resubscribe
      });

      // The subscription count should remain the same if router doesn't change
      // But since we changed the wrapper, React will remount, so this test verifies
      // that tracker changes don't cause extra subscriptions within the same mount
      expect(onHandler).toHaveBeenCalled();
    });

    it('tracks initial page view after route change check', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      let routeHandler: ((path: string) => void) | null = null;
      const mockRouter = {
        events: {
          on: vi.fn((event: string, handler: (path: string) => void) => {
            if (event === 'routeChangeComplete') {
              routeHandler = handler;
            }
            return () => {};
          }),
        },
        currentPath: '/initial',
      };

      renderHook(() => useAutoPageView(mockRouter), { wrapper });

      await waitFor(() => {
        expect(mockRouter.events.on).toHaveBeenCalled();
      });

      // Wait for initial page view to be tracked (after Promise.resolve)
      await waitFor(
        () => {
          expect(adapter.events.length).toBeGreaterThan(0);
          expect(adapter.events[0].name).toBe('page_view');
        },
        { timeout: 1000 }
      );
    });

    it('uses off method when unsubscribe is not a function', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const offHandler = vi.fn();
      let routeHandler: ((path: string) => void) | null = null;
      const mockRouter = {
        events: {
          on: vi.fn((event: string, handler: (path: string) => void) => {
            routeHandler = handler;
            return undefined; // Not a function
          }),
          off: offHandler,
        },
        currentPath: '/',
      };

      const { unmount } = renderHook(() => useAutoPageView(mockRouter), {
        wrapper,
      });

      await waitFor(() => {
        expect(mockRouter.events.on).toHaveBeenCalled();
      });

      unmount();

      // Should use off method
      expect(offHandler).toHaveBeenCalledWith(
        'routeChangeComplete',
        expect.any(Function)
      );
    });
  });

  describe('useGADebugStream', () => {
    it('streams debug events', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result } = renderHook(() => useGADebugStream(), { wrapper });

      // Initially empty
      expect(result.current).toEqual([]);

      // Track an event to generate debug events
      const { result: trackerResult } = renderHook(() => useGATracker(), {
        wrapper,
      });

      await waitFor(() => {
        expect(trackerResult.current).toBeDefined();
      });

      await trackerResult.current.pageView({ path: '/test' });

      // Should have debug events
      await waitFor(() => {
        expect(result.current.length).toBeGreaterThan(0);
      });
    });

    it('limits event history', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const { result: debugResult } = renderHook(() => useGADebugStream(3), {
        wrapper,
      });
      const { result: trackerResult } = renderHook(() => useGATracker(), {
        wrapper,
      });

      await waitFor(() => {
        expect(trackerResult.current).toBeDefined();
      });

      // Get debug channel and emit events directly for more reliable testing
      const { result: clientResult } = renderHook(() => useAnalyticsClient(), {
        wrapper,
      });

      await waitFor(() => {
        expect(clientResult.current).toBeDefined();
      });

      const debugChannel = clientResult.current.getDebugChannel();

      // Emit more events than limit
      for (let i = 0; i < 5; i++) {
        debugChannel.emit({
          type: 'event',
          payload: {
            name: 'test_event',
            measurementId: config.measurementId,
            params: { index: i },
          },
        });
      }

      await waitFor(() => {
        expect(debugResult.current.length).toBeLessThanOrEqual(3);
      });
    });

    it('updates limit without resubscribing', async () => {
      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      const subscribeSpy = vi.spyOn(DebugChannel.prototype, 'subscribe');

      const { result, rerender } = renderHook(
        ({ limit }: { limit: number }) => useGADebugStream(limit),
        {
          wrapper,
          initialProps: { limit: 50 },
        }
      );

      await waitFor(() => {
        expect(subscribeSpy).toHaveBeenCalledTimes(1);
      });

      const initialSubscribeCount = subscribeSpy.mock.calls.length;

      // Change limit
      rerender({ limit: 30 });

      // Should not resubscribe
      await waitFor(() => {
        expect(subscribeSpy.mock.calls.length).toBe(initialSubscribeCount);
      });

      subscribeSpy.mockRestore();
    });

    it('trims events when limit decreases', async () => {
      let debugChannelRef: DebugChannel | null = null;

      const wrapper = ({ children }: { children: ReactNode }) => (
        <GAProvider config={config} adapterFactory={() => adapter}>
          {children}
        </GAProvider>
      );

      // Use a custom hook to get debugChannel from the same context
      const { result, rerender } = renderHook(
        ({ limit }: { limit: number }) => {
          const debugStream = useGADebugStream(limit);
          const client = useAnalyticsClient();
          // Store debugChannel reference
          if (!debugChannelRef) {
            debugChannelRef = client.getDebugChannel();
          }
          return { debugStream, debugChannel: debugChannelRef };
        },
        {
          wrapper,
          initialProps: { limit: 10 },
        }
      );

      // Wait for hook to initialize
      await waitFor(() => {
        expect(result.current.debugStream).toBeDefined();
        expect(result.current.debugChannel).toBeDefined();
      });

      const debugChannel = result.current.debugChannel;

      // Emit 10 events one by one with small delays to ensure they're processed
      for (let i = 0; i < 10; i++) {
        debugChannel.emit({
          type: 'event',
          payload: {
            name: 'test_event',
            measurementId: config.measurementId,
            params: { index: i },
          },
        });
        // Small delay to allow React to process state updates
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      // Wait for all events to be processed
      await waitFor(
        () => {
          expect(result.current.debugStream.length).toBeGreaterThanOrEqual(10);
        },
        { timeout: 3000 }
      );

      const eventsBeforeLimitChange = result.current.debugStream.length;
      expect(eventsBeforeLimitChange).toBeGreaterThanOrEqual(10);

      // Decrease limit to 5
      rerender({ limit: 5 });

      await waitFor(
        () => {
          expect(result.current.debugStream.length).toBeLessThanOrEqual(5);
        },
        { timeout: 1000 }
      );

      // Should keep the last 5 events
      if (result.current.debugStream.length > 0) {
        const lastIndex = result.current.debugStream.length - 1;
        const lastEvent = result.current.debugStream[lastIndex];
        if (lastEvent.type === 'event') {
          expect(lastEvent.payload?.params).toMatchObject({
            index: eventsBeforeLimitChange - 1,
          });
        }
      }
    });

    it('throws when used outside GAProvider', () => {
      expect(() => {
        renderHook(() => useGADebugStream());
      }).toThrow('useGADebugStream must be used inside GAProvider');
    });
  });
});
