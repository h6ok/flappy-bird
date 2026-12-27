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

/**
 * For everything that was baked by tools/reef.
 * @param {object} uniforms of the reef
 * @param {{ cups: THREE.Texture, ridges: THREE.Texture }} skin
 * @param {{ fade?: [number, number], lite?: boolean }} [options] `fade` is for obstacles: metres over which they appear;
 *   `lite` leaves the finest detail out
 */
export function createReefMaterial(uniforms, skin, { fade, lite } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: Boolean(fade),
    defines: { ...(fade && { SOLID: '' }), ...(lite && { REEF_LITE: '' }) },
    uniforms: { ...uniforms, cups: { value: skin.cups }, ridges: { value: skin.ridges } },
    vertexShader: /* glsl */ `
      ${REEF_HEAD}
      attribute vec4 shape, tint, life;
      varying vec3 vWorld, vPlace;
      varying vec4 vShape, vTint;
      varying float vGlow, vField;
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
        vField = life.w;
        #ifdef SOLID
          vAmber = life.z;
          vFogView = (viewMatrix * world).xyz;
        #endif
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      ${REEF_HEAD}
      uniform sampler2D cups, ridges;
      #ifdef SOLID
        varying float vAmber;
        varying vec3 vFogView;
      #endif
      // Textures are laid on from the side a surface faces most, close by from the two it faces most.
      // How coarse a picture will do is worked out once, so that reads may be skipped and stay cheap.
      float coarse;
      int major, minor;
      float share; // of the second side
      vec2 flatten(vec3 v, int axis) { return axis == 0 ? v.zy : axis == 1 ? v.xz : v.xy; }
      vec3 raise(vec2 g, int axis) { return axis == 0 ? vec3(0.0, g.y, g.x) : axis == 1 ? vec3(g.x, 0.0, g.y) : vec3(g, 0.0); }
      void unfold(vec3 p, vec3 n, bool two) {
        vec3 acrossX = dFdx(p), acrossY = dFdy(p);
        vec3 w = abs(n);
        major = w.x > w.y ? (w.x > w.z ? 0 : 2) : (w.y > w.z ? 1 : 2);
        int least = w.x < w.y ? (w.x < w.z ? 0 : 2) : (w.y < w.z ? 1 : 2);
        minor = major == least ? major : 3 - major - least;
        vec2 stepX = flatten(acrossX, major), stepY = flatten(acrossY, major);
        coarse = 0.5 * log2(max(max(dot(stepX, stepX), dot(stepY, stepY)), 1e-9)) + 9.0; // the pictures are 512 wide
        vec2 most = clamp((vec2(w[major], w[minor]) - 0.5773) / 0.4227, 0.0, 1.0);
        share = two && minor != major ? most.y / max(most.x + most.y, 0.001) : 0.0;
      }
      vec4 lay(sampler2D map, vec3 p, float scale, out vec3 slope) {
        float level = coarse + log2(scale);
        vec4 a = textureLod(map, flatten(p, major) * scale, level);
        slope = raise(a.rg - 0.5, major);
        if (share < 0.02) return a;
        vec4 b = textureLod(map, flatten(p, minor) * scale, level);
        slope = mix(slope, raise(b.rg - 0.5, minor), share);
        return mix(a, b, share);
      }
      varying vec3 vWorld, vPlace;
      varying vec4 vShape, vTint;
      varying float vGlow, vField;
      void main() {
        vec3 toEye = cameraPosition - vWorld;
        float dist = length(toEye);
        vec3 view = toEye / dist;
        vec3 n = normalize(vShape.xyz);
        if (dot(n, view) < -0.25) n = -n;
        vec3 albedo = vTint.rgb;
        float shade = vTint.a;

        // Species grow in patches with a raised edge: some built of cups, some of winding ridges.
        #ifdef REEF_LITE
          float close = 1.0 - smoothstep(40.0, 115.0, dist);
          float blotched = 1.0 - smoothstep(35.0, 75.0, dist);
          unfold(vPlace, n, false);
        #else
          float close = 1.0 - smoothstep(45.0, 160.0, dist);
          float blotched = 1.0 - smoothstep(70.0, 130.0, dist);
          unfold(vPlace, n, dist < 75.0);
        #endif
        vec3 slope, other;
        // Mottled up close; from afar the blotches are lost in the haze.
        vec4 skin = blotched > 0.0 ? mix(vec4(0.5), lay(tile, vPlace, 0.13, other), blotched) : vec4(0.5);
        float field = vField + (skin.a - 0.5) * 0.5;
        float kind = step(0.5, field);
        float seam = 1.0 - smoothstep(0.0, 0.045, abs(field - 0.5));
        vec2 body = vec2(0.42, 0.3);
        slope = vec3(0.0);
        if (close > 0.0) body = (kind > 0.5 ? lay(ridges, vPlace, 0.072, slope) : lay(cups, vPlace, 0.085, slope)).ba;
        float mark = body.y;
        #ifndef REEF_LITE
          // The same again much smaller, for what flies past close by.
          float closer = 1.0 - smoothstep(18.0, 62.0, dist);
          if (closer > 0.0) {
            float pore = lay(cups, vPlace + 5.0, 0.31, other).b;
            slope += other * 0.7 * closer;
            body.x += (pore - 0.42) * 0.55 * closer;
          }
        #endif
        slope -= n * dot(slope, n);
        n = normalize(n - slope * 1.9 * close);
        float relief = mix(0.42, body.x, close);
        albedo *= mix(0.42 + relief * 1.35, 0.66 + relief * 0.72, kind);
        // The two do not have the same colour, and the edge between them is pale and new.
        float grey = dot(albedo, vec3(0.3, 0.5, 0.2));
        albedo = mix(albedo, mix(albedo * vec3(0.72, 1.0, 1.12), vec3(grey) * vec3(1.18, 1.06, 0.86), kind), 0.55);
        albedo += (grey * 0.9 + 0.05) * seam * close * 0.7;
        shade *= mix(1.0, 0.55 + 0.75 * relief, close);
        albedo *= 0.72 + skin.a * 0.56;
        // Nothing lives near the serpent: the corals are bleached stone, dark with slime.
        albedo = mix(albedo, vec3(0.1, 0.12, 0.115) * (0.35 + dot(albedo, vec3(0.7, 0.9, 0.5))), uDread * 0.88);

        float facing = dot(n, KEY_DIR);
        vec3 light = key * keyPower * (max(facing * 0.8 + 0.2, 0.0) * mix(0.55, 1.0, shade));
        light += mix(fillGround, fillSky, n.y * 0.5 + 0.5) * fillPower * shade * shade;
        // Light from behind: a bright edge, and a warm glow through whatever is thin.
        vec3 back = normalize(vec3(SUN_DIR.x, 0.42, SUN_DIR.z));
        light += rim * rimPower * max(dot(n, back), 0.0) * shade;
        float through = max(dot(-view, back), 0.0);
        light += rim * rimPower * vShape.w * (through * through * through * 1.4 + 0.12);
        vec3 c = albedo * light * 0.3183;
        float edge = 1.0 - max(dot(n, view), 0.0);
        edge *= edge;
        edge *= edge * shade;
        if (edge > 0.01) c += lowSky(horizon, reflect(-view, n)) * edge * 0.24;
        // Wet slime: small glints on whatever stands out.
        #ifdef REEF_LITE
        if (close > 0.0)
        #endif
        {
          float glint = dot(n, normalize(view + mix(KEY_DIR, MOON_DIR, uNight)));
          if (glint > 0.85) c += key * keyPower * pow(glint, 42.0) * relief * shade * 0.16;
        }

        // Living light.
        float drift = texture2D(tile, vWorld.xz * 0.011 + 0.4).a;
        vec3 hue = mix(vec3(0.05, 0.95, 0.72), vec3(0.32, 0.36, 1.0), smoothstep(0.38, 0.62, drift));
        // It burns in the cups, along the furrows and at the tips, not in the stone between.
        float grain = mix(1.0, 0.28 + 1.5 * mark + 0.6 * seam, close);
        float burn = min(vGlow * grain, 1.15) * (0.1 + 0.9 * uNight) * (1.0 - 0.6 * uDread);
        #ifndef SOLID
          // Even the plain skin has sparks in it at night.
          burn = max(burn, mark * mark * close * uNight * (1.0 - 0.75 * uDread) * smoothstep(0.42, 0.68, drift) * 0.5);
        #endif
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
        c = inHaze(c, horizon, -view, dist, fogNear, fogFar);
        #ifdef SOLID
          // Amber shines through haze and water alike: here is something hard.
          float beat = 0.86 + 0.14 * sin(uTime * 2.4 + vWorld.y * 0.35);
          // It glows in the furrows; what stands out of them has cooled.
          float off = smoothstep(35.0, 130.0, dist); // from afar it has to warn in time
          float heat = smoothstep(0.3 - 0.22 * off, 0.8 - 0.42 * off, vAmber * 1.25 - (relief - 0.35) * 0.8 * (1.0 - off));
          vec3 ember = mix(vec3(0.75, 0.12, 0.01), vec3(1.2, 0.42, 0.05), heat * heat * heat) * beat * (1.0 + 1.1 * off);
          c = mix(c, ember, heat * (1.0 - 0.45 * smoothstep(90.0, 230.0, dist)) * (vWorld.y < 0.0 ? 0.45 : 1.0));
          gl_FragColor = vec4(c, 1.0 - smoothstep(${(fade?.[0] ?? 0).toFixed(1)}, ${(fade?.[1] ?? 1).toFixed(1)}, dist));
          #include <fog_fragment>
        #else
          gl_FragColor = vec4(c, 1.0);
        #endif
        ${REEF_TAIL}
      }`,
  });
}
