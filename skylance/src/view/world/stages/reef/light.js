/**
 * What light does in the reef, shared by corals, sea floor, fish and water:
 * the air above, the clear water below, and living light that answers the craft.
 */
import * as THREE from 'three';
import { KEY, LOW_SKY, glslVec3 } from '../../atmosphere.js';

/** Ripples of light that can run at the same time. */
export const PULSES = 6;
/** Points along the body of the serpent for which the water knows where it is. */
export const BEAST = 6;
/** The moon stands to the right, where the sun does not. */
export const MOON = new THREE.Vector3(0.42, 0.36, -1).normalize();
/** Evening light comes low from the left, moonlight from the right; between the two it is the sky that lights. */
export const KEY_LIGHT = KEY;

export function createReefUniforms(atmosphere, tile) {
  return {
    ...atmosphere.uniforms,
    tile: { value: tile },
    uNight: { value: 0 }, // 0 sunset .. 1 night
    uDread: { value: 0 }, // 1 where the serpent lives: the moon is veiled and the reef falls silent
    uBeast: { value: Array.from({ length: BEAST }, () => new THREE.Vector4(0, 0, 1, 0)) }, // x, z, radius, how much the water glows around it
    uShip: { value: new THREE.Vector4(0, 8, 0, 0) }, // place, and how much the reef notices it
    uPulse: { value: Array.from({ length: PULSES }, () => new THREE.Vector4(0, 0, 0, 0)) }, // x, z, radius, strength
  };
}

export const REEF_HEAD = /* glsl */ `
  uniform vec3 horizon, zenith, sun, key, rim, fillSky, fillGround, deep, shallow, foam, cloudLit, cloudShade, mountain;
  uniform float uTime, uTravel, uNight, uDread, uMood, uBehind, keyPower, rimPower, fillPower, sunPower, fogNear, fogFar, swell;
  uniform sampler2D tile;
  uniform vec4 uShip;
  uniform vec4 uPulse[${PULSES}];
  ${LOW_SKY}
  const vec3 KEY_DIR = ${glslVec3(KEY_LIGHT)};
  const vec3 MOON_DIR = ${glslVec3(MOON)};

  /** Light through water that is \`depth\` metres deep, seen along \`view\`. */
  vec3 underWater(vec3 c, float depth, vec3 view) {
    // Bent towards the vertical by the surface, so even a low look is a short way.
    float way = max(depth, 0.0) * (1.0 + 0.75 * (1.0 - abs(view.y)));
    vec3 left = exp(-way * vec3(0.3, 0.085, 0.07));
    vec3 body = mix(shallow, deep, 1.0 - exp(-way * 0.17));
    return mix(body, c, left * exp(-way * 0.035));
  }
  /** Dancing net of light on whatever lies in shallow water. */
  float caustics(vec2 p, float depth) {
    float a = texture2D(tile, p * 0.034 + vec2(uTime * 0.011, uTime * 0.007)).b;
    float b = texture2D(tile, p * 0.047 - vec2(uTime * 0.009, -uTime * 0.013)).b;
    return smoothstep(0.12, 0.75, min(a, b) * 1.7) * exp(-depth * 0.16) * smoothstep(0.0, 0.8, depth) * (1.0 - 0.72 * uNight);
  }
  /** How strongly the living light burns at a place: slow waves, the craft, and ripples from hits. */
  float awake(vec3 p) {
    float slow = texture2D(tile, p.xz * 0.0042 + vec2(0.0, uTime * 0.012)).a;
    float light = 0.32 + 0.95 * smoothstep(0.34, 0.72, slow);
    float near = length((p - uShip.xyz) * vec3(1.0, 0.55, 0.8));
    light += (1.0 - smoothstep(6.0, 46.0, near)) * uShip.w * 1.5;
    for (int i = 0; i < ${PULSES}; i++) {
      vec4 pulse = uPulse[i];
      if (pulse.w <= 0.0) continue;
      float off = length(p.xz - pulse.xy) - pulse.z;
      light += exp(-off * off * 0.018) * pulse.w * 2.6;
    }
    return light;
  }`;
export const REEF_TAIL = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

/** For everything that was baked by tools/reef. One material, one program. */
export function createReefMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      ${REEF_HEAD}
      attribute vec4 shape, tint, life;
      varying vec3 vWorld, vPlace;
      varying vec4 vShape, vTint;
      varying float vGlow;
      void main() {
        mat4 place = modelMatrix;
        #ifdef USE_INSTANCING
          place = modelMatrix * instanceMatrix;
        #endif
        vec3 foot = place[3].xyz;
        vec4 world = place * vec4(position, 1.0);
        float sway = life.y;
        if (sway > 0.0) {
          float beat = uTime * 0.75 + foot.x * 0.3 + foot.z * 0.21;
          world.xyz += vec3(sin(beat + position.y * 0.07) * 1.5, 0.0, cos(beat * 0.8 + position.y * 0.05) * 1.0) * sway * sway;
          world.xyz += vec3(sin(beat * 3.1 + position.x * 1.3 + position.y * 0.6), cos(beat * 2.7 + position.z * 1.1), sin(beat * 2.3 + position.y)) * 0.28 * sway;
          // The craft drags the air along.
          vec3 off = world.xyz - uShip.xyz;
          world.xyz += normalize(vec3(off.x, 0.0, 4.0)) * exp(-dot(off, off) * 0.0016) * sway * 3.4 * uShip.w;
        }
        // Seen through ripples, what is below never quite stands still.
        float below = clamp(-world.y * 0.25, 0.0, 1.0);
        world.x += sin(world.z * 0.9 + uTime * 1.9) * 0.11 * below;
        world.y += cos(world.x * 0.7 + uTime * 1.6) * 0.07 * below;
        vWorld = world.xyz;
        vPlace = position * length(place[1].xyz);
        vShape = vec4(normalize(mat3(place) * shape.xyz), shape.w);
        vTint = vec4(tint.rgb * tint.rgb, tint.a);
        vGlow = life.x;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      ${REEF_HEAD}
      varying vec3 vWorld, vPlace;
      varying vec4 vShape, vTint;
      varying float vGlow;
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        vec3 n = normalize(vShape.xyz);
        if (dot(n, view) < -0.25) n = -n;
        vec3 albedo = vTint.rgb;
        float shade = vTint.a;

        // Polyps and pores: the finest detail comes from the noise texture, close by only.
        float close = 1.0 - smoothstep(30.0, 150.0, dist);
        vec3 w = abs(n);
        w = pow(w, vec3(3.0));
        w /= w.x + w.y + w.z;
        vec4 skin = texture2D(tile, vPlace.zy * 0.13) * w.x + texture2D(tile, vPlace.xz * 0.13) * w.y + texture2D(tile, vPlace.xy * 0.13) * w.z;
        #ifndef REEF_LITE
          vec4 fine = texture2D(tile, vPlace.zy * 0.47) * w.x + texture2D(tile, vPlace.xz * 0.47) * w.y + texture2D(tile, vPlace.xy * 0.47) * w.z;
          n = normalize(n + (vec3(skin.r, skin.g, skin.r) - 0.5) * 0.7 * close + (vec3(fine.g, fine.r, fine.g) - 0.5) * 0.9 * close);
          albedo *= 1.0 - fine.b * 0.45 * close;
        #endif
        albedo *= 0.72 + skin.a * 0.56;
        // Nothing lives near the serpent: the corals are bleached stone, dark with slime.
        albedo = mix(albedo, vec3(0.1, 0.12, 0.115) * (0.35 + dot(albedo, vec3(0.7, 0.9, 0.5))), uDread * 0.88);

        float facing = dot(n, KEY_DIR);
        vec3 light = key * keyPower * (max(facing * 0.8 + 0.2, 0.0) * mix(0.55, 1.0, shade));
        light += mix(fillGround, fillSky, n.y * 0.5 + 0.5) * fillPower * shade * shade;
        // Light from behind: a bright edge, and a warm glow through whatever is thin.
        vec3 back = normalize(vec3(SUN_DIR.x, 0.42, SUN_DIR.z));
        light += rim * rimPower * max(dot(n, back), 0.0) * shade;
        float through = pow(max(dot(-view, back), 0.0), 3.0) * vShape.w;
        light += rim * rimPower * through * 1.4;
        light += rim * rimPower * vShape.w * 0.22;
        vec3 c = albedo * light * 0.3183;
        float edge = pow(1.0 - max(dot(n, view), 0.0), 4.0);
        c += lowSky(horizon, reflect(-view, n)) * edge * 0.24 * shade;

        // Living light.
        float drift = texture2D(tile, vWorld.xz * 0.011 + 0.4).a;
        vec3 hue = mix(vec3(0.05, 0.95, 0.72), vec3(0.32, 0.36, 1.0), smoothstep(0.38, 0.62, drift));
        float burn = vGlow * (0.1 + 0.9 * uNight) * (1.0 - 0.6 * uDread);
        if (burn > 0.004) {
          c *= mix(vec3(1.0), hue * 0.45 + 0.1, min(burn * 0.9, 0.85));
          // Below the water it only shimmers, or it would outshine what flies above.
          c += hue * burn * burn * (vWorld.y < 0.0 ? 0.4 * min(awake(vWorld), 1.6) : 1.5 * min(awake(vWorld), 2.4));
        }

        if (vWorld.y < 0.0) {
          c += albedo * (sun * sunPower * 0.09 + shallow * 0.25) * caustics(vWorld.xz + vWorld.y * 0.6, -vWorld.y) * max(n.y, 0.0);
          c = underWater(c, -vWorld.y, view);
        } else {
          // Wet stone just above the water, with the light of the waves on it.
          float wet = 1.0 - smoothstep(0.2, 1.3 + drift, vWorld.y);
          c *= 1.0 - wet * 0.45;
          c += shallow * (1.0 - smoothstep(0.0, 9.0, vWorld.y)) * max(0.35 - n.y * 0.5, 0.0) * 0.55 * (0.5 + skin.b);
        }
        gl_FragColor = vec4(inHaze(c, horizon, -view, dist, fogNear, fogFar), 1.0);
        ${REEF_TAIL}
      }`,
  });
}
