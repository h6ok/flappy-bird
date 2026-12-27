/**
 * Title, pause, settings, controls and result screens. Every item is a real
 * button or slider; `nav`, `confirm` and `back` drive the same items from the
 * keyboard arrows and the gamepad.
 */
import { announcedAfter } from './places.js';
import { rankOf } from '../sim/results.js';
import { STAGES } from '../sim/stage.js';
import { briefingScreen, chartScreen, showLoading, showPlace } from './campaign.js';
import { LANGUAGE_NAMES, localize, t } from './i18n.js';
import { logo } from './logo.js';
import { medal } from './medal.js';
import { nextRank, resultRows } from './results.js';
import { DIFFICULTIES, LANGUAGES, bestRun, markFlown, markSeen, nextStage, recordRun, settings, updateSettings, wasSeen } from './settings.js';
import { scenesOf } from './story/index.js';
import { STORY_SCREEN, createStory } from './story/player.js';

/** Seconds: before the first row, between rows, to count one up, before the rank lands. */
const TALLY = { delay: 0.45, row: 0.3, count: 0.42, rank: 0.35, tick: 0.055 };
const LEAVE = 0.2; // seconds a closing menu fades out
const BRIEF = 1.6; // seconds a briefing shows at least before it launches by itself

/** What `nextRank` found, in words. */
function advice({ reason, rank, steps = [] }) {
  const [a, b] = steps.map((step) => t(`next.${step.key}`, step));
  return t(`next.${reason === 'steps' ? (b ? 'two' : 'one') : reason}`, { a, b, rank });
}

const OPTIONS = {
  difficulty: { values: DIFFICULTIES, name: (value) => t(`difficulty.${value}`) },
  touchSide: { values: ['left', 'right'], name: (value) => t(`settings.${value}`) },
  language: { values: LANGUAGES, name: (value) => LANGUAGE_NAMES[value] },
};
/** Actions of each device with their keys: `=` keeps the text, anything else is looked up. */
const CONTROLS = {
  keyboard: {
    steer: ['arrows', '=W A S D'], fire: ['=Space', '=J'], lock: ['holdSpace'], boost: ['=Shift', '=L'],
    brake: ['=C', '=K'], roll: ['=Q', '=E', 'doubleTapKeys'], bomb: ['=B', '=F'], pause: ['=Esc', '=P'],
  },
  mouse: {
    takeOver: ['clickInFlight'], steer: ['point'], fire: ['leftButton'], lock: ['holdLeft'],
    bomb: ['rightButton'], boost: ['=Shift'], brake: ['=C'], roll: ['=Q', '=E'],
  },
  gamepad: {
    steer: ['leftStick', 'dpad'], fire: ['=A', '=X'], lock: ['holdA'], boost: ['=RT'],
    brake: ['=LT'], roll: ['=LB', '=RB'], bomb: ['=B', '=Y'], pause: ['menuButton'],
  },
  touch: {
    steer: ['dragStick'], fire: ['fireButton'], lock: ['holdFire'], boost: ['boostButton'],
    brake: ['brakeButton'], roll: ['rollButton', 'flick', 'doubleTap'], bomb: ['bombButton'], pause: ['topRight'],
  },
};

const number = (value) => Math.round(value).toLocaleString('en');
const button = (action, key, className = '') =>
  `<button type="button" class="item ${className}" data-act="${action}"><span data-t="${key}"></span></button>`;
const option = (key) => `
  <button type="button" class="item option" data-option="${key}"><span data-t="settings.${key}"></span>
    <span class="choice"><i data-step="-1" aria-hidden="true">◂</i><b></b><i data-step="1" aria-hidden="true">▸</i></span></button>`;
const slider = (key) => `
  <label class="item slider"><span data-t="settings.${key}"></span><input type="range" min="0" max="10" step="1" data-volume="${key}"><output></output></label>`;
const toggle = (key) => `
  <button type="button" class="item toggle" role="switch" data-switch="${key}"><span><span data-t="settings.${key}"></span><small data-t="settings.${key}Note"></small></span><i class="knob" aria-hidden="true"></i></button>`;
const heading = (key) => `<h1 id="menu-title" data-t="${key}"></h1>`;

const SCREENS = {
  title: () => `
    <header class="title-head"><h1><span class="sr-only">SKYLANCE</span>${logo()}</h1><p class="tagline" data-t="tagline"></p></header>
    <nav class="list title-list" data-t-label="menu.label">${button('chart', 'menu.start', 'primary')}${option('difficulty')}${button('settings', 'menu.settings')}${button('controls', 'menu.controls')}</nav>
    <aside class="best"></aside><p class="prompt"></p>`,
  paused: () => `
    <section class="panel" role="dialog" aria-labelledby="menu-title">${heading('menu.paused')}
      <nav class="list">${button('resume', 'menu.resume', 'primary')}${button('restart', 'menu.restart')}${button('settings', 'menu.settings')}${button('controls', 'menu.controls')}${button('title', 'menu.title')}</nav></section>
    <p class="prompt"></p>`,
  settings: () => `
    <section class="panel wide" role="dialog" aria-labelledby="menu-title">${heading('menu.settings')}
      <div class="list scroll two">
        <div><h2 class="label" data-t="settings.sound"></h2>${slider('music')}${slider('sfx')}
        <h2 class="label" data-t="settings.mission"></h2>${option('difficulty')}<p class="note" data-t="settings.difficultyNote"></p>${option('language')}</div>
        <div><h2 class="label" data-t="settings.handling"></h2>${toggle('invertY')}${toggle('reducedMotion')}${toggle('mouse')}${toggle('rumble')}${option('touchSide')}</div>
      </div>${button('back', 'menu.back', 'primary')}</section>
    <p class="prompt"></p>`,
  controls: () => `
    <section class="panel wide" role="dialog" aria-labelledby="menu-title">${heading('menu.controls')}
      <div class="tabs" role="group" data-t-label="controls.device">${Object.keys(CONTROLS).map((id) =>
        `<button type="button" class="item tab" data-row="tabs" data-device="${id}" data-t="controls.${id}"></button>`).join('')}</div>
      <dl class="controls scroll"></dl>${button('back', 'menu.back', 'primary')}</section>
    <p class="prompt"></p>`,
  results: (state, { rank, record, rows, best, next }) => `
    <section class="panel results ${state.status}" data-rank="${rank}" role="dialog" aria-labelledby="menu-title">
      <header><p class="label">${t(`stage.${state.stage.id}`)} · ${OPTIONS.difficulty.name(state.difficulty)}</p>${heading(`results.${state.status}`)}</header>
      <dl class="tally">${rows.map(({ key }) => `<div class="row"><dt data-t="results.${key}"></dt><dd></dd></div>`).join('')}</dl>
      <div class="total row"><p class="label" data-t="results.score"></p><p class="score">0</p><p class="record">${record ? '<b data-t="results.record"></b>' : t('results.best', { score: number(best) })}</p></div>
      <div class="rank" data-rank="${rank}"><p class="label" data-t="results.rank"></p>
        <div class="badge" role="img" aria-label="${t('menu.rank', { rank })}">${medal()}<b>${rank}</b></div>
        <p class="next">${advice(next)}</p></div>
      <nav class="list across">${state.status === 'clear'
        ? `${button('onwards', 'results.next', 'primary')}${button('start', 'results.again')}`
        : `${button('start', 'results.retry', 'primary')}${button('onwards', 'results.chart')}`}</nav>
    </section>`,
  chart: () => chartScreen(option),
  briefing: briefingScreen,
  story: () => STORY_SCREEN,
};

/**
 * @param {{ onAction: (name: 'start' | 'resume' | 'restart' | 'title', options?: { stage: string }) => void,
 *   onLoad: (stage: string, onProgress: (share: number) => void) => Promise<void>, onSpeak: (speaker: string, seconds: number) => void,
 *   onMusic: (name: string | null) => void, onSound: (name: string, options?: object) => void, onLanguage: () => void, instant?: boolean }} options
 *   `instant` shows the final tally and whole lines of the story at once, for tests and screenshots
 */
export function createMenu(root, { onAction, onLoad, onSpeak, onMusic, onSound, onLanguage, instant = false }) {
  let base = null; // screen that belongs to the game status
  let screen = null; // base or one that was opened from it
  let place = null; // chosen on the chart
  let arrival = null; // what to open instead of the title when the game gets there
  let story = null;
  let job = null; // the stage that is loading or loaded: { stage, state, progress }
  let briefing = null; // { stage, eager: launch when loaded, auto: launch by itself, age }
  let device = 'keyboard';
  let returnTo = null; // action to focus when a sub screen closes
  let ranking = null;
  let tally = null;
  let leaving = 0; // seconds until a closing menu is removed

  const items = () => [...root.querySelectorAll('.item:not([hidden], :disabled)')].map((item) => (item.matches('label') ? item.querySelector('input') : item));
  const focused = () => (root.contains(document.activeElement) ? document.activeElement : null);

  function refresh() {
    for (const e of root.querySelectorAll('[data-option]')) {
      const key = e.dataset.option;
      const name = OPTIONS[key].name(settings[key]);
      e.querySelector('b').textContent = name;
      e.setAttribute('aria-label', `${t(`settings.${key}`)}: ${name}`);
    }
    for (const e of root.querySelectorAll('[data-switch]')) e.setAttribute('aria-checked', settings[e.dataset.switch]);
    for (const e of root.querySelectorAll('[data-volume]')) {
      const value = Math.round(settings[e.dataset.volume] * 10);
      e.value = value;
      e.style.setProperty('--fill', `${value * 10}%`);
      e.setAttribute('aria-valuetext', t('settings.percent', { value: value * 10 }));
      e.nextElementSibling.textContent = value || t('settings.off');
    }
    const best = root.querySelector('.best');
    if (best) {
      const stage = nextStage(STAGES.map(({ id }) => id));
      const { score, rank } = bestRun(stage, settings.difficulty);
      best.innerHTML = `<p class="label">${t('menu.best')}</p><p class="best-score">${String(score).padStart(6, '0')}</p><p class="label">${t(`stage.${stage}`)} · ${OPTIONS.difficulty.name(settings.difficulty)}${rank ? ` · ${t('menu.rank', { rank })}` : ''}</p>`;
    }
    if (screen === 'chart') showPlace(root, place);
    const prompt = root.querySelector('.prompt');
    if (prompt) prompt.innerHTML = t(`prompt.${device}`);
  }

  function showControls(id) {
    root.querySelector('.controls').innerHTML = Object.entries(CONTROLS[id])
      .map(([action, keys]) => `<div><dt>${t(`controls.${action}`)}</dt><dd>${keys.map((k) => `<kbd>${k[0] === '=' ? k.slice(1) : t(`controls.${k}`)}</kbd>`).join('')}</dd></div>`).join('');
    for (const tab of root.querySelectorAll('.tab')) tab.setAttribute('aria-pressed', tab.dataset.device === id);
  }

  /** @param {'forward' | 'backward'} [motion] which way the new screen slides in */
  function open(name, state, motion) {
    if (story) {
      story.close();
      story = null;
      onMusic(null);
    }
    screen = name;
    leaving = 0;
    root.classList.remove('leaving');
    root.dataset.screen = name;
    root.dataset.motion = motion ?? '';
    root.innerHTML = SCREENS[name](state, ranking);
    localize(root);
    if (name === 'controls') showControls(device);
    refresh();
    const first = (name === 'chart' && root.querySelector(`[data-place="${place}"]`)) || ((returnTo && root.querySelector(`[data-act="${returnTo}"]`)) ?? (name === 'settings' ? items()[0] : root.querySelector('.primary')));
    returnTo = null;
    first?.focus({ preventScroll: true, focusVisible: true });
  }

  function change(key, step) {
    const { values } = OPTIONS[key];
    updateSettings({ [key]: values[(values.indexOf(settings[key]) + step + values.length) % values.length] });
    if (key === 'language') {
      localize(root);
      onLanguage();
    }
    refresh();
    onSound('move');
  }

  function back() {
    if (screen === base) {
      if (base === 'paused') act('resume');
      return;
    }
    if (screen === 'briefing') openChart(briefing.stage, 'backward');
    else {
      returnTo = screen;
      open(base, null, 'backward');
    }
    onSound('back');
  }

  // The campaign

  function openChart(stage = nextStage(STAGES.map(({ id }) => id)), motion = 'forward') {
    place = stage;
    open('chart', null, motion);
  }

  /** Tell scenes, then go on with `then`. */
  function tell(scenes, then) {
    open('story');
    story = createStory(root.querySelector('.story'), {
      scenes, onSpeak, onSound, onMusic, instant,
      onDone() {
        for (const { id } of scenes) markSeen(id);
        then();
      },
    });
  }
  const unseen = (stage, when) => scenesOf(stage, when).filter(({ id }) => !wasSeen(id));

  function loadStage(stage) {
    if (job?.stage === stage && job.state === 'loading') return;
    const mine = { stage, state: 'loading', progress: 0 };
    job = mine;
    onLoad(stage, (share) => { mine.progress = Math.min(1, Math.max(mine.progress, share)); }).then(
      () => { mine.state = 'ready'; },
      (error) => {
        console.warn('The stage did not load.', error);
        mine.state = 'failed';
      },
    ).then(() => { if (instant) watchLoading(0); });
  }

  /** Its story if that is new, then the briefing. Loading begins at once, behind both. */
  function begin(stage) {
    loadStage(stage);
    const scenes = unseen(stage, 'before');
    // Whoever has heard it all is taken straight on.
    const brief = () => {
      briefing = { stage, eager: false, auto: !scenes.length, age: 0, since: performance.now() };
      open('briefing', briefing, 'forward');
      watchLoading(0);
    };
    if (scenes.length) tell(scenes, brief);
    else brief();
  }

  function watchLoading(dt) {
    if (screen !== 'briefing') return;
    // By the clock: frame time is capped, so a slow device would wait far longer. Tests step it.
    briefing.age = instant ? briefing.age + dt : (performance.now() - briefing.since) / 1000;
    showLoading(root, job, briefing);
    if (job.state === 'ready' && (briefing.eager || (briefing.auto && briefing.age >= BRIEF))) launch();
  }

  function launch() {
    markFlown(briefing.stage);
    onAction('start', { stage: briefing.stage });
  }

  /** From the result: what happened then, if that is new, and back to the chart. */
  function goOn() {
    const { cleared, stage } = ranking;
    const scenes = cleared ? unseen(stage, 'after') : [];
    arrival = () => {
      const next = () => openChart(cleared ? announcedAfter(stage) : stage);
      if (scenes.length) tell(scenes, next);
      else next();
    };
    onAction('title');
  }

  const CAMPAIGN = {
    chart: () => openChart(),
    fly: () => begin(place),
    replay: () => tell([...scenesOf(place, 'before'), ...scenesOf(place, 'after').filter(({ id }) => wasSeen(id))], () => openChart(place, 'backward')),
    launch() {
      if (job.state === 'failed') loadStage(briefing.stage);
      briefing.eager = true;
      watchLoading(0);
    },
    onwards: goOn,
    'story-skip': () => story.skip(),
  };

  function act(name) {
    if (name === 'back') back();
    else if (name === 'story-log') story.toggleLog();
    else if (CAMPAIGN[name]) {
      onSound('confirm');
      CAMPAIGN[name]();
    } else if (name === 'settings' || name === 'controls') {
      open(name, null, 'forward');
      onSound('confirm');
    } else {
      onSound(name === 'title' ? 'back' : 'confirm');
      onAction(name);
    }
  }

  root.addEventListener('click', (event) => {
    const item = event.target.closest('.item');
    if (!item) return;
    const { act: action, option: key, switch: toggled, device: tab, place: chosen } = item.dataset;
    if (chosen) choose(chosen, event.detail === 0);
    else if (action) act(action);
    else if (key) change(key, Number(event.target.closest('[data-step]')?.dataset.step ?? 1));
    else if (toggled) {
      updateSettings({ [toggled]: !settings[toggled] });
      refresh();
      onSound('move');
    } else if (tab) {
      showControls(tab);
      onSound('move');
    }
  });
  /** A place on the chart. A pointer only looks at it, a confirm flies there. */
  function choose(id, confirmed) {
    place = id;
    refresh();
    if (!confirmed) onSound('move');
    else if (root.querySelector('[data-act="fly"]').disabled) onSound('back');
    else act('fly');
  }
  root.addEventListener('focusin', ({ target }) => {
    if (!target.matches('.place') || target.dataset.place === place) return;
    place = target.dataset.place;
    refresh();
  });

  root.addEventListener('input', (event) => {
    const { volume } = event.target.dataset;
    if (!volume) return;
    updateSettings({ [volume]: Number(event.target.value) / 10 });
    refresh();
    onSound('move');
  });
  // One highlight for every device: the pointer moves the focus.
  root.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const item = event.target.closest('.item:not(.place, .story *)');
    const target = item?.matches('label') ? item.querySelector('input') : item;
    if (target && target !== document.activeElement) target.focus({ preventScroll: true });
  });

  /** The score is in: the rank lands, and a record is stamped. */
  function finishTally() {
    tally = null;
    root.querySelector('.results').classList.add('ranked');
    root.querySelectorAll('.row').forEach((row) => row.classList.add('in'));
    root.querySelectorAll('.tally dd').forEach((cell, i) => { cell.textContent = ranking.rows[i].format(ranking.rows[i].value); });
    root.querySelector('.total .score').textContent = number(ranking.score);
  }
  function runTally(dt) {
    const before = tally.time;
    tally.time += dt;
    const passed = (at) => before < at && tally.time >= at;
    const cells = [...root.querySelectorAll('.tally dd'), root.querySelector('.total .score')];
    const lines = [...ranking.rows, { value: ranking.score, format: number }];
    lines.forEach(({ value, format }, i) => {
      const start = TALLY.delay + i * TALLY.row;
      const progress = (tally.time - start) / TALLY.count;
      if (progress < 0 || progress - dt / TALLY.count > 1) return;
      cells[i].textContent = format(value * (1 - (1 - Math.min(1, progress)) ** 3));
      if (passed(start)) cells[i].closest('.row').classList.add('in');
      tally.counting = progress < 1 && value > 0;
    });
    // Ticks climb in pitch while the figures run up.
    const ticks = Math.floor(tally.time / TALLY.tick);
    if (tally.counting && ticks !== Math.floor(before / TALLY.tick)) onSound('tick', { step: ticks });
    if (tally.time >= TALLY.delay + (lines.length - 1) * TALLY.row + TALLY.count + TALLY.rank) {
      finishTally();
      onSound('rank', { rank: ranking.rank });
    }
  }

  return {
    onEvent(event, state) {
      if (event.type !== 'over' && event.type !== 'clear') return;
      const rank = event.rank ?? rankOf(state);
      const { difficulty, stage: { id: stage } } = state;
      const cleared = event.type === 'clear';
      const best = bestRun(stage, difficulty).score;
      ranking = { stage, cleared, rank, score: state.score, rows: resultRows(state), next: nextRank(state), best, record: recordRun(stage, difficulty, { score: state.score, rank, cleared }) };
    },
    setDevice(name) {
      device = name;
      refresh();
    },
    /** @param {[number, number]} direction right and up are positive */
    nav(x, y) {
      if (story) {
        story.nav(x, y);
        return;
      }
      const list = items();
      const current = focused();
      if (x && current?.dataset.option) change(current.dataset.option, x);
      else if (x && current?.dataset.volume) {
        updateSettings({ [current.dataset.volume]: Math.min(10, Math.max(0, Number(current.value) + x)) / 10 });
        refresh();
        onSound('move');
      } else {
        const at = list.indexOf(current);
        // Tabs, and the places of the chart, lie side by side: up and down leave the whole row.
        const across = current?.dataset.row && y ? list.filter((item) => !item.dataset.row || item === current) : list;
        const from = across.indexOf(current);
        const next = across[at < 0 ? 0 : (from + (y ? -y : x) + across.length) % across.length];
        next?.focus({ preventScroll: true, focusVisible: true });
        next?.scrollIntoView({ block: 'nearest' });
        if (next !== current) onSound('move');
      }
    },
    confirm() {
      if (tally) {
        finishTally();
        onSound('rank', { rank: ranking.rank });
      } else if (story && !focused()?.matches('.item')) story.next();
      else (focused() ?? root.querySelector('.primary'))?.click();
    },
    back() {
      if (story) story.back();
      else back();
    },
    /** Whether the picture of a scene hides everything behind the menu. */
    get covers() {
      return story !== null;
    },
    /** @param {string} status a game status or 'paused' */
    update(state, status, dt) {
      const next = { title: 'title', paused: 'paused', over: 'results', clear: 'results' }[status] ?? null;
      if (next !== base) {
        base = next;
        tally = null;
        root.hidden = false;
        root.inert = !next;
        if (next === 'title' && arrival) {
          const enter = arrival;
          arrival = null;
          enter();
        } else if (next) open(next, state);
        else {
          screen = null;
          document.activeElement?.blur();
          root.classList.add('leaving');
          leaving = instant || settings.reducedMotion ? 0 : LEAVE;
          if (!leaving) root.hidden = true;
        }
        if (next === 'results') {
          tally = { time: 0, counting: false };
          if (instant || settings.reducedMotion) finishTally();
        }
      }
      if (leaving > 0 && (leaving -= dt) <= 0) root.hidden = true;
      if (tally) runTally(dt);
      story?.update(dt);
      watchLoading(dt);
    },
  };
}
