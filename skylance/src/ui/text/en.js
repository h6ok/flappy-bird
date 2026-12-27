/** English texts. `{name}` is filled in by `t`. ja.js has the same keys. */
export default {
  tagline: 'Rail assault over the Azure Coast',
  stage: { coast: 'AZURE COAST', reef: 'SUNKEN REEF', valley: 'SPORE VALLEY', canopy: 'STORM CANOPY', deep: "SLEEPER'S DEEP" },
  campaign: {
    title: 'Chart of the coast', places: 'Places', stage: 'Stage {number}', fly: 'Fly', story: 'Story', back: 'Title', noRank: 'Not flown yet',
    unknown: 'Unknown waters', locked: 'Complete {stage} to open the way.', uncharted: 'Nobody has charted this far yet.',
    announced: { valley: 'A light has begun to glow in the valley. The way inland is still closed.', canopy: 'A storm is gathering over the sea. The way up is still closed.', deep: 'Far out, the sea has opened. The way down is still closed.' },
    status: { open: '{name}', cleared: '{name}, completed', locked: '{name}, locked', uncharted: 'Unknown waters', announced: '{name}, still closed' },
  },
  briefing: {
    label: 'Briefing', launch: 'Take off', chart: 'Back to the chart',
    loading: 'Preparing the stage', waiting: 'Taking off as soon as the stage is ready', ready: 'Ready', leaving: 'Taking off',
    failed: 'The stage could not be loaded. Check the connection and try again.', retry: 'Try again',
    coast: [
      ['Way in', 'Low over the water, between the sea stacks and the old signal hoops.'],
      ['Contacts', 'Darts, gunships and mines. A Harrow guards the middle of the coast.'],
      ['Target', 'The Warden. Its batteries are on its arms, its heart is behind iron.'],
    ],
    reef: [
      ['Way in', 'Coral arches and kelp towers, then the ship graves. Night falls on the way.'],
      ['Contacts', 'Shoals, spitting anemones, crabs in armour and drifting jellies.'],
      ['Target', 'Undertow. Aim for the swollen lights along its body, and its open throat.'],
    ],
    valley: [
      ['Way in', 'Through the mushroom forest and past the roost. The sleepers there wake at a light.'],
      ['Contacts', 'Moths fly to a fully held charge. Pods burst when shot, borers follow the engine.'],
      ['Target', 'The Velvet Queen. In the dark she hides, but she loves a light too.'],
    ],
    canopy: [
      ['Way in', 'Up through the rain and between islands in the clouds. Gusts push the craft aside.'],
      ['Contacts', 'Lightning follows you, then strikes. Lead it: lanterns pass it on, and it splits the hides of eels.'],
      ['Target', 'Nimbus. No shot gets through its hide. Its own lightning does.'],
    ],
  },
  story: { label: 'Story', skip: 'Skip', log: 'Log', logTitle: 'What was said', close: 'Close' },
  objective: { coast: 'Break through and silence the Warden', reef: 'Cross the glowing reef and calm Undertow', valley: 'Fly dark past the sleepers and calm the Velvet Queen', canopy: 'Lead the lightning and calm Nimbus' },
  difficulty: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },

  menu: {
    label: 'Main menu', start: 'Launch', settings: 'Settings', controls: 'Controls', back: 'Done',
    paused: 'Paused', resume: 'Resume', restart: 'Restart mission', title: 'Quit to title',
    best: 'Best run', rank: 'Rank {rank}',
  },
  prompt: {
    keyboard: '<kbd>↑</kbd><kbd>↓</kbd> Choose <kbd>Enter</kbd> Select',
    mouse: 'Click to select',
    gamepad: '<kbd>Stick</kbd> Choose <kbd>A</kbd> Select <kbd>B</kbd> Back',
    touch: 'Tap to select',
  },

  settings: {
    sound: 'Sound', music: 'Music', sfx: 'Effects', off: 'Off', percent: '{value} percent',
    mission: 'Mission', difficulty: 'Difficulty', difficultyNote: 'Applies from the next launch.',
    handling: 'Handling', language: 'Language',
    touchSide: 'Touch stick', left: 'Left hand', right: 'Right hand',
    invertY: 'Invert climb and dive', invertYNote: 'Up dives, down climbs',
    reducedMotion: 'Reduced motion', reducedMotionNote: 'Less shake, flashes and movement',
    mouse: 'Mouse steering', mouseNote: 'Click in flight to take over',
    rumble: 'Vibration', rumbleNote: 'Gamepad and phone',
  },

  controls: {
    device: 'Device', keyboard: 'Keyboard', mouse: 'Mouse', gamepad: 'Gamepad', touch: 'Touch',
    steer: 'Steer', fire: 'Fire', lock: 'Lock on', boost: 'Boost', brake: 'Brake', roll: 'Barrel roll', bomb: 'Smart bomb',
    pause: 'Pause', takeOver: 'Take over',
    arrows: 'Arrows', holdSpace: 'Hold Space, release', doubleTapKeys: 'Double-tap ← →',
    clickInFlight: 'Click in flight', point: 'Point', leftButton: 'Left button', rightButton: 'Right button', holdLeft: 'Hold left, release',
    leftStick: 'Left stick', dpad: 'D-pad', holdA: 'Hold A, release', menuButton: 'Menu',
    dragStick: 'Drag on the stick half', fireButton: 'Fire button', holdFire: 'Hold Fire, release', boostButton: 'Boost button',
    brakeButton: 'Brake button', rollButton: 'Roll button', flick: 'Flick', doubleTap: 'Double-tap', bombButton: 'Bomb button', topRight: 'Top right',
  },

  results: {
    clear: 'Mission complete', over: 'Mission failed', score: 'Score', rank: 'Rank',
    hits: 'Targets hit', accuracy: 'Accuracy', chain: 'Best chain', formations: 'Formations', damage: 'Damage taken', lives: 'Lancers left',
    record: 'New record', best: 'Best {score}', again: 'Fly again', retry: 'Retry', next: 'Continue', chart: 'Chart',
  },

  /** What the next rank would have taken. */
  next: {
    top: 'Top rank', close: 'Almost at the next rank', lost: 'Complete the mission for a better rank',
    one: '{a} for rank {rank}', two: '{a} and {b} for rank {rank}', goal: 'Next goal: {a}',
    hits: 'Hits +{value}', accuracy: '{value}% accuracy', chain: '×{value} chain',
    formations: 'Formations +{value}', damage: '{value} damage or less', lives: '{value} lancers left',
  },

  hud: {
    score: 'Score', hits: 'Hits', chain: 'Chain ×{count}', phase: 'Phase {phase}', bossHealth: 'Boss health', pause: 'Pause',
    lives: '{count} lancers left', shield: 'Shield', low: 'Low', boost: 'Boost', recharging: 'Recharging', boosting: 'Boosting', braking: 'Braking',
    noBombs: 'No bombs', twin: 'Twin', lock: 'Lock',
    obstacle: 'Obstacle', behind: 'Behind you', shieldLow: 'Shield low',
    sign: { drawn: 'Luring', angry: 'Let go!', asleep: 'Fly dark', follows: 'Lead it', locked: 'Now, away' },
  },
  pop: { part: 'Weak point down', freed: 'Light freed', formation: 'Formation down', gates: 'All rings threaded', bonus: 'Bonus', ring: 'Ring {index}/{count}' },
  toast: {
    ring: 'Shield restored', ringValue: '+30', bomb: 'Smart bomb', bombValue: '+1', laser: 'Twin lasers', laserValue: 'Online',
  },
  banner: {
    mission: 'Mission {number}',
    lost: 'Lancer lost', rebuilt: 'Shield rebuilt', livesOne: '1 lancer left', livesMany: '{count} lancers left',
    warning: 'Warning', rising: { coast: 'Colossal machine rising from the sea', reef: 'Something vast is coming up from the reef', valley: 'Eyes are opening in the mist', canopy: 'The cloud above you is alive' },
  },
  rollHint: { keyboard: 'Roll Q / E', mouse: 'Roll Q / E', gamepad: 'Roll LB / RB', touch: 'Flick to roll' },
  hint: {
    steer: 'Steer', fire: 'Fire, hold to lock', boost: 'Boost', brake: 'Brake', roll: 'Roll', bomb: 'Bomb',
    move: 'Move', left: 'Left', right: 'Right', stick: 'Stick',
    touchSteer: 'Drag to steer.', touchFire: 'Hold fire to lock on.', touchRoll: 'Flick sideways to roll.',
    lureHold: 'Hold {key}: your light draws moths', lureRelease: 'Let go: one shot for the swarm', lureTouch: 'Fire',
    boltLead: 'Lightning follows you: fly in front of a target', boltAway: 'When it locks: get out of the lane',
  },
  touch: {
    fire: 'Fire', boost: 'Boost', brake: 'Brake', bomb: 'Bomb', roll: 'Roll',
    fireLabel: 'Fire, hold to charge', boostLabel: 'Boost', brakeLabel: 'Brake', bombLabel: 'Smart bomb', rollLabel: 'Barrel roll',
  },

  boss: {
    warden: 'WARDEN', wardenTitle: 'Drowned coast fortress',
    undertow: 'UNDERTOW', undertowTitle: 'Serpent of the reef',
    wrecker: 'WRECKER', wreckerTitle: 'Hermit of the ship graves',
    stag: 'OLD STAG', stagTitle: 'Horned giant of the furrows',
    velvet: 'VELVET QUEEN', velvetTitle: 'Mother of the brood',
    mantle: 'MANTLE', mantleTitle: 'The lid over the storm',
    nimbus: 'NIMBUS', nimbusTitle: 'The frightened thunderhead',
    harrow: 'HARROW', harrowTitle: 'Heavy interceptor',
  },
  speaker: {
    mara: 'MARA', maraRole: 'Flight control', maraWing: 'Lancer Four', tobi: 'TOBI', tobiRole: 'Lancer Two',
    quill: 'QUILL', quillRole: 'Lancer Three', warden: 'WARDEN', wardenRole: 'Unknown machine',
  },
  /** Radio lines the rules send in English, by line. English shows them as they are. */
  radio: {},

  unsupported: {
    title: "This browser can't draw the game",
    reason: "SKYLANCE needs WebGL 2, the browser's 3D graphics, and it could not be started here. To fix it:",
    acceleration: 'Turn on hardware or graphics acceleration in the browser settings, then restart the browser.',
    browser: 'Update the browser, or open this page in a current Chrome, Edge, Firefox or Safari.',
    tabs: 'Close other tabs that use 3D graphics, then try again.',
    retry: 'Try again',
  },
};
