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

/** The briefing waits for the first 3D picture at full quality, which alone takes seconds without a GPU. */
const LOADED = { timeout: 30_000 };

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
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  try {
    await page.goto(`${site.url}skylance/index.html`);
    await expect(page.locator('#menu h1')).toBeVisible();
    // The first time there is a story: chart, two scenes skipped at once, briefing.
    const screen = page.locator('#menu');
    await page.keyboard.press('Space');
    await expect(screen).toHaveAttribute('data-screen', 'chart');
    await page.keyboard.press('Enter');
    await expect(screen).toHaveAttribute('data-screen', 'story');
    await expect(page.locator('.story-text')).toContainText('For eleven years');
    await page.keyboard.press('Escape');
    await expect(screen).toHaveAttribute('data-screen', 'briefing');
    await page.keyboard.press('Enter');
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'playing', LOADED);

    // From then on two confirms are enough: the briefing waits for the loading, then starts by itself.
    await page.reload();
    await expect(page.locator('#menu h1')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(screen).toHaveAttribute('data-screen', 'chart');
    await page.keyboard.press('Enter');
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'playing', LOADED);
    await expect(page.locator('#view')).toHaveCSS('opacity', '1');
    await page.keyboard.press('KeyP');
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'paused');
    expect(await countColours(page, await page.screenshot())).toBeGreaterThan(60);
    expect(problems).toEqual([]);
  } finally {
    site.close();
  }
});

test.describe('SKYLANCE interface', () => {
  let site;
  test.beforeAll(async () => { site = await serveStatic(repoRoot, '/flappy-bird/'); });
  test.afterAll(() => site.close());
  // Cheap graphics: these tests look at the interface, and CI draws in software.
  const open = (page, query = '?debug&quality=4&scale=0.4') => test.step('open', () => page.goto(`${site.url}skylance/index.html${query}`));
  const fly = (page) => test.step('fly', () => page.evaluate(() => {
    window.skylance.start({ seed: 3 });
    window.skylance.advance(0.1);
  }));
  /** From the title into flight as somebody who knows the story. */
  const heard = { seen: ['coast-lamps', 'coast-hangar'], last: 'coast' };
  const knowTheStory = (page) => page.addInitScript((journey) => localStorage.setItem('skylance.journey', JSON.stringify(journey)), heard);
  const launch = (page) => test.step('launch', async () => {
    for (const name of ['Launch', 'Fly', 'Take off']) await page.getByRole('button', { name, exact: true }).tap();
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'playing');
  });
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

  /** Texts that leave the screen or their box. */
  const outside = (page) => page.evaluate(async () => {
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); // let the animations end
    const visible = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true });
    const scrolls = (e) => e.closest('.scroll');
    return [...document.querySelectorAll('#hud :not(.aim *, .stripes, .sr-only), #touch *, #menu *')].filter((e) => {
      const speaks = [...e.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.data.trim());
      if (!speaks || e.closest('svg, .sr-only, .aim, .banner.warning') || !visible(e) || getComputedStyle(e).clipPath === 'inset(50%)') return false;
      const box = e.getBoundingClientRect();
      if (box.left < -1 || box.right > innerWidth + 1) return true;
      if (!scrolls(e) && (box.top < -1 || box.bottom > innerHeight + 1)) return true;
      return getComputedStyle(e).display !== 'inline' && e.scrollWidth > e.clientWidth + 1;
    }).map((e) => `${e.className || e.tagName}: ${e.textContent.trim().slice(0, 30)}`);
  });

  const sizes = [[390, 844], [320, 568], [844, 390], [667, 375], [960, 540], [800, 1000], [1920, 1080]];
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
      const inspect = async (name) => problems.push(...(await outside(page)).map((text) => `${name} ${text}`));
      for (const screen of ['settings', 'controls']) {
        await page.locator(`[data-act="${screen}"]`).click();
        for (const tab of screen === 'controls' ? await page.locator('.tab').all() : [null]) {
          await tab?.click();
          await inspect(screen);
        }
        await page.keyboard.press('Escape');
      }
      await inspect('title');
      const go = (action) => page.locator(`[data-act="${action}"]:visible`).first().click();
      await go('chart');
      await inspect('chart');
      await go('fly');
      const story = async (when) => {
        const lines = await page.evaluate(async (part) => {
          const { scenesOf } = await import('./src/ui/story/index.js');
          return scenesOf('coast', part).flatMap((scene) => scene.lines).length;
        }, when);
        for (let i = 0; i < lines; i++) {
          await expect(page.locator('.story')).toBeVisible();
          await inspect(`story ${when} ${i}`);
          if (i === lines - 2) {
            await go('story-log');
            await inspect(`log ${when}`);
            await go('story-log');
          }
          await page.keyboard.press('ArrowRight');
        }
      };
      await story('before');
      await expect(page.locator('.briefing')).toBeVisible();
      await inspect('briefing');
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
        run(6.1);
      });
      await expect(page.locator('.results')).toBeVisible();
      await inspect('results');
      await go('onwards');
      await story('after');
      await expect(page.locator('.voyage')).toBeVisible();
      await inspect('chart with a record');
      expect(problems).toEqual([]);
    });
  }

  test('the story of stages still to come fits as well', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    await page.addStyleTag({ content: '#view { width: 32px !important; height: 18px !important; }' });
    const problems = [];
    for (const language of ['en', 'ja']) {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const lines = await page.evaluate(async (value) => {
          const [{ settings }, { localize }, { scenesOf }, { createStory, STORY_SCREEN }, { STAGES }, { PLACES }] = await Promise.all(
            ['ui/settings', 'ui/i18n', 'ui/story/index', 'ui/story/player', 'sim/stage', 'ui/places'].map((name) => import(new URL(`src/${name}.js`, document.baseURI))),
          );
          settings.language = value;
          document.documentElement.lang = value;
          const menu = document.querySelector('#menu');
          menu.innerHTML = STORY_SCREEN;
          menu.dataset.screen = 'story';
          localize(menu);
          const scenes = PLACES.filter(({ id }) => !STAGES.some((stage) => stage.id === id)).flatMap(({ id }) => [...scenesOf(id, 'before'), ...scenesOf(id, 'after')]);
          const nothing = () => {};
          window.story = scenes.length && createStory(menu.querySelector('.story'), { scenes, onDone: nothing, onSpeak: nothing, onSound: nothing, onMusic: nothing, instant: true });
          return scenes.flatMap((scene) => scene.lines).length;
        }, language);
        for (let i = 0; i < lines; i++) {
          problems.push(...(await outside(page)).map((text) => `${language} ${width}x${height} ${i} ${text}`));
          if (i < lines - 1) await page.evaluate(() => window.story.next());
        }
      }
    }
    expect(problems).toEqual([]);
  });

  for (const [width, height, side] of [[390, 844, 'left'], [360, 640, 'right'], [320, 568, 'left'], [844, 390, 'left'], [667, 375, 'right'], [932, 430, 'left'], [960, 540, 'left'], [1024, 768, 'right'], [1280, 720, null], [1024, 700, null], [800, 1000, null], [600, 800, null]]) {
    test(`nothing covers the aim or the thumbs at ${width}x${height}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: Boolean(side), locale: 'en-US' });
      const page = await context.newPage();
      if (side) await page.addInitScript((touchSide) => localStorage.setItem('skylance.settings', JSON.stringify({ touchSide })), side);
      await open(page);
      // Only boxes on the page count here. Drawing the world is what takes the time in CI, so these steps only move the camera and the interface.
      await page.evaluate(() => { window.run = (seconds, controls) => window.skylance.advance(seconds, controls, { draw: false }); });
      // Every system brings its own font: the layout has to hold with a wide one.
      await page.addStyleTag({ content: ':root { font-family: "DejaVu Sans", Verdana, sans-serif !important; }' });
      const launch = page.getByRole('button', { name: 'Launch' });
      if (side) await launch.tap(); // makes it a touch device
      else await launch.click();
      const covered = (panels, clear, gap = 0) => page.evaluate(([over, under, apart]) => {
        const boxes = (selector) => [...document.querySelectorAll(selector)].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
          .map((e) => ({ name: e.getAttribute('class'), box: e.getBoundingClientRect() }));
        const found = [];
        for (const a of boxes(over)) for (const b of boxes(under)) {
          if (a.box.left < b.box.right + apart && b.box.left < a.box.right + apart && a.box.top < b.box.bottom + apart && b.box.top < a.box.bottom + apart) found.push(`${a.name} over ${b.name}`);
        }
        return { shown: boxes(over).length, found };
      }, [panels, clear, gap]);
      const aim = '.reticle, .pad';

      await page.evaluate(() => {
        const { start, state } = window.skylance;
        start({ seed: 3 });
        window.run(1.2);
        state.events.push({ type: 'message', speaker: 'mara', text: 'The lantern sweeps the marked zone. Stay out of it.' });
        window.run(0.3);
      });
      await expect(page.locator('.banner.intro.on')).toBeVisible();
      expect(await covered('.banner', aim, 2)).toEqual({ shown: 1, found: [] });
      // Card and radio together would reach down to the aim: the radio waits until the card has faded.
      const spoke = await page.evaluate(() => {
        const card = document.querySelector('.banner.intro');
        const radio = document.querySelector('.radio');
        let early = false;
        for (let i = 0; i < 80 && card.matches('.on, .leaving'); i++) {
          early ||= radio.classList.contains('on');
          window.run(0.05);
        }
        return { early, after: radio.classList.contains('on') };
      });
      expect(spoke).toEqual({ early: false, after: true });
      await page.evaluate(() => window.run(0.2));
      await expect(page.locator('.hints.on')).toBeVisible();
      expect(await covered('.hints', `${aim}, .hud-status, .hud-score, .hud-lives, .radio.on`)).toEqual({ shown: 1, found: [] });

      // Wherever the stick is held from the launch on, and on the way from one place to the next.
      const met = await page.evaluate(() => {
        const { start, state } = window.skylance;
        const places = [[0, -1], [0, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [-1, 1], [-1, -1], [0, 0]];
        const found = new Set();
        const look = (when) => {
          const markers = [...document.querySelectorAll('.reticle')].map((e) => e.getBoundingClientRect());
          for (const panel of document.querySelectorAll('.radio.on, .banner.on, .hints.on')) {
            // The hints are on, but not to be seen, while a card shows.
            if (panel.matches('.hints') && document.querySelector('.banner:is(.on, .leaving)')) continue;
            const a = panel.getBoundingClientRect();
            if (markers.some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)) found.add(`${when}: ${panel.className}`);
          }
        };
        const fly = (x, y, steps, when) => {
          for (let i = 0; i < steps; i++) {
            state.player.invulnerable = 9;
            if (!document.querySelector('.radio.on')) state.events.push({ type: 'message', speaker: 'mara', text: 'The lantern sweeps the marked zone. Stay out of it.' });
            window.run(0.099, { x, y });
            look(when);
          }
        };
        for (const [x, y] of places) {
          start({ seed: 3 });
          fly(x, y, 50, `launch ${x},${y}`);
        }
        for (const [x, y] of places) fly(x, y, 16, `turn to ${x},${y}`);
        start({ seed: 3 });
        state.player.laserLevel = 2; // a second row beside the meters
        window.run(4.2);
        return [...found];
      });
      expect(met).toEqual([]);

      // Climbing straight away takes the aim to the top while the hints still show.
      await page.evaluate(() => {
        for (let i = 0; i < 12; i++) {
          window.skylance.state.player.invulnerable = 9;
          window.run(0.099, { x: 0, y: 1 });
        }
        window.skylance.state.events.push({ type: 'message', speaker: 'mara', text: 'The lantern sweeps the marked zone. Stay out of it.' });
        window.run(0.05, { x: 0, y: 1 });
      });
      expect(await covered('.hints, .radio', aim, 2)).toEqual({ shown: 2, found: [] });
      expect(await covered('.hints', '.hud-status, .hud-score, .hud-lives, .hud-centre, .radio.on')).toEqual({ shown: 1, found: [] });

      // Low in the middle, out in the corners and straight up the craft and the aim come closest to the read-outs.
      const flyTo = (x, y) => page.evaluate(([dx, dy]) => {
        const { state, project } = window.skylance;
        state.stage = { ...state.stage, script: [] };
        for (let i = 0; i < 20; i++) {
          state.player.invulnerable = 9;
          window.run(0.099, { x: dx, y: dy });
        }
        if (!document.querySelector('.radio.on')) state.events.push({ type: 'message', speaker: 'mara', text: 'The lantern sweeps the marked zone. Stay out of it.' });
        window.run(0.05, { x: dx, y: dy });
        // A stand-in as large as the craft on the screen: 3.3 m to each wing tip, and in a bank they reach almost as far up and down.
        const { x: px, y: py, z } = state.player;
        const [left, right] = [project({ x: px - 3.3, y: py, z }), project({ x: px + 3.3, y: py, z })];
        const [top, bottom] = [project({ x: px, y: py + 3.1, z }), project({ x: px, y: py - 3.1, z })];
        document.querySelector('.craft-box')?.remove();
        const box = Object.assign(document.createElement('div'), { className: 'craft-box' });
        box.style.cssText = `position:absolute;left:${left.x}px;top:${top.y}px;width:${right.x - left.x}px;height:${bottom.y - top.y}px`;
        document.querySelector('#game').append(box);
      }, [x, y]);
      const covers = [];
      for (const [x, y] of [[0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1], [-1, 1], [-1, 0], [-1, -1]]) {
        await flyTo(x, y);
        const { shown, found } = await covered('.radio', `${aim}, .craft-box, .hud-status, .hud-pause, .hud-centre`);
        expect(shown).toBe(1);
        covers.push(...found.map((text) => `${x},${y}: ${text}`));
      }
      expect(covers).toEqual([]);

      // Shots may be in the air when the boss is announced or a new craft takes over: the aim, the craft and the meters stay free, also straight up where the aim is highest.
      // Browsers round differently, so the cards need two pixels to spare.
      const hidden = [];
      for (const [x, y] of [[0, 1], [0, -1]]) {
        await flyTo(x, y);
        for (const [card, event] of [['.banner.warning', { type: 'boss' }], ['.banner.alert', { type: 'playerDown', lives: 2, x: 0, y: 12, z: 0 }]]) {
          await page.evaluate(([dx, dy, event]) => {
            const { state } = window.skylance;
            Object.assign(state, { score: 1234567, hits: 123 });
            state.events.push(event);
            window.run(0.05, { x: dx, y: dy });
          }, [x, y, event]);
          const { shown, found } = await covered(card, `${aim}, .craft-box, .hud-score, .hud-status, .hud-lives, .hud-pause, .hud-centre, .radio.on`, 2);
          expect(shown).toBe(1);
          hidden.push(...found.map((text) => `${x},${y}: ${text}`));
          // The words stay inside their band and on the screen.
          expect(await page.locator(card).evaluate((band) => {
            const { left, right, top, bottom } = band.getBoundingClientRect();
            const range = document.createRange();
            return [...band.querySelectorAll('h2, p')].filter((line) => {
              range.selectNodeContents(line);
              const text = range.getBoundingClientRect();
              return text.left < left || text.right > right || text.top < top - 4 || text.bottom > bottom + 4;
            }).length;
          })).toBe(0);
        }
      }
      expect(hidden).toEqual([]);

      // Popups keep clear of every read-out, wherever their cause is: ahead, beside, behind, or already left behind.
      await page.evaluate(() => window.run(3.5)); // the cards are gone
      const popped = await page.evaluate(() => {
        const { state } = window.skylance;
        const found = new Set();
        let seen = 0;
        const look = (when) => {
          const boxes = (selector) => [...document.querySelectorAll(selector)].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => [e.className, e.getBoundingClientRect()]);
          const panels = boxes('.hud-score, .hud-centre, .hud-lives, .hud-pause, .hud-status, .toast, .radio.on, .hints.on, .banner.on, .pad');
          for (const [name, a] of boxes('.pop span').map(([, box]) => ['pop', box])) {
            seen += 1;
            if (a.left < 0 || a.right > innerWidth) found.add(`${when}: ${name} leaves the screen`);
            for (const [panel, b] of panels) if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) found.add(`${when}: over ${panel}`);
          }
        };
        const animated = () => document.querySelectorAll('.pop span').forEach((e) => e.getAnimations().forEach((move) => { move.pause(); }));
        for (const [x, y, ahead] of [[0, 0, -4], [0, 0, 2], [-9, -4, 3], [9, -4, 3], [-14, 0, -6], [14, 3, -20], [-6, -5, 12], [6, 8, 12], [-12, 9, 25], [12, 14, 25], [0, 16, 30], [0, 2, 40]]) {
          document.querySelector('.pops').replaceChildren();
          const { x: px, y: py, z: pz } = state.player;
          const at = { x: px + x, y: py + y, z: pz - ahead };
          state.player.invulnerable = 9;
          state.events.push({ type: 'gate', index: 0, passed: 1, count: 6, ...at }, { type: 'partDown', id: 1, enemy: 'undertow', part: 'heart0', score: 500, ...at }, { type: 'formation', bonus: 600, ...at },
            { type: 'message', speaker: 'mara', text: 'The lantern sweeps the marked zone. Stay out of it.' });
          for (let i = 0; i < 9; i++) {
            window.run(0.099);
            animated();
            // The game's clock runs ahead of the browser's: put the animation where it would be.
            document.querySelectorAll('.pop span').forEach((e) => e.getAnimations().forEach((move) => { move.currentTime = Math.min((i + 1) * 99, move.effect.getComputedTiming().endTime - 1); }));
            look(`${x},${y},${ahead}`);
          }
        }
        return { seen: seen > 100, found: [...found] };
      });
      expect(popped).toEqual({ seen: true, found: [] });

      // In the boss fight the gauge of the boss stays in sight, too.
      await page.evaluate(() => {
        const { state } = window.skylance;
        state.distance = state.stage.length;
        // Until the boss has risen the camera watches the water, not the aim.
        for (let i = 0; i < 80; i++) {
          state.player.invulnerable = 9;
          window.run(0.099, { x: 0, y: 1 });
        }
        state.events.push({ type: 'playerDown', lives: 2, x: 0, y: 12, z: 0 });
        window.run(0.05, { x: 0, y: 1 });
      });
      // It fades in, so it takes a frame to count as shown.
      await expect.poll(async () => (await covered('.boss-gauge', '.none')).shown).toBe(1);
      expect(await covered('.banner.alert', `${aim}, .boss-gauge, .hud-score, .hud-status, .hud-lives, .hud-pause, .radio.on`, 2)).toEqual({ shown: 1, found: [] });
      await context.close();
    });
  }

  test('turning the phone keeps the flight and lets go of every button', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, locale: 'en-US' });
    const page = await context.newPage();
    await knowTheStory(page);
    await open(page);
    await launch(page);
    const touch = (type, id, clientX, clientY) => page.evaluate(([name, init]) => {
      document.elementFromPoint(init.clientX, init.clientY).dispatchEvent(new PointerEvent(name, { ...init, pointerType: 'touch', bubbles: true, cancelable: true }));
    }, [type, { pointerId: id, clientX, clientY }]);
    const centre = async (name) => {
      const box = await page.getByRole('button', { name, exact: true }).boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    };
    await advance(page, 0.1);
    await touch('pointerdown', 101, 60, 740);
    await touch('pointermove', 101, 110, 740);
    await touch('pointerdown', 102, ...await centre('Boost'));
    expect((await advance(page, 0.3)).boosting).toBe(true);

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('.pad.held, .stick.on')).toHaveCount(0);
    const turned = await advance(page, 0.4);
    expect(turned).toMatchObject({ status: 'playing', boosting: false, rolling: false });
    // The old fingers are still down: moving or lifting them does nothing.
    await touch('pointermove', 101, 200, 300);
    await touch('pointerup', 101, 200, 300);
    await touch('pointerup', 102, 400, 200);
    const settled = await advance(page, 0.6);
    expect(settled).toMatchObject({ boosting: false, rolling: false });
    expect(Math.abs(settled.x - turned.x)).toBeLessThan(1);
    for (const name of ['Fire, hold to charge', 'Boost', 'Brake', 'Smart bomb', 'Barrel roll', 'Pause']) {
      const [x, y] = await centre(name);
      expect(x > 0 && x < 844 && y > 0 && y < 390, name).toBe(true);
    }
    await touch('pointerdown', 103, ...await centre('Boost'));
    expect((await advance(page, 0.2)).boosting).toBe(true);
    await touch('pointerup', 103, ...await centre('Boost'));
    await context.close();
  });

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

  test('in the storm a hint and a sign teach the lightning, and an eel gets no bar', async ({ browser }) => {
    for (const [width, height, locale] of [[1280, 720, 'en-US'], [667, 375, 'en-US'], [667, 375, 'ja-JP'], [360, 640, 'en-US'], [360, 640, 'ja-JP']]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 700, locale });
      const page = await context.newPage();
      await open(page);
      await page.waitForFunction(() => window.skylance);
      const seen = await page.evaluate(() => {
        const { start, state, advance } = window.skylance;
        start({ seed: 3, stage: 'canopy' });
        const fly = (seconds, input = {}) => {
          for (let t = 0; t < seconds; t += 0.05) {
            state.player.invulnerable = 9;
            advance(0.05, input, { draw: false });
          }
        };
        const until = (met) => {
          for (let i = 0; i < 400 && !met(); i++) fly(0.05);
          return met();
        };
        const find = (name) => document.querySelector(name);
        const meets = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const sign = () => (find('.sign').hidden ? '' : find('.sign').className);
        const seen = {};
        state.distance = 860;
        until(() => state.bolts.length > 0);
        fly(0.4);
        seen.follows = sign();
        seen.hint = find('.hints').classList.contains('on') && find('.hints').childElementCount;
        const hint = find('.hints').getBoundingClientRect();
        const boxes = [...document.querySelectorAll('.hud-score, .hud-lives, .hud-pause, .hud-status')].map((e) => e.getBoundingClientRect());
        seen.free = !boxes.some((box) => box.width && meets(hint, box)) && hint.left >= 0 && hint.right <= innerWidth;
        until(() => state.bolts[0]?.locked);
        fly(0.1);
        seen.locked = sign();
        until(() => !state.bolts.length);
        seen.after = sign();
        state.distance = 1560;
        seen.eel = until(() => state.enemies.some((e) => e.type === 'eel')) && find('[data-id="boss"]').hidden;
        return seen;
      });
      expect(seen, `${width}x${height} ${locale}`).toEqual({ follows: 'sign bolt', hint: 2, free: true, locked: 'sign bolt hot', after: '', eel: true });
      await context.close();
    }
  });

  test('in the valley a hint and a sign teach the light', async ({ browser }) => {
    for (const [width, height, locale] of [[1280, 720, 'en-US'], [667, 375, 'en-US'], [667, 375, 'ja-JP'], [360, 640, 'en-US'], [360, 640, 'ja-JP']]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 700, locale });
      const page = await context.newPage();
      await open(page);
      await page.waitForFunction(() => window.skylance);
      const seen = await page.evaluate(() => {
        const { start, state, advance } = window.skylance;
        start({ seed: 3, stage: 'valley' });
        const fly = (seconds, input = {}) => {
          for (let t = 0; t < seconds; t += 0.05) {
            state.player.invulnerable = 9;
            advance(0.05, input, { draw: false });
          }
        };
        const find = (name) => document.querySelector(name);
        const boxes = (names) => [...document.querySelectorAll(names)].map((e) => e.getBoundingClientRect()).filter((box) => box.width);
        const meets = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const sign = () => (find('.sign').hidden ? '' : `${find('.sign').className} ${find('.sign u').style.transform !== ''}`);
        const seen = {};
        fly(14.5);
        seen.hint = find('.hints').classList.contains('on') && find('.hints').childElementCount;
        const hint = find('.hints').getBoundingClientRect();
        seen.free = !boxes('.hud-score, .hud-lives, .hud-pause, .hud-status').some((box) => meets(hint, box)) && hint.left >= 0 && hint.right <= innerWidth;
        seen.before = sign();
        fly(1.4, { fire: true });
        seen.drawn = sign();
        fly(1.3, { fire: true });
        seen.angry = sign();
        fly(0.1);
        seen.after = sign();
        return seen;
      });
      expect(seen, `${width}x${height} ${locale}`).toEqual({ hint: 2, free: true, before: '', drawn: 'sign true', angry: 'sign hot true', after: '' });
      await context.close();
    }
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
    await expect(page.locator('.rank .next')).toHaveText('Complete the mission for a better rank');
    await page.getByRole('button', { name: 'Chart' }).click();
    await expect(page.locator('.medals .chosen')).toContainText('4,321');
    await page.keyboard.press('Escape');
    await expect(page.locator('#menu .best')).toContainText('004321');
  });

  test('a cleared stage tells what happened next, once, and keeps its rank on the chart', async ({ page }) => {
    await knowTheStory(page);
    await open(page);
    await fly(page);
    await page.evaluate(() => {
      const { state, advance: run } = window.skylance;
      Object.assign(state, { score: 48250, hits: 112, status: 'clear' });
      Object.assign(state.stats, { shotsFired: 400, shotsHit: 180, enemiesSpawned: 95, formations: 17, maxChain: 4, damageTaken: 80 });
      state.events.push({ type: 'clear' });
      run(6.1);
    });
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('.story-text')).toContainText('The Warden goes down');
    await page.locator('.story').click({ position: { x: 300, y: 200 } });
    await expect(page.locator('.figure.speaks')).toHaveAttribute('data-mood', 'laugh');
    await expect(page.locator('.story-name')).toContainText('TOBI');
    await page.keyboard.press('ArrowUp');
    await expect(page.locator('.story-log dd')).toHaveCount(2);
    await page.keyboard.press('Escape'); // closes the log, not the story
    await expect(page.locator('.story-log')).toBeHidden();
    await page.getByRole('button', { name: 'Skip' }).click();

    // The way on is open.
    await expect(page.getByRole('button', { name: /^SUNKEN REEF/ })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('button', { name: 'AZURE COAST, completed' })).toBeFocused();
    await expect(page.locator('.medals').getByLabel('Rank A')).toBeVisible();
    // Unknown places can be looked at, but not flown to.
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.place-name')).toHaveText('Unknown waters');
    await expect(page.getByRole('button', { name: 'Fly', exact: true })).toBeDisabled();
    await page.keyboard.press('Enter');
    await expect(page.locator('#menu')).toHaveAttribute('data-screen', 'chart');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.getByRole('button', { name: 'Story' }).click();
    await expect(page.locator('.story-text')).toContainText('For eleven years');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await expect(page.locator('.briefing')).toBeVisible(); // no story again
  });

  test('after the reef the story goes on, and the next place is announced but closed', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('skylance.records', localStorage.getItem('skylance.records') ?? JSON.stringify({ coast: { normal: { score: 100, rank: 'C', cleared: true } } }));
    });
    await open(page);
    await page.evaluate(() => {
      window.skylance.start({ seed: 3, stage: 'reef' });
      const { state, advance: run } = window.skylance;
      run(0.1);
      Object.assign(state, { score: 52300, hits: 120, status: 'clear' });
      Object.assign(state.stats, { shotsFired: 400, shotsHit: 160, enemiesSpawned: 89, formations: 9, maxChain: 2, damageTaken: 60 });
      state.events.push({ type: 'clear' });
      run(6.1);
    });
    const result = page.locator('.results');
    await expect(result).toContainText('SUNKEN REEF');
    await expect(result).not.toContainText(/warden|coast/i);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('.story-text')).toContainText('Undertow');
    for (let i = 0; i < 3 && await page.locator('.story').isVisible(); i++) await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page.getByRole('button', { name: 'SPORE VALLEY, still closed' })).toBeFocused();
    await expect(page.locator('.place-name')).toHaveText('SPORE VALLEY');
    await expect(page.getByRole('button', { name: 'Fly', exact: true })).toBeDisabled();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('button', { name: 'SUNKEN REEF, completed' })).toBeFocused();
    await expect(page.locator('.medals .chosen')).toContainText('52,300');
    await expect(page.getByRole('button', { name: 'Fly', exact: true })).toBeEnabled();
  });

  test('the reef can be lost, tried again, restarted and left for the coast', async ({ page }) => {
    test.slow(); // it loads two whole stages
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await open(page);
    /** Fly without a picture until something of this kind is there, then draw it. */
    const meet = (type, id = null) => page.evaluate(([kind, reused]) => {
      const { state, advance: run } = window.skylance;
      let found = null;
      for (let i = 0; i < 3600 && !found; i++) {
        run(1 / 60, {}, { draw: false });
        state.player.shield = 100;
        found = state.enemies.find((enemy) => enemy.type === kind);
      }
      if (reused !== null) found.id = reused;
      run(1 / 60);
      return found.id;
    }, [type, id]);
    await page.evaluate(async () => {
      await window.skylance.view.prepare('reef');
      window.skylance.start({ seed: 5, stage: 'reef' });
    });
    const first = await meet('jelly');
    // A new game counts its ids from the start again: the same one may now be another creature.
    await page.evaluate(() => window.skylance.start({ seed: 6, stage: 'reef' }));
    await meet('anemone', first);
    await page.evaluate(() => {
      const { state, advance: run } = window.skylance;
      Object.assign(state, { status: 'over' });
      state.events.push({ type: 'over' });
      run(2);
    });
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'playing');
    await meet('anemone');
    await page.keyboard.press('KeyP');
    await page.getByRole('button', { name: 'Restart mission' }).click();
    await meet('anemone');
    await page.evaluate(async () => {
      await window.skylance.view.prepare('coast');
      window.skylance.start({ seed: 5, stage: 'coast' });
      window.skylance.advance(1);
      await window.skylance.view.prepare('reef');
      window.skylance.start({ seed: 5, stage: 'reef' });
    });
    await meet('anemone', first);
    expect(problems).toEqual([]);
  });

  test('the briefing shows how a stage loads, and tries again when that fails', async ({ page }) => {
    await knowTheStory(page);
    await open(page);
    await page.evaluate(() => {
      window.skylance.view.prepare = (stage, onProgress) => new Promise((resolve, reject) => { window.load = { stage, onProgress, resolve, reject }; });
    });
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    const bar = page.getByRole('progressbar');
    await expect(bar).toHaveAttribute('aria-valuenow', '0');
    expect(await page.evaluate(() => window.load.stage)).toBe('coast');
    await page.evaluate(() => {
      window.load.onProgress(0.42);
      window.skylance.advance(0);
    });
    await expect(bar).toHaveAttribute('aria-valuenow', '42');
    await page.evaluate(() => window.load.reject(new Error('offline')));
    await expect(page.locator('.loading')).toContainText('could not be loaded');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'title');
    await expect(page.locator('.loading')).toContainText('Taking off as soon as');
    await page.evaluate(() => window.load.resolve());
    await expect(page.locator('#game')).toHaveAttribute('data-status', 'playing');
  });

  for (const [name, viewport] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }]]) {
    test(`every action is reachable by touch in ${name}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport, hasTouch: true, locale: 'en-US' }); // isMobile is Chromium and WebKit only
      const page = await context.newPage();
      await knowTheStory(page);
      await open(page);
      await launch(page);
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

  test('one endless pixel does not turn the picture white', async ({ page }) => {
    await open(page, '');
    const rise = await page.evaluate(async () => {
      const THREE = await import('three');
      const { createPost } = await import(new URL('src/view/world/post.js', location.href).href);
      const [width, height] = [240, 136];
      const renderer = new THREE.WebGLRenderer();
      renderer.setSize(width, height, false);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0.05, 0.1, 0.15);
      const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0, 2);
      const material = new THREE.ShaderMaterial({
        uniforms: { uZero: { value: 0 }, uCase: { value: 0 } },
        vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uZero, uCase;
          void main() { gl_FragColor = vec4(uCase < 0.5 ? 0.1 : uCase < 1.5 ? 1.0 / uZero : uCase < 2.5 ? uZero / uZero : 60000.0); }`,
      });
      // As large as one texel of the bright pass, so that it cannot slip between two of them.
      const spot = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), material);
      spot.position.z = -1;
      scene.add(spot);
      const post = createPost(renderer, scene, camera);
      post.setSize(width, height, 1);
      const gl = renderer.getContext();
      const pixels = new Uint8Array(width * height * 4);
      const brightness = (which) => {
        material.uniforms.uCase.value = which;
        post.render({ blur: 0, mood: 0 });
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        return pixels.reduce((sum, value) => sum + value, 0) / pixels.length;
      };
      const usual = brightness(0);
      return { usual, endless: brightness(1) - usual, notANumber: brightness(2) - usual, huge: brightness(3) - usual };
    });
    expect(rise.usual).toBeGreaterThan(70);
    for (const kind of ['endless', 'notANumber', 'huge']) expect(Math.abs(rise[kind]), kind).toBeLessThan(2);
  });

  test('a gamepad runs the menu and flies', async ({ page }) => {
    await page.addInitScript(() => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
      const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons };
      navigator.getGamepads = () => [pad];
      window.pad = { pad, press: (i, on) => { buttons[i] = { pressed: on, value: on ? 1 : 0 }; } };
    });
    await knowTheStory(page);
    await open(page, '');
    const button = (i, on) => page.evaluate(([index, value]) => window.pad.press(index, value), [i, on]);
    const game = page.locator('#game');
    await button(0, true);
    await expect(page.locator('#menu')).toHaveAttribute('data-screen', 'chart');
    await button(0, false);
    await page.waitForTimeout(100);
    await button(0, true);
    await expect(game).toHaveAttribute('data-status', 'playing', LOADED);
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
