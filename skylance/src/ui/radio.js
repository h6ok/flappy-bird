/**
 * Radio messages, one at a time. A message types out, stays long enough to be
 * read and only then makes room for the next one, so none is lost.
 */
import { SPEAKERS, portrait, speakerId } from './portraits.js';

const CHARS_PER_SECOND = 42;
/** Reading time after the last character; shorter while others wait. */
const hold = (length, waiting) => (waiting ? 0.9 + length * 0.012 : 1.8 + length * 0.028);

export const typingSeconds = (text) => text.length / CHARS_PER_SECOND;

/**
 * @param {HTMLElement} root the panel
 * @param {HTMLElement} announcer visually hidden live region: gets each message once, whole
 * @param {(speaker: string, seconds: number) => void} onSpeak
 */
export function createRadio(root, announcer, onSpeak) {
  root.innerHTML = `
    <div class="radio-face"></div>
    <div class="radio-body"><p class="radio-name"><b></b><span></span></p><p class="radio-text"><span></span><span class="unread"></span></p></div>`;
  const face = root.querySelector('.radio-face');
  const [name, role] = root.querySelector('.radio-name').children;
  const [typed, unread] = root.querySelector('.radio-text').children;
  const queue = [];
  let current = null;
  let age = 0;
  let shown = 0;

  function open(message) {
    current = message;
    age = 0;
    shown = 0;
    if (root.dataset.speaker !== message.speaker) {
      root.dataset.speaker = message.speaker;
      face.innerHTML = portrait(message.speaker);
      name.textContent = SPEAKERS[message.speaker].name;
      role.textContent = SPEAKERS[message.speaker].role;
    }
    // The whole text is laid out at once, so the panel never reflows.
    typed.textContent = '';
    unread.textContent = message.text;
    announcer.textContent = `${SPEAKERS[message.speaker].name}: ${message.text}`;
    root.classList.add('on', 'talking');
    onSpeak(message.speaker, typingSeconds(message.text));
  }

  return {
    say(speaker, text) {
      queue.push({ speaker: speakerId(speaker), text });
      if (!current) open(queue.shift());
    },
    clear() {
      queue.length = 0;
      current = null;
      root.classList.remove('on', 'talking');
    },
    tick(dt) {
      if (!current) return;
      age += dt;
      const { text } = current;
      const count = Math.min(text.length, Math.floor(age * CHARS_PER_SECOND));
      if (count !== shown) {
        shown = count;
        typed.textContent = text.slice(0, count);
        unread.textContent = text.slice(count);
        if (count === text.length) root.classList.remove('talking');
      }
      if (age < typingSeconds(text) + hold(text.length, queue.length > 0)) return;
      if (queue.length) open(queue.shift());
      else {
        current = null;
        root.classList.remove('on');
      }
    },
  };
}
