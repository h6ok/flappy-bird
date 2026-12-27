/** Title, pause and result screens. */
const SCREENS = {
  title: () => ['SKYLANCE', 'Press Space or tap to launch', 'Arrows / WASD steer · Space fire, hold to lock on · Shift boost · Ctrl brake · Q E roll · B bomb'],
  paused: () => ['PAUSED', 'Press P or tap to resume', ''],
  over: (state) => ['MISSION FAILED', `Score ${state.score} · Hits ${state.hits}`, 'Press Space or tap to retry'],
  clear: (state) => ['MISSION COMPLETE', `Score ${state.score} · Hits ${state.hits}`, 'Press Space or tap to fly again'],
};

export function createMenu(root) {
  let shown;
  return {
    onEvent(_event) {},
    /** @param {string} status a game status or 'paused' */
    update(state, status) {
      if (status === shown) return;
      shown = status;
      const screen = SCREENS[status]?.(state);
      root.hidden = !screen;
      root.replaceChildren(
        ...(screen ?? []).filter(Boolean).map((line, i) => {
          const element = document.createElement(i === 0 ? 'h1' : 'p');
          element.textContent = line;
          return element;
        }),
      );
    },
  };
}
