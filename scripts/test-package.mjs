import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Use a separate consumer package so self-references cannot resolve to the checkout.
mkdirSync('.cache', { recursive: true });
const dir = mkdtempSync('.cache/consumer-');
try {
  const [packed] = JSON.parse(
    execFileSync(
      'npm',
      [
        'pack',
        '--ignore-scripts',
        '--no-dry-run',
        '--json',
        '--pack-destination',
        dir,
      ],
      { encoding: 'utf8' }
    )
  );
  const dest = join(dir, 'node_modules/@zaytra/ga');
  mkdirSync(dest, { recursive: true });
  execFileSync('tar', [
    '-xzf',
    join(dir, packed.filename),
    '--strip-components=1',
    '-C',
    dest,
  ]);
  writeFileSync(join(dir, 'package.json'), '{"private":true}');

  const test = `
    import assert from 'node:assert/strict';
    import { createRequire } from 'node:module';
    import * as ga from '@zaytra/ga';
    import * as react from '@zaytra/ga/react';
    const require = createRequire(import.meta.url);
    for (const [root, hooks] of [[ga, react], [require('@zaytra/ga'), require('@zaytra/ga/react')]]) {
      assert.equal(typeof root.AnalyticsClient, 'function');
      assert.equal(typeof hooks.GAProvider, 'function');
      assert.equal(typeof hooks.useGATracker, 'function');
      assert.ok(hooks.GAContext);
      assert.equal(root.GAContext, hooks.GAContext);
    }
  `;
  execFileSync(process.execPath, ['--input-type=module', '-e', test], {
    cwd: dir,
    stdio: 'inherit',
  });

  writeFileSync(
    join(dir, 'consumer.mts'),
    `
    import { AnalyticsClient, GAContext } from '@zaytra/ga';
    import { GAContext as context, useAnalyticsClient } from '@zaytra/ga/react';
    const client: AnalyticsClient = useAnalyticsClient();
    const shared: typeof GAContext = context;
  `
  );
  execFileSync(
    process.execPath,
    [
      resolve('node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--strict',
      '--module',
      'NodeNext',
      'consumer.mts',
    ],
    {
      cwd: dir,
      stdio: 'inherit',
    }
  );
  console.log(`Verified ${packed.id} (ESM, CommonJS and TypeScript).`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
