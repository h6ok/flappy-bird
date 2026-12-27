/** Shown instead of the game when the browser cannot provide 3D graphics. */
import { logo } from './logo.js';

export function showUnsupported(root, menu) {
  root.dataset.status = 'unsupported';
  menu.dataset.screen = 'unsupported';
  menu.hidden = false;
  menu.innerHTML = `
    <section class="panel unsupported" role="alert">
      ${logo()}
      <h1>This browser can't draw the game</h1>
      <p>SKYLANCE needs WebGL 2, the browser's 3D graphics, and it could not be started here. To fix it:</p>
      <ul>
        <li>Turn on hardware or graphics acceleration in the browser settings, then restart the browser.</li>
        <li>Update the browser, or open this page in a current Chrome, Edge, Firefox or Safari.</li>
        <li>Close other tabs that use 3D graphics, then try again.</li>
      </ul>
      <button type="button" class="item primary"><span>Try again</span></button>
    </section>`;
  const retry = menu.querySelector('button');
  retry.addEventListener('click', () => location.reload());
  retry.focus();
}
