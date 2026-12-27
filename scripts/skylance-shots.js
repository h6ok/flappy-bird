/**
 * Render SKYLANCE moments to PNG for visual review.
 * Usage: node scripts/skylance-shots.js <outDir> [--size=960x540] [--only=name,name]
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serveStatic } from '../e2e/static-server.js';

/** Each entry flies to `distance` and then plays `seconds` with `controls`. */
const MOMENTS = [
  { name: 'title' },
  { name: 'launch', distance: 30, seconds: 0.6 },
  { name: 'wave', distance: 150, seconds: 1.6, controls: { fire: true, x: 0.15 } },
  { name: 'boost', distance: 420, seconds: 0.5, controls: { boost: true, x: -0.6, y: 0.4 } },
  { name: 'roll', distance: 560, seconds: 0.25, controls: { rollLeft: true } },
  { name: 'turrets', distance: 700, seconds: 1.2 },
  { name: 'gunship', distance: 1180, seconds: 2.2, controls: { fire: true } },
  { name: 'canyon', distance: 1370, seconds: 0.6, controls: { x: 0.8 } },
  { name: 'bomb', distance: 1850, seconds: 0.25, controls: { bomb: true } },
  { name: 'boss', distance: 2600, seconds: 3 },
];

const [out = 'test-results/skylance', ...flags] = process.argv.slice(2);
const flag = (name) => flags.find((f) => f.startsWith(`--${name}=`))?.split('=')[1];
const [width, height] = (flag('size') ?? '960x540').split('x').map(Number);
const only = flag('only')?.split(',');

mkdirSync(out, { recursive: true });
const site = await serveStatic(fileURLToPath(new URL('..', import.meta.url)), '/');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', (error) => console.error('PAGE ERROR', error.message));
page.on('console', (message) => message.type() === 'error' && console.error('CONSOLE', message.text()));

for (const { name, distance, seconds, controls } of MOMENTS) {
  if (only && !only.includes(name)) continue;
  await page.goto(`${site.url}skylance/index.html?debug`);
  if (distance !== undefined) {
    await page.evaluate(([from, time, held]) => {
      const { skylance } = window;
      skylance.start({ seed: 5 });
      const { state } = skylance;
      state.distance = from;
      while (state.stage.script[state.scriptIndex]?.at < from) state.scriptIndex += 1;
      state.player.invulnerable = 0;
      // Settle the camera, then act.
      skylance.advance(0.4);
      skylance.advance(time, held);
    }, [distance, seconds, controls ?? {}]);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, `${name}.png`) });
}
await browser.close();
site.close();
