/**
 * Radio messages, one at a time. A message types out, stays long enough to be
 * read and only then makes room for the next one, so none is lost.
 */
import { radioLine, t } from './i18n.js';
import { portrait, speakerId } from './portraits.js';

/** Characters per second typed, and seconds per character to read. Japanese says more with each. */
const PACE = { latin: { typing: 42, reading: 0.028 }, japanese: { typing: 21, reading: 0.055 } };
const paceOf = (text) => (/[\u3040-\u30ff\u4e00-\u9fff]/.test(text) ? PACE.japanese : PACE.latin);

export const typingSeconds = (text) => text.length / paceOf(text).typing;
/** Reading time after the last character; shorter while others wait. */
const hold = (text, waiting) => (waiting ? 0.8 : 1.8) + text.length * paceOf(text).reading * (waiting ? 0.4 : 1);

/**
 * @param {HTMLElement} root the panel
 * @param {HTMLElement} announcer visually hidden live region: gets each message once, whole
 * @param {(speaker: string, seconds: number) => void} onSpeak
 * @param {(speaker: string) => string} roleOf text key of what a speaker does in this stage
 */
export function createRadio(root, announcer, onSpeak, roleOf) {
  root.innerHTML = `
    <div class="radio-face"></div>
    <div class="radio-body"><p class="radio-name"><b></b><span></span></p><p class="radio-text"><span></span><span class="unread"></span></p></div>`;
  const face = root.querySelector('.radio-face');
  const [name, role] = root.querySelector('.radio-name').children;
  const [typed, unread] = root.querySelector('.radio-text').children;
  const queue = [];
  let current = null;
  let silent = false;
  let age = 0;
  let shown = 0;

  function open(message) {
    current = message;
    age = 0;
    shown = 0;
    if (root.dataset.speaker !== message.speaker) {
      root.dataset.speaker = message.speaker;
      face.innerHTML = portrait(message.speaker);
    }
    name.textContent = t(`speaker.${message.speaker}`);
    role.textContent = t(roleOf(message.speaker));
    // The whole text is laid out at once, so the panel never reflows.
    typed.textContent = '';
    unread.textContent = message.text;
    announcer.textContent = `${name.textContent}: ${message.text}`;
    root.classList.add('on', 'talking');
    onSpeak(message.speaker, typingSeconds(message.text));
  }

  return {
    say(speaker, text) {
      queue.push({ speaker: speakerId(speaker), text: radioLine(text) });
      if (!current && !silent) open(queue.shift());
    },
    /** While silent, messages wait in the queue; a message already open goes on. */
    silence(on) {
      silent = on;
      if (!silent && !current && queue.length) open(queue.shift());
    },
    /** What still waits is out of date; the line on screen may finish. */
    skip() {
      queue.length = 0;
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
      const count = Math.min(text.length, Math.floor(age * paceOf(text).typing));
      if (count !== shown) {
        shown = count;
        typed.textContent = text.slice(0, count);
        unread.textContent = text.slice(count);
        if (count === text.length) root.classList.remove('talking');
      }
      if (age < typingSeconds(text) + hold(text, queue.length > 0)) return;
      if (queue.length && !silent) open(queue.shift());
      else {
        current = null;
        root.classList.remove('on');
      }
    },
  };
}
