import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export function initView() {
  const canvas = document.getElementById('world');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const camera = new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 200),
    controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = 1.48;
  controls.enablePan = false;
  controls.minZoom = 0.7;
  controls.maxZoom = 5;
  const route = new T.Scene(),
    detail = new T.Scene();
  for (const scene of [route, detail]) {
    scene.background = new T.Color(0xf3dbac);
    scene.add(new T.HemisphereLight(0xfff9ed, 0xf6cb9a, 1.74));
    const sun = new T.DirectionalLight(0xffefdb, 2.35);
    sun.position.set(-10, 17, 9);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 0.1, far: 50 });
    sun.shadow.mapSize.set(1536, 1536);
    sun.shadow.normalBias = 0.022;
    scene.add(sun);
  }
  const materials = {},
    cube = new T.BoxGeometry(),
    sphere = new T.SphereGeometry(1, 12, 8);
  function at(root, o, x, y, z) {
    root.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function part(root, geo, c, x, y, z) {
    const o = new T.Mesh(
      geo,
      (materials[c] ??= new T.MeshStandardMaterial({ color: c, roughness: 0.92, flatShading: true })),
    );
    o.castShadow = true;
    o.receiveShadow = true;
    return at(root, o, x, y, z);
  }
  function block(root, x, y, z, w, h, d, c) {
    let o = part(root, cube, c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function cyl(root, x, y, z, r, h, c, top = 1, n = 14) {
    return part(root, new T.CylinderGeometry(r * top, r, h, n), c, x, y, z);
  }
  function oval(root, x, y, z, a, b, c, col) {
    const o = part(root, sphere, col, x, y, z);
    o.scale.set(a, b, c);
    return o;
  }
  const wood = 0x793d25,
    oak = 0xb46a32,
    sand = 0xe8bb7a,
    ivory = 0xffebbf,
    blue = 0x087c81,
    dark = 0x213a37,
    cloth = 0xfff4ce;
  let rand = 13;
  const rng = () => (rand = (rand * 16807) % 2147483647) / 2147483647;
  function palm(root, x, z, h) {
    const y = 0;
    cyl(root, x, h / 2, z, 0.045 * h, h, wood, 0.55, 7);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      let leaf = oval(
        root,
        x + 0.23 * h * Math.cos(a),
        h + (0.4 - rng()) * 0.1 * h,
        z + 0.23 * h * Math.sin(a),
        0.32 * h,
        0.035 * h,
        0.083 * h,
        i % 2 ? 0x557841 : 0x7d963f,
      );
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = -a;
      leaf.rotation.z = 0.3 - rng() * 0.72;
    }
  }
  function load(root) {
    const sled = at(root, new T.Group(), 0, 0, 0);
    for (const a of [-1, 1]) {
      block(sled, 0, 0.08, 0.52 * a, 2.35, 0.16, 0.15, wood);
      block(sled, 1.24, 0.17, 0.52 * a, 0.45, 0.14, 0.15, wood).rotation.z = 0.48;
    }
    for (let i = -3; i <= 3; i++) block(sled, i * 0.32, 0.22, 0, 0.286, 0.12, 1.35, oak);
    block(sled, 0, 0.705, 0, 1.44, 0.85, 0.91, ivory);
    for (const u of [-0.49, 0.49]) block(sled, u, 0.694, 0, 0.04, 0.9, 0.94, wood);
    return sled;
  }
  block(route, 1, -1.08, 0, 19, 2, 46, sand);
  block(route, -18, -1.28, 0, 19, 2, 46, 0x269897);
  for (let i = 0; i < 62; i++)
    block(route, -8.55 - rng() * 6, -0.27, rng() * 20 - 10, 0.025, 0.01, 0.22 + rng() * 0.85, 0x91d7c7);
  for (let j = 0; j < 14; j++) block(route, -8.46 - j * 0.095, 0.012, 0, 0.089, 0.07, 1, oak);
  for (const side of [-1, 1]) {
    const boat = at(route, new T.Group(), -10.25, -0.07, side * 1.75);
    for (let j = -8; j <= 8; j++) {
      let x = j / 8;
      block(boat, 0, x ** 4 * 0.31, j * 0.17, 0.76 * (1 - x * x) + 0.1, 0.32, 0.169, j % 2 ? wood : oak);
    }
    for (let j = -1; j < 2; j++) block(boat, 0, 0.25, j * 0.57, 0.44, 0.3, 0.49, ivory);
    for (let j = 0; j < 7; j++)
      palm(route, -8.3 + rng() * 2, side * (1.45 + rng() * 5), 0.7 + rng() * 1.35);
  }
  for (let i = 0; i < 125; i++) {
    const x = -6 + rng() * 17,
      z = (i % 2 ? -1 : 1) * (1.6 + rng() * 8);
    if (x > 4 && Math.abs(z) < 4) continue;
    const size = 0.11 + rng() * 0.75;
    cyl(route, x, -0.14, z, size, size * 0.96, i % 3 === 0 ? 0xdb9955 : 0xd8a165, 0.54, 5);
  }
  const ends = [-8.38, -1.5, 0.55, 2.61, 4.65],
    ys = [0, 0, 0.3, 1.05, 1.5];
  const tracks = [],
    roads = [];
  for (let i = 0; i < 4; i++) {
    let x = (ends[i] + ends[i + 1]) / 2;
    tracks.push(block(route, x, 0, 0, 1, 0.14, 1.2, 0xffe5ad));
    roads.push(block(route, x, 0, 0, 1, 1, 1.3, 0xd59e5f));
  }
  const plateau = at(route, new T.Group(), 4.65, 0, 0);
  block(plateau, 9, -1.58, 0, 18, 3.1, 46, sand);
  for (let j = 0; j < 27; j++)
    block(
      plateau,
      2.65,
      0.053 + j * 0.095,
      0,
      5.25 - 0.152 * j,
      0.096,
      5.25 - 0.152 * j,
      [0xf8ddaa, 0xe7c389, 0xefd199][j % 3],
    );
  for (let i = 0; i < 14; i++)
    block(plateau, 0.25 + rng() * 3.5, 0.09, 3.2 + rng(), 0.25, 0.22, 0.3, ivory);
  const marker = at(route, new T.Group(), 0, 0, 0),
    cargo = load(marker);
  cargo.scale.setScalar(0.48);
  cyl(marker, 0, 1, 0, 0.038, 1.05, blue);
  oval(marker, 0, 1.59, 0, 0.205, 0.205, 0.205, blue);
  const terrain = at(detail, new T.Group(), 0, 0, 0);
  block(terrain, 0, -0.34, 0, 80, 0.6, 80, sand);
  block(terrain, 0, -0.045, 0, 60, 0.088, 9, 0xf5cf92);
  for (let i = 0; i < 70; i++)
    cyl(
      terrain,
      rng() * 26 - 13,
      0,
      (i % 2 ? -1 : 1) * (4.6 + rng() * 4),
      0.08 + rng() * 0.4,
      0.16 + rng() * 0.35,
      0xb97f4b,
      0.64,
      6,
    );
  const bar = at(terrain, new T.Group(), 3.1, 0, 0);
  cyl(bar, 0, 0.3, 0, 0.15, 2.55, wood);
  const beam = block(bar, 0, 1.22, 0, 8, 0.145, 0.14, oak);
  for (const y of [1.04, 1.1, 1.37]) cyl(bar, 0, y, 0, 0.165, 0.045, dark);
  const drum = cyl(bar, 0, 0.26, 0, 0.16, 0.26, 0xbf813b);
  const sled = load(terrain),
    line = block(terrain, 0, 0.16, 0, 1, 0.037, 0.037, 0x974918);
  for (const i of [-1, 1])
    block(sled, 1.44, 0.16, i * 0.26, 0.84, 0.04, 0.04, 0x974918).rotation.y = i * 0.73;
  const crew = [];
  for (const r of [3.6, 2.9, 2.2, 1.5, 0.8])
    for (const sign of [1, -1]) {
      const person = at(bar, new T.Group(), r * sign, 0, 0.47 * sign);
      person.rotation.y = sign > 0 ? 0 : Math.PI;
      const skin = crew.length % 3 === 0 ? 0x80412b : 0xa75736;
      const legs = [];
      for (const side of [-1, 1]) {
        const hip = at(person, new T.Group(), side * 0.1, 0.87, 0);
        cyl(hip, 0, -0.205, 0, 0.07, 0.41, skin, 1.12);
        const knee = at(hip, new T.Group(), 0, -0.41, 0);
        cyl(knee, 0, -0.2, 0, 0.049, 0.41, skin, 1.28);
        oval(knee, 0, -0.41, -0.044, 0.065, 0.053, 0.135, skin);
        legs.push({ hip, knee, side });
        cyl(person, 0.181 * side, 1.3, -0.288, 0.052, 0.46, skin).rotation.x = 1.08;
      }
      cyl(person, 0, 1.21, -0.09, 0.14, 0.52, skin, 1.33).rotation.x = -0.33;
      cyl(person, 0, 0.85, 0, 0.217, 0.335, cloth, 0.69);
      cyl(person, 0, 1.012, 0, 0.158, 0.056, sign > 0 ? blue : 0xae3926);
      oval(person, 0, 1.58, -0.18, 0.125, 0.165, 0.135, skin);
      oval(person, 0, 1.68, -0.159, 0.132, 0.088, 0.138, 0x38231a);
      cyl(person, 0, 1.64, -0.18, 0.137, 0.045, cloth);
      crew.push({ person, legs, sign });
    }
  let mode = 0,
    dirty = true;
  function home() {
    camera.position.set(mode ? -4 : -3, mode ? 10 : 11, 18);
    camera.zoom = 1;
    controls.target.set(0, mode ? 0.6 : 0.62, 0);
    controls.update();
    resize();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    let x = mode ? 8.55 : 12.35,
      y = (x * h) / w;
    Object.assign(camera, { left: -x, right: x, top: y, bottom: -y });
    camera.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(canvas);
  controls.addEventListener('change', () => (dirty = true));
  home();
  window.haulView = {
    mode(v) {
      mode = v;
      home();
    },
    home,
    update({ slope, i, t, angle, n, r, travel, grade, arms, barLength }) {
      beam.scale.x = barLength;
      const shift = Math.max(0, (barLength - 8) / 2);
      bar.position.x = 3.1 + shift / 2;
      if (mode) {
        camera.left = -8.55 - shift;
        camera.right = -camera.left;
        camera.top = (camera.right * canvas.clientHeight) / canvas.clientWidth;
        camera.bottom = -camera.top;
        camera.updateProjectionMatrix();
      }
      ys[3] = 0.3 + 7.5 * slope;
      ys[4] = ys[3] + 0.45;
      plateau.position.y = ys[4];
      for (let j = 0; j < 4; j++) {
        const dx = ends[j + 1] - ends[j],
          dy = ys[j + 1] - ys[j],
          mid = (ys[j + 1] + ys[j]) / 2;
        tracks[j].scale.x = Math.hypot(dx, dy) + 0.015;
        tracks[j].rotation.z = Math.atan2(dy, dx);
        tracks[j].position.y = mid;
        const o = roads[j];
        o.scale.x = dx;
        o.scale.y = 2;
        o.position.y = mid - 1.08;
        o.rotation.z = tracks[j].rotation.z;
      }
      marker.position.set(
        ends[i] + (ends[i + 1] - ends[i]) * t,
        ys[i] + (ys[i + 1] - ys[i]) * t + 0.083,
        0,
      );
      marker.rotation.z = tracks[i].rotation.z;
      terrain.rotation.z = Math.atan(grade);
      bar.rotation.y = angle + 0.53;
      drum.scale.x = drum.scale.z = r / 0.16;
      sled.position.set(-5.65 + travel - shift / 2, 0, r);
      line.position.z = r;
      line.scale.x = bar.position.x - sled.position.x - 1.77;
      line.position.x = bar.position.x - line.scale.x / 2;
      crew.forEach(({ person, legs, sign }, j) => {
        person.visible = j < n;
        if (!person.visible) return;
        const r = arms[Math.floor(j / 2)];
        person.position.x = sign * r;
        for (const { hip, knee, side } of legs) {
          const a = (angle * r * 2 * Math.PI) / 0.96 + Math.PI * (side < 0) + j * 0.68;
          hip.rotation.x = 0.31 * Math.sin(a) + 0.12;
          knee.rotation.x = -0.56 * Math.max(0, Math.cos(a));
        }
      });
      dirty = true;
    },
    draw() {
      if (dirty) {
        renderer.render(mode ? detail : route, camera);
        dirty = false;
      }
    },
  };
}
