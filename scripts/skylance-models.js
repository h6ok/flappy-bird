/**
 * Render turntables of the SKYLANCE models to PNG for design review.
 * Usage: node scripts/skylance-models.js <outDir> [--size=1280x800]
 *          [--only=lancer,…] [--views=rear,top,…] [--dark]
 *
 * To add a subject, give it a module, a function that returns an Object3D from
 * that module, and optionally its own views. Subjects whose module does not
 * exist in the checkout are skipped.
 */
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { serveStatic } from '../e2e/static-server.js';

/** Camera direction in degrees: 0 looks at the tail (-Z is forward), 90 at the right side. */
const VIEWS = {
  rear: { azimuth: 0, elevation: 14 },
  rearRight: { azimuth: 35, elevation: 20 },
  side: { azimuth: 90, elevation: 4 },
  frontRight: { azimuth: 142, elevation: 18 },
  front: { azimuth: 180, elevation: 8 },
  top: { azimuth: 0.01, elevation: 89, zoom: 0.72 },
  below: { azimuth: 30, elevation: -28 },
};

const lancer = (pose, look = {}) => `(m) => { const s = m.createModel(); s.setPose(${JSON.stringify(pose)}); s.setLook(${JSON.stringify(look)}, 0, 0); return s.root; }`;

/** Enemy machines, seen from the front, where the player meets them. */
const FLEET = 'src/view/enemies/showpiece.js';
const ENEMY_VIEWS = {
  front: { azimuth: 0, elevation: 6 },
  quarter: { azimuth: 38, elevation: 20 },
  back: { azimuth: 215, elevation: 22 },
};
const enemy = (type, options = {}, views = ENEMY_VIEWS) => ({
  module: FLEET, build: `(m) => m.createShowpiece('${type}', ${JSON.stringify(options)})`, views,
});
const OPEN_HEART = Object.fromEntries([
  ['heart', { move: [0, 0, 2] }],
  ...[0, 1, 2, 3, 4, 5].map((i) => [`petal${i}`, { move: [0, 3.4, 0], turn: [1.75, 0, 0] }]),
]);
const OPEN_LANTERN = Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`shutter${i}`, { move: [0, -4.2, -0.3] }]));

const CREATURE_VIEWS = {
  front: { azimuth: 0, elevation: 8 },
  quarter: { azimuth: 38, elevation: 18 },
  side: { azimuth: 90, elevation: 4 },
  back: { azimuth: 205, elevation: 24 },
  top: { azimuth: 0.01, elevation: 80, zoom: 0.8 },
};
/** Creatures of the reef: they face the camera at 0 degrees, nose towards +Z. */
const creature = (kind, options = {}, views = CREATURE_VIEWS) => ({
  module: 'src/view/creatures/showpiece.js', build: `(m) => m.createShowpiece('${kind}', ${JSON.stringify(options)})`, views,
});

const SUBJECTS = {
  lancer: {
    module: 'src/view/ship/model.js',
    build: lancer({}),
    views: {
      ...VIEWS,
      // Close-ups: `at` moves the point looked at, `zoom` narrows the frame.
      tail: { azimuth: 12, elevation: 16, zoom: 1.7, at: [0, 0, 1.6] },
      nozzle: { azimuth: -14, elevation: 6, zoom: 4, at: [0.7, 0, 2] },
      hinge: { azimuth: 40, elevation: 42, zoom: 2.6, at: [1.4, 0.3, 0.4] },
      cockpit: { azimuth: 128, elevation: 28, zoom: 2.8, at: [0, 0.45, -0.6] },
      intake: { azimuth: 158, elevation: 6, zoom: 2.8, at: [0.8, 0, -0.6] },
    },
  },
  lancerBoost: { module: 'src/view/ship/model.js', build: lancer({ fold: -1.12, nozzle: 1 }), views: { rearRight: VIEWS.rearRight, top: VIEWS.top } },
  // Dusted by the valley: the light layer of the air, and fresh from a cloud of spores.
  lancerDusted: { module: 'src/view/ship/model.js', build: lancer({}, { pollen: 0.42 }), views: { rearRight: VIEWS.rearRight, top: VIEWS.top } },
  lancerPollen: { module: 'src/view/ship/model.js', build: lancer({}, { pollen: 1 }), views: { rearRight: VIEWS.rearRight, top: VIEWS.top } },
  // Fresh from a breach, over the glowing reef.
  lancerWet: {
    module: 'src/view/ship/model.js',
    build: lancer({}, { wet: 1, below: [0.05, 0.62, 0.72] }),
    views: { rearRight: VIEWS.rearRight, below: VIEWS.below, hull: { azimuth: 12, elevation: 30, zoom: 1.7, at: [0, 0, 0.6] } },
  },
  lancerBrake: { module: 'src/view/ship/model.js', build: lancer({ fold: 0.16, lift: 0.12, flaps: [0.75, 0.75] }), views: { rear: VIEWS.rear } },
  ...Object.fromEntries(['dart', 'weaver', 'turret', 'skiff', 'gunship', 'aegis', 'interceptor', 'layer', 'mine', 'hoop'].map((type) => [type, enemy(type)])),
  gunshipHurt: enemy('gunship', { damage: 0.7 }, { quarter: ENEMY_VIEWS.quarter }),
  harrow: enemy('harrow'),
  harrowHurt: enemy('harrow', { damage: 0.6, down: ['podLeft'], pose: { doorLeft: { move: [-2.2, 0, 0] }, doorRight: { move: [2.2, 0, 0] }, core: { move: [0, 0, 1.2] } } }, { front: ENEMY_VIEWS.front }),
  warden: enemy('warden', {}, { ...ENEMY_VIEWS, eye: { azimuth: 20, elevation: 8, zoom: 2.6, at: [0, 1, 5] }, lamp: { azimuth: 25, elevation: 10, zoom: 2.6, at: [0, 10, 0] } }),
  wardenLantern: enemy('warden', { damage: 0.2, down: ['batteryLeft', 'batteryRight'], pose: OPEN_LANTERN }, { quarter: ENEMY_VIEWS.quarter }),
  wardenHeart: enemy('warden', { damage: 0.5, down: ['batteryLeft', 'batteryRight', 'lantern'], pose: OPEN_HEART }, { front: ENEMY_VIEWS.front, eye: { azimuth: 20, elevation: 8, zoom: 2.4, at: [0, 1, 5] } }),
  finling: creature('finling', {}, { ...CREATURE_VIEWS, face: { azimuth: 22, elevation: 8, zoom: 3.4, at: [0, 0.05, 0.9] } }),
  anemone: creature('anemone', {}, CREATURE_VIEWS),
  jelly: creature('jelly', {}, CREATURE_VIEWS),
  needle: creature('needle', {}, CREATURE_VIEWS),
  crab: creature('crab', {}, CREATURE_VIEWS),
  wrecker: creature('wrecker', { scale: 0.3 }, CREATURE_VIEWS),
  undertow: creature('undertow', { scale: 0.3, looks: { body: [0, 0, 1, 1], eyes: [0, 0.2, 1.6, 1] } }, {
    ...CREATURE_VIEWS,
    face: { azimuth: 30, elevation: 8, zoom: 9, at: [0, 0, 2] },
    mouth: { azimuth: 4, elevation: -6, zoom: 11, at: [0, -0.5, 4] },
    profile: { azimuth: 90, elevation: 5, zoom: 7, at: [0, 0.5, -1] },
    flank: { azimuth: 70, elevation: 24, zoom: 4.6, at: [0, 0, -34] },
    tail: { azimuth: 60, elevation: 20, zoom: 4.6, at: [0, 0, -138] },
  }),
  undertowRoar: creature('undertow', { scale: 0.3, pose: { jaw: { turn: [0.87, 0, 0] }, jawLeft: { turn: [0.16, -0.36, 0] }, jawRight: { turn: [0.16, 0.36, 0] }, head: { turn: [-0.36, 0, 0] } }, looks: { throat: [0, 0, 1.6, 1], body: [0, 0, 1, 1], eyes: [0, 0.2, 2.4, 1] } }, {
    mouth: { azimuth: 14, elevation: -2, zoom: 9, at: [0, -1.5, 4] },
    face: { azimuth: 38, elevation: 12, zoom: 7, at: [0, 0, 0] },
  }),
  moth: creature('moth', {}, { front: CREATURE_VIEWS.front, quarter: CREATURE_VIEWS.quarter, back: CREATURE_VIEWS.back }),
  borer: creature('borer', { scale: 0.5 }, { ...CREATURE_VIEWS, mouth: { azimuth: 20, elevation: 30, zoom: 3, at: [0, 0, 0] } }),
  pod: creature('pod', {}, { quarter: CREATURE_VIEWS.quarter }),
  spinner: creature('spinner', { scale: 0.8 }, { front: CREATURE_VIEWS.front, face: { azimuth: 20, elevation: 6, zoom: 5, at: [0, 6.2, 0] } }),
  stag: creature('stag', { scale: 0.4 }, CREATURE_VIEWS),
  velvet: creature('velvet', { scale: 0.35 }, { front: CREATURE_VIEWS.front, quarter: CREATURE_VIEWS.quarter, face: { azimuth: 12, elevation: 4, zoom: 4.4, at: [0, 1, 3] }, back: CREATURE_VIEWS.back }),
  shrike: creature('shrike', {}, CREATURE_VIEWS),
  lantern: creature('lantern', {}, { front: CREATURE_VIEWS.front }),
  ray: creature('ray', { scale: 0.7 }, { ...CREATURE_VIEWS, below: { azimuth: 20, elevation: -35 }, face: { azimuth: 25, elevation: -8, zoom: 4, at: [0, 0, 3] } }),
  eel: creature('eel', { scale: 0.6 }, { quarter: CREATURE_VIEWS.quarter, face: { azimuth: 35, elevation: 6, zoom: 5, at: [0, 0, 2] } }),
  mantle: creature('mantle', { scale: 0.3 }, { below: { azimuth: 0.01, elevation: -29 }, face: { azimuth: 18, elevation: -26, zoom: 3.6, at: [0, -3, 6] }, back: { azimuth: 200, elevation: 40 } }),
  nimbus: creature('nimbus', { scale: 0.2 }, { front: { azimuth: 0.01, elevation: -4 }, below: { azimuth: 12, elevation: -30 }, face: { azimuth: 10, elevation: -6, zoom: 3, at: [0, -8, 6] } }),
  finlingFar: creature('finlingFar', {}, { quarter: CREATURE_VIEWS.quarter }),
  finlingGone: creature('finling', { gone: 0.45 }, { quarter: CREATURE_VIEWS.quarter }),
};

const [out = 'test-results/skylance-models', ...flags] = process.argv.slice(2);
const flag = (name) => flags.find((f) => f.startsWith(`--${name}=`))?.split('=')[1];
const [width, height] = (flag('size') ?? '1280x800').split('x').map(Number);
const only = flag('only')?.split(',');
const views = flag('views')?.split(',');
const root = fileURLToPath(new URL('..', import.meta.url));

/** Runs in the page: a studio with a soft sky, a key light and one subject. */
async function openStudio({ width, height, dark, module, build }) {
  const THREE = await import('three');
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  document.body.replaceChildren(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(dark ? 0x10151f : 0x8fa3b8);
  const sky = new THREE.Scene();
  const ball = new THREE.SphereGeometry(50, 32, 24);
  const tint = new Float32Array(ball.attributes.position.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < tint.length / 3; i++) {
    const up = ball.attributes.position.getY(i) / 50;
    if (up > 0) c.setRGB(0.95, 0.95, 0.92).lerp(new THREE.Color(0.25, 0.45, 0.85), Math.min(1, up * 1.4));
    else c.setRGB(0.3, 0.42, 0.48).lerp(new THREE.Color(0.03, 0.09, 0.14), Math.min(1, -up * 2.5));
    c.toArray(tint, i * 3);
  }
  ball.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  sky.add(new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(30, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.6, 4), side: THREE.DoubleSide }));
  panel.position.set(-20, 26, -14);
  panel.lookAt(0, 0, 0);
  sky.add(panel);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(sky, 0.02).texture;

  const source = await import(module);
  const started = performance.now();
  const object = await (0, eval)(build)(source); // `build` comes from the table above
  const built = performance.now() - started;
  object.traverse((mesh) => {
    if (mesh.isMesh && !mesh.material.transparent) mesh.castShadow = mesh.receiveShadow = true;
  });
  scene.add(object);
  const box = new THREE.Box3().setFromObject(object);
  const radius = box.getSize(new THREE.Vector3()).length() / 2;
  const centre = box.getCenter(new THREE.Vector3());

  const key = new THREE.DirectionalLight(0xfff0d8, 3);
  key.position.copy(centre).add(new THREE.Vector3(-0.8, 1.3, 0.5).multiplyScalar(radius * 2));
  key.target.position.copy(centre);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.1, far: radius * 6 });
  scene.add(key, key.target);

  const camera = new THREE.PerspectiveCamera(28, width / height, 0.05, 500);
  window.studio = ({ azimuth, elevation, zoom = 1, at }) => {
    const [a, e] = [azimuth, elevation].map(THREE.MathUtils.degToRad);
    const target = at ? new THREE.Vector3(...at) : centre;
    const distance = (radius * 0.58) / Math.tan(THREE.MathUtils.degToRad(14)) / zoom;
    camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(distance).add(target);
    camera.lookAt(target);
    renderer.render(scene, camera);
  };
  window.studio({ azimuth: 0, elevation: 0 });
  let triangles = 0;
  object.traverse((mesh) => {
    if (mesh.isMesh) triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
  });
  return { triangles, built: Math.round(built) };
}

mkdirSync(out, { recursive: true });
const site = await serveStatic(root, '/');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
// Broken shaders only show up in the console: report them and fail in the end.
const report = (kind, text) => {
  console.error(kind, text);
  process.exitCode = 1;
};
page.on('pageerror', (error) => report('PAGE ERROR', error.message));
page.on('console', (message) => message.type() === 'error' && report('CONSOLE', message.text()));
// The game's page provides the import map; its scripts and styles stay out.
await page.route('**/src/main.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204 }));

for (const [name, subject] of Object.entries(SUBJECTS)) {
  if ((only && !only.includes(name)) || !existsSync(join(root, 'skylance', subject.module))) continue;
  await page.goto(`${site.url}skylance/index.html`);
  const stats = await page.evaluate(openStudio, {
    width, height, dark: flags.includes('--dark'), module: `${site.url}skylance/${subject.module}`, build: subject.build,
  });
  console.log(`${name}: ${stats.triangles} triangles, built in ${stats.built} ms`);
  for (const [view, camera] of Object.entries(subject.views ?? VIEWS)) {
    if (views && !views.includes(view)) continue;
    await page.evaluate((options) => window.studio(options), camera);
    await page.screenshot({ path: join(out, `${name}-${view}.png`) });
  }
}
await browser.close();
site.close();
