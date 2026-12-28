/**
 * What light does in Spore Valley, shared by growths, ground and sky: dusk that
 * comes through mist, thin flesh that lets it through, and gills that give a
 * little of their own.
 */
import * as THREE from 'three';
import { KEY, glslVec3, lowSkyWith } from '../../atmosphere.js';

/** No clear blue anywhere: away from the sun the dusk turns to the grey green of lichen. */
const LOW_SKY = lowSkyWith({ up: '0.68, 0.84, 0.94', away: '0.46, 0.68, 0.76', aside: '0.8, 0.86, 0.84', middle: '0.56, 0.7, 0.76' });

/** Rings of light that can run at the same time. */
export const PULSES = 4;

export function createValleyUniforms(atmosphere, tile) {
  return {
    ...atmosphere.uniforms,
    tile: { value: tile },
    uGlow: { value: 0 }, // how much light the gills give, 0..1
    uMist: { value: new THREE.Vector2(0.01, 8) }, // how thick it is at the ground, and in how many metres it thins out
    uNest: { value: 0 }, // 1 where the Queen has spun everything in
    uShip: { value: new THREE.Vector4(0, 8, 0, 0) }, // place, and how much the valley notices it
    uPulse: { value: Array.from({ length: PULSES }, () => new THREE.Vector4(0, 0, 0, 0)) }, // x, z, radius, strength
  };
}

export const VALLEY_HEAD = /* glsl */ `
  uniform vec3 horizon, zenith, sun, key, rim, fillSky, fillGround, deep, shallow, foam, cloudLit, cloudShade, mountain;
  uniform float uTime, uTravel, uBehind, uGlow, uNest, keyPower, rimPower, fillPower, sunPower, fogNear, fogFar;
  uniform vec2 uMist;
  uniform sampler2D tile;
  uniform vec4 uShip;
  uniform vec4 uPulse[${PULSES}];
  ${LOW_SKY}
  const vec3 KEY_DIR = ${glslVec3(KEY)};
  const vec3 BACK_DIR = ${glslVec3(new THREE.Vector3(-0.3, 0.42, -1).normalize())};

  /** What lies at \`world\` seen through mist that is thickest at the ground, then through haze; \`banks\`: 1, or more where it lies in banks. */
  vec3 throughAir(vec3 c, vec3 world, vec3 dir, float dist, float banks) {
    float fall = (world.y - cameraPosition.y) / uMist.y;
    float top = exp(-max(cameraPosition.y, 0.0) / uMist.y);
    float low = exp(-max(world.y, 0.0) / uMist.y);
    float mean = abs(fall) > 0.02 ? abs((top - low) / fall) : low;
    float veil = 1.0 - exp(-dist * uMist.x * mean * banks);
    vec3 air = lowSky(horizon, normalize(vec3(dir.x, 0.02, dir.z)));
    c = mix(c, air, veil);
    // High up it is the dome that shows through, not the bright low sky.
    return inHaze(c, mix(horizon, zenith, smoothstep(0.06, 0.55, dir.y) * 0.75), dir, dist, fogNear, fogFar);
  }
  /** How strongly living light burns at a place: slow breath, the craft, and rings from hits. */
  float awake(vec3 p) {
    float light = 0.75 + 0.25 * sin(uTime * 0.5 + p.x * 0.05 + p.z * 0.037);
    vec3 off = (p - uShip.xyz) * vec3(1.0, 0.7, 0.8);
    light += (1.0 - smoothstep(8.0, 50.0, length(off))) * uShip.w * 0.7;
    for (int i = 0; i < ${PULSES}; i++) {
      vec4 pulse = uPulse[i];
      if (pulse.w <= 0.0) continue;
      float ring = length(p.xz - pulse.xy) - pulse.z;
      light += exp(-ring * ring * 0.014) * pulse.w * 1.8;
    }
    return light;
  }`;
export const VALLEY_TAIL = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

/**
 * For everything that was baked by tools/valley.
 * @param {{ fibre: THREE.Texture, hide: THREE.Texture }} skin
 * @param {{ fade?: [number, number], lite?: boolean }} [options] `fade` is for obstacles: metres over which they appear;
 *   `lite` leaves the finest detail out
 */
export function createValleyMaterial(uniforms, skin, { fade, lite } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: Boolean(fade),
    defines: { ...(fade && { SOLID: '' }), ...(lite && { VALLEY_LITE: '' }) },
    uniforms: { ...uniforms, fibre: { value: skin.fibre }, hide: { value: skin.hide } },
    vertexShader: /* glsl */ `
      ${VALLEY_HEAD}
      attribute vec4 shape, tint, life;
      varying vec3 vWorld, vPlace;
      varying vec4 vShape, vTint;
      varying float vGlow, vStuff;
      #ifdef SOLID
        varying float vAmber;
        varying vec3 vFogView;
      #endif
      void main() {
        mat4 place = modelMatrix;
        #ifdef USE_INSTANCING
          place = modelMatrix * instanceMatrix;
        #endif
        vec3 foot = place[3].xyz;
        vec4 world = place * vec4(position, 1.0);
        float sway = life.y;
        if (sway > 0.0) {
          float beat = uTime * 0.6 + foot.x * 0.3 + foot.z * 0.21;
          world.xyz += vec3(sin(beat + position.y * 0.09 + position.x * 0.2) * 1.1, 0.0, cos(beat * 0.8 + position.y * 0.07 + position.z * 0.2) * 0.8) * sway * sway;
          vec3 off = world.xyz - uShip.xyz;
          world.xyz += normalize(vec3(off.x, 0.0, 4.0)) * exp(-dot(off, off) * 0.0016) * sway * 3.0 * uShip.w;
        }
        vWorld = world.xyz;
        vPlace = position * length(place[1].xyz);
        vShape = vec4(normalize(mat3(place) * shape.xyz), shape.w);
        vTint = vec4(tint.rgb * tint.rgb, tint.a);
        // No two of a kind have quite the same colour.
        float kin = fract(foot.x * 0.137 + foot.z * 0.0713);
        vTint.rgb *= mix(vec3(1.12, 1.0, 0.8), vec3(0.8, 0.98, 1.05), kin) * (0.8 + 0.4 * fract(kin * 7.3));
        vGlow = life.x;
        vStuff = life.w;
        #ifdef SOLID
          vAmber = life.z;
          vFogView = (viewMatrix * world).xyz;
        #endif
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      ${VALLEY_HEAD}
      uniform sampler2D fibre, hide;
      #ifdef SOLID
        varying float vAmber;
        varying vec3 vFogView;
      #endif
      // Textures are laid on from the side a surface faces most. How coarse a picture will do is worked out once.
      float coarse;
      int major;
      vec2 flatten(vec3 v) { return major == 0 ? v.zy : major == 1 ? v.xz : v.xy; }
      vec3 raise(vec2 g) { return major == 0 ? vec3(0.0, g.y, g.x) : major == 1 ? vec3(g.x, 0.0, g.y) : vec3(g, 0.0); }
      varying vec3 vWorld, vPlace;
      varying vec4 vShape, vTint;
      varying float vGlow, vStuff;
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        // Where opposite sides meet, what lies between them may point nowhere.
        vec3 n = vShape.xyz / max(length(vShape.xyz), 0.001);
        if (dot(n, view) < -0.2) n = -n;
        vec3 w = abs(n);
        major = w.y > 0.75 ? 1 : w.x > w.z ? 0 : 2;
        vec3 acrossX = dFdx(vPlace), acrossY = dFdy(vPlace);
        vec2 stepX = flatten(acrossX), stepY = flatten(acrossY);
        coarse = 0.5 * log2(max(max(dot(stepX, stepX), dot(stepY, stepY)), 1e-9)) + 9.0; // the pictures are 512 wide
        vec3 albedo = vTint.rgb;
        float shade = vTint.a;
        #ifdef VALLEY_LITE
          float close = 1.0 - smoothstep(35.0, 90.0, dist);
        #else
          float close = 1.0 - smoothstep(60.0, 170.0, dist);
        #endif
        float relief = 0.5, hollow = 0.0;
        if (close > 0.0) {
          vec2 at = flatten(vPlace);
          vec4 skin;
          if (vStuff < 0.25) {
            // Fibres run with the stem.
            float grain = major == 1 ? 1.0 : 0.17;
            skin = textureLod(fibre, at * vec2(0.17, 0.17 * grain), coarse - 2.55);
          } else {
            skin = textureLod(hide, at * 0.105, coarse - 3.25);
          }
          float much = close * (vStuff > 0.75 ? 0.5 : 1.0);
          #ifndef VALLEY_LITE
            float closer = (1.0 - smoothstep(16.0, 60.0, dist)) * much;
            if (closer > 0.0) {
              vec4 fine = vStuff < 0.25 ? textureLod(fibre, at * vec2(0.61, major == 1 ? 0.61 : 0.13), coarse - 0.71) : textureLod(hide, at * 0.43, coarse - 1.22);
              skin.rg += (fine.rg - 0.5) * 0.6 * closer;
              skin.b += (fine.b - 0.5) * 0.5 * closer;
            }
          #endif
          vec3 slope = raise(skin.rg - 0.5);
          slope -= n * dot(slope, n);
          n -= slope * 1.7 * much;
          n /= max(length(n), 0.001);
          relief = mix(0.5, skin.b, much);
          hollow = skin.a * much;
        }
        float mottle = texture2D(tile, flatten(vPlace) * 0.031).a;
        albedo *= (0.5 + relief) * (0.62 + mottle * 0.76);
        shade *= 0.62 + 0.76 * relief;

        float facing = dot(n, KEY_DIR);
        vec3 light = key * keyPower * (max(facing * 0.75 + 0.25, 0.0) * mix(0.3, 1.0, shade));
        light += mix(fillGround, fillSky, n.y * 0.5 + 0.5) * fillPower * shade;
        // The low sun behind it: a bright edge, and light through all thin flesh.
        light += rim * rimPower * max(dot(n, BACK_DIR), 0.0) * shade * 0.8;
        float through = max(dot(-view, BACK_DIR), 0.0);
        light += rim * rimPower * vShape.w * (through * through * 0.9 + 0.1);
        vec3 c = albedo * light * 0.3183;
        float edge = 1.0 - max(dot(n, view), 0.0);
        edge *= edge;
        edge *= edge * shade;
        c += lowSky(horizon, reflect(-view, n)) * edge * 0.13;
        #ifndef VALLEY_LITE
          // Slime shines where the low sky lies behind it.
          float wet = smoothstep(0.54, 0.62, vStuff) * (1.0 - smoothstep(0.68, 0.76, vStuff)) * close;
          if (wet > 0.0) {
            float gloss = max(dot(reflect(-view, n), normalize(BACK_DIR + vec3(0.0, 0.5, 0.0))), 0.0);
            gloss *= gloss;
            gloss *= gloss;
            c += (rim * rimPower * gloss * gloss * 0.35 + horizon * gloss * 0.18) * wet * shade;
          }
        #endif

        // Gills and cracks give off a pale light, the colour of old bones and limes.
        float burn = vGlow * uGlow;
        if (burn > 0.01) {
          vec3 hue = mix(vec3(0.74, 0.86, 0.36), vec3(0.72, 0.74, 0.95), uNest * 0.8);
          float live = min(awake(vWorld), 2.4);
          c += hue * (0.4 + 0.6 * vTint.rgb / max(max(vTint.r, vTint.g), 0.02)) * burn * (0.35 + burn * 0.65) * (0.55 + 0.9 * relief + hollow) * live * 0.72;
        }
        // What stands near the nest is spun in.
        #ifndef SOLID
          if (uNest > 0.0) {
            float spun = smoothstep(0.42, 0.62, texture2D(tile, vPlace.xz * 0.05 + vec2(vPlace.y * 0.021, vPlace.y * 0.05)).b + uNest * 0.35 - vPlace.y * 0.012);
            c = mix(c, vec3(0.42, 0.43, 0.4) * light * 0.3183 * (0.5 + relief * 0.7), spun * uNest * 0.7);
          }
        #endif
        c = throughAir(c, vWorld, -view, dist, 1.0);
        #ifdef SOLID
          // Amber shines through mist and dark alike: here is something hard.
          float beat = 0.88 + 0.12 * sin(uTime * 2.4 + vWorld.y * 0.35);
          float off = smoothstep(35.0, 130.0, dist); // from afar it has to warn in time
          float heat = smoothstep(0.36 - 0.12 * off, 0.85 - 0.3 * off, vAmber * 1.15 - (relief - 0.4) * 0.7 * (1.0 - off));
          vec3 ember = mix(vec3(0.75, 0.14, 0.01), vec3(1.2, 0.45, 0.06), heat * heat * heat) * beat * (1.0 + 1.1 * off);
          c = mix(c, ember, heat * (1.0 - 0.45 * smoothstep(90.0, 230.0, dist)));
          gl_FragColor = vec4(c, 1.0 - smoothstep(${(fade?.[0] ?? 0).toFixed(1)}, ${(fade?.[1] ?? 1).toFixed(1)}, dist));
          #include <fog_fragment>
        #else
          gl_FragColor = vec4(c, 1.0);
        #endif
        ${VALLEY_TAIL}
      }`,
  });
}
