import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { serveStatic } from './static-server.js';

const repoRoot = fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, '');

// Pages can publish either the build output or the repository itself, depending
// on the "Source" setting. The game has to work from both, under a sub path.
const targets = [
  { name: 'build output', root: `${repoRoot}/dist` },
  { name: 'repository source', root: repoRoot },
];

for (const { name, root } of targets) {
  test(`renders and plays from the ${name}`, async ({ page }, testInfo) => {
    expect(existsSync(`${root}/index.html`), 'run `npm run build` first').toBe(true);
    const site = await serveStatic(root, '/flappy-bird/');
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('response', (response) => {
      const isFavicon = response.url().endsWith('/favicon.ico');
      if (response.status() >= 400 && !isFavicon) {
        problems.push(`${response.status()} ${new URL(response.url()).pathname}`);
      }
    });
    const shot = (label) => page.screenshot({ path: testInfo.outputPath(`${label}.png`) });

    try {
      await page.goto(site.url, { waitUntil: 'networkidle' });
      await shot('ready');
      expect(problems).toEqual([]);

      // Stylesheet applied.
      await expect(page.locator('#stage')).toHaveCSS('position', 'relative');

      // Sky at the top, ground at the bottom.
      const pixels = await page.locator('#game').evaluate((canvas) => {
        const ctx = canvas.getContext('2d');
        const at = (y) => [...ctx.getImageData(canvas.width / 2, canvas.height * y, 1, 1).data];
        return { sky: at(0.02), ground: at(0.98) };
      });
      expect(pixels.sky[2]).toBeGreaterThan(pixels.sky[0]);
      expect(pixels.ground[0]).toBeGreaterThan(pixels.ground[2]);

      await page.keyboard.press('Space');
      await expect(page.locator('#stage')).toHaveAttribute('data-status', 'playing');
      await page.waitForTimeout(350);
      await shot('playing');

      await expect(page.locator('#overlay-title')).toHaveText('Game Over');
      await page.waitForTimeout(250);
      await shot('over');
      expect(problems).toEqual([]);
    } finally {
      site.close();
    }
  });
}
