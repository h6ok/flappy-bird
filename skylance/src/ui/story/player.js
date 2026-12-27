/**
 * Shows scenes: the painted picture, whose layers drift apart a little, the
 * crew, and the words, line by line and never faster than the player wants.
 */
import { portrait, roleKey } from '../portraits.js';
import { settings } from '../settings.js';
import { t } from '../i18n.js';
import { typingSeconds } from '../radio.js';
import { createAir } from './air.js';
import { figure, setMood } from './figures.js';
import { createRng } from './paint.js';
import { PICTURES, viewOf } from './pictures.js';

const MARGIN = 0.05; // of the size of the picture, painted around it so that layers can move
const MAX_PIXELS = 1600; // longest side a layer is painted at

export const STORY_SCREEN = `
  <section class="story" role="dialog" aria-modal="true" data-t-label="story.label">
    <div class="story-stage"></div>
    <div class="story-cast" aria-hidden="true"></div>
    <div class="story-words"><p class="story-name"><b></b><span></span></p><p class="story-text"><span></span><span class="unread"></span></p><i class="story-more" aria-hidden="true"></i></div>
    <nav class="story-tools"><button type="button" class="item" data-act="story-log"><span data-t="story.log"></span></button><button type="button" class="item" data-act="story-skip"><span data-t="story.skip"></span></button></nav>
    <div class="story-log" hidden><h2 data-t="story.logTitle"></h2><dl class="scroll" tabindex="-1"></dl><button type="button" class="item" data-act="story-log"><span data-t="story.close"></span></button></div>
    <p class="sr-only" aria-live="polite"></p>
  </section>`;

/**
 * @param {HTMLElement} root a fresh STORY_SCREEN
 * @param {{ scenes: object[], onDone: () => void, onSpeak: (speaker: string, seconds: number) => void,
 *   onSound: (name: string) => void, onMusic: (name: string) => void, instant?: boolean }} options
 */
export function createStory(root, { scenes, onDone, onSpeak, onSound, onMusic, instant = false }) {
  const find = (selector) => root.querySelector(selector);
  const [stage, cast, log, list] = ['.story-stage', '.story-cast', '.story-log', '.story-log dl'].map(find);
  const [name, role] = find('.story-name').children;
  const [typed, unread] = find('.story-text').children;
  const announcer = find('[aria-live]');

  let scene = -1;
  let line = -1;
  let text = '';
  let shown = 0;
  let age = 0; // of the line
  let time = 0;
  let still = false; // the air was drawn and nothing moves
  let draw = null;
  let work = []; // what is left to paint, a layer for each frame
  let finished = false;

  /** Paint the layers of a picture for the present size of the screen; it appears when all are done. */
  function paint() {
    const { layers, air, beam, rim, tone } = PICTURES[scenes[scene].picture];
    const width = stage.clientWidth || 1;
    const height = stage.clientHeight || 1;
    const grown = 1 + MARGIN * 2;
    const density = Math.min(globalThis.devicePixelRatio || 1, 2, MAX_PIXELS / (Math.max(width, height) * grown));
    const view = viewOf(Math.round(width * grown * density), Math.round(height * grown * density));
    const picture = document.createElement('div');
    picture.className = 'story-picture';
    const canvas = (className) => {
      const element = Object.assign(document.createElement('canvas'), { className, width: view.w, height: view.h });
      picture.append(element);
      return element;
    };
    work = layers.map((layer, i) => () => {
      const element = canvas('layer');
      element.style.setProperty('--depth', layer.depth);
      layer.paint(element.getContext('2d'), createRng(i * 77 + 5), view);
    });
    work.push(() => {
      draw = createAir(canvas('air'), { air, beam }, view);
      still = false;
      stage.append(picture);
      root.style.setProperty('--rim', rim);
      root.style.setProperty('--tone', tone);
    });
    // It fades in over the one before, which can go then.
    picture.addEventListener('animationend', ({ target }) => {
      if (target === picture) while (picture.previousSibling) picture.previousSibling.remove();
    });
    if (instant) while (work.length) work.shift()();
  }

  function openScene(index) {
    scene = index;
    line = -1;
    const { cast: people, music } = scenes[scene];
    paint();
    onMusic(music);
    cast.innerHTML = people.map((speaker) => `<div class="figure" data-speaker="${speaker}">${figure(speaker)}</div>`).join('');
    cast.dataset.count = people.length;
  }

  function openLine(index) {
    line = index;
    const { speaker, mood = 'calm', text: words, sound } = scenes[scene].lines[line];
    text = words[settings.language];
    age = 0;
    shown = 0;
    root.classList.toggle('told', !speaker);
    root.classList.add('talking');
    root.classList.remove('waiting');
    root.dataset.speaker = speaker ?? '';
    name.textContent = speaker ? t(`speaker.${speaker}`) : '';
    role.textContent = speaker ? t(roleKey(speaker, scenes[scene].airborne)) : '';
    // The whole text is laid out at once, so that nothing reflows while it types.
    typed.textContent = '';
    unread.textContent = text;
    announcer.textContent = speaker ? `${name.textContent}: ${text}` : text;
    for (const element of cast.children) {
      const speaks = element.dataset.speaker === speaker;
      element.classList.toggle('speaks', speaks);
      if (speaks) setMood(element, speaker, mood);
      // Nobody keeps laughing or gaping while another one speaks.
      else if (speaker && ['laugh', 'shocked'].includes(element.dataset.mood)) setMood(element, element.dataset.speaker, 'calm');
    }
    list.insertAdjacentHTML('beforeend', `<div data-speaker="${speaker ?? ''}"><dt>${speaker ? `${portrait(speaker)}<b>${name.textContent}</b>` : ''}</dt><dd></dd></div>`);
    list.lastElementChild.querySelector('dd').textContent = text;
    if (sound) onSound(sound);
    if (speaker && /[^.…]/.test(text)) onSpeak(speaker, typingSeconds(text));
    if (instant) showAll();
  }

  function showAll() {
    shown = text.length;
    typed.textContent = text;
    unread.textContent = '';
    root.classList.remove('talking');
    root.classList.add('waiting');
  }

  function finish() {
    if (finished) return;
    finished = true;
    onDone();
  }

  /** The rest of this line at once, or the next line, or the end. */
  function next() {
    if (!log.hidden) {
      toggleLog();
      return;
    }
    if (shown < text.length) showAll();
    else if (line + 1 < scenes[scene].lines.length) openLine(line + 1);
    else if (scene + 1 < scenes.length) {
      openScene(scene + 1);
      openLine(0);
    } else finish();
  }

  function toggleLog() {
    log.hidden = !log.hidden;
    if (!log.hidden) {
      list.scrollTop = list.scrollHeight;
      list.focus({ preventScroll: true });
    } else list.blur();
    onSound(log.hidden ? 'back' : 'confirm');
  }

  let size = '';
  const observer = new ResizeObserver(() => {
    const now = `${stage.clientWidth}x${stage.clientHeight}`;
    if (now === size) return;
    const first = !size;
    size = now;
    if (!first && !finished) paint();
  });

  // A mouse looks around the picture a little.
  root.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || settings.reducedMotion) return;
    stage.style.setProperty('--look-x', (0.5 - event.clientX / innerWidth).toFixed(3));
    stage.style.setProperty('--look-y', (0.5 - event.clientY / innerHeight).toFixed(3));
  });
  root.addEventListener('click', (event) => {
    if (event.target.closest('.item')) return;
    if (log.hidden) next();
    else if (!event.target.closest('.story-log')) toggleLog();
  });

  openScene(0);
  openLine(0);
  observer.observe(stage);

  return {
    next,
    skip: finish,
    toggleLog,
    /** Up and down turn the pages of the log, up opens it; right goes on. */
    nav(x, y) {
      if (!log.hidden) list.scrollBy({ top: -y * list.clientHeight * 0.5, behavior: settings.reducedMotion ? 'auto' : 'smooth' });
      else if (y > 0) toggleLog();
      else if (x > 0) next();
    },
    /** Closes the log, otherwise skips. */
    back() {
      if (!log.hidden) toggleLog();
      else finish();
    },
    update(dt) {
      if (finished) return;
      time += dt;
      work.shift()?.();
      if (draw && !still) {
        draw(time);
        still = settings.reducedMotion || instant;
      }
      age += dt;
      if (shown >= text.length) return;
      const count = Math.min(text.length, Math.floor((age / typingSeconds(text)) * text.length));
      if (count === shown) return;
      shown = count;
      if (count === text.length) showAll();
      else {
        typed.textContent = text.slice(0, count);
        unread.textContent = text.slice(count);
      }
    },
    close() {
      finished = true;
      observer.disconnect();
    },
  };
}
