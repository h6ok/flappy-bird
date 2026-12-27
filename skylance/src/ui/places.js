/**
 * The five places of the campaign in the order of the journey, as the chart
 * shows them. Those without a stage in `STAGES` yet are drawn as unknown waters.
 */
import { STAGES } from '../sim/stage.js';
import { isOpen } from './settings.js';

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

/** @returns {'open' | 'locked' | 'uncharted'} uncharted: there is no such stage yet */
export function placeStatus(id) {
  if (!flyable.includes(id)) return 'uncharted';
  return isOpen(flyable, id) ? 'open' : 'locked';
}
