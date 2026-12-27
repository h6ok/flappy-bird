/**
 * The chart of the coast, drawn as a night instrument: depth lines, a survey
 * grid, the route, and an emblem for each place.
 */
import { PLACES } from './places.js';

const WIDTH = 600;
const HEIGHT = 400;

const LAND = 'M-20 -20H352L338 24L356 52L330 84L346 112L322 138L334 176L300 206L262 202L246 226L206 222L186 244L150 236L138 262L112 270L96 300L62 296L48 322L20 326L6 352L-20 356Z';
const HILLS = [
  'M-20 -20H300L282 30L296 66L262 92L276 128L236 150L196 146L170 178L122 176L96 214L54 220L30 256L-20 262Z',
  'M-20 -20H226L214 24L226 52L190 74L182 104L138 110L112 136L70 140L44 172L-20 180Z',
  'M-20 -20H140L124 22L92 40L78 68L36 78L-20 104Z',
];
const ISLES = ['M196 284l14-7 9 8-6 10-15 1z', 'M236 352l10-4 6 6-9 6z', 'M392 178l18-10 15 7 3 13-19 9-15-7z', 'M446 212l9-5 8 6-7 7z', 'M364 236l8-3 4 6-8 4z', 'M130 330l11-5 8 7-8 6z'];
/** The deep: rings that close in on where the Sleeper lies. */
const TRENCH = 'M428 246L462 212L520 206L566 236L572 290L536 330L478 334L434 306Z';

/** Emblems, 64 x 64, in up to three tones: `a` body, `b` light side, `c` what glows. */
const EMBLEMS = {
  coast: `<path class="a" d="M8 56L14 44L26 40L30 44H44L56 56Z"/><path class="b" d="M14 44L26 40L30 44L24 56H8Z"/>
    <path class="a" d="M27 43L29 21H39L41 43Z"/><path class="b" d="M27 43L29 21H33L32 43Z"/><path class="a" d="M26 21H42V18H26ZM28 11L34 5L40 11Z"/>
    <path class="c" d="M29.500 11H38.500V18H29.500Z"/><path class="c thin" d="M41 14L60 6V19ZM27 14L6 9V19Z"/>`,
  reef: `<path class="a" d="M6 54C10 40 20 40 22 28C24 14 40 8 49 16C57 24 50 36 41 32L44 27C48 28 49 23 45 21C38 17 31 23 31 32C31 44 24 48 20 54Z"/>
    <path class="b" d="M14 47C22 40 21 32 25 24C29 15 39 11 46 15C36 13 30 22 29 31C28 42 22 46 17 51Z"/>
    <path class="a" d="M35 13L33 5L40 11ZM25 22L18 18L24 28Z"/><circle class="c" cx="44" cy="18.500" r="2"/>
    <path class="b" d="M38 56V46L34 41V36L39 41L42 38V46L46 42V37L49 36V44L43 50V56Z"/><path class="c thin" d="M4 58H60V60H4Z"/>`,
  valley: `<path class="a" d="M28 58C32 48 31 40 30 30H38C37 42 40 50 44 58Z"/><path class="b" d="M28 58C32 48 31 40 30 30H33C34 42 34 50 33 58Z"/>
    <path class="a" d="M8 32C8 18 20 8 34 8S60 18 60 32C52 29 46 34 40 31C34 28 28 34 22 31C17 29 12 30 8 32Z"/><path class="b" d="M8 32C8 18 20 8 34 8C26 13 19 20 17 30C13 30 11 31 8 32Z"/>
    <circle class="c" cx="28" cy="18" r="3"/><circle class="c" cx="42" cy="17" r="2.400"/><circle class="c" cx="49" cy="25" r="2"/><circle class="c" cx="22" cy="25" r="1.800"/>
    <path class="a" d="M12 58C14 53 13 50 13 47H17C17 51 19 55 21 58ZM5 48C5 42 9 39 15 39S25 42 25 48C19 46 11 46 5 48Z"/>`,
  canopy: `<path class="a" d="M10 34C4 34 3 24 12 23C11 13 24 9 29 16C35 7 50 10 50 21C60 20 62 33 53 34Z"/><path class="b" d="M10 34C4 34 3 24 12 23C11 13 24 9 29 16C22 15 17 20 18 26C13 26 10 30 10 34Z"/>
    <path class="c" d="M34 32L24 47H32L27 60L43 42H35L41 32Z"/><path class="a" d="M12 38H20L17 43H10ZM45 38H53L50 43H46Z"/>`,
  deep: `<path class="a" d="M4 32C16 15 48 15 60 32C48 49 16 49 4 32Z"/><path class="b" d="M4 32C16 15 48 15 60 32C46 22 18 22 4 32Z"/>
    <circle class="c" cx="32" cy="32" r="9.500"/><path class="a" d="M32 23.500C35 28 35 36 32 40.500C29 36 29 28 32 23.500Z"/>
    <path class="a" d="M14 14L20 20L17 22ZM32 8L34 16H30ZM50 14L47 22L44 20ZM14 50L17 42L20 44ZM32 56L30 48H34ZM50 50L44 44L47 42Z"/>`,
};
export const emblem = (id) => `<svg class="emblem" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${EMBLEMS[id]}</svg>`;

const lines = (count, step, draw) => Array.from({ length: count }, (_, i) => draw((i + 1) * step)).join('');
const compass = Array.from({ length: 8 }, (_, i) => `<path d="M0 0L${i % 2 ? '2.200 -8L0 -17L-2.200 -8' : '4 -10L0 -30L-4 -10'}Z" transform="rotate(${i * 45})"/>`).join('');

/** @param {(id: string) => 'open' | 'locked' | 'uncharted'} statusOf */
export function chart(statusOf) {
  const route = PLACES.map(({ id, x, y }, i) => {
    if (!i) return '';
    const from = PLACES[i - 1];
    // Each leg bends a little, to alternate sides.
    const bend = i % 2 ? 0.16 : -0.16;
    const mx = (from.x + x) / 2 - (y - from.y) * bend;
    const my = (from.y + y) / 2 + (x - from.x) * bend;
    return `<path class="leg ${statusOf(id)}" d="M${from.x} ${from.y}Q${mx} ${my} ${x} ${y}"/>`;
  }).join('');
  return `
    <svg class="chart" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="chart-sea" cx=".28" cy=".5" r=".9"><stop offset="0" stop-color="#12587a"/><stop offset=".55" stop-color="#0a3353"/><stop offset="1" stop-color="#061a33"/></radialGradient>
        <linearGradient id="chart-land" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#53716b"/><stop offset="1" stop-color="#a68f68"/></linearGradient>
        <radialGradient id="chart-deep"><stop offset="0" stop-color="#020a1c"/><stop offset=".7" stop-color="#04122b" stop-opacity=".9"/><stop offset="1" stop-color="#04122b" stop-opacity="0"/></radialGradient>
      </defs>
      <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#chart-sea)"/>
      <g fill="none" stroke-linejoin="round" class="depths">${[104, 74, 48, 24].map((width) => `<path d="${LAND}" stroke-width="${width}"/>`).join('')}</g>
      <ellipse cx="500" cy="270" rx="122" ry="104" fill="url(#chart-deep)"/>
      <g class="trench">${[1.32, 1.08, 0.84, 0.6].map((s) => `<path d="${TRENCH}" transform="translate(500 270) scale(${s}) translate(-500 -270)"/>`).join('')}</g>
      <path d="${LAND}" fill="url(#chart-land)" stroke="#f3dcae" stroke-width="1.600"/>
      ${HILLS.map((d, i) => `<path d="${d}" fill="${['#8f8562', '#6f7f60', '#5b7260'][i]}" fill-opacity=".75" stroke="#f3dcae" stroke-opacity=".28"/>`).join('')}
      ${ISLES.map((d) => `<path d="${d}" fill="#8f8562" stroke="#f3dcae" stroke-width="1.200"/>`).join('')}
      <g class="grid">${lines(11, 50, (x) => `<path d="M${x} 0V${HEIGHT}"/>`)}${lines(7, 50, (y) => `<path d="M0 ${y}H${WIDTH}"/>`)}</g>
      <g class="compass" transform="translate(548 352)"><circle r="21"/><circle r="33"/>${compass}</g>
      <g class="route">${route}</g>
    </svg>`;
}

/** Position of a place on the chart as CSS percentages. */
export const spot = ({ x, y }) => `left:${((x / WIDTH) * 100).toFixed(2)}%;top:${((y / HEIGHT) * 100).toFixed(2)}%`;
