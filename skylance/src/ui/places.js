/**
 * The five places of the campaign in the order of the journey, as the chart
 * shows them. Those without a stage in `STAGES` yet are drawn as unknown waters.
 */
import { STAGES } from '../sim/stage.js';
import { isCleared, isOpen } from './settings.js';

/** `x`, `y`: where on the chart, in its units (see chart.js). */
export const PLACES = [
  { id: 'coast', x: 104, y: 250 },
  { id: 'reef', x: 214, y: 324 },
  { id: 'valley', x: 262, y: 158 },
  { id: 'canopy', x: 404, y: 88 },
  { id: 'deep', x: 488, y: 268 },
];

const flyable = STAGES.map(({ id }) => id);

/** Number of a stage in the journey, from 1. */
export const placeNumber = (id) => PLACES.findIndex((place) => place.id === id) + 1;

/** Whether the story has reached a place that has no stage yet. */
export const isAnnounced = (id) => !flyable.includes(id) && isCleared(PLACES[placeNumber(id) - 2].id);

/** The place after a stage that was just won, when it is announced; it is shown, but closed. */
export const announcedAfter = (id) => PLACES.slice(placeNumber(id)).slice(0, 1).map((place) => place.id).find(isAnnounced);

/** @returns {'open' | 'locked' | 'uncharted'} uncharted: there is no such stage yet */
export function placeStatus(id) {
  if (!flyable.includes(id)) return 'uncharted';
  return isOpen(flyable, id) ? 'open' : 'locked';
}
