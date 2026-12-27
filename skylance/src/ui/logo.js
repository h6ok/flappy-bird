/** The SKYLANCE logotype: letters drawn as strokes, pierced by a lance. */

const LETTERS = [
  { width: 74, d: 'M70 10H24L11 23V38L21 48H55L65 58V77L52 90H4' },
  { width: 76, d: 'M12 0V100M69 0L24 50L72 100' },
  { width: 74, d: 'M4 0L38 48L72 0M38 44V100' },
  { width: 66, d: 'M12 0V90H64' },
  { width: 80, d: 'M4 100L40 8L76 100' },
  { width: 78, d: 'M12 100V8L64 92V0' },
  { width: 72, d: 'M68 10H25L11 24V76L25 90H68' },
  { width: 70, d: 'M68 10H12V90H68M12 50H56' },
];
const GAP = 17;

export function logo() {
  let x = 0;
  const letters = LETTERS.map(({ width, d }) => {
    const path = `<path d="${d}" transform="translate(${x} 0)"/>`;
    x += width + GAP;
    return path;
  }).join('');
  const width = x - GAP;
  const wing = LETTERS.slice(0, 4).reduce((sum, letter) => sum + letter.width + GAP, 40);
  return `
    <svg class="logo" viewBox="-34 -22 ${width + 66} 146" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="logo-fill" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#fff"/><stop offset=".47" stop-color="#d9f6ff"/>
          <stop offset=".5" stop-color="#3fc4f2"/><stop offset="1" stop-color="#b4efff"/>
        </linearGradient>
        <linearGradient id="logo-lance" x1="0" x2="1"><stop offset="0" stop-color="#ff7a45" stop-opacity="0"/><stop offset=".6" stop-color="#ff7a45"/><stop offset="1" stop-color="#ffd9c4"/></linearGradient>
        <g id="logo-letters" fill="none" stroke-miterlimit="3">${letters}</g>
        <clipPath id="logo-clip"><rect x="-40" y="-30" width="${width + 80}" height="96"/><rect x="-40" y="73" width="${width + 80}" height="60"/></clipPath>
        <mask id="logo-mask"><use href="#logo-letters" stroke="#fff" stroke-width="19"/></mask>
      </defs>
      <g transform="skewX(-12) translate(12 0)">
        <use href="#logo-letters" stroke="#04182c" stroke-opacity=".82" stroke-width="34"/>
        <g clip-path="url(#logo-clip)">
          <use href="#logo-letters" stroke="url(#logo-fill)" stroke-width="19"/>
          <g mask="url(#logo-mask)"><rect class="logo-shine" x="-240" y="-10" width="70" height="120" fill="#fff" opacity=".85"/></g>
        </g>
        <g class="logo-lance"><path d="M-30 69.5H${width - 14}L${width + 22} 69.500L${width - 14} 73H-30Z" fill="url(#logo-lance)"/></g>
        <path class="logo-wing" d="M${wing} 46l15 40-15-9-15 9z" fill="#ff7a45" stroke="#04182c" stroke-width="3"/>
      </g>
    </svg>`;
}
