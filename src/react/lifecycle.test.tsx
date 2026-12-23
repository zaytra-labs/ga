import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { GAProvider } from './GAProvider';
import { useAutoPageView } from './hooks/useAutoPageView';
import { useLocationPageView } from './hooks/useLocationPageView';
import { BrowserGtagAdapter } from '../platform/browserGtag';
import { AnalyticsClient } from '../core/AnalyticsClient';
import { GATracker } from '../trackers/GATracker';

const config = {
  measurementId: 'G-TEST987',
  features: { batching: { enabled: false } },
};
const task = () => new Promise((resolve) => setTimeout(resolve, 5));

afterEach(() => {
  vi.restoreAllMocks();
  delete window.gtag;
  delete window.dataLayer;
});

describe('analytics lifecycle', () => {
  it('keeps the enabled script and sends purchases after configuration', async () => {
    const view = (disabled: boolean) => (
      <StrictMode>
        <GAProvider config={{ ...config, disabled }}>
          <span />
        </GAProvider>
      </StrictMode>
    );
    const ui = render(view(true));
    ui.rerender(view(false));
    await task();
    const script = document.querySelector('script[src*="G-TEST987"]');
    expect(script).not.toBeNull();
    const other = new AnalyticsClient(new BrowserGtagAdapter(), config);
    const loading = other.init();
    const pending = new GATracker(other).purchase({
      transactionId: 't1',
      items: [],
    });
    await other.flush({ force: true });
    expect(window.dataLayer).toEqual([]);
    script!.dispatchEvent(new Event('load'));
    await Promise.all([loading, pending]);
    expect(window.dataLayer?.map((entry) => (entry as IArguments)[0])).toEqual([
      'js',
      'config',
      'event',
    ]);
    ui.unmount();
    await task();
    expect(script!.isConnected).toBe(true);
    other.destroy();
    expect(script!.isConnected).toBe(false);
  });

  it('disposes the previous client before reusing its custom adapter', async () => {
    const calls: string[] = [];
    const factory = () => adapter;
    const adapter = {
      load: async () => {
        calls.push('load');
      },
      destroy: () => {
        calls.push('destroy');
      },
      send: async () => {},
      isReady: () => true,
    };
    const view = (measurementId: string) => (
      <GAProvider config={{ measurementId }} adapterFactory={factory}>
        <span />
      </GAProvider>
    );
    const ui = render(view('G-ONE'));
    ui.rerender(view('G-TWO'));
    await task();
    expect(calls).toEqual(['load', 'destroy', 'load']);
    ui.unmount();
    await task();
    expect(calls).toEqual(['load', 'destroy', 'load', 'destroy']);
  });

  it('does not revive a destroyed client after a delayed load', async () => {
    let finish!: () => void;
    const onReady = vi.fn();
    const client = new AnalyticsClient(
      {
        load: () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
        destroy: vi.fn(),
        send: vi.fn(),
        isReady: () => false,
      },
      config,
      { hooks: { onReady } }
    );
    const loading = client.init();
    client.destroy();
    finish();
    await expect(loading).rejects.toThrow('destroyed');
    expect(onReady).not.toHaveBeenCalled();
    expect(client.getState().status).toBe('destroyed');
  });

  it('ignores the stale initial page view after StrictMode replays router effects', async () => {
    const send = vi.fn(async () => {});
    const adapterFactory = () => ({
      load: async () => {},
      destroy: vi.fn(),
      send,
      isReady: () => true,
    });
    const router = { currentPath: '/start', events: { on: () => () => {} } };
    function Page() {
      useAutoPageView(router);
      return null;
    }
    render(
      <StrictMode>
        <GAProvider config={config} adapterFactory={adapterFactory}>
          <Page />
        </GAProvider>
      </StrictMode>
    );
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  });

  it('allows a corrected page view for the same key without duplicates or unhandled rejections', async () => {
    const onError = vi.fn();
    const send = vi.fn(async () => {});
    const adapterFactory = () => ({
      load: async () => {},
      destroy: vi.fn(),
      send,
      isReady: () => true,
    });
    function Page({ title }: { title: string }) {
      useLocationPageView('/product', () => ({ title }));
      return null;
    }
    const view = (title: string) => (
      <StrictMode>
        <GAProvider
          config={config}
          adapterFactory={adapterFactory}
          hooks={{ onError }}
        >
          <Page title={title} />
        </GAProvider>
      </StrictMode>
    );
    const ui = render(view('x'.repeat(301)));
    await waitFor(() => expect(onError).toHaveBeenCalledTimes(1));
    expect(send).not.toHaveBeenCalled();
    ui.rerender(view('Product'));
    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    ui.rerender(view('Another title'));
    await act(async () => {
      await task();
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ params: { page_title: 'Product' } })
    );
  });
});
