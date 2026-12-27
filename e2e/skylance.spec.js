import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { serveStatic } from './static-server.js';

const repoRoot = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');
const targets = [
  { name: 'build output', root: `${repoRoot}/dist` },
  { name: 'repository source', root: repoRoot },
];

/** How many clearly different colours a screenshot holds: a blank or flat picture has few. */
const countColours = (page, png) => page.evaluate(async (base64) => {
  const image = new Image();
  image.src = `data:image/png;base64,${base64}`;
  await image.decode();
  const canvas = new OffscreenCanvas(96, 54);
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0, 96, 54);
  const { data } = context.getImageData(0, 0, 96, 54);
  const seen = new Set();
  for (let i = 0; i < data.length; i += 4) seen.add(((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4));
  return seen.size;
}, png.toString('base64'));

test.use({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });

for (const { name, root } of targets) {
  test(`SKYLANCE flies from the ${name}`, async ({ page }, testInfo) => {
    const site = await serveStatic(root, '/flappy-bird/');
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error' && !message.text().includes('404')) problems.push(message.text());
    });
    page.on('response', (response) => {
      if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) problems.push(response.url());
    });
    const shot = (label) => page.screenshot({ path: testInfo.outputPath(`${label}.png`) });

    try {
      await page.goto(`${site.url}skylance/index.html?debug`);
      await expect(page.locator('#menu h1')).toBeVisible();
      await shot('title');

      const flown = await page.evaluate(() => {
        const { skylance } = window;
        skylance.start({ seed: 3 });
        skylance.advance(5.4, { x: 0.2, fire: true });
        return { status: skylance.state.status, distance: skylance.state.distance };
      });
      expect(flown.status).toBe('playing');
      expect(flown.distance).toBeGreaterThan(150);
      expect(await countColours(page, await shot('flying'))).toBeGreaterThan(100);

      await page.evaluate(() => {
        const { skylance } = window;
        skylance.state.distance = skylance.state.stage.length;
        skylance.advance(1.5);
      });
      await expect(page.locator('#game')).toHaveAttribute('data-status', 'playing');
      expect(await countColours(page, await shot('boss'))).toBeGreaterThan(60);
      expect(problems).toEqual([]);
    } finally {
      site.close();
    }
  });
}

test('SKYLANCE starts from the keyboard and pauses', async ({ page }) => {
  const site = await serveStatic(repoRoot, '/flappy-bird/');
  try {
    await page.goto(`${site.url}skylance/index.html`);
    await expect(page.locator('#menu h1')).toBeVisible();
    await page.keyboard.press('Space');
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'playing');
    await page.keyboard.press('KeyP');
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'paused');
  } finally {
    site.close();
  }
});
