/**
 * Render SKYLANCE moments to PNG for visual review.
 * Usage: node scripts/skylance-shots.js <outDir> [--size=960x540] [--only=name,name] [--lang=ja] [--touch]
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serveStatic } from '../e2e/static-server.js';

/**
 * Each entry flies to `distance` and then plays `seconds` with `controls`.
 * `boss` puts the boss into a phase and attack first.
 */
const MOMENTS = [
  { name: 'title' },
  { name: 'launch', distance: 30, seconds: 0.6 },
  { name: 'wave', distance: 85, seconds: 3.4, controls: { fire: true, x: 0.15 } },
  { name: 'boost', distance: 420, seconds: 0.5, controls: { boost: true, x: -0.6, y: 0.4 } },
  { name: 'roll', distance: 556, seconds: 3.2, controls: { rollLeft: true } },
  { name: 'turrets', distance: 735, seconds: 2 },
  { name: 'loop', distance: 955, seconds: 3.2 },
  { name: 'aegis', distance: 1185, seconds: 3.2, controls: { fire: true } },
  { name: 'canyon', distance: 1555, seconds: 0.9, controls: { x: 0.2 } },
  { name: 'harrow', distance: 2225, seconds: 4.4 },
  { name: 'bomb', distance: 2620, seconds: 0.25, controls: { bomb: true } },
  { name: 'rammer', distance: 3465, seconds: 4.5 },
  { name: 'gunship', distance: 4005, seconds: 3.9 },
  { name: 'boss', distance: 4900, seconds: 5 },
  { name: 'boss-wall', distance: 4900, seconds: 0.9, boss: { attack: 'wall' } },
  { name: 'boss-lantern', distance: 4900, seconds: 0.1, boss: { phase: 2, attack: 'bladeV' } },
  { name: 'boss-blade', distance: 4900, seconds: 1.6, boss: { phase: 2, attack: 'bladeH' } },
  { name: 'boss-ram', distance: 4900, seconds: 0.4, boss: { phase: 3, attack: 'ram' } },
  { name: 'boss-heart', distance: 4900, seconds: 0.4, boss: { phase: 3, attack: 'overheated' } },
];

const [out = 'test-results/skylance', ...flags] = process.argv.slice(2);
const flag = (name) => flags.find((f) => f.startsWith(`--${name}=`))?.split('=')[1];
const [width, height] = (flag('size') ?? '960x540').split('x').map(Number);
const only = flag('only')?.split(',');

mkdirSync(out, { recursive: true });
const site = await serveStatic(fileURLToPath(new URL('..', import.meta.url)), '/');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height }, locale: flag('lang') ?? 'en', hasTouch: flags.includes('--touch') });
// Broken shaders only show up in the console: report them and fail in the end.
const report = (kind, text) => {
  console.error(kind, text);
  process.exitCode = 1;
};
page.on('pageerror', (error) => report('PAGE ERROR', error.message));
page.on('console', (message) => message.type() === 'error' && report('CONSOLE', message.text()));

for (const { name, distance, seconds, controls, boss } of MOMENTS) {
  if (only && !only.includes(name)) continue;
  await page.goto(`${site.url}skylance/index.html?debug`);
  if (distance !== undefined) {
    await page.evaluate(([from, time, held, boss]) => {
      const { skylance } = window;
      skylance.start({ seed: 5 });
      const { state } = skylance;
      // Draw along the way, so that the camera and animations keep up.
      const play = (duration, controls) => {
        for (let t = 0; t < duration; t += 0.1) skylance.advance(0.1 - 1e-6, controls);
      };
      state.distance = from;
      while (state.stage.script[state.scriptIndex]?.at < from) state.scriptIndex += 1;
      state.player.invulnerable = 0;
      // Settle the camera, then act.
      play(0.4);
      if (boss) {
        play(5.4);
        const warden = state.enemies.find((e) => e.id === state.bossId);
        warden.bossPhase = boss.phase ?? 1;
        warden.parts.forEach((part, i) => { if (i < [0, 0, 2, 3][warden.bossPhase]) part.hp = 0; });
        Object.assign(warden, { hp: warden.parts.reduce((sum, part) => sum + part.hp, 0), mode: boss.attack, modeT: 0, fired: 0, aim: null });
      }
      play(time, held);
      // Smoke and spray only look right when every step is drawn.
      if (boss) for (let i = 0; i < 50; i++) skylance.advance(1 / 60 - 1e-6, held);
    }, [distance, seconds, controls ?? {}, boss]);
    if (flags.includes('--touch')) {
      await page.touchscreen.tap(width / 2, height / 3); // shows the touch controls
      await page.evaluate(() => window.skylance.advance(0.05));
    }
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(out, `${name}.png`), timeout: 120_000 });
}
await browser.close();
site.close();
