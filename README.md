# flappy-bird

Canvas Flappy Bird clone with unit tests, CI, and GitHub Pages demo.

![Gameplay](docs/screenshots/playing.png)

## Play

- Demo: https://h6ok.github.io/flappy-bird/
- Local: `npm install && npm run dev`

## Controls

Click / tap / Space / ↑ to flap. After game over, the same input restarts
(ignored for the first 0.35 s). Holding a key does not repeat the flap.

## Scripts

| Command        | Purpose              |
| -------------- | -------------------- |
| `npm test`     | Run Vitest unit tests |
| `npm run build`| Production build      |
| `npm run dev`  | Vite dev server       |
| `npm run test:e2e` | Build, then check rendering in Chromium (run `npx playwright install chromium` once) |
