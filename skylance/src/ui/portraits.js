/**
 * The crew, drawn as flat angular vector portraits. Each has a resting mouth
 * and a speaking one; CSS swaps them while the message types out.
 */

export const SPEAKERS = {
  mara: { name: 'MARA', role: 'Flight control' },
  tobi: { name: 'TOBI', role: 'Lancer Two' },
  quill: { name: 'QUILL', role: 'Lancer Three' },
  warden: { name: 'WARDEN', role: 'Unknown machine' },
};
const ALIASES = { ops: 'mara', wing: 'tobi', boss: 'warden' };

/** Known speaker id for whatever the rules send. */
export const speakerId = (name) => (SPEAKERS[name] ? name : ALIASES[name] ?? 'mara');

const mouth = (rest, open) => `<g class="mouth-rest">${rest}</g><g class="mouth-open">${open}</g>`;

const FACES = {
  // Straight dark bob, headset with boom microphone, high collar.
  mara: `
    <rect width="96" height="96" fill="#0d4a63"/><path d="M0 62L96 20V96H0Z" fill="#0f5f7a"/>
    <path d="M20 88V40L30 18L50 10L68 17L78 40V88Z" fill="#1b1e33"/>
    <path d="M10 96L18 82L38 76H60L79 82L87 96Z" fill="#e8f3f8"/><path d="M34 76L48 90L63 76V66H34Z" fill="#c98a68"/>
    <path d="M10 96L18 82L38 76L48 91L43 96Z" fill="#cfe2ea"/><path d="M40 96L48 89L56 96Z" fill="#2aa7cf"/>
    <path d="M30 36L35 27H62L68 36V56L58 72L49 76L40 72L30 56Z" fill="#e5a983"/>
    <path d="M49 27H62L68 36V56L58 72L49 76Z" fill="#d6946e"/>
    <path d="M27 48V28L38 16H60L71 28V46L64 34L44 30L32 38Z" fill="#262a45"/><path d="M38 16H60L66 22L44 24L31 34Z" fill="#3a4066"/>
    <path d="M35 45L45 43.500V46L35 47.500ZM54 43.500L64 45V47.500L54 46Z" fill="#1b1e33"/>
    <path d="M37 51L44 50V54H37ZM55 50L62 51V54H55Z" fill="#fff"/><path d="M40 50H44V54H40ZM55 50H59V54H55Z" fill="#17506b"/>
    <path d="M49 52L52 60H47Z" fill="#c07d59"/>
    ${mouth('<path d="M43 65H56L54 67H45Z" fill="#9c4a3f"/>', '<path d="M43 63H56L53 70H46Z" fill="#6d2430"/><path d="M45 63H54V65H45Z" fill="#fff"/>')}
    <path d="M24 42H31V60H24ZM67 42H74V60H67Z" fill="#eaf6ff"/><path d="M26 46H29V56H26ZM69 46H72V56H69Z" fill="#5fe3ff"/>
    <path d="M27 42L29 24L40 13H58L69 24L71 42" fill="none" stroke="#eaf6ff" stroke-width="3"/>
    <path d="M27 59L33 70L42 72" fill="none" stroke="#eaf6ff" stroke-width="2.500"/><path d="M41 70H46V74H41Z" fill="#5fe3ff"/>`,

  // Wind-blown copper hair, goggles pushed up, crooked grin.
  tobi: `
    <rect width="96" height="96" fill="#7a4a12"/><path d="M0 30L96 66V96H0Z" fill="#94601b"/>
    <path d="M8 96L16 82L36 75H61L80 82L88 96Z" fill="#2c4a86"/><path d="M34 74L30 84L48 94L67 84L62 74Z" fill="#f0c14d"/>
    <path d="M37 64H60V78L48 86L37 78Z" fill="#8a5638"/>
    <path d="M29 34H68V56L60 70L49 76L37 70L29 56Z" fill="#b4764f"/><path d="M49 34H68V56L60 70L49 76Z" fill="#a0653f"/>
    <path d="M24 44H30V56H25ZM67 44H73L72 56H67Z" fill="#a0653f"/>
    <path d="M24 42L20 26L30 28L28 12L42 19L50 6L58 18L72 11L70 26L79 27L73 42L66 34H32Z" fill="#c9582a"/>
    <path d="M30 28L28 12L42 19L50 6L54 13L46 24Z" fill="#e8773c"/>
    <path d="M23 29H74V41H23Z" fill="#3b2a24"/><path d="M27 26H47L49 30L51 26H71L73 34L68 43H53L49 38L45 43H30L25 34Z" fill="#f4e6cf"/>
    <path d="M30 29H45L46 34L43 40H32L28 34ZM53 29H68L70 34L66 40H55L52 34Z" fill="#3fb6de"/><path d="M32 30H38L32 38L30 34ZM55 30H61L55 38L53 34Z" fill="#c8f4ff"/>
    <path d="M34 47L44 45.500V48L34 49.500ZM54 44.500L64 47V49.500L54 47Z" fill="#8d3b1c"/>
    <path d="M36 52H44V56H36ZM54 52H62V56H54Z" fill="#fff"/><path d="M39 52H43V56H39ZM55 52H59V56H55Z" fill="#2b4a26"/>
    <path d="M49 54L53 62H47Z" fill="#8a5133"/>
    ${mouth('<path d="M40 65L58 63L60 60L61 64L56 69H45Z" fill="#fff" stroke="#6d2b20" stroke-width="1.500"/>', '<path d="M40 63L60 61L56 72H46Z" fill="#6d2230"/><path d="M42 63.500L58 62L57 65H43Z" fill="#fff"/>')}
    <path d="M33 60H37M35 62H39M60 58H64" stroke="#8a5133" stroke-width="1.500"/>`,

  // Swept grey hair, trimmed beard, scar through the brow, heavy collar.
  quill: `
    <rect width="96" height="96" fill="#23463a"/><path d="M96 24L0 70V96H96Z" fill="#2c5a49"/>
    <path d="M6 96L13 80L35 73H62L83 80L90 96Z" fill="#4b3a30"/><path d="M26 74L34 66L48 82L63 66L71 74L58 96H39Z" fill="#d8cdb8"/><path d="M39 78L48 86L58 78L55 96H42Z" fill="#2a322f"/>
    <path d="M28 32H69V56L62 70L49 78L36 70L28 56Z" fill="#dca988"/><path d="M49 32H69V56L62 70L49 78Z" fill="#c8916f"/>
    <path d="M23 42H29V56H25ZM68 42H75L73 56H68Z" fill="#c8916f"/>
    <path d="M24 46V26L36 12L62 10L75 24V46L69 40L67 30L40 28L30 38L29 46Z" fill="#aeb9bd"/><path d="M36 12L62 10L68 17L42 20L28 32L24 30Z" fill="#dfe7ea"/>
    <path d="M28 54L35 60L41 58H57L63 60L69 54L65 72L56 82L49 85L42 82L33 72Z" fill="#aeb9bd"/><path d="M49 58H57L63 60L69 54L65 72L56 82L49 85Z" fill="#8f9ca1"/>
    <path d="M33 44L45 42V45.500L33 47ZM53 42L65 43V46L53 45.500Z" fill="#7d898e"/>
    <path d="M36 49H44V52H36ZM54 49H62V52H54Z" fill="#fff"/><path d="M39 49H42.500V52H39ZM56 49H59.500V52H56Z" fill="#33413c"/>
    <path d="M34 48L45 47.500V49H34ZM53 47.500L64 48V49H53Z" fill="#a8704f"/>
    <path d="M60 36L58 47M58 53L56 58" stroke="#f3cdb4" stroke-width="2"/>
    <path d="M49 48L53 58H46Z" fill="#b57c5b"/><path d="M39 63L49 59L59 63L57 65H41Z" fill="#dfe7ea"/>
    ${mouth('<path d="M43 66.500H56V68.500H43Z" fill="#7b4036"/>', '<path d="M43 66H56L53 72H46Z" fill="#5a2028"/>')}`,

  // A drowned lighthouse automaton: shuttered lamp for an eye, vented jaw.
  warden: `
    <rect width="96" height="96" fill="#2a0f16"/><path d="M0 0H96V20L48 40L0 20Z" fill="#401620"/>
    <path d="M14 96L20 74L34 66H62L76 74L82 96Z" fill="#1c2430"/><path d="M34 66H62L58 80H38Z" fill="#101720"/>
    <path d="M48 4L56 16H40Z" fill="#5b6b7a"/><path d="M26 18H70L78 34V54L66 74H30L18 54V34Z" fill="#46545f"/><path d="M48 18H70L78 34V54L66 74H48Z" fill="#35414b"/>
    <path d="M26 18H70L74 26H22Z" fill="#6d7f8d"/><path d="M22 34L30 30H66L74 34V48L64 53H32L22 48Z" fill="#0c1118"/>
    <circle cx="48" cy="41.500" r="9" fill="#ff5a3c"/><circle cx="48" cy="41.500" r="4.500" fill="#ffe3c9"/>
    <path d="M22 40H36V43H22ZM60 40H74V43H60Z" fill="#ff5a3c" opacity=".7"/>
    <path d="M18 54L30 60V74L24 66ZM78 54L66 60V74L72 66Z" fill="#26303a"/>
    <path d="M32 57H64L60 70H36Z" fill="#0c1118"/>
    ${mouth('<path d="M36 62H60V64H36Z" fill="#ff5a3c" opacity=".7"/>', '<path d="M37 61H41V67H37ZM43 58H47V69H43ZM49 60H53V68H49ZM55 62H59V66H55Z" fill="#ff8a5c"/>')}
    <path d="M24 80H34M62 80H72M22 88H36M60 88H74" stroke="#5b6b7a" stroke-width="2"/>`,
};

export function portrait(speaker) {
  return `<svg viewBox="0 0 96 96" aria-hidden="true" focusable="false">${FACES[speaker]}</svg>`;
}
