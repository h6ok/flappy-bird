/**
 * What the crew says while they face a creature. A machine talks back, so the
 * Warden's radio belongs to its rules; a creature only cries, and the crew
 * reacts to the events of the fight: `boss` as it arrives, `bossPhase` 1 to 3,
 * and `clear`. Nobody is glad to have hurt it.
 */
const LINES = {
  undertow: {
    boss: [['mara', 'Something is right below you. Do not stop, Lancers.'], ['quill', 'Undertow. Easy now, old friend. Easy.']],
    phase1: [['mara', 'Its gills are swollen with light. Aim there.']],
    phase2: [['quill', 'It coils when it is afraid. The lights on its flank!'], ['tobi', 'Are we flying through it? We are flying through it!']],
    phase3: [['mara', 'The last light is in its throat. Wait until it opens.'], ['tobi', 'So we wait for the teeth. Lovely. Big fan of the teeth.']],
    clear: [['quill', 'The lights are gone. Hold your fire, all of you.'], ['mara', 'It is breathing easy. Look, it is swimming away.']],
  },
  velvet: {
    boss: [['mara', 'Do not count the eyes, Lancer. Just keep flying.'], ['quill', 'The Velvet Queen. We woke her children, and here she is.']],
    phase1: [['mara', 'The eyes on her wings open in pairs. Shoot what glows.']],
    phase2: [['tobi', 'Where is she? I can only see eyes. Why only eyes?'], ['quill', 'She hungers for light like her young. Show her yours.']],
    phase3: [['tobi', 'She keeps looking down. There is a nest under her!'], ['mara', 'So that is what she guards. The heart, Lancer. Free her.']],
    clear: [['mara', 'The lights are out. Weapons cold, everyone.'], ['tobi', 'She folds her wings over them. Like a blanket.']],
  },
  nimbus: {
    boss: [['mara', 'That is no cloud. Lancers, stay close to me.'], ['quill', 'Nimbus. The whole storm hangs on it, and it cannot let go.']],
    phase1: [['mara', 'Only its arms hang down. Lead its own lightning into them.']],
    phase2: [['tobi', 'It is coming down over us. Like a hat. A very big hat.'], ['quill', 'We are inside it now. Lamps, along the throat. Same again.']],
    phase3: [['mara', 'There is its heart. Look how it trembles.'], ['quill', 'It is more afraid than we are. Once more, and it is over.']],
    clear: [['quill', 'It lets go. Guns cold. Let it rain.'], ['mara', 'It rises. It weighs nothing any more.']],
  },
};
export const isCreature = (type) => type in LINES;
export const ALL_LINES = Object.values(LINES).flatMap((moments) => Object.values(moments).flat());

/** @returns {[speaker: string, text: string][]} what to say at this event of a fight against `boss` */
export const bossLines = (boss, event) => LINES[boss]?.[event.type === 'bossPhase' ? `phase${event.phase}` : event.type] ?? [];
