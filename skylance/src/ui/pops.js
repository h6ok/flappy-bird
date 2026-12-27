const GAP = 4;
const HIGHEST = 6; // px from the top of the screen
/** A popup rises by this many of its own heights before it is gone. */
const RISE = 1.9;
const EPS = 0.01;

const upper = (box) => box.y + box.top - box.lift;

/** Sideways steps, nearest first, for when a whole column is taken. */
const ASIDE = [0, ...Array.from({ length: 24 }, (_, i) => [-24 * (i + 1), 24 * (i + 1)]).flat()];

/**
 * Find every popup a place where it covers neither an older one nor a panel:
 * the nearest above or below, rather above, and beside only where there is
 * neither. `lift` and `aside` (px, may be negative) stay as they are while the
 * place is free, so popups do not move without need.
 * @param {{ x: number, y: number, width: number, height: number, top: number, lift: number, aside?: number }[]} boxes
 *   oldest first; each is centred on `x + aside` with its upper edge at `y + top - lift`
 * @param {{ left: number, right: number, top: number, bottom: number }[]} [panels] what must stay legible
 * @param {{ left: number, right: number, bottom: number }} [field] where popups may be
 */
export function stackPops(boxes, panels = [], field = { left: -Infinity, right: Infinity, bottom: Infinity }) {
  boxes.forEach((box, i) => {
    const now = upper(box);
    const half = box.width / 2;
    box.aside ??= 0;
    const start = box.aside;
    for (const step of ASIDE) {
      const x = box.x + start + step;
      if ((step || start) && (x - half < field.left || x + half > field.right)) continue;
      // Stretches of upper edges at which this popup would cover something.
      const taken = [
        ...boxes.slice(0, i).filter((other) => Math.abs(x - other.x - other.aside) < half + GAP + other.width / 2)
          .map((other) => [upper(other) - box.height - GAP, upper(other) + other.height + GAP]),
        ...panels.filter(({ left, right }) => x - half - GAP < right && x + half + GAP > left)
          .map(({ top, bottom }) => [top - box.height - GAP, bottom + box.height * RISE + GAP]),
      ];
      const free = (at) => at >= HIGHEST - EPS && at + box.height <= field.bottom + EPS && !taken.some(([from, to]) => at > from + EPS && at < to - EPS);
      const far = (at) => (at <= now ? now - at : (at - now) * 1.5);
      const place = [now, HIGHEST, ...taken.flat()].filter(free).sort((a, b) => far(a) - far(b))[0];
      if (place === undefined) continue;
      box.lift += now - place;
      box.aside = start + step;
      return;
    }
  });
}
