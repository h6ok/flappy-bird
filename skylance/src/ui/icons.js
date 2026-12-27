/** Small line icons shared by the HUD, the menus and the touch buttons. */
const svg = (body) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;

export const ICONS = {
  craft: svg('<path d="M12 2l9 18-9-4.500L3 20z" fill="currentColor" stroke="none"/>'),
  bomb: svg('<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  ring: svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>'),
  laser: svg('<path d="M8 21V8l2-5 0 18zM14 21V3l2 5v13z" fill="currentColor"/>'),
  fire: svg('<circle cx="12" cy="12" r="6.500"/><path d="M12 1.500v6M12 16.500v6M1.500 12h6M16.500 12h6"/>'),
  boost: svg('<path d="M5 13l7-7 7 7M5 20l7-7 7 7"/>'),
  brake: svg('<path d="M5 4l7 7 7-7M5 11l7 7 7-7"/>'),
  roll: svg('<path d="M20 12a8 8 0 1 1-2.500-5.800M20 2v5h-5"/>'),
  pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3"/>'),
  danger: svg('<path d="M12 3l10 18H2zM12 10v5M12 17.500v1.500"/>'),
  moth: svg('<path d="M12 9C9 4 4 3 2 4c0 5 3 8 9 8-4 0-6 3-5 7 3 0 5-2 6-5 1 3 3 5 6 5 1-4-1-7-5-7 6 0 9-3 9-8-2-1-7 0-10 5z" fill="currentColor"/>'),
  bolt: svg('<path d="M14 2L4 13.500h6L8.500 22 20 9.500h-6.500z" fill="currentColor" stroke="none"/>'),
  aside: svg('<path d="M9 4L1 12l8 8zM15 4l8 8-8 8z" fill="currentColor" stroke="none"/>'),
  wing: svg('<path d="M12 3l4 7h-8zM5 13l4 7H1zM19 13l4 7h-8z" fill="currentColor"/>'),
};
