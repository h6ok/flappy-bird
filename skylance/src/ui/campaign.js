/**
 * The way to a flight: the chart, where a stage is chosen, and the briefing,
 * during which it loads. Both are screens of the menu; see menu.js for the rest.
 */
import { chart, emblem, spot } from './chart.js';
import { t } from './i18n.js';
import { PLACES, isAnnounced, placeNumber, placeStatus } from './places.js';
import { DIFFICULTIES, bestRun, isCleared, settings, wasSeen } from './settings.js';
import { scenesOf } from './story/index.js';

const button = (action, key, className = '') =>
  `<button type="button" class="item ${className}" data-act="${action}"><span data-t="${key}"></span></button>`;
const map = () => chart((id) => (placeStatus(id) === 'open' ? 'open' : 'closed'));

export const chartScreen = (option) => `
  <section class="panel voyage" role="dialog" aria-labelledby="menu-title"><h1 id="menu-title" data-t="campaign.title"></h1>
    <div class="map" role="group" data-t-label="campaign.places">${map()}${PLACES.map((place) => `
      <button type="button" class="item place" data-row="places" data-place="${place.id}" style="${spot(place)}">${emblem(place.id)}<b>${placeNumber(place.id)}</b></button>`).join('')}</div>
    <div class="place-card"><p class="label place-number"></p><h2 class="place-name"></h2><p class="place-text"></p><ul class="medals"></ul></div>
    <nav class="list voyage-list">${button('fly', 'campaign.fly', 'primary')}${option('difficulty')}${button('replay', 'campaign.story')}${button('back', 'campaign.back')}</nav>
  </section><p class="prompt"></p>`;

/** Fill in what depends on the chosen place, the difficulty and the language. */
export function showPlace(root, id) {
  const find = (selector) => root.querySelector(selector);
  for (const place of root.querySelectorAll('.place')) {
    const status = placeStatus(place.dataset.place);
    const cleared = status === 'open' && isCleared(place.dataset.place);
    place.dataset.status = cleared ? 'cleared' : status;
    place.setAttribute('aria-pressed', place.dataset.place === id);
    const announced = isAnnounced(place.dataset.place);
    place.classList.toggle('announced', announced);
    place.setAttribute('aria-label', t(`campaign.status.${announced ? 'announced' : place.dataset.status}`, { name: status === 'uncharted' && !announced ? '' : t(`stage.${place.dataset.place}`) }));
  }
  const status = placeStatus(id);
  const before = PLACES[placeNumber(id) - 2]?.id;
  find('.place-card').dataset.status = status;
  find('.place-number').textContent = t('campaign.stage', { number: placeNumber(id) });
  find('.place-name').textContent = status === 'uncharted' && !isAnnounced(id) ? t('campaign.unknown') : t(`stage.${id}`);
  find('.place-text').textContent = { open: () => t(`objective.${id}`), locked: () => t('campaign.locked', { stage: t(`stage.${before}`) }), uncharted: () => t(isAnnounced(id) ? `campaign.announced.${id}` : 'campaign.uncharted') }[status]();
  find('.medals').innerHTML = status === 'open' ? DIFFICULTIES.map((difficulty) => {
    const { rank, score } = bestRun(id, difficulty);
    return `<li data-rank="${rank ?? ''}" class="${difficulty === settings.difficulty ? 'chosen' : ''}"><span>${t(`difficulty.${difficulty}`)}</span><b aria-label="${rank ? t('menu.rank', { rank }) : t('campaign.noRank')}">${rank ?? '–'}</b><small>${rank ? score.toLocaleString('en') : t('campaign.noRank')}</small></li>`;
  }).join('') : '';
  find('[data-act="fly"]').disabled = status !== 'open';
  find('[data-act="replay"]').hidden = status !== 'open' || !scenesOf(id, 'before').some((scene) => wasSeen(scene.id));
}

const ZOOM = 2.6;

export const briefingScreen = ({ stage }) => {
  const { x, y } = PLACES[placeNumber(stage) - 1];
  // The chart is shown larger, around the place, but never past its own edge.
  const centre = Math.min(100 - 50 / ZOOM, Math.max(50 / ZOOM, x / 6));
  return `
  <section class="panel briefing" role="dialog" aria-labelledby="menu-title">
    <div class="briefing-map" style="--zoom:${ZOOM};--x:${centre}%;--y:${y / 4}%">${map()}<span class="target" style="left:${50 + (x / 6 - centre) * ZOOM}%">${emblem(stage)}</span></div>
    <header><p class="label">${t('briefing.label')} · ${t('campaign.stage', { number: placeNumber(stage) })} · ${t(`difficulty.${settings.difficulty}`)}</p><h1 id="menu-title">${t(`stage.${stage}`)}</h1><p class="goal">${t(`objective.${stage}`)}</p></header>
    <dl class="intel">${t.list(`briefing.${stage}`).map(([title, text]) => `<div><dt>${title}</dt><dd>${text}</dd></div>`).join('')}</dl>
    <div class="loading"><p role="status"><span></span><output></output></p><div class="loading-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" data-t-label="briefing.loading"><i></i></div></div>
    <nav class="list across">${button('launch', 'briefing.launch', 'primary')}${button('back', 'briefing.chart')}</nav>
  </section>`;
};

/** @param {{ state: 'loading' | 'ready' | 'failed', progress: number }} job @param {{ eager: boolean, auto: boolean }} briefing */
export function showLoading(root, { state, progress }, { eager, auto }) {
  const panel = root.querySelector('.loading');
  const percent = Math.round((state === 'ready' ? 1 : progress) * 100);
  const key = state === 'loading' ? (eager ? 'waiting' : 'loading') : state === 'ready' && auto ? 'leaving' : state;
  if (panel.dataset.key === key && panel.dataset.percent === String(percent)) return;
  Object.assign(panel.dataset, { state, key, percent });
  panel.querySelector('p span').textContent = t(`briefing.${key}`);
  panel.querySelector('output').textContent = state === 'failed' ? '' : `${percent}%`;
  const bar = panel.querySelector('.loading-bar');
  bar.setAttribute('aria-valuenow', percent);
  bar.firstElementChild.style.transform = `scaleX(${percent / 100})`;
  root.querySelector('[data-act="launch"] span').textContent = t(state === 'failed' ? 'briefing.retry' : 'briefing.launch');
}
