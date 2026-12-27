# flappy-bird

Canvas Flappy Bird clone with unit tests, CI, and GitHub Pages demo.

![Gameplay](docs/screenshots/playing.png)

## Play

- Demo: https://h6ok.github.io/flappy-bird/
- Local: `npm install && npm run dev`

## Controls

Click / tap / Space / ↑ to flap. After game over, the same input restarts
(ignored for the first 0.35 s). Holding a key does not repeat the flap.

## SKYLANCE

An original 3D rail shooter, in [`skylance/`](skylance/ARCHITECTURE.md).
Demo: https://h6ok.github.io/flappy-bird/skylance/ (local: `npm run dev`, then
open `/skylance/`). Arrows / WASD steer, Space fires (hold to lock on), Shift
boosts, C brakes, Q and E roll, B drops a bomb, P pauses. Mouse, touch and
gamepad work too.

## Scripts

| Command        | Purpose              |
| -------------- | -------------------- |
| `npm test`     | Run Vitest unit tests |
| `npm run build`| Production build      |
| `npm run dev`  | Vite dev server       |
| `npm run test:e2e` | Build, then check rendering in Chromium (run `npx playwright install chromium` once). CI also runs Firefox and WebKit |

## Automated review

Pull requests from this repository are reviewed by Claude
([`ai-review.yml`](.github/workflows/ai-review.yml)). It posts inline comments
and an evaluation with the criteria, verdict and merge risk. Draft and fork
pull requests are skipped.

It needs the [Claude GitHub App](https://github.com/apps/claude) and one Actions
repository secret: `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`) or
`ANTHROPIC_API_KEY`. A pull request that changes `ai-review.yml` itself is not
reviewed, although its check still passes.
