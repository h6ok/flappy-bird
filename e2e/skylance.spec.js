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

test.use({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1, locale: 'en-US' });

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

test.describe('SKYLANCE interface', () => {
  let site;
  test.beforeAll(async () => { site = await serveStatic(repoRoot, '/flappy-bird/'); });
  test.afterAll(() => site.close());
  // Cheap graphics: these tests look at the interface, and CI draws in software.
  const open = (page, query = '?debug&quality=4') => test.step('open', () => page.goto(`${site.url}skylance/index.html${query}`));
  const fly = (page) => test.step('fly', () => page.evaluate(() => {
    window.skylance.start({ seed: 3 });
    window.skylance.advance(0.1);
  }));
  const advance = (page, seconds) => page.evaluate((time) => {
    window.skylance.advance(time);
    const { player, status } = window.skylance.state;
    return { x: player.x, y: player.y, rolling: player.rollT > 0, bombs: player.bombs, boosting: player.boosting, status };
  }, seconds);

  test('settings work from the keyboard alone and are remembered', async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 270 }); // only the interface matters, and small pictures are quick
    await open(page);
    await expect(page.getByRole('button', { name: 'Launch' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('button', { name: 'Difficulty: Hard' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('#menu h1')).toHaveText('Settings');
    await expect(page.getByLabel('Music')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await page.getByRole('switch', { name: /Invert/ }).focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('switch', { name: /Invert/ })).toBeChecked();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();

    await page.reload();
    await expect(page.getByRole('button', { name: 'Difficulty: Hard' })).toBeVisible();
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByLabel('Music')).toHaveValue('6');
    await expect(page.getByRole('switch', { name: /Invert/ })).toBeChecked();
  });

  test('the interface follows the browser language, and the player can change it', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 480, height: 270 }, locale: 'ja-JP' });
    const page = await context.newPage();
    await open(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.getByRole('button', { name: '出撃' })).toBeFocused();
    await page.evaluate(() => {
      window.skylance.start({ seed: 3 });
      window.skylance.advance(4);
    });
    await expect(page.locator('.radio-text')).toContainText('ランサー1');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.getByRole('button', { name: '設定' }).click();
    await page.getByRole('button', { name: '言語: 日本語' }).click();
    await expect(page.getByRole('button', { name: 'Language: English' })).toBeFocused();
    await expect(page.locator('#menu h1')).toHaveText('Settings');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('.hud-score')).toContainText('Score');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Launch' })).toBeVisible();
    await context.close();
  });

  const sizes = [[390, 844], [844, 390], [960, 540], [1920, 1080]];
  for (const [language, [width, height]] of ['en', 'ja'].flatMap((name) => sizes.map((size) => [name, size]))) {
    test(`nothing overflows at ${width}x${height} in ${language}`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 180 });
      await page.addInitScript((value) => localStorage.setItem('skylance.settings', JSON.stringify({ language: value })), language);
      await open(page);
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      // Only the interface matters: a stamp-sized picture behind it keeps this quick.
      await page.addStyleTag({ content: '#view { width: 32px !important; height: 18px !important; }' });
      await page.setViewportSize({ width, height });
      const problems = [];
      const inspect = async (name) => {
        const found = await page.evaluate(async () => {
          for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); // let the animations end
          const visible = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true });
          const scrolls = (e) => e.closest('.scroll');
          return [...document.querySelectorAll('#hud :not(.aim *, .stripes, .sr-only), #touch *, #menu *')].filter((e) => {
            const speaks = [...e.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
            if (!speaks || e.closest('svg, .sr-only, .aim, .banner.warning') || !visible(e)) return false;
            const box = e.getBoundingClientRect();
            if (box.left < -1 || box.right > innerWidth + 1) return true;
            if (!scrolls(e) && (box.top < -1 || box.bottom > innerHeight + 1)) return true;
            return getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1;
          }).map((e) => `${e.className || e.tagName}: ${e.textContent.trim().slice(0, 30)}`);
        });
        problems.push(...found.map((text) => `${name} ${text}`));
      };
      for (const screen of ['settings', 'controls']) {
        await page.locator(`[data-act="${screen}"]`).click();
        for (const tab of screen === 'controls' ? await page.locator('.tab').all() : [null]) {
          await tab?.click();
          await inspect(screen);
        }
        await page.keyboard.press('Escape');
      }
      await inspect('title');
      await page.evaluate(() => {
        const { state, start, advance: run } = window.skylance;
        start({ seed: 3 });
        run(0.3);
        state.player.shield = 20;
        state.player.laserLevel = 2;
        state.distance = state.stage.length;
        run(5);
        for (const item of ['ring', 'laser', 'bomb']) state.events.push({ type: 'item', item });
        state.events.push({ type: 'chain', count: 5, bonus: 2500, x: 0, y: 9, z: state.player.z - 50 });
        run(0.02);
      });
      await inspect('flight');
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await inspect('paused');
      await page.locator('[data-act="resume"]').click();
      await page.evaluate(() => {
        const { state, advance: run } = window.skylance;
        Object.assign(state, { score: 1234567, status: 'clear' });
        state.events.push({ type: 'clear' });
        run(4.6);
      });
      await expect(page.locator('.results')).toBeVisible();
      await inspect('results');
      expect(problems).toEqual([]);
    });
  }

  test('losing focus pauses, and the pause menu resumes or quits', async ({ page }) => {
    const game = page.locator('#game');
    await open(page);
    await fly(page);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(game).toHaveAttribute('data-status', 'paused');
    await page.keyboard.press('Enter');
    await expect(game).toHaveAttribute('data-status', 'playing');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.getByRole('button', { name: 'Quit to title' }).click();
    await expect(game).toHaveAttribute('data-status', 'title');
    await expect(page.getByRole('button', { name: 'Launch' })).toBeFocused();
  });

  test('a double tap on a direction rolls, and quick taps are never lost', async ({ page }) => {
    await open(page);
    await fly(page);
    await page.keyboard.press('KeyB');
    expect((await advance(page, 0.05)).bombs).toBe(2);
    // Sent from inside the page: a busy machine would space real presses too far apart.
    await page.evaluate(() => {
      for (const type of ['keydown', 'keyup', 'keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'ArrowRight' }));
    });
    expect((await advance(page, 0.05)).rolling).toBe(true);
  });

  test('queued radio messages are all shown', async ({ page }) => {
    await open(page);
    await fly(page);
    const lines = await page.evaluate(() => {
      const { state, advance: run } = window.skylance;
      state.stage = { ...state.stage, script: [] };
      for (const text of ['First line.', 'Second line.', 'Third line.']) state.events.push({ type: 'message', speaker: 'quill', text });
      const seen = new Set();
      for (let i = 0; i < 40; i++) {
        run(0.5, {}, { draw: false }); // only the text matters, and software rendering is slow
        if (document.querySelector('.radio.on')) seen.add(document.querySelector('.radio-text').textContent);
      }
      return [...seen];
    });
    // The stage may add lines of its own in between.
    expect(lines.filter((line) => line.endsWith(' line.'))).toEqual(['First line.', 'Second line.', 'Third line.']);
  });

  test('the result shows the run, and a record is kept', async ({ page }) => {
    await open(page);
    await fly(page);
    await test.step('crash', () => page.evaluate(() => {
      const { state, advance: run } = window.skylance;
      Object.assign(state, { score: 4321, hits: 12, lives: 0, status: 'over' });
      state.events.push({ type: 'over' });
      run(0.5);
    }));
    await expect(page.locator('#menu')).toBeHidden(); // the crash plays first
    await expect(page.locator('.aim')).toBeHidden();
    await test.step('result', () => page.evaluate(() => window.skylance.advance(1.1)));
    await expect(page.getByRole('heading', { name: 'Mission failed' })).toBeVisible();
    await expect(page.locator('#menu .total')).toContainText('4,321');
    await expect(page.locator('#menu .record')).toContainText('New record');
    await expect(page.getByLabel('Rank D')).toBeVisible();
    await page.getByRole('button', { name: 'Title' }).click();
    await expect(page.locator('#menu .best')).toContainText('004321');
  });

  for (const [name, viewport] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }]]) {
    test(`every action is reachable by touch in ${name}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport, hasTouch: true, locale: 'en-US' }); // isMobile is Chromium and WebKit only
      const page = await context.newPage();
      await open(page);
      await page.getByRole('button', { name: 'Launch' }).tap();
      await expect(page.locator('#game')).toHaveAttribute('data-status', 'playing');
      await advance(page, 0.1);
      for (const pad of ['Fire, hold to charge', 'Boost', 'Brake', 'Smart bomb', 'Barrel roll', 'Pause']) {
        const box = await page.getByRole('button', { name: pad, exact: true }).boundingBox();
        expect(Math.min(box.width, box.height), pad).toBeGreaterThanOrEqual(44);
        expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= viewport.width && box.y + box.height <= viewport.height, pad).toBe(true);
      }

      // One thumb steers while the other boosts.
      const touch = (type, id, clientX, clientY) => page.evaluate(([name, init]) => {
        const target = document.elementFromPoint(init.clientX, init.clientY);
        target.dispatchEvent(new PointerEvent(name, { ...init, pointerType: 'touch', bubbles: true, cancelable: true }));
      }, [type, { pointerId: id, clientX, clientY }]);
      const boost = await page.getByRole('button', { name: 'Boost' }).boundingBox();
      const thumb = [boost.x + boost.width / 2, boost.y + boost.height / 2];
      const y = viewport.height - 100;
      const before = await advance(page, 0.02);
      await touch('pointerdown', 101, 60, y);
      await touch('pointermove', 101, 110, y);
      await touch('pointerdown', 102, ...thumb);
      const during = await advance(page, 0.4);
      expect(during.x).toBeGreaterThan(before.x + 1);
      expect(during.boosting).toBe(true);
      await touch('pointerup', 102, ...thumb);
      const after = await advance(page, 0.1);
      expect(after.boosting).toBe(false);
      expect(after.x).toBeGreaterThan(during.x); // the other thumb still steers
      await touch('pointerup', 101, 110, y);

      await page.getByRole('button', { name: 'Barrel roll' }).tap();
      expect((await advance(page, 0.05)).rolling).toBe(true);
      await page.getByRole('button', { name: 'Smart bomb' }).tap();
      expect((await advance(page, 0.05)).bombs).toBe(2);
      await page.getByRole('button', { name: 'Pause' }).tap();
      await expect(page.locator('#game')).toHaveAttribute('data-status', 'paused');
      await context.close();
    });
  }

  test('without WebGL a message says what to do', async ({ page }) => {
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    await open(page, '');
    await expect(page.locator('#menu h1')).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('hardware or graphics acceleration');
    await expect(page.getByRole('alert')).toContainText('Firefox');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeFocused();
    await page.screenshot({ path: test.info().outputPath('unsupported.png') });
  });

  test('a gamepad runs the menu and flies', async ({ page }) => {
    await page.addInitScript(() => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
      const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons };
      navigator.getGamepads = () => [pad];
      window.pad = { pad, press: (i, on) => { buttons[i] = { pressed: on, value: on ? 1 : 0 }; } };
    });
    await open(page, '');
    const button = (i, on) => page.evaluate(([index, value]) => window.pad.press(index, value), [i, on]);
    const game = page.locator('#game');
    await button(0, true);
    await expect(game).toHaveAttribute('data-status', 'playing');
    await expect(game).toHaveAttribute('data-device', 'gamepad');
    await button(0, false);
    await page.waitForTimeout(300);
    await button(9, true);
    await expect(game).toHaveAttribute('data-status', 'paused');
    await button(9, false);
    await page.evaluate(() => { window.pad.pad.axes[1] = 1; });
    await expect(page.getByRole('button', { name: 'Resume' })).not.toBeFocused();
  });
});
