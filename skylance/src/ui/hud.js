/**
 * In-flight display. Values are written to the DOM only when they change and
 * everything that moves does so by transform or opacity.
 *
 * `tick(dt)` runs the timers, `update(state, project)` shows the state.
 */
import { MARKERS, PLAYER } from '../config.js';
import { aimDirection, findEnemy } from '../sim/game.js';
import { bossLines, isCreature } from './boss-radio.js';
import { boltSign } from './bolt.js';
import { largeEnemy, stageOf, stageTicks } from './bosses.js';
import { localize, t } from './i18n.js';
import { ICONS } from './icons.js';
import { lurable, lureSign } from './lure.js';
import { placeNumber } from './places.js';
import { stackPops } from './pops.js';
import { roleKey } from './portraits.js';
import { createRadio } from './radio.js';
import { incomingShots, wallAhead } from './threats.js';

const LOW_SHIELD = 0.3;
const SCORE_TIME = 0.45; // seconds to count up to a new score
/** Rail distances after which the mission card and the hints get out of the way. */
const CARD_UNTIL = 170;
/** Seconds a card takes to fade, as in hud.css. */
const BANNER_FADE = 0.35;
const HINTS_UNTIL = 480;
const RETICLES = [['near', MARKERS[0]], ['far', MARKERS[1]]];
const RING = 2 * Math.PI * 25; // charge ring circumference, matches the SVG

/** A crescent beside the ship on the side a shot comes from: dark casing, warm body, bright core. */
const ARC = '<svg viewBox="0 -50 40 100"><path class="under" d="M8-40Q30 0 8 40"/><path d="M8-40Q30 0 8 40"/><path class="core" d="M11-32Q28 0 11 32"/></svg>';

const PANELS = '.hud-score, .hud-centre, .hud-lives, .hud-pause, .hud-status, .toast, .radio.on, .hints.on, .banner.on, .pad, .sign:not([hidden]) span';
const PANELS_EVERY = 0.12; // seconds

const TEMPLATE = `
  <div class="vignette" data-id="vignette"></div>
  <div class="hud-score">
    <p class="label" data-t="hud.score"></p><p class="score" data-id="score">000000</p>
    <p class="hits"><span class="label" data-t="hud.hits"></span> <b data-id="hits">0</b><span class="chain" data-id="chain"></span></p>
  </div>
  <div class="banner" data-id="banner"></div>
  <p class="hints" data-id="hints"></p>
  <div class="hud-centre">
    <div class="course" data-id="course"><span class="label" data-id="stage"></span><i class="course-line"><b data-id="progress"></b><em data-id="marker"></em></i></div>
    <div class="boss" data-id="boss" hidden>
      <p><b data-id="bossName"></b><span data-id="bossTitle"></span><span class="boss-phase" data-id="bossPhase"></span></p>
      <div class="gauge boss-gauge" data-id="bossGauge" role="meter" data-t-label="hud.bossHealth"><i class="trail"></i><i class="fill"></i><span data-id="bossTicks"></span></div>
    </div>
  </div>
  <div class="hud-lives" data-id="livesBox"><span data-id="lives"></span></div>
  <button type="button" class="hud-pause" data-id="pause" data-t-label="hud.pause">${ICONS.pause}</button>
  <div class="toasts" data-id="toasts"></div>
  <div class="hud-status">
    <div class="meter shield" data-id="shieldBox"><p><span class="label" data-t="hud.shield"></span><b data-id="shieldText"></b></p>
      <div class="gauge" data-id="shield"><i class="trail"></i><i class="fill"></i></div></div>
    <div class="meter energy" data-id="energyBox"><p><span class="label" data-t="hud.boost"></span><b data-id="energyText"></b></p>
      <div class="gauge" data-id="energy"><i class="fill"></i></div></div>
    <div class="arms"><span class="bombs" data-id="bombs"></span><span class="guns" data-id="guns">${ICONS.laser}<span data-t="hud.twin"></span></span></div>
  </div>
  <div class="radio" data-id="radio" aria-hidden="true"></div>
  <p class="sr-only" role="status" data-id="announcer"></p>
  <div class="aim">
    <svg class="reticle near" data-id="near" viewBox="-40 -40 80 80" aria-hidden="true">
      <g class="under"><path d="M-30-16V-30H-16M16-30H30V-16M30 16V30H16M-16 30H-30V16"/></g><g><path d="M-30-16V-30H-16M16-30H30V-16M30 16V30H16M-16 30H-30V16"/></g></svg>
    <svg class="reticle far" data-id="far" viewBox="-40 -40 80 80" aria-hidden="true">
      <g class="under"><path d="M0-15L15 0L0 15L-15 0ZM0-24V-19M0 24V19M-24 0H-19M24 0H19"/></g>
      <g><path d="M0-15L15 0L0 15L-15 0ZM0-24V-19M0 24V19M-24 0H-19M24 0H19"/><circle r="1.600"/></g>
      <circle class="charge under" r="25" data-id="chargeUnder"/><circle class="charge" r="25" data-id="charge"/></svg>
    <div class="hit" data-id="hit"><svg viewBox="-40 -40 80 80"><path d="M-22-22l9 9M22-22l-9 9M-22 22l9-9M22 22l-9-9"/></svg></div>
    <div class="lock" data-id="lock" hidden><svg viewBox="-50 -50 100 100"><g><path class="under" d="M-34-18V-34H-18M18-34H34V-18M34 18V34H18M-18 34H-34V18"/><path d="M-34-18V-34H-18M18-34H34V-18M34 18V34H18M-18 34H-34V18"/></g><path d="M0-46l6-9h-12zM0 46l6 9h-12zM-46 0l-9 6v-12zM46 0l9 6v-12z" class="solid"/></svg><span data-t="hud.lock"></span></div>
    <div class="threat" data-id="threat0" hidden>${ARC}</div><div class="threat" data-id="threat1" hidden>${ARC}</div><div class="threat" data-id="threat2" hidden>${ARC}</div>
    <div class="edge" data-id="edge0" hidden><i></i></div><div class="edge" data-id="edge1" hidden><i></i></div><div class="edge" data-id="edge2" hidden><i></i></div>
    <div class="caution" data-id="caution" hidden>${ICONS.danger}<span data-id="cautionText"></span></div>
    <div class="sign" data-id="sign" hidden><span><em data-id="signIcon"></em><b data-id="signText"></b><i><u data-id="signLevel"></u></i></span></div>
    <div class="pops" data-id="pops"></div>
  </div>`;

const key = (...names) => names.map((name) => `<kbd>${name}</kbd>`).join('');
const hint = (list) => list.map((item) => `<span>${item}</span>`).join(' ');
const HINTS = {
  keyboard: () => hint([`${key('↑', '↓', '←', '→')} ${t('hint.steer')}`, `${key('Space')} ${t('hint.fire')}`, `${key('Shift')} ${t('hint.boost')}`,
    `${key('C')} ${t('hint.brake')}`, `${key('Q', 'E')} ${t('hint.roll')}`, `${key('B')} ${t('hint.bomb')}`]),
  mouse: () => hint([`${key(t('hint.move'))} ${t('hint.steer')}`, `${key(t('hint.left'))} ${t('hint.fire')}`, `${key(t('hint.right'))} ${t('hint.bomb')}`,
    `${key('Shift')} ${t('hint.boost')}`, `${key('C')} ${t('hint.brake')}`, `${key('Q', 'E')} ${t('hint.roll')}`]),
  gamepad: () => hint([`${key(t('hint.stick'))} ${t('hint.steer')}`, `${key('A')} ${t('hint.fire')}`, `${key('RT')} ${t('hint.boost')}`,
    `${key('LT')} ${t('hint.brake')}`, `${key('LB', 'RB')} ${t('hint.roll')}`, `${key('B')} ${t('hint.bomb')}`]),
  touch: () => hint([t('hint.touchSteer'), t('hint.touchFire'), t('hint.touchRoll')]),
};

const LURE_KEYS = { keyboard: () => 'Space', mouse: () => t('hint.left'), gamepad: () => 'A', touch: () => t('hint.lureTouch') };
/** What a stage asks for anew, shown once in a flight, the first time it matters. */
const LESSONS = {
  lure: { when: lurable, hints: (device) => hint([t('hint.lureHold', { key: key(LURE_KEYS[device]()) }), t('hint.lureRelease')]) },
  bolt: { when: (state) => boltSign(state).kind === 'follows', hints: () => hint([t('hint.boltLead'), t('hint.boltAway')]) },
};
const LESSON = 7;
const SIGN_ICONS = { drawn: ICONS.moth, angry: ICONS.moth, asleep: ICONS.moth, follows: ICONS.bolt, locked: ICONS.aside };
/** Stages in which Mara flies along. */
const AIRBORNE = new Set(['canopy', 'deep']);

/** Restart a CSS animation on an element that may still be running it. */
function replay(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

/**
 * @param {{ onPause: () => void, onSpeak: (speaker: string, seconds: number) => void, onSound: (name: string) => void, instant?: boolean }} options
 *   `instant` shows counters at their final value, for tests and screenshots
 */
export function createHud(root, { onPause, onSpeak, onSound, instant = false }) {
  root.innerHTML = TEMPLATE;
  localize(root);
  const el = Object.fromEntries([...root.querySelectorAll('[data-id]')].map((e) => [e.dataset.id, e]));
  let stage = '';
  const radio = createRadio(el.radio, el.announcer, onSpeak, (speaker) => roleKey(speaker, AIRBORNE.has(stage)));
  el.pause.addEventListener('click', onPause);

  // Measured only on resize: reading it every frame would force a layout.
  // `inset` keeps marks clear of a notch.
  const scoreBox = root.querySelector('.hud-score');
  const size = { width: root.clientWidth, height: root.clientHeight, inset: scoreBox.offsetLeft };
  new ResizeObserver(([entry]) => {
    size.width = entry.contentRect.width;
    size.height = entry.contentRect.height;
    size.inset = scoreBox.offsetLeft;
    placeRadio();
  }).observe(root);
  /** The radio goes to the top on touch screens, and where it would lie on the craft low on the right (see .radio in hud.css).
   * hud.css takes 41dvh where this takes 41% of the root's height. Both are the same wherever the sum decides: #game is fixed
   * with inset 0, so on a desktop it is as high as the window, and touch screens, whose bars come and go, always use the top. */
  function placeRadio() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    root.classList.toggle('up', device === 'touch' || size.width / 2 - size.inset - size.height * 0.41 < 18 * rem);
  }

  // What popups keep clear of. Reading it takes a layout, so only now and then, and only while there are popups.
  let panels = [];
  let panelsAge = 0;
  function measurePanels() {
    panelsAge = 0;
    const { left, top } = root.getBoundingClientRect();
    panels = [...root.parentElement.querySelectorAll(PANELS)].map((panel) => panel.getBoundingClientRect()).filter((box) => box.width)
      .map((box) => ({ left: box.left - left, right: box.right - left, top: box.top - top, bottom: box.bottom - top }));
  }

  const shown = new Map();
  const put = (id, value, write) => {
    if (shown.get(id) === value) return;
    shown.set(id, value);
    write(value);
  };
  const text = (id, value) => put(id, value, (v) => { el[id].textContent = v; });
  const show = (id, value) => put(`${id}.hidden`, value, (v) => { el[id].hidden = !v; });
  const flag = (id, name, value) => put(`${id}.${name}`, value, (v) => el[id].classList.toggle(name, v));
  const gauge = (id, value) => put(`${id}.level`, Math.round(value * 200) / 200, (v) => {
    for (const bar of el[id].children) if (bar.tagName === 'I') bar.style.transform = `scaleX(${v})`;
  });
  const place = (id, x, y, extra = '') => { el[id].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${extra}`; };

  // Timed pieces: { element, left, point? }, removed when `left` runs out.
  const timed = [];
  const expire = (element, seconds, more) => timed.push({ element, left: seconds, ...more });

  let score = 0;
  let chainFor = 0;
  let hintsFor = 0;
  let lesson = null; // whose hints are on screen, instead of those for the controls
  const taught = new Set();
  let bannerFor = 0;
  let rollHints = 3;
  let rearFor = 0;
  let lowFor = 0;
  let wasLow = false;
  let scoreFrom = 0;
  let scoreTime = 0;
  let threatened = false;
  let device = 'keyboard';
  let ticks = [];

  /** A short jolt of the whole display: the interface's share of an impact. */
  function kick(name) {
    root.classList.remove('punch', 'struck', 'enter');
    replay(root, name);
  }
  function pop(className, html, point, seconds = 1) {
    if (el.pops.childElementCount > 7) return;
    const element = document.createElement('div');
    element.className = `pop ${className}`;
    element.innerHTML = `<span>${html}</span>`;
    element.style.visibility = 'hidden'; // until it has a place
    panelsAge = PANELS_EVERY; // layout is read here anyway
    el.pops.append(element);
    const { offsetWidth, offsetHeight, offsetTop } = element.firstElementChild;
    const box = { width: offsetWidth, height: offsetHeight, top: offsetTop, lift: 0 };
    expire(element, seconds, { point: { x: point.x, y: point.y, z: point.z }, box });
  }
  function toast(icon, title, value) {
    const element = document.createElement('div');
    element.className = 'toast';
    element.innerHTML = `${ICONS[icon]}<span>${title}</span><b>${value}</b>`;
    el.toasts.append(element);
    while (el.toasts.childElementCount > 3) el.toasts.firstElementChild.remove();
    expire(element, 2.2);
  }
  function banner(className, html, seconds) {
    el.banner.className = `banner ${className} on`;
    el.banner.innerHTML = html;
    bannerFor = seconds;
    // Nobody speaks over the mission card: both together would reach down to the aim.
    radio.silence(className === 'intro');
  }
  function hideBanner() {
    // What waits for the card (radio, hints, course line) moves in once it has faded, not across it.
    el.banner.classList.replace('on', 'leaving');
    bannerFor = BANNER_FADE;
  }
  function hideHints() {
    hintsFor = 0;
    el.hints.classList.remove('on');
  }
  function showHints(seconds) {
    el.hints.innerHTML = (LESSONS[lesson]?.hints ?? HINTS[device])(device);
    el.hints.classList.add('on');
    hintsFor = seconds;
  }

  const EVENTS = {
    message: (e) => radio.say(e.speaker, e.text),
    enemyHit: () => replay(el.hit, 'on'),
    enemyDown(e) {
      replay(el.hit, 'down');
      if (e.score >= 150) pop('points', `+${e.score}`, e, 0.8);
      if (e.score >= 800) kick('punch');
    },
    partDown(e) {
      replay(el.hit, 'down');
      kick('punch');
      pop('bonus', `${t(isCreature(e.enemy) ? 'pop.freed' : 'pop.part')}<b>+${e.score}</b>`, e, 1.3);
    },
    chain(e) {
      text('chain', t('hud.chain', { count: e.count }));
      replay(el.chain, 'on');
      chainFor = 2.4;
      // The more at once, the bigger it reads.
      pop(`bonus chained size-${Math.min(e.count, 5)}`, `${t('hud.chain', { count: e.count })}<b>+${e.bonus}</b>`, e, 1.3);
      if (e.count >= 3) kick('punch');
    },
    formation: (e) => pop('bonus wide', `${t('pop.formation')}<b>+${e.bonus}</b>`, e, 1.7),
    bonus(e) {
      const title = t(e.kind === 'gates' ? 'pop.gates' : 'pop.bonus');
      if (Number.isFinite(e.x)) pop('bonus wide', `${title}<b>+${e.bonus}</b>`, e, 1.7);
      else toast('wing', title, `+${e.bonus}`);
    },
    gate: (e) => pop('points', t('pop.ring', { index: e.passed, count: e.count }), e, 0.9),
    warning(e) {
      if (e.kind === 'rear') rearFor = 1.5;
    },
    item(e) {
      toast(e.item, t(`toast.${e.item}`), t(`toast.${e.item}Value`));
      if (e.item === 'ring') replay(el.shieldBox, 'gain');
    },
    playerHit() {
      replay(el.vignette, 'hit');
      replay(el.shieldBox, 'jolt');
      kick('struck');
    },
    playerDown(e) {
      if (e.lives > 0) banner(el.boss.hidden ? 'alert' : 'alert fight', `<h2>${t('banner.lost')}</h2><p><span>${t('banner.rebuilt')}</span><span>${t(e.lives === 1 ? 'banner.livesOne' : 'banner.livesMany', { count: e.lives })}</span></p>`, 2.2);
    },
    boss(e, { stage }) {
      // Short: the boss takes its time to rise and wants to be seen.
      banner('warning', `<div class="stripes"></div><h2>${t('banner.warning')}</h2><p>${t(`banner.rising.${stage.id}`)}</p><div class="stripes"></div>`, 1.5);
    },
    bossPhase(e) {
      if (e.phase === 1) return;
      replay(el.boss, 'shift');
      kick('punch');
    },
  };

  function reset(state) {
    for (const { element } of timed.splice(0)) element.remove();
    radio.clear();
    stage = state.stage.id;
    score = scoreFrom = 0;
    chainFor = 0;
    lowFor = 0;
    rollHints = 3;
    rearFor = 0;
    for (const name of ['hit', 'jolt', 'gain', 'punch', 'struck']) for (const box of [el.vignette, el.shieldBox, root]) box.classList.remove(name);
    el.chain.classList.remove('on');
    text('stage', t(`stage.${state.stage.id}`));
    replay(root, 'enter');
    banner('intro', `<p class="label">${t('banner.mission', { number: placeNumber(state.stage.id) })}</p><h2>${t(`stage.${state.stage.id}`)}</h2><p>${t(`objective.${state.stage.id}`)}</p>`, 3.6);
    lesson = null;
    taught.clear();
    showHints(11);
  }

  function showBoss(state) {
    const boss = largeEnemy(state);
    show('boss', Boolean(boss));
    show('course', !boss);
    if (!boss) return;
    if (shown.get('boss.id') !== boss.id) {
      shown.set('boss.id', boss.id);
      ticks = stageTicks(boss);
      el.bossTicks.innerHTML = ticks.map((at) => `<u style="left:${at * 100}%"></u>`).join('');
    }
    const health = boss.hp / boss.maxHp;
    text('bossName', t(`boss.${boss.type}`));
    text('bossTitle', t(`boss.${boss.type}Title`));
    text('bossPhase', t('hud.phase', { phase: stageOf(boss, ticks) }));
    gauge('bossGauge', health);
    put('bossGauge.now', Math.round(health * 100), (v) => el.bossGauge.setAttribute('aria-valuenow', v));
  }

  function showAim(state, project) {
    const p = state.player;
    const aim = aimDirection(p);
    for (const [id, range] of RETICLES) {
      const at = project({ x: p.x + aim.x * range, y: p.y + aim.y * range, z: p.z + aim.z * range });
      place(id, at.x, at.y);
      if (id === 'far') place('hit', at.x, at.y);
    }
    put('charge.level', Math.round(p.charge * 40), (v) => {
      for (const id of ['charge', 'chargeUnder']) el[id].style.strokeDashoffset = RING * (1 - v / 40);
    });
    flag('far', 'charging', p.charge > 0);
    flag('far', 'charged', p.charge === 1);

    const target = findEnemy(state, p.lockId);
    show('lock', Boolean(target));
    if (target) {
      const at = project(p.lockPoint ?? target);
      place('lock', at.x, at.y);
    }
  }

  /** What the storm or the ship's light is doing, above the aim. Lightning is the more urgent. */
  function showSign(state, project, width) {
    const lure = lureSign(state);
    const bolt = boltSign(state);
    const { kind, level, hot } = bolt.kind ? bolt : lure;
    show('sign', Boolean(kind));
    flag('far', 'burning', lure.hot);
    if (kind) {
      const p = state.player;
      const aim = aimDirection(p);
      const [, range] = RETICLES[1];
      const at = project({ x: p.x + aim.x * range, y: p.y + aim.y * range, z: p.z + aim.z * range });
      const half = 64 + size.inset;
      place('sign', Math.min(width - half, Math.max(half, at.x)), at.y);
      put('signIcon', kind, () => { el.signIcon.innerHTML = SIGN_ICONS[kind]; });
      text('signText', t(`hud.sign.${kind}`));
      flag('sign', 'hot', hot);
      flag('sign', 'bolt', Boolean(bolt.kind));
      put('signLevel', Math.round(level * 20) / 20, (v) => { el.signLevel.style.transform = `scaleX(${v})`; });
    }
  }

  function teach(state) {
    if (lesson === 'lure' && lureSign(state).kind === 'angry') hideHints(); // learned
    if (hintsFor > 0 || state.status !== 'playing' || !el.boss.hidden) return;
    for (const [name, { when }] of Object.entries(LESSONS)) {
      if (taught.has(name) || !when(state)) continue;
      taught.add(name);
      lesson = name;
      showHints(LESSON);
      return;
    }
  }

  function showThreats(state, project, width, height) {
    const p = state.player;
    const ship = project(p);
    const shots = state.status === 'playing' && p.invulnerable === 0 ? incomingShots(state) : [];
    for (let i = 0; i < 3; i++) {
      const id = `threat${i}`;
      const shot = shots[i];
      show(id, Boolean(shot));
      if (!shot) continue;
      const from = project(shot);
      place(id, ship.x, ship.y, ` rotate(${Math.atan2(from.y - ship.y, from.x - ship.x).toFixed(2)}rad)`);
    }

    const wall = state.status === 'playing' && wallAhead(state);
    if (shots.length && !threatened && rollHints > 0) rollHints -= 1;
    if ((shots.length > 0 || wall) && !threatened) onSound('danger');
    threatened = shots.length > 0 || wall;
    const caution = wall ? t('hud.obstacle')
      : shots.length && rollHints > 0 && p.rollT === 0 ? t(`rollHint.${device}`)
        : rearFor > 0 ? t('hud.behind') : lowFor > 0 ? t('hud.shieldLow') : '';
    show('caution', Boolean(caution));
    if (caution) {
      text('cautionText', caution);
      place('caution', ship.x, ship.y);
    }

    // Enemies that are in range but outside the picture.
    let used = 0;
    for (const e of state.enemies) {
      if (used === 3) break;
      const range = p.z - e.z;
      if (e.hp <= 0 || range < 8 || range > 130) continue;
      const at = project(e);
      if (at.x > -10 && at.x < width + 10 && at.y > -10 && at.y < height + 10) continue;
      const x = Math.min(width - size.inset - 10, Math.max(size.inset + 10, at.x));
      const y = Math.min(height - 26, Math.max(26, at.y));
      place(`edge${used}`, x, y, ` rotate(${Math.atan2(at.y - y, at.x - x).toFixed(2)}rad)`);
      show(`edge${used}`, true);
      used += 1;
    }
    for (; used < 3; used++) show(`edge${used}`, false);
  }

  return {
    onEvent(event, state) {
      if (event.type === 'start') reset(state);
      else {
        EVENTS[event.type]?.(event, state);
        const lines = bossLines(state.stage.boss, event);
        // The fight has moved on: advice for what is over would only hold up the new.
        if (lines.length) radio.skip();
        for (const [speaker, text] of lines) radio.say(speaker, text);
      }
    },
    /** The language changed: everything is written again on the next update. */
    translate() {
      localize(root);
      shown.clear();
      if (hintsFor > 0) showHints(hintsFor);
    },
    setDevice(name) {
      device = name;
      placeRadio();
      if (hintsFor > 0) showHints(hintsFor);
    },
    tick(dt) {
      radio.tick(dt);
      for (let i = timed.length - 1; i >= 0; i--) {
        timed[i].left -= dt;
        if (timed[i].left > 0) continue;
        timed[i].element.remove();
        timed.splice(i, 1);
      }
      if (chainFor > 0 && (chainFor -= dt) <= 0) el.chain.classList.remove('on');
      rearFor = Math.max(0, rearFor - dt);
      lowFor = Math.max(0, lowFor - dt);
      if (hintsFor > 0 && (hintsFor -= dt) <= 0) hideHints();
      if (bannerFor > 0 && (bannerFor -= dt) <= 0) {
        if (el.banner.classList.contains('on')) hideBanner();
        else {
          el.banner.classList.remove('leaving');
          radio.silence(false);
        }
      }
    },
    /** @param {(p: {x:number,y:number,z:number}) => {x:number,y:number,visible:boolean}} project */
    update(state, dt, project) {
      const p = state.player;
      put('score.target', state.score, (v) => {
        if (v - score >= 500) replay(el.score, 'bump');
        scoreFrom = score;
        scoreTime = 0;
      });
      scoreTime += dt;
      score = instant ? state.score : Math.round(scoreFrom + (state.score - scoreFrom) * Math.min(1, scoreTime / SCORE_TIME));
      text('score', String(score).padStart(6, '0'));
      text('hits', String(state.hits));
      put('lives', state.lives, (v) => {
        el.lives.innerHTML = v > 4 ? `${ICONS.craft}<b>×${v}</b>` : ICONS.craft.repeat(Math.max(0, v));
        el.livesBox.setAttribute('aria-label', t('hud.lives', { count: v }));
      });
      put('bombs', p.bombs, (v) => {
        el.bombs.innerHTML = v > 5 ? `${ICONS.bomb}<b>×${v}</b>` : ICONS.bomb.repeat(v) || `<span class="label">${t('hud.noBombs')}</span>`;
      });
      flag('guns', 'on', p.laserLevel > 1);

      const shield = p.shield / PLAYER.maxShield;
      const low = shield <= LOW_SHIELD;
      if (low && !wasLow && state.status === 'playing') lowFor = 2.4;
      wasLow = low;
      gauge('shield', shield);
      text('shieldText', low ? t('hud.low') : `${Math.ceil(shield * 100)}`);
      flag('shieldBox', 'low', low);
      flag('vignette', 'low', low);
      gauge('energy', p.energy);
      text('energyText', p.exhausted ? t('hud.recharging') : p.boosting ? t('hud.boosting') : p.braking ? t('hud.braking') : '');
      flag('energyBox', 'spent', p.exhausted);
      flag('energyBox', 'using', p.boosting || p.braking);

      put('progress', Math.min(1, Math.round((state.distance / state.stage.length) * 400) / 400), (v) => {
        el.progress.style.transform = `scaleX(${v})`;
        el.marker.style.transform = `translateX(${v * 100}%)`;
      });
      showBoss(state);
      if (bannerFor > 0 && state.distance > CARD_UNTIL && el.banner.matches('.intro.on')) hideBanner();
      if (hintsFor > 0 && !lesson && state.distance > HINTS_UNTIL) hideHints();

      const { width, height } = size;
      showAim(state, project);
      showSign(state, project, width);
      teach(state);
      showThreats(state, project, width, height);
      const placed = [];
      for (const { element, point, box } of timed) {
        if (!point) continue;
        let at = project(point);
        if (!at.visible || at.x < 0 || at.x > width || at.y < 0 || at.y > height) {
          // Behind or beside the craft: it stays where it was last seen, or appears next to the craft.
          const ship = project(p);
          at = box.seen ?? { x: ship.x + (point.x < p.x ? -0.16 : 0.16) * width, y: ship.y - 0.1 * height };
        }
        box.seen = at;
        const half = box.width / 2 + size.inset;
        box.x = Math.min(width - half, Math.max(half, at.x));
        box.y = Math.min(height - 60, Math.max(90, at.y));
        placed.push({ element, box });
      }
      if (placed.length) {
        panelsAge += dt;
        if (panelsAge >= PANELS_EVERY) measurePanels();
        stackPops(placed.map(({ box }) => box), panels, { left: size.inset, right: width - size.inset, bottom: height - 8 });
      }
      for (const { element, box } of placed) {
        element.style.visibility = '';
        element.style.transform = `translate(${(box.x + box.aside).toFixed(1)}px, ${(box.y - box.lift).toFixed(1)}px)`;
      }
    },
  };
}
