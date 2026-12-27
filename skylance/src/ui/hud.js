/** In-flight display. Writes to the DOM only when a value changed. */
import { PLAYER } from '../config.js';
import { aimDirection, findEnemy } from '../sim/game.js';

export function createHud(root) {
  root.innerHTML = `
    <div class="hud-top"><span data-id="score"></span><span data-id="hits"></span><span data-id="lives"></span></div>
    <div class="hud-bars">
      <label>SHIELD<i class="bar"><b data-id="shield"></b></i></label>
      <label>BOOST<i class="bar"><b data-id="energy"></b></i></label>
      <span data-id="bombs"></span>
    </div>
    <div class="hud-boss" data-id="bossPanel" hidden>WARDEN<i class="bar"><b data-id="boss"></b></i></div>
    <p class="hud-radio" data-id="radio" role="status" hidden></p>
    <div class="reticle near" data-id="near"></div>
    <div class="reticle far" data-id="far"></div>
    <div class="lock" data-id="lock" hidden></div>`;
  const el = Object.fromEntries([...root.querySelectorAll('[data-id]')].map((e) => [e.dataset.id, e]));
  const shown = new Map();
  const put = (id, value, write) => {
    if (shown.get(id) === value) return;
    shown.set(id, value);
    write(el[id], value);
  };
  const text = (id, value) => put(id, value, (e, v) => { e.textContent = v; });
  const bar = (id, value) => put(id, value.toFixed(3), (e, v) => { e.style.transform = `scaleX(${v})`; });
  const show = (id, value) => put(`${id}.hidden`, value, (_, v) => { el[id].hidden = !v; });
  const place = (id, { x, y }) => { el[id].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
  let radioFor = 0;

  return {
    onEvent(event) {
      if (event.type === 'message') {
        text('radio', `${event.speaker.toUpperCase()}: ${event.text}`);
        radioFor = 4;
      } else if (event.type === 'start') radioFor = 0;
    },
    /** @param {(p: {x:number,y:number,z:number}) => {x:number,y:number,visible:boolean}} project */
    update(state, dt, project) {
      const p = state.player;
      text('score', String(state.score).padStart(6, '0'));
      text('hits', `HIT ${state.hits}`);
      text('lives', `LANCER ×${state.lives}`);
      text('bombs', `BOMB ×${p.bombs}`);
      bar('shield', p.shield / PLAYER.maxShield);
      bar('energy', p.energy);
      radioFor = Math.max(0, radioFor - dt);
      show('radio', radioFor > 0);
      const boss = findEnemy(state, state.bossId);
      show('bossPanel', Boolean(boss));
      if (boss) bar('boss', boss.hp / boss.maxHp);
      const aim = aimDirection(p);
      for (const [id, range] of [['near', 28], ['far', 60]]) {
        place(id, project({ x: p.x + aim.x * range, y: p.y + aim.y * range, z: p.z + aim.z * range }));
      }
      const target = findEnemy(state, p.lockId);
      show('lock', Boolean(target));
      if (target) place('lock', project(target));
    },
  };
}
