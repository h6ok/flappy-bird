/** Shown instead of the game when the browser cannot provide 3D graphics. */
import { localize } from './i18n.js';
import { logo } from './logo.js';

export function showUnsupported(root, menu) {
  root.dataset.status = 'unsupported';
  menu.dataset.screen = 'unsupported';
  menu.hidden = false;
  menu.innerHTML = `
    <section class="panel unsupported" role="alert">
      ${logo()}
      <h1 data-t="unsupported.title"></h1>
      <p data-t="unsupported.reason"></p>
      <ul>${['acceleration', 'browser', 'tabs'].map((key) => `<li data-t="unsupported.${key}"></li>`).join('')}</ul>
      <button type="button" class="item primary"><span data-t="unsupported.retry"></span></button>
    </section>`;
  localize(menu);
  const retry = menu.querySelector('button');
  retry.addEventListener('click', () => location.reload());
  retry.focus();
}
