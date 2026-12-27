/** The badge behind the rank letter: a sight ring, wings and an angular frame, drawn like the HUD. */
const RAYS = Array.from({ length: 16 }, (_, i) => `<path d="M-3-52L0-118L3-52Z" transform="rotate(${i * 22.5})"/>`).join('');
const WING = '<path d="M62-34L96-46L88-28L62-14Z"/><path d="M62-9L104-19L95-1L62 9Z"/><path d="M62 14L98 7L88 24L62 32Z"/>';

export const medal = () => `
  <svg class="medal" viewBox="-110 -84 220 168" aria-hidden="true">
    <g class="rays">${RAYS}</g>
    <circle class="shock" r="58"/>
    <circle class="scale" r="76"/><circle class="scale long" r="76"/>
    <g class="wings">${WING}<g transform="scale(-1 1)">${WING}</g></g>
    <path class="plate" d="M0-62L54-31V31L0 62L-54 31V-31Z"/>
    <path class="rim" d="M0-54L47-27V27L0 54L-47 27V-27Z"/>
  </svg>`;
