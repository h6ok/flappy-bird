/**
 * The breath of the serpent: a torrent of murky water that pours out of the
 * throat. Where it crosses the ship it rolls over in a front as thick as
 * `state.beams` says; its warm, torn foam marks what hurts. One draw call:
 * body, front and drops, drawn in that order.
 */
import * as THREE from 'three';

const ROWS = 40;
const ROUND = 28;
const LONG = 96;
const THICK = 10;
const DROPS = 170;
const FADE = 0.35;
/** The front is drawn this many times thicker than it is: room for tongues and mist. */
const ROOM = 2;

const BODY = 0;
const FRONT = 1;
const DROP = 2;

/** Tileable noise, two octaves: r and g apart from each other, b and a the slope of r. */
let noise = null;
export const noiseTexture = () => (noise ??= buildNoise());

function buildNoise() {
  const SIZE = 128;
  const CELLS = 8;
  const hash = (x, y, seed) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const layer = (x, y, cells, seed) => {
    const [px, py] = [(x / SIZE) * cells, (y / SIZE) * cells];
    const [i, j] = [Math.floor(px), Math.floor(py)];
    const [u, v] = [px - i, py - j].map((f) => f * f * (3 - 2 * f));
    const at = (a, b) => hash((i + a) % cells, (j + b) % cells, seed);
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  };
  const noise = (x, y, seed) => {
    const [a, b] = [(x + SIZE) % SIZE, (y + SIZE) % SIZE];
    return layer(a, b, CELLS, seed) * 0.66 + layer(a, b, CELLS * 2, seed + 5) * 0.34;
  };
  const data = new Uint8Array(SIZE * SIZE * 4);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    data.set([
      byte((noise(x, y, 1) - 0.5) * 1.35 + 0.5), byte((noise(x, y, 2) - 0.5) * 1.35 + 0.5),
      byte(0.5 + (noise(x + 1, y, 1) - noise(x - 1, y, 1)) * 2.4), byte(0.5 + (noise(x, y + 1, 1) - noise(x, y - 1, 1)) * 2.4),
    ], (y * SIZE + x) * 4);
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapNearestFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const shared = /* glsl */ `
  uniform sampler2D uNoise;
  uniform vec3 uMouth;
  uniform vec3 uCentre;
  uniform vec2 uHalf; // half the length and half the thickness of the cut
  uniform vec2 uLong; // direction of its length; the thickness is a quarter turn on
  uniform float uSweep; // towards which side of the thickness it moves
  uniform float uTime;
  uniform float uReach;
  uniform float uFade;
  varying float vKind;
  varying vec4 vSpot; // body: length, side, way from the mouth, openness. Front: length, thickness, 0, 0. Drop: disc, light, warmth`;

const vertexShader = /* glsl */ `
  ${shared}
  attribute vec2 seed;
  const float PI = 3.14159265;
  void main() {
    vec2 across = vec2(-uLong.y, uLong.x);
    float far = uCentre.z - uMouth.z;
    vec3 place;
    vKind = floor(position.z);
    if (vKind < 0.5) {
      // position: angle round the tube as (cos, sin), and the way as a fraction
      float way = min(0.999, position.z / 0.999) * uReach;
      float open = smoothstep(0.0, 1.0, way);
      float metres = way * far;
      float wide = mix(0.9, uHalf.x, open);
      vec4 lump = texture2D(uNoise, vec2(position.x * wide * 0.012, metres * 0.011 - uTime * 0.2));
      // It swells on its way in heavy lumps and is as thick as the rules say at the ship.
      float swell = sin(way * PI);
      float thick = mix(1.0, uHalf.y, open) + swell * (0.5 + 3.2 * lump.r);
      float wallow = swell * (sin(metres * 0.21 - uTime * 4.0) * 0.8 + (lump.g - 0.5) * 3.0);
      vec2 centre = mix(uMouth.xy, uCentre.xy, open);
      vSpot = vec4(position.x * wide, position.y, metres, open);
      place = vec3(centre + uLong * position.x * wide + across * (position.y * thick + wallow), uMouth.z + metres);
    } else if (vKind < 1.5) {
      float along = position.x * uHalf.x;
      float up = position.y * uHalf.y * ${ROOM.toFixed(1)};
      vec4 lump = texture2D(uNoise, vec2(along * 0.021, uTime * 0.07));
      // A roll that bulges towards the lens, here more, there less.
      float inside = max(0.0, 1.0 - pow(up / uHalf.y, 2.0));
      vSpot = vec4(along, up, lump.r, 0.0);
      place = vec3(uCentre.xy + uLong * along + across * (up + (lump.g - 0.5) * 0.5), uCentre.z + sqrt(inside) * (0.25 + 0.5 * lump.r) + (lump.r - 0.5) * 1.6);
    } else {
      // Drops torn off the front; each one lives a second and is thrown again elsewhere.
      float age = fract(uTime * (0.8 + 0.4 * seed.y) + seed.x * 7.0);
      float round = floor(uTime * (0.8 + 0.4 * seed.y) + seed.x * 7.0);
      vec4 dice = texture2D(uNoise, vec2(seed.x + round * 0.37, seed.y + round * 0.61));
      float along = (fract(seed.x * 13.0 + round * 0.618) * 2.0 - 1.0) * min(uHalf.x, 17.0);
      float side = seed.y > 0.3 ? uSweep : -uSweep;
      vec2 from = uCentre.xy - uLong * dot(uCentre.xy, uLong) * step(17.0, uHalf.x) + uLong * along + across * side * uHalf.y * (0.8 + 0.4 * dice.r);
      vec2 fly = across * side * (1.5 + 5.0 * dice.g) + uLong * (dice.r - 0.5) * 7.0 + vec2(0.0, 2.0);
      vec2 now = from + fly * age - vec2(0.0, 5.0) * age * age;
      vec2 course = normalize(fly - vec2(0.0, 10.0) * age);
      float size = (0.025 + 0.05 * seed.y * seed.y) * (1.0 - age * age) * step(0.99, uReach);
      place = vec3(now + (course * position.x * (3.0 + 5.0 * seed.x) + vec2(-course.y, course.x) * position.y) * size, uCentre.z + 1.0 + age * 2.0);
      vSpot = vec4(position.xy, 1.0 - age, step(0.72, seed.x));
    }
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
  }`;

const fragmentShader = /* glsl */ `
  ${shared}
  const vec3 MURK = vec3(0.002, 0.012, 0.009);
  const vec3 WATER = vec3(0.012, 0.075, 0.055);
  const vec3 SICK = vec3(0.42, 0.95, 0.1);
  const vec3 MOON = vec3(0.5, 0.72, 0.74);
  const vec3 WARM = vec3(1.35, 0.4, 0.08);
  vec4 noise(vec2 p) { return texture2D(uNoise, p); }
  void main() {
    vec3 color;
    float alpha;
    if (vKind < 0.5) {
      // ---- the body: long ropes of water, dark within
      float s = vSpot.x;
      float way = max(0.0, vSpot.z); // on slivers it is extrapolated far below, and exp() would overflow
      // Spread like a fan the ropes would widen too; more of them come in instead.
      vec4 slow = noise(vec2(s * 0.02 + 0.3, way * 0.006 - uTime * 0.16));
      vec4 rope = noise(vec2(s * 0.085 + slow.r * 0.5, way * 0.0085 - uTime * 0.27));
      vec4 fibre = noise(vec2(s * 0.27 + slow.g * 0.9, way * 0.014 - uTime * 0.29));
      float body = rope.r * 0.6 + fibre.r * 0.4;
      // Round ropes: each is dark below and catches the moon along its back.
      vec3 normal = normalize(vec3((rope.b - 0.5) * 3.4 + (fibre.b - 0.5) * 2.2, (rope.a - 0.5) * 1.5, 0.5));
      float lit = max(0.0, dot(normal, vec3(0.62, 0.45, 0.64)));
      color = mix(MURK, WATER, smoothstep(0.5, 0.9, body)) * (0.25 + 1.3 * lit * lit);
      color += MOON * pow(lit, 10.0) * smoothstep(0.42, 0.62, body) * 0.42;
      float thread = smoothstep(0.95, 1.0, 1.0 - abs(fibre.g * 2.0 - 1.0)) * smoothstep(0.5, 0.66, slow.r);
      color += SICK * (thread * 0.28 + exp(-way * 0.22) * 0.4 * smoothstep(0.35, 0.75, body));
      alpha = mix(0.62, 0.97, smoothstep(0.26, 0.5, body));
      // Its sides are torn into tongues with gaps between them.
      float width = mix(0.9, uHalf.x, vSpot.w);
      float rest = width - abs(s) - (0.2 + 0.34 * vSpot.w * min(width, 14.0)) * (rope.r * 0.75 + slow.g * 0.45 - 0.1);
      alpha *= smoothstep(-0.05, 0.5 + 0.5 * vSpot.w, rest);
      // It passes into the front without an edge.
      float left = uCentre.z - uMouth.z - way;
      alpha *= mix(1.0, smoothstep(0.0, 1.5, left - rope.r), step(0.99, uReach));
      alpha *= smoothstep(0.0, 1.5, uReach * (uCentre.z - uMouth.z) - way - rope.r * 9.0 - fibre.r * 5.0 + step(0.99, uReach) * 20.0);
    } else if (vKind < 1.5) {
      // ---- the front: a roll of water that breaks
      vec2 q = vSpot.xy;
      float side = sign(q.y);
      float leading = side * uSweep; // 1 on the side it moves to
      vec4 big = noise(q * vec2(0.034, 0.05) + vec2(uTime * 0.05, uTime * 0.09));
      // Filaments that run across the roll and tear off in claws.
      vec4 fine = noise(vec2(q.x * 0.13 + q.y * 0.03, q.y * 0.07 + uSweep * uTime * 0.16) + (big.rg - 0.5) * 0.6);
      vec4 grain = noise(vec2(q.x * 0.43 - q.y * 0.08, q.y * 0.21 + uSweep * uTime * 0.2) + (fine.rg - 0.5) * 0.4);
      // Where the water ends: about at the true edge, with bays, tongues and shreds.
      float ragged = (big.g - 0.5) * 0.6 + (fine.r - 0.5) * 0.95 + (grain.r - 0.5) * 0.6;
      float edge = max(uHalf.y * 0.76, uHalf.y + ragged) + (grain.g - 0.5) * 0.3; // never so thin that it would lie
      float deep = edge - abs(q.y);
      float ends = uHalf.x - abs(q.x) - 3.0 * fine.r;
      deep = min(deep, ends);
      float bow = clamp(deep / max(edge, 0.3), 0.0, 1.0); // 0 at the edge, 1 in the middle
      float bulge = sqrt(bow * (2.0 - bow));
      vec3 normal = normalize(vec3((fine.ba - 0.5) * 2.4 + (grain.ba - 0.5) * 1.6, 0.35 + bulge * 0.8));
      vec2 out2 = vec2(-uLong.y, uLong.x) * side * (1.0 - bulge);
      normal = normalize(normal + vec3(out2, 0.0));
      // The moon and the lure stand behind it and above: they catch the upper rims.
      float back = pow(max(0.0, 1.0 - normal.z), 1.5) * (0.35 + 0.65 * max(0.0, normal.y + 0.35));
      float key = max(0.0, dot(normal, vec3(0.32, 0.73, 0.6)));
      float shine = pow(key, 14.0);
      float body = fine.r * 0.6 + big.r * 0.4;
      color = mix(MURK, WATER, smoothstep(0.5, 0.85, body)) * (0.2 + 0.9 * key * key);
      color += MOON * (shine * 0.55 * smoothstep(0.35, 0.6, grain.r) + back * 0.1 * smoothstep(0.4, 0.7, fine.r));
      float thread = smoothstep(0.95, 1.0, 1.0 - abs(fine.g * 2.0 - 1.0)) * smoothstep(0.46, 0.62, big.r);
      color += SICK * thread * 0.3 * bulge;
      // Foam in clots: pale inside, warm towards the edge that hurts.
      float clots = smoothstep(0.62, 0.86, grain.r * 0.6 + fine.r * 0.4 + (1.0 - bow) * 0.3);
      float hem = smoothstep(0.34, 0.0, deep - (grain.g - 0.45) * 0.6);
      float holes = 0.45 + 0.55 * smoothstep(0.34, 0.6, grain.r);
      color = mix(color, MOON * (0.08 + 0.7 * key + 0.25 * back), clots * (0.2 + 0.6 * (1.0 - bow)));
      color = mix(color, WARM * (0.35 + 0.65 * key + 0.35 * back), hem * holes);
      alpha = smoothstep(-0.03, 0.09, deep) * (0.88 + 0.1 * clots);
      // What it leaves behind hangs in the air for a moment.
      float haze = clamp(-deep / (uHalf.y * ${ROOM.toFixed(1)} - edge), 0.0, 1.0);
      float mist = (1.0 - haze) * (1.0 - haze) * smoothstep(0.25, 0.75, fine.r * 0.5 + big.r * 0.5) * (leading > 0.0 ? 0.16 : 0.5) * step(-0.001, ends + 3.0);
      vec3 vapour = vec3(0.09, 0.19, 0.17) + WARM * 0.06;
      color = mix(vapour, color, alpha);
      alpha = max(alpha, mist * (1.0 - alpha));
      alpha *= step(0.99, uReach) * smoothstep(${ROOM.toFixed(1)}, ${(ROOM - 0.45).toFixed(2)}, abs(q.y) / uHalf.y);
    } else {
      // ---- drops, lit from above
      float r = dot(vSpot.xy, vSpot.xy);
      color = mix(MOON, WARM, vSpot.w) * 0.75;
      alpha = (1.0 - r) * (1.0 - vSpot.x) * 0.8 * step(r, 1.0) * smoothstep(0.0, 0.3, vSpot.z);
    }
    // One endless pixel is enough for the bloom to turn the whole picture white.
    gl_FragColor = vec4(clamp(color, 0.0, 2.0), 1.0) * clamp(alpha, 0.0, 1.0) * uFade;
  }`;

function shape() {
  const position = [];
  const seed = [];
  const index = [];
  const point = (x, y, kind, a = 0, b = 0) => {
    position.push(x, y, kind);
    seed.push(a, b);
    return position.length / 3 - 1;
  };
  const grid = (rows, columns, at) => {
    const first = position.length / 3;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) point(...at(i / rows, j / columns));
    for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
      const n = first + i * (columns + 1) + j;
      index.push(n, n + 1, n + columns + 1, n + 1, n + columns + 2, n + columns + 1);
    }
  };
  // Round at the sides, and more points there, where the outline shows.
  grid(ROWS, ROUND, (u, v) => [Math.cos(v * Math.PI * 2), Math.sin(v * Math.PI * 2), BODY + u * 0.999]);
  grid(THICK, LONG, (u, v) => [v * 2 - 1, u * 2 - 1, FRONT]);
  for (let i = 0; i < DROPS; i++) {
    const [a, b] = [(i * 0.618034) % 1, (i * 0.754877) % 1];
    const n = point(-1, -1, DROP, a, b);
    point(1, -1, DROP, a, b);
    point(-1, 1, DROP, a, b);
    point(1, 1, DROP, a, b);
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('seed', new THREE.Float32BufferAttribute(seed, 2))
    .setIndex(index);
}

export function createBreath(scene) {
  const uniforms = {
    uNoise: { value: noiseTexture() },
    uMouth: { value: new THREE.Vector3() }, uCentre: { value: new THREE.Vector3() },
    uHalf: { value: new THREE.Vector2() }, uLong: { value: new THREE.Vector2(1, 0) }, uSweep: { value: 1 },
    uTime: { value: 0 }, uReach: { value: 0 }, uFade: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(shape(), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.visible = false;
  scene.add(mesh);
  let lastZ = 0;

  return {
    update(state, dt, time) {
      const beam = state.beams.find((b) => b.living && !b.dust);
      const { uMouth, uCentre, uHalf, uLong, uSweep, uReach, uFade } = uniforms;
      if (beam) {
        const upright = beam.kind === 'vertical';
        if (!mesh.visible) {
          uReach.value = 0;
          // It always starts outside and comes in; see `breath` in sim/reef/undertow.js.
          uSweep.value = upright ? Math.sign(beam.x) || 1 : beam.y > 8 ? -1 : 1;
        }
        uLong.value.set(upright ? 0 : 1, upright ? 1 : 0);
        uHalf.value.set(upright ? beam.hh : beam.hw, upright ? beam.hw : beam.hh);
        uMouth.value.copy(beam.from);
        uCentre.value.copy(beam);
        uReach.value = Math.min(1, uReach.value + dt / 0.16);
        uFade.value = 1;
        mesh.visible = true;
      } else if (mesh.visible) {
        // What is left of it travels along with the ship and thins out.
        const by = state.player.z - lastZ;
        uMouth.value.z += by;
        uCentre.value.z += by;
        uFade.value -= dt / FADE;
        mesh.visible = uFade.value > 0;
      }
      lastZ = state.player.z;
      uniforms.uTime.value = time;
    },
  };
}
