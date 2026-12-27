/**
 * In-flight display. Values are written to the DOM only when they change and
 * everything that moves does so by transform or opacity.
 *
 * `tick(dt)` runs the timers, `update(state, project)` shows the state.
 */
import { PLAYER } from '../config.js';
import { aimDirection, findEnemy } from '../sim/game.js';
import { ICONS } from './icons.js';
import { createRadio } from './radio.js';
import { incomingShots, wallAhead } from './threats.js';

const LOW_SHIELD = 0.3;
/** Rail distances after which the mission card and the hints get out of the way. */
const CARD_UNTIL = 170;
const HINTS_UNTIL = 480;
const RETICLES = [['near', 26], ['far', 62]]; // metres ahead of the ship
const RING = 2 * Math.PI * 25; // charge ring circumference, matches the SVG

const BOSSES = {
  // `phases`: health fractions at which the next phase begins.
  warden: { name: 'WARDEN', title: 'Drowned coast fortress', phases: [0.593, 0.372] },
};
const ITEMS = {
  ring: ['ring', 'Shield restored', '+30'],
  bomb: ['bomb', 'Smart bomb', '+1'],
  laser: ['laser', 'Twin lasers', 'Online'],
};
const BONUSES = { gates: 'All rings threaded' };

const TEMPLATE = `
  <div class="vignette" data-id="vignette"></div>
  <div class="hud-score">
    <p class="label">Score</p><p class="score" data-id="score">000000</p>
    <p class="hits"><span class="label">Hits</span> <b data-id="hits">0</b><span class="chain" data-id="chain"></span></p>
  </div>
  <div class="hud-centre">
    <div class="course" data-id="course"><span class="label" data-id="stage"></span><i class="course-line"><b data-id="progress"></b><em data-id="marker"></em></i></div>
    <div class="boss" data-id="boss" hidden>
      <p><b data-id="bossName"></b><span data-id="bossTitle"></span><span class="boss-phase" data-id="bossPhase"></span></p>
      <div class="gauge boss-gauge" data-id="bossGauge" role="meter" aria-label="Boss health"><i class="trail"></i><i class="fill"></i><span data-id="bossTicks"></span></div>
    </div>
  </div>
  <div class="hud-lives" data-id="livesBox"><span data-id="lives"></span></div>
  <button type="button" class="hud-pause" data-id="pause" aria-label="Pause">${ICONS.pause}</button>
  <div class="hud-status">
    <div class="toasts" data-id="toasts"></div>
    <div class="meter shield" data-id="shieldBox"><p><span class="label">Shield</span><b data-id="shieldText"></b></p>
      <div class="gauge" data-id="shield"><i class="trail"></i><i class="fill"></i></div></div>
    <div class="meter energy" data-id="energyBox"><p><span class="label">Boost</span><b data-id="energyText"></b></p>
      <div class="gauge" data-id="energy"><i class="fill"></i></div></div>
    <div class="arms"><span class="bombs" data-id="bombs"></span><span class="guns" data-id="guns">${ICONS.laser}Twin</span></div>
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
    <div class="lock" data-id="lock" hidden><svg viewBox="-50 -50 100 100"><g class="lock-spin"><path class="under" d="M-34-18V-34H-18M18-34H34V-18M34 18V34H18M-18 34H-34V18"/><path d="M-34-18V-34H-18M18-34H34V-18M34 18V34H18M-18 34H-34V18"/></g><path d="M0-46l6-9h-12zM0 46l6 9h-12zM-46 0l-9 6v-12zM46 0l9 6v-12z" class="solid"/></svg><span>Lock</span></div>
    <div class="threat" data-id="threat0" hidden><i></i></div><div class="threat" data-id="threat1" hidden><i></i></div><div class="threat" data-id="threat2" hidden><i></i></div>
    <div class="edge" data-id="edge0" hidden><i></i></div><div class="edge" data-id="edge1" hidden><i></i></div><div class="edge" data-id="edge2" hidden><i></i></div>
    <div class="caution" data-id="caution" hidden>${ICONS.danger}<span data-id="cautionText"></span></div>
    <div class="pops" data-id="pops"></div>
  </div>
  <div class="banner" data-id="banner"></div>
  <p class="hints" data-id="hints"></p>`;

const key = (...names) => names.map((name) => `<kbd>${name}</kbd>`).join('');
const hint = (list) => list.map((item) => `<span>${item}</span>`).join(' ');
const HINTS = {
  keyboard: hint([`${key('↑', '↓', '←', '→')} Steer`, `${key('Space')} Fire, hold to lock`, `${key('Shift')} Boost`, `${key('C')} Brake`, `${key('Q', 'E')} Roll`, `${key('B')} Bomb`]),
  mouse: hint([`${key('Move')} Steer`, `${key('Left')} Fire, hold to lock`, `${key('Right')} Bomb`, `${key('Shift')} Boost`, `${key('C')} Brake`, `${key('Q', 'E')} Roll`]),
  gamepad: hint([`${key('Stick')} Steer`, `${key('A')} Fire, hold to lock`, `${key('RT')} Boost`, `${key('LT')} Brake`, `${key('LB', 'RB')} Roll`, `${key('B')} Bomb`]),
  touch: hint(['Drag to steer.', 'Hold fire to lock on.', 'Flick sideways to roll.']),
};
const ROLL_HINT = { keyboard: 'Roll Q / E', mouse: 'Roll Q / E', gamepad: 'Roll LB / RB', touch: 'Flick to roll' };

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
  const el = Object.fromEntries([...root.querySelectorAll('[data-id]')].map((e) => [e.dataset.id, e]));
  const radio = createRadio(el.radio, el.announcer, onSpeak);
  el.pause.addEventListener('click', onPause);

  // Measured only on resize: reading it every frame would force a layout.
  const size = { width: root.clientWidth, height: root.clientHeight };
  new ResizeObserver(([entry]) => {
    size.width = entry.contentRect.width;
    size.height = entry.contentRect.height;
  }).observe(root);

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
  let bannerFor = 0;
  let rollHints = 3;
  let rearFor = 0;
  let threatened = false;
  let device = 'keyboard';

  function pop(className, html, point, seconds = 1) {
    if (el.pops.childElementCount > 7) return;
    const element = document.createElement('div');
    element.className = `pop ${className}`;
    element.innerHTML = `<span>${html}</span>`;
    element.style.visibility = 'hidden'; // until it has a place
    el.pops.append(element);
    expire(element, seconds, { point: { x: point.x, y: point.y, z: point.z } });
  }
  function toast([icon, title, value]) {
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
  }
  function hideBanner() {
    bannerFor = 0;
    el.banner.classList.remove('on');
  }
  function hideHints() {
    hintsFor = 0;
    el.hints.classList.remove('on');
  }
  function showHints(seconds) {
    el.hints.innerHTML = HINTS[device];
    el.hints.classList.add('on');
    hintsFor = seconds;
  }

  const EVENTS = {
    message: (e) => radio.say(e.speaker, e.text),
    enemyHit: () => replay(el.hit, 'on'),
    enemyDown(e) {
      replay(el.hit, 'down');
      if (e.score >= 150) pop('points', `${e.score}`, e, 0.8);
    },
    partDown(e) {
      replay(el.hit, 'down');
      pop('bonus', `Weak point down<b>+${e.score ?? 500}</b>`, e, 1.3);
    },
    chain(e) {
      text('chain', `Chain ×${e.count}`);
      replay(el.chain, 'on');
      chainFor = 2.4;
      if (e.bonus) pop('bonus', `Chain ×${e.count}<b>+${e.bonus}</b>`, e, 1.2);
    },
    formation: (e) => pop('bonus wide', `Formation down<b>+${e.bonus}</b>`, e, 1.7),
    bonus(e) {
      if (Number.isFinite(e.x)) pop('bonus wide', `${BONUSES[e.kind] ?? 'Bonus'}<b>+${e.bonus}</b>`, e, 1.7);
      else toast(['wing', BONUSES[e.kind] ?? 'Bonus', `+${e.bonus}`]);
    },
    gate: (e) => pop('points', e.count ? `Ring ${e.passed ?? e.index + 1}/${e.count}` : 'Ring', e, 0.9),
    warning(e) {
      if (e.kind === 'rear') rearFor = 1.5;
    },
    item(e) {
      toast(ITEMS[e.item] ?? ['ring', 'Supply', '+1']);
      if (e.item === 'ring') replay(el.shieldBox, 'gain');
    },
    playerHit() {
      replay(el.vignette, 'hit');
      replay(el.shieldBox, 'jolt');
    },
    playerDown(e) {
      if (e.lives > 0) banner('alert', `<p class="label">Lancer lost</p><h2>Shield rebuilt</h2><p>${e.lives} ${e.lives === 1 ? 'lancer' : 'lancers'} left</p>`, 2.2);
    },
    boss() {
      banner('warning', '<div class="stripes"></div><h2>Warning</h2><p>Colossal machine rising from the sea</p><div class="stripes"></div>', 3.4);
    },
    bossPhase(e) {
      if (e.phase > 1) replay(el.boss, 'shift');
    },
  };

  function reset(state) {
    for (const { element } of timed.splice(0)) element.remove();
    radio.clear();
    score = 0;
    chainFor = 0;
    rollHints = 3;
    rearFor = 0;
    for (const name of ['hit', 'jolt', 'gain']) for (const box of [el.vignette, el.shieldBox]) box.classList.remove(name);
    el.chain.classList.remove('on');
    text('stage', state.stage.name);
    banner('intro', `<p class="label">Mission ${state.stage.number ?? 1}</p><h2>${state.stage.name}</h2><p>Break through and silence the Warden</p>`, 3.6);
    showHints(11);
  }

  function showBoss(state) {
    const boss = findEnemy(state, state.bossId);
    show('boss', Boolean(boss));
    show('course', !boss);
    if (!boss) return;
    const about = BOSSES[boss.type] ?? { name: boss.type.toUpperCase(), title: '', phases: [] };
    const health = boss.hp / boss.maxHp;
    const phase = boss.bossPhase ?? 1 + about.phases.filter((at) => health <= at).length;
    text('bossName', about.name);
    text('bossTitle', about.title);
    text('bossPhase', `Phase ${phase}`);
    put('bossTicks', about, () => {
      el.bossTicks.innerHTML = about.phases.map((at) => `<u style="left:${at * 100}%"></u>`).join('');
    });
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
    const caution = wall ? 'Obstacle' : shots.length && rollHints > 0 && p.rollT === 0 ? ROLL_HINT[device] : rearFor > 0 ? 'Behind you' : '';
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
      const x = Math.min(width - 26, Math.max(26, at.x));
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
      else EVENTS[event.type]?.(event);
    },
    setDevice(name) {
      device = name;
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
      if (hintsFor > 0 && (hintsFor -= dt) <= 0) hideHints();
      if (bannerFor > 0 && (bannerFor -= dt) <= 0) hideBanner();
    },
    /** @param {(p: {x:number,y:number,z:number}) => {x:number,y:number,visible:boolean}} project */
    update(state, dt, project) {
      const p = state.player;
      score = instant ? state.score : Math.min(state.score, score + Math.ceil((state.score - score) * Math.min(1, dt * 9)));
      text('score', String(score).padStart(6, '0'));
      text('hits', String(state.hits));
      put('lives', state.lives, (v) => {
        el.lives.innerHTML = v > 4 ? `${ICONS.craft}<b>×${v}</b>` : ICONS.craft.repeat(Math.max(0, v));
        el.livesBox.setAttribute('aria-label', `${v} lancers left`);
      });
      put('bombs', p.bombs, (v) => {
        el.bombs.innerHTML = v > 5 ? `${ICONS.bomb}<b>×${v}</b>` : ICONS.bomb.repeat(v) || '<span class="label">No bombs</span>';
      });
      flag('guns', 'on', p.laserLevel > 1);

      const shield = p.shield / PLAYER.maxShield;
      const low = shield <= LOW_SHIELD;
      gauge('shield', shield);
      text('shieldText', low ? 'Low' : `${Math.ceil(shield * 100)}`);
      flag('shieldBox', 'low', low);
      flag('vignette', 'low', low);
      gauge('energy', p.energy);
      text('energyText', p.exhausted ? 'Recharging' : p.boosting ? 'Boosting' : p.braking ? 'Braking' : '');
      flag('energyBox', 'spent', p.exhausted);
      flag('energyBox', 'using', p.boosting || p.braking);

      put('progress', Math.min(1, Math.round((state.distance / state.stage.length) * 400) / 400), (v) => {
        el.progress.style.transform = `scaleX(${v})`;
        el.marker.style.transform = `translateX(${v * 100}%)`;
      });
      showBoss(state);
      if (bannerFor > 0 && state.distance > CARD_UNTIL && el.banner.classList.contains('intro')) hideBanner();
      if (hintsFor > 0 && state.distance > HINTS_UNTIL) hideHints();

      const { width, height } = size;
      showAim(state, project);
      showThreats(state, project, width, height);
      for (const { element, point } of timed) {
        if (!point) continue;
        const at = project(point);
        if (!at.visible) continue;
        element.style.visibility = '';
        element.style.transform = `translate(${Math.min(width - 70, Math.max(70, at.x)).toFixed(1)}px, ${Math.min(height - 60, Math.max(90, at.y)).toFixed(1)}px)`;
      }
    },
  };
}
