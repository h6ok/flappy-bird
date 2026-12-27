/**
 * What the crew says while they face a creature. A machine talks back, so the
 * Warden's radio belongs to its rules; a creature only cries, and the crew
 * reacts to the events of the fight: `boss` as it arrives, `bossPhase` 1 to 3,
 * and `clear`. Nobody is glad to have hurt it.
 */
const LINES = {
  undertow: {
    boss: [['mara', 'There it is. It is... beautiful. Keep moving, Lancers.'], ['quill', 'Undertow. Easy now, old friend. Easy.']],
    phase1: [['mara', 'Its gills are swollen with light. Aim there.']],
    phase2: [['quill', 'It coils when it is afraid. The lights on its flank!'], ['tobi', 'Are we flying through it? We are flying through it!']],
    phase3: [['mara', 'The last light is in its throat. Wait until it opens.'], ['tobi', 'So we wait for the teeth. Lovely. Big fan of the teeth.']],
    clear: [['quill', 'The lights are gone. Hold your fire, all of you.'], ['mara', 'It is breathing easy. Look, it is swimming away.']],
  },
};
export const isCreature = (type) => type in LINES;
export const ALL_LINES = Object.values(LINES).flatMap((moments) => Object.values(moments).flat());

/** @returns {[speaker: string, text: string][]} what to say at this event of a fight against `boss` */
export const bossLines = (boss, event) => LINES[boss]?.[event.type === 'bossPhase' ? `phase${event.phase}` : event.type] ?? [];
