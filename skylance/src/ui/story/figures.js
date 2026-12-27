/**
 * The crew as large standing figures, drawn in code: bodies in lit and shaded
 * planes, and faces that are put together from eyes, brows and a mouth for each
 * mood. `--rim` (the light behind them) comes from the scene.
 *
 * Every head is drawn around x = 280 with the eyes near y = 222, seen slightly
 * from the side: the light falls from the left, the right side is in shade.
 */

/** How a mood moves the parts of a face. Brows: rise of the inner and the outer end. */
const MOODS = {
  calm: { brow: [0, 0], open: 1, look: [0, 0], mouth: 'flat' },
  smile: { brow: [3, 4], open: 0.82, look: [0, 0], mouth: 'smile', cheeks: true },
  laugh: { brow: [6, 9], open: 0.3, look: [0, 0], mouth: 'laugh', cheeks: true, tilt: -4 },
  stern: { brow: [-8, 3], open: 0.8, look: [0, 0], mouth: 'tight' },
  worried: { brow: [9, -5], open: 1.02, look: [0, 1], mouth: 'down', tilt: 2 },
  shocked: { brow: [12, 9], open: 1.32, look: [0, 0], mouth: 'gasp', small: true },
  away: { brow: [5, -4], open: 0.62, look: [6, 3], mouth: 'down', tilt: 5 },
};
export const MOOD_NAMES = Object.keys(MOODS);

const n = (value) => Math.round(value * 10) / 10;

/** One eye. `side` is -1 for the left one in the picture, 1 for the right one. */
function eye(id, side, { x, y, w, h, iris, lash, skin, white = '#fbf6ee' }, { open, look, small }) {
  // Laughing eyes are closed: two arcs.
  if (open < 0.4) return `<path d="M${n(x - w)} ${n(y + 4)}Q${x} ${n(y - h * 0.95)} ${n(x + w)} ${n(y + 4)}" fill="none" stroke="${lash}" stroke-width="4.200" stroke-linecap="round"/>`;
  const inner = x - side * w;
  const outer = x + side * w;
  const top = h * open;
  const shape = `M${n(inner)} ${n(y + 2)}C${n(x - side * w * 0.5)} ${n(y - top * 1.15)} ${n(x + side * w * 0.55)} ${n(y - top * 1.2)} ${n(outer)} ${n(y - 1.5)}C${n(x + side * w * 0.55)} ${n(y + h * 0.62)} ${n(x - side * w * 0.4)} ${n(y + h * 0.66)} ${n(inner)} ${n(y + 2)}Z`;
  const lid = `M${n(inner)} ${n(y + 2)}C${n(x - side * w * 0.5)} ${n(y - top * 1.15)} ${n(x + side * w * 0.55)} ${n(y - top * 1.2)} ${n(outer)} ${n(y - 1.5)}`;
  const r = h * (small ? 0.62 : 0.8);
  const cx = n(x + look[0]);
  const cy = n(y - 1 + look[1]);
  return `<g class="eye"><clipPath id="${id}${side}"><path d="${shape}"/></clipPath>
    <path d="${shape}" fill="${white}"/>
    <g clip-path="url(#${id}${side})"><circle cx="${cx}" cy="${cy}" r="${n(r)}" fill="${iris[0]}"/><circle cx="${cx}" cy="${n(cy + r * 0.35)}" r="${n(r * 0.62)}" fill="${iris[1]}"/>
      <circle cx="${cx}" cy="${cy}" r="${n(r * 0.44)}" fill="#0b1018"/><path d="${lid}" fill="none" stroke="#1a1420" stroke-opacity=".3" stroke-width="7"/>
      <circle cx="${n(cx - r * 0.36)}" cy="${n(cy - r * 0.38)}" r="${n(r * 0.26)}" fill="#fff"/></g>
    <path d="${lid}l${n(side * 3.5)} -2.500" fill="none" stroke="${lash}" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M${n(inner + side * 5)} ${n(y - top * 1.05 - 4)}Q${n(x + side * 2)} ${n(y - top * 1.3 - 6)} ${n(outer - side * 1)} ${n(y - top * 0.4 - 6)}" fill="none" stroke="${skin}" stroke-width="1.800" stroke-linecap="round"/></g>`;
}

function brow(side, { x, y, w, thick, colour }, [inner, outer]) {
  const from = x - side * w;
  const to = x + side * w * 1.05;
  return `<path d="M${n(from)} ${n(y + 3 - inner)}Q${n(x + side * w * 0.2)} ${n(y - 5 - (inner + outer) / 2)} ${n(to)} ${n(y + 3 - outer)}Q${n(x + side * w * 0.2)} ${n(y - 5 + thick - (inner + outer) / 2)} ${n(from - side)} ${n(y + 3 + thick - inner)}Z" fill="${colour}"/>`;
}

/** Mouths around (0, 0): at rest, and open while speaking. */
const MOUTHS = {
  flat: ['<path class="line" d="M-15 0Q0 2.500 15 -1"/><path class="under" d="M-6 7.500Q0 9 7 7"/>', '<path class="hole" d="M-12 -2Q0 -5 12 -3Q8 10 0 10T-12 -2Z"/><path class="teeth" d="M-9 -2.500Q0 -4 9 -3L7 1H-7Z"/>'],
  smile: ['<path class="line" d="M-18 -4Q-2 8 18 -5M-20 -6L-17 -3M20 -7L17 -4"/><path class="under" d="M-6 9Q0 11 7 8.500"/>', '<path class="hole" d="M-17 -5Q0 0 17 -6Q11 12 0 12T-17 -5Z"/><path class="teeth" d="M-14 -4Q0 1 14 -5L11 1Q0 4 -11 2Z"/>'],
  laugh: ['<path class="hole" d="M-21 -8Q0 -3 21 -9Q14 15 0 16T-21 -8Z"/><path class="teeth" d="M-18 -7Q0 -2 18 -8L15 -1Q0 3 -15 0Z"/><path class="tongue" d="M-8 11Q0 5 9 10Q4 15 0 15T-8 11Z"/>', '<path class="hole" d="M-20 -8Q0 -4 20 -9Q15 19 0 20T-20 -8Z"/><path class="teeth" d="M-17 -7Q0 -3 17 -8L14 -1Q0 2 -14 0Z"/><path class="tongue" d="M-9 14Q0 7 10 13Q4 19 0 19T-9 14Z"/>'],
  tight: ['<path class="line" d="M-14 1L0 -1L14 1M-16 3L-13 0M16 3L13 0"/><path class="under" d="M-7 7Q0 5.500 7 7"/>', '<path class="hole" d="M-13 -2Q0 -5 13 -3L10 6Q0 9 -10 7Z"/><path class="teeth" d="M-10 -2Q0 -4 10 -3L9 1.500H-9Z"/>'],
  down: ['<path class="line" d="M-13 3Q0 -4 13 2"/><path class="under" d="M-6 8Q0 6 7 8"/>', '<path class="hole" d="M-10 1Q0 -7 10 0Q7 8 0 8T-10 1Z"/><path class="teeth" d="M-7 -2Q0 -5 7 -3L6 0H-6Z"/>'],
  gasp: ['<path class="hole" d="M-9 -4Q0 -9 9 -5Q12 9 0 11Q-12 9 -9 -4Z"/><path class="teeth" d="M-6 -4.500Q0 -7 6 -5L5 -2H-5Z"/>', '<path class="hole" d="M-11 -5Q0 -11 11 -6Q15 13 0 15Q-15 13 -11 -5Z"/><path class="teeth" d="M-8 -5.500Q0 -8.500 8 -6.500L6 -2.500H-6Z"/>'],
};

const FIGURES = {
  mara: {
    face: {
      eyes: { y: 223, w: 17, h: 12.5, iris: ['#1a6f8c', '#5fc4d8'], lash: '#141728', skin: '#a8694b' }, at: [247, 307],
      brow: { y: 200, w: 17, thick: 4.5, colour: '#1b1e33' }, mouth: [276, 285], lip: '#b4574f',
    },
    defs: `
      <linearGradient id="m-skin" x1="0" x2="1"><stop offset="0" stop-color="#f6c8a4"/><stop offset=".55" stop-color="#eab08a"/><stop offset="1" stop-color="#c17e60"/></linearGradient>
      <linearGradient id="m-hair" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#4a5488"/><stop offset=".4" stop-color="#262b4a"/><stop offset="1" stop-color="#12142a"/></linearGradient>
      <linearGradient id="m-coat" x1="0" x2="1"><stop offset="0" stop-color="#fbfdff"/><stop offset=".55" stop-color="#d9e6ee"/><stop offset="1" stop-color="#8fa9bd"/></linearGradient>
      <linearGradient id="m-dark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1d4a66"/><stop offset="1" stop-color="#0c2439"/></linearGradient>`,
    back: `<path d="M206 170C196 110 238 74 286 76C338 78 366 116 360 176L370 300C352 322 332 330 318 330H238C222 328 204 318 194 300Z" fill="#12142a"/>`,
    body: `
      <path d="M96 760L104 520C108 462 128 432 170 418L236 394H326L392 418C434 432 452 462 458 520L468 760Z" fill="url(#m-coat)"/>
      <path d="M458 520L468 760H392L386 560L400 470L392 418C434 432 452 462 458 520Z" fill="#7d97ad"/>
      <path d="M96 760L104 520C108 470 122 444 150 428L166 520L158 760Z" fill="#fff" opacity=".55"/>
      <path d="M128 470L176 426L212 416L196 446L142 484Z" fill="url(#m-dark)"/><path d="M432 470L388 424L352 414L366 444L418 482Z" fill="#0c2439"/>
      <path d="M140 470L186 436M148 476L190 446" stroke="#5fe3ff" stroke-width="3"/><path d="M420 468L378 436M412 474L374 446" stroke="#3aa9cc" stroke-width="3"/>
      <path d="M238 398L282 470L328 398L346 430L300 540H266L220 430Z" fill="url(#m-dark)"/>
      <path d="M266 540H300L306 760H262Z" fill="#c4d5e0"/><path d="M283 540V760" stroke="#7d97ad" stroke-width="3"/>
      <path d="M283 562h8M283 616h8M283 670h8M283 724h8" stroke="#0f6d92" stroke-width="7"/>
      <path d="M170 600H236V612H170ZM338 600H398V612H338Z" fill="#7d97ad"/><path d="M176 560H214V592H176Z" fill="url(#m-dark)"/><path d="M182 568H208M182 576H202M182 584H206" stroke="#5fe3ff" stroke-width="2.600"/>
      <path d="M338 556L356 546L374 556V578L356 592L338 578Z" fill="#f0b45a"/><path d="M346 560L356 554L366 560V575L356 583L346 575Z" fill="#0c2439"/><path d="M356 558L361 573L356 570L351 573Z" fill="#fff"/>
      <path d="M222 372L240 398L283 454L262 474L214 414Z" fill="#fff"/><path d="M342 372L326 398L283 454L306 474L352 414Z" fill="#a9c0d0"/>
      <path d="M222 372L214 414L262 474M342 372L352 414L306 474" fill="none" stroke="#2aa7cf" stroke-width="3.500"/>`,
    neck: `<path d="M248 300V384L283 440L320 384V300Z" fill="#cf916e"/><path d="M248 322Q284 366 320 318V352Q290 384 248 346Z" fill="#96573f"/>`,
    head: `
      <path d="M218 178C218 130 244 108 284 108C326 108 350 134 350 182C350 226 344 260 330 288C318 310 300 324 284 325C268 325 250 312 238 290C224 264 218 226 218 178Z" fill="url(#m-skin)"/>
      <path d="M350 182C350 226 344 260 330 288C318 310 300 324 284 325C300 306 314 288 320 262C328 232 326 200 322 172Z" fill="#a8644a" opacity=".5"/>
      <path d="M276 206C272 228 266 244 264 252Q270 260 284 257" fill="none" stroke="#b0714f" stroke-width="2.600" stroke-linecap="round"/><path d="M284 210L292 252Q288 260 278 258Z" fill="#b8775a" opacity=".45"/><path d="M270 212L268 240" stroke="#ffe6d0" stroke-width="4" stroke-linecap="round" opacity=".7"/>`,
    hair: `
      <path d="M210 300C196 260 196 190 208 156C220 108 252 84 292 86C340 88 368 122 366 178C366 224 372 262 366 304C358 318 346 322 336 322C344 290 346 250 340 214C336 186 326 164 312 150C290 170 256 180 234 184C230 214 232 250 240 286C240 304 244 316 248 326C232 324 218 316 210 300Z" fill="url(#m-hair)"/>
      <path d="M312 150C290 170 256 180 234 184C226 172 232 146 250 126C268 108 296 104 316 116C338 130 346 160 346 200C340 180 328 162 312 150Z" fill="#2f3560"/>
      <path d="M226 170C232 136 256 112 290 108C262 120 244 142 240 178Z" fill="#6a78b8" opacity=".6"/><path d="M206 200C202 236 206 270 216 298" fill="none" stroke="#6a78b8" stroke-width="4" stroke-linecap="round" opacity=".6"/>
      <path d="M300 118C322 128 336 150 342 182M284 112C300 114 312 122 322 132" fill="none" stroke="#12142a" stroke-width="2.500" opacity=".6"/>
      <path d="M212 210C206 130 236 74 288 74C342 74 372 128 366 210" fill="none" stroke="#eef7fc" stroke-width="9"/><path d="M212 210C206 130 236 74 288 74C342 74 372 128 366 210" fill="none" stroke="#9fb7c6" stroke-width="3" transform="translate(0 4)"/>
      <path d="M200 200Q196 226 202 252L222 256Q228 228 222 198Z" fill="#eef7fc"/><path d="M206 210Q203 228 207 244L216 246Q220 228 216 208Z" fill="#5fe3ff"/>
      <path d="M356 200Q352 228 358 254L374 250Q380 226 374 198Z" fill="#a9c0d0"/>
      <path d="M208 250C214 284 228 302 250 304" fill="none" stroke="#eef7fc" stroke-width="5" stroke-linecap="round"/><path d="M246 297L262 299Q266 305 262 311L246 310Q242 304 246 297Z" fill="#23304a"/><circle cx="256" cy="304" r="3" fill="#5fe3ff"/>`,
    rim: ['M352 122C366 144 370 170 366 192M371 266C371 280 369 292 366 304', 'M392 418C434 432 452 462 458 520L468 760'],
  },

  tobi: {
    face: {
      eyes: { y: 224, w: 17, h: 13, iris: ['#2f6b36', '#a3cf62'], lash: '#3a1c12', skin: '#7c4327' }, at: [246, 308],
      brow: { y: 200, w: 18, thick: 7, colour: '#a5431c' }, mouth: [277, 286], lip: '#8a3b2c',
    },
    defs: `
      <linearGradient id="t-skin" x1="0" x2="1"><stop offset="0" stop-color="#d9976a"/><stop offset=".55" stop-color="#bf7a50"/><stop offset="1" stop-color="#8a4d31"/></linearGradient>
      <linearGradient id="t-hair" x1="0" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#ffb066"/><stop offset=".45" stop-color="#e2702f"/><stop offset="1" stop-color="#94341a"/></linearGradient>
      <linearGradient id="t-coat" x1="0" x2="1"><stop offset="0" stop-color="#4f7fd0"/><stop offset=".5" stop-color="#2f559f"/><stop offset="1" stop-color="#182f63"/></linearGradient>
      <linearGradient id="t-scarf" x1="0" x2="1"><stop offset="0" stop-color="#ffdc73"/><stop offset="1" stop-color="#c78420"/></linearGradient>
      <linearGradient id="t-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9fbff"/><stop offset=".4" stop-color="#53c6ea"/><stop offset="1" stop-color="#14567e"/></linearGradient>`,
    back: `<path d="M206 214C196 160 216 110 280 104C340 104 366 150 358 214L346 270H218Z" fill="#7a2a15"/>`,
    body: `
      <path d="M82 760L92 520C96 466 118 434 164 418L232 396H330L396 418C442 434 464 466 468 520L478 760Z" fill="url(#t-coat)"/>
      <path d="M468 520L478 760H404L396 570L410 476L396 418C442 434 464 466 468 520Z" fill="#142a59"/>
      <path d="M82 760L92 520C96 474 112 446 140 430L156 520L146 760Z" fill="#7fa8ea" opacity=".5"/>
      <path d="M224 404L252 760H318L340 404L282 470Z" fill="#e9e2d2"/><path d="M318 760L340 404L300 452L292 760Z" fill="#bcae98"/>
      <path d="M224 398L190 440L214 520L200 548L238 760H256L240 470Z" fill="#6b96dd"/><path d="M340 398L372 440L350 520L364 548L332 760H314L326 470Z" fill="#20407f"/>
      <path d="M150 432L206 760H176L122 446ZM412 432L360 760H388L440 446Z" fill="#3b2a24"/><path d="M150 432L206 760" stroke="#7a5a45" stroke-width="3"/>
      <path d="M156 560L194 554L200 590L162 596ZM362 554L400 560L394 596L358 590Z" fill="#c9d3da"/><path d="M164 568L188 564L191 582L167 586ZM370 564L392 568L388 586L367 582Z" fill="#3b2a24"/>
      <path d="M104 500L150 486L154 530L106 540Z" fill="#f0f5f8"/><path d="M112 508L128 498L144 502L141 522L126 532L113 528Z" fill="#e2572f"/><path d="M127 503L134 524L127 519L119 526Z" fill="#fff"/>
      <path d="M212 366C200 392 206 420 236 436C270 452 316 446 342 424C358 408 358 384 348 366L320 398H246Z" fill="url(#t-scarf)"/>
      <path d="M216 384C240 412 300 420 348 388M222 410C250 432 306 434 346 408" fill="none" stroke="#a86a18" stroke-width="3" opacity=".75"/>
      <path d="M322 428L354 416L386 520L366 528L372 548L344 540Z" fill="#dc9a2d"/><path d="M322 428L338 422L366 528L372 548L344 540Z" fill="#ffd361"/>`,
    neck: `<path d="M244 296V380Q282 414 322 380V296Z" fill="#a4643f"/><path d="M244 324Q284 366 322 318V356Q288 388 244 352Z" fill="#6f3a24"/>`,
    head: `
      <path d="M204 206Q194 206 198 226Q202 250 216 252ZM356 206Q368 206 364 226Q360 250 344 252Z" fill="#a4643f"/>
      <path d="M214 180C214 132 242 112 282 112C324 112 350 134 350 184C350 230 346 262 332 290C320 312 302 326 284 327C266 327 248 314 236 292C222 266 214 228 214 180Z" fill="url(#t-skin)"/>
      <path d="M350 184C350 230 346 262 332 290C320 312 302 326 284 327C302 308 316 288 322 262C330 232 328 200 324 176Z" fill="#6f3a24" opacity=".5"/>
      <path d="M274 208C270 230 262 244 260 252Q268 262 286 258" fill="none" stroke="#85492c" stroke-width="2.800" stroke-linecap="round"/><path d="M284 212L294 252Q288 262 276 259Z" fill="#7c4327" opacity=".45"/><path d="M268 214L265 240" stroke="#ffd0a4" stroke-width="4.500" stroke-linecap="round" opacity=".6"/>
      <g fill="#8a4a2c" opacity=".75"><circle cx="238" cy="250" r="1.800"/><circle cx="246" cy="255" r="1.600"/><circle cx="231" cy="256" r="1.500"/><circle cx="308" cy="251" r="1.700"/><circle cx="316" cy="256" r="1.600"/><circle cx="302" cy="257" r="1.500"/></g>`,
    hair: `
      <path d="M208 206C196 182 192 160 200 140L184 132L206 118L200 92L230 100L236 66L266 86L292 54L306 86L340 68L342 100L374 98L360 126L378 142L362 154C366 176 362 194 354 210C350 190 344 176 336 168L232 164C220 174 212 188 208 206Z" fill="url(#t-hair)"/>
      <path d="M306 86L340 68L342 100L374 98L360 126L378 142L362 154C366 176 362 194 354 210C350 190 344 176 336 168L300 160Z" fill="#a83e1c" opacity=".75"/>
      <path d="M206 118L230 120L236 100M236 66L252 104L266 86M292 54L290 96L306 86" fill="none" stroke="#ffd08c" stroke-width="3" stroke-linejoin="round" opacity=".8"/>
      <path d="M202 168C236 146 330 146 364 168L364 188C330 168 236 168 202 188Z" fill="#3b2a24"/>
      <path d="M216 150Q246 138 276 150L282 168Q278 192 252 194Q222 194 214 174ZM290 150Q320 138 348 150L352 174Q344 194 314 194Q290 192 284 168Z" fill="#e9dcc4"/>
      <path d="M223 155Q248 146 271 155L274 168Q270 186 250 187Q228 186 222 172ZM296 155Q320 146 342 155L344 172Q338 186 316 187Q296 186 292 168Z" fill="url(#t-glass)"/>
      <path d="M228 160L250 153L234 180ZM300 160L322 153L306 180Z" fill="#fff" opacity=".75"/>
      <path d="M214 196L206 212L222 204ZM344 196L352 214L336 204Z" fill="#e2702f"/>`,
    rim: ['M340 68L342 100L374 98L360 126L378 142L362 154C366 164 366 172 365 180', 'M396 418C442 434 464 466 468 520L478 760'],
  },

  quill: {
    face: {
      eyes: { y: 224, w: 16, h: 10.5, iris: ['#4d6a66', '#b5cbbf'], lash: '#4a3d36', skin: '#94604a', white: '#efe8dc' }, at: [246, 306],
      brow: { y: 203, w: 20, thick: 9, colour: '#cfd8da' }, mouth: [278, 290], lip: '#8a4a3f',
    },
    defs: `
      <linearGradient id="q-skin" x1="0" x2="1"><stop offset="0" stop-color="#edbf9c"/><stop offset=".55" stop-color="#d39c78"/><stop offset="1" stop-color="#9c674c"/></linearGradient>
      <linearGradient id="q-hair" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c3ced3"/><stop offset="1" stop-color="#6f8189"/></linearGradient>
      <linearGradient id="q-coat" x1="0" x2="1"><stop offset="0" stop-color="#8d6a50"/><stop offset=".5" stop-color="#5f4335"/><stop offset="1" stop-color="#32221d"/></linearGradient>
      <linearGradient id="q-fur" x1="0" x2="1"><stop offset="0" stop-color="#f7eeda"/><stop offset="1" stop-color="#a3927a"/></linearGradient>`,
    back: `<path d="M210 210C200 150 230 96 286 94C344 94 366 146 358 214L350 286H222Z" fill="#6f8189"/>`,
    body: `
      <path d="M58 760L70 530C74 466 100 430 152 412L230 392H334L410 412C462 430 488 466 492 530L504 760Z" fill="url(#q-coat)"/>
      <path d="M492 530L504 760H424L414 580L426 480L410 412C462 430 488 466 492 530Z" fill="#2a1c18"/>
      <path d="M58 760L70 530C74 478 92 446 124 428L140 530L128 760Z" fill="#b48f70" opacity=".45"/>
      <path d="M232 398L262 760H312L334 398L284 480Z" fill="#33443f"/><path d="M312 760L334 398L300 456L294 760Z" fill="#1e2b28"/>
      <path d="M238 470H330M242 520H326M246 570H322M250 620H320M252 670H318" stroke="#48605a" stroke-width="4" opacity=".7"/>
      <path d="M262 400L284 520L310 400" fill="none" stroke="#c9a86a" stroke-width="3"/><g transform="translate(284 520)"><circle r="12" cy="10" fill="none" stroke="#f0c46a" stroke-width="5"/><path d="M-3 21H3V56H-3ZM3 40H14V46H3ZM3 50H11V56H3Z" fill="#f0c46a"/><path d="M-3 21H0V56H-3Z" fill="#fff0c0"/></g>
      <path d="M196 380L166 402L176 432L160 456L184 486L176 516L206 548L210 590L244 616L256 560L240 500L246 452L228 420L236 392L216 366Z" fill="url(#q-fur)"/>
      <path d="M352 366L334 392L342 420L326 452L332 500L318 560L330 616L362 590L366 548L394 516L388 486L412 456L396 432L406 402L374 380Z" fill="#b9a88d"/>
      <path d="M198 392L190 430L206 462L200 504L222 540M372 392L380 430L366 462L370 504L348 540" fill="none" stroke="#8a785f" stroke-width="3" opacity=".7"/>
      <path d="M94 600L148 588L152 602L96 614ZM420 588L478 600L476 614L418 602Z" fill="#2a1c18" opacity=".8"/><path d="M110 640H160V704H110Z" fill="#2a1c18" opacity=".35"/>`,
    neck: `<path d="M244 300V392Q284 424 324 392V300Z" fill="#b57f60"/><path d="M244 330Q284 372 324 324V372Q288 402 244 372Z" fill="#754a36"/>`,
    head: `
      <path d="M204 208Q194 208 197 230Q200 254 216 256ZM356 208Q368 208 365 230Q362 254 344 256Z" fill="#b57f60"/>
      <path d="M212 178C212 130 242 110 282 110C326 110 352 132 352 182C352 232 350 268 336 296C322 320 304 334 284 335C264 335 246 320 232 296C218 268 212 228 212 178Z" fill="url(#q-skin)"/>
      <path d="M352 182C352 232 350 268 336 296C322 320 304 334 284 335C304 312 318 290 324 262C332 232 330 196 326 170Z" fill="#754a36" opacity=".45"/>
      <path d="M244 176Q282 168 322 176M250 164Q284 157 316 164" fill="none" stroke="#a8735a" stroke-width="2" opacity=".7"/>
      <path d="M272 206C268 232 258 244 257 254Q268 266 290 260" fill="none" stroke="#94604a" stroke-width="3" stroke-linecap="round"/><path d="M284 210L298 253Q290 266 274 262Z" fill="#8a5842" opacity=".5"/><path d="M266 212L262 242" stroke="#ffe0c2" stroke-width="5" stroke-linecap="round" opacity=".6"/>
      <path d="M226 238Q236 246 252 242M300 243Q314 246 326 238" fill="none" stroke="#94604a" stroke-width="2.200" opacity=".8"/><path d="M222 216L214 210M222 224L213 223M334 216L343 210M334 224L344 223" stroke="#94604a" stroke-width="1.800" opacity=".7"/>
      <path d="M210 236C214 262 220 274 230 280C240 268 258 264 278 268C298 264 318 268 328 280C340 272 348 258 352 236C356 280 348 318 328 344C314 362 298 372 282 374C264 372 246 360 234 342C216 316 208 278 210 236Z" fill="url(#q-hair)"/>
      <path d="M352 236C356 280 348 318 328 344C314 362 298 372 282 374C300 352 312 320 328 280C340 272 348 258 352 236Z" fill="#6f8189" opacity=".75"/>
      <path d="M236 300Q246 334 268 358M254 312Q262 338 280 362M318 300Q312 334 298 354M222 276Q224 304 238 328" fill="none" stroke="#7f9199" stroke-width="2.500" stroke-linecap="round" opacity=".7"/>
      <path d="M250 284Q252 304 278 306Q306 304 310 282L302 272H258Z" fill="#a8745a"/>
      <path d="M236 288Q240 268 262 264Q272 262 279 268Q288 262 298 264Q320 268 324 286Q306 274 279 279Q252 276 236 288Z" fill="#e8eef0"/><path d="M279 268Q288 262 298 264Q320 268 324 286Q306 274 279 279Z" fill="#a9b8bf"/>
      <path d="M322 178L310 204M307 236L302 252" stroke="#ffd9c2" stroke-width="4" stroke-linecap="round"/><path d="M325 180L313 206M310 238L305 254" stroke="#94604a" stroke-width="1.800" stroke-linecap="round"/>`,
    hair: `
      <path d="M206 216C196 176 198 140 216 116C230 92 262 78 298 82C340 86 366 116 366 160C366 184 362 204 356 222C352 200 348 184 340 170C330 148 314 138 292 136C262 136 238 146 228 166C220 180 214 196 206 216Z" fill="url(#q-hair)"/>
      <path d="M298 82C340 86 366 116 366 160C366 184 362 204 356 222C352 200 348 184 340 170C330 148 314 138 292 136C316 126 320 104 298 82Z" fill="#7f9199" opacity=".8"/>
      <path d="M212 180C216 146 240 118 282 112M222 156C236 122 262 102 300 100M318 92C340 104 352 126 354 158" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/><path d="M230 160C242 138 266 126 296 128M330 118C342 132 348 148 350 172" fill="none" stroke="#5f7078" stroke-width="2.500" stroke-linecap="round" opacity=".7"/>`,
    rim: ['M340 94C360 110 367 134 366 160C366 184 362 204 356 222M352 240C356 280 348 318 328 344C316 360 302 370 288 373', 'M410 412C462 430 488 466 492 530L504 760'],
  },
};

/** Heads are a little larger than life, so that the faces read on a phone. */
const HEAD = 'translate(283 352) scale(1.2) translate(-283 -340)';
const ARMS = 'M152 560C156 620 154 700 146 800M402 560C400 620 406 700 414 800';

/** Brows, eyes and mouth of a mood. */
function face(speaker, mood) {
  const { eyes, at, brow: brows, mouth, lip } = FIGURES[speaker].face;
  const parts = MOODS[mood] ?? MOODS.calm;
  const [rest, open] = MOUTHS[parts.mouth];
  return `
    ${parts.cheeks ? '<path class="cheeks" d="M224 250Q234 258 246 254M306 254Q318 258 328 249"/>' : ''}
    ${[-1, 1].map((side, i) => eye(speaker[0], side, { ...eyes, x: at[i], w: i ? eyes.w * 0.92 : eyes.w }, parts)).join('')}
    ${[-1, 1].map((side, i) => brow(side, { ...brows, x: at[i], w: i ? brows.w * 0.9 : brows.w }, parts.brow)).join('')}
    <g transform="translate(${mouth})" style="--lip:${lip}"><g class="mouth-rest">${rest}</g><g class="mouth-open">${open}</g></g>`;
}

/** @param {'mara' | 'tobi' | 'quill'} speaker */
export function figure(speaker, mood = 'calm') {
  const { defs, back, body, neck, head, hair, rim } = FIGURES[speaker];
  return `
    <svg viewBox="34 2 500 718" preserveAspectRatio="xMidYMin meet" aria-hidden="true" focusable="false">
      <defs>${defs}</defs>
      <g class="breath"><g class="figure-head"><g transform="${HEAD}">${back}</g></g>
      <g transform="translate(0 -34)">${neck}${body}<path class="arms" d="${ARMS}"/><path class="rim" d="${rim[1]}"/></g>
      <g class="figure-head"><g transform="${HEAD}">${head}<g class="face">${face(speaker, mood)}</g>${hair}<path class="rim" d="${rim[0]}"/></g></g></g>
    </svg>`;
}

/** Change the expression of a figure already on the page. */
export function setMood(element, speaker, mood) {
  element.dataset.mood = mood;
  element.style.setProperty('--tilt', `${MOODS[mood]?.tilt ?? 0}deg`);
  element.querySelector('.face').innerHTML = face(speaker, mood);
}
