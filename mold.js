import * as T from './three.module.js';

const steel = new T.MeshStandardMaterial({color: 0x91a2af, metalness: .88, roughness: .28});
const groundSteel = new T.MeshStandardMaterial({color: 0xc7d1d5, metalness: .83, roughness: .24});
const toolSteel = new T.MeshStandardMaterial({color: 0x687e8c, metalness: .8, roughness: .28});
const blackOxide = new T.MeshStandardMaterial({color: 0x34414a, metalness: .62, roughness: .36});
const bore = new T.MeshStandardMaterial({color: 0x10191f, metalness: .35, roughness: .58});
const brass = new T.MeshStandardMaterial({color: 0xa17642, metalness: .76, roughness: .29});
const polymer = new T.MeshPhysicalMaterial({color: 0xdd5220, roughness: .36, clearcoat: .28});
const corners = [[-1.18,-1.35], [-1.18,1.35], [1.18,-1.35], [1.18,1.35]];

function rounded(path, width, height, radius) {
  const x = width / 2, y = height / 2, r = radius;
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y);
  path.quadraticCurveTo(x, -y, x, -y + r);
  path.lineTo(x, y - r);
  path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y);
  path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, -y + r);
  path.quadraticCurveTo(-x, -y, -x + r, -y);
  return path;
}

function diskHole(x, y, radius) {
  return new T.Path().absarc(x, y, radius, 0, Math.PI * 2, true);
}

function mesh(parent, geometry, material, x, y, z) {
  const result = new T.Mesh(geometry, material);
  result.position.set(x, y, z);
  parent.add(result);
  return result;
}

function plate(parent, width, height, depth, z, material, options = {}) {
  const shape = rounded(new T.Shape(), width, height, options.radius ?? .10);
  shape.holes.push(...(options.holes ?? []));
  const edge = options.edge ?? .027;
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: depth - 2 * edge, bevelEnabled: true, bevelSegments: 2,
    bevelSize: edge, bevelThickness: edge, curveSegments: 12,
  });
  return mesh(parent, geometry, material, 0, 0, z - depth + edge);
}

function turned(parent, x, y, z, radius, length, material, tip = radius, sides = 32) {
  const result = mesh(parent, new T.CylinderGeometry(tip, radius, length, sides), material, x, y, z);
  result.rotation.x = Math.PI / 2;
  return result;
}

function ring(parent, x, y, z, outer, inner, depth, material, sides = 40) {
  const shape = new T.Shape().absarc(0, 0, outer, 0, Math.PI * 2);
  shape.holes.push(diskHole(0, 0, inner));
  const geometry = new T.ExtrudeGeometry(shape, {depth, bevelEnabled: false, curveSegments: sides / 2});
  return mesh(parent, geometry, material, x, y, z);
}

function socketScrew(parent, x, y, z) {
  turned(parent, x, y, z - .057, .098, .04, bore);
  ring(parent, x, y, z - .060, .077, .043, .035, groundSteel, 24);
  turned(parent, x, y, z - .05, .044, .024, bore, .044, 6);
}

function coolingCouplers(half, side) {
  for (const y of [-.8, -.4]) {
    const port = new T.Group();
    port.position.set(side * 1.44, y, -.40);
    port.rotation.y = side * Math.PI / 2;
    half.add(port);
    turned(port, 0, 0, .022, .13, .095, blackOxide);
    turned(port, 0, 0, .084, .098, .060, brass, .098, 6);
    turned(port, 0, 0, .154, .067, .105, brass);
    ring(port, 0, 0, .205, .073, .039, .016, groundSteel);
    turned(port, 0, 0, .199, .039, .01, bore);
  }
}

function buildHalf(isCavity) {
  const half = new T.Group();
  half.rotation.y = isCavity ? Math.PI / 2 : -Math.PI / 2;
  const mountingZ = isCavity ? -.90 : -1.17;
  plate(half, 3.22, 3.56, .21, mountingZ, blackOxide);
  if (isCavity) {
    plate(half, 2.85, 3.18, .39, -.52, steel);
  } else {
    const pinClearance = corners.map(([x,y]) => diskHole(x, y, .128));
    plate(half, 2.84, 3.18, .41, -.48, toolSteel, {holes: pinClearance, edge: .02});
    for (const x of [-1.13, 1.13]) {
      const spacer = mesh(half, new T.BoxGeometry(.48, 3.04, .50), blackOxide, x, 0, -.94);
      spacer.add(new T.LineSegments(new T.EdgesGeometry(spacer.geometry), new T.LineBasicMaterial({color: 0x46515a})));
    }
    plate(half, 1.62, 2.70, .17, -.91, steel);
    plate(half, 1.62, 2.70, .12, -1.08, toolSteel);
  }

  const opening = rounded(new T.Path(), 1.80, 2.24, .24);
  const guideHoles = corners.map(([x,y]) => diskHole(x, y, .141));
  const screwPositions = [[-.55, -1.34], [.55, -1.34], [-.55, 1.34], [.55, 1.34]];
  const holes = [...guideHoles, ...screwPositions.map(([x,y]) => diskHole(x, y, .086))];
  if (isCavity) holes.push(opening);
  plate(half, 2.84, 3.18, .49, 0, steel, {holes, edge: .019});
  screwPositions.forEach(([x,y]) => socketScrew(half, x, y, 0));

  if (isCavity) {
    plate(half, 1.77, 2.21, .079, -.425, toolSteel, {radius: .22, edge: .014});
    for (const y of [-.72, -.36, 0, .36, .72]) {
      mesh(half, new T.BoxGeometry(1.25, .012, .004), steel, 0, y, -.425);
    }
    turned(half, 0, 0, -.401, .125, .055, groundSteel, .073);
    turned(half, 0, 0, -.372, .043, .007, bore);
    const locator = ring(half, 0, 0, mountingZ - .22, .43, .19, .10, groundSteel);
    locator.rotation.y = Math.PI;
  } else {
    plate(half, 1.71, 2.15, .10, .08, toolSteel, {radius: .21, edge: .019});
    plate(half, 1.55, 1.99, .31, .373, groundSteel, {radius: .20, edge: .036});
    for (const x of [-.53, .53]) for (const y of [-.72, .72]) {
      ring(half, x, y, .365, .080, .064, .009, toolSteel);
      turned(half, x, y, .369, .063, .010, groundSteel);
    }
  }

  for (const [x, y] of corners) {
    ring(half, x, y, -.11, .153, .105, .091, groundSteel);
    if (isCavity) {
      turned(half, x, y, .327, .098, .84, groundSteel);
      turned(half, x, y, .782, .098, .069, groundSteel, .068);
    } else {
      turned(half, x, y, -.88, .104, .01, bore);
    }
  }
  coolingCouplers(half, isCavity ? -1 : 1);
  return half;
}

function makePart() {
  const part = new T.Group();
  const rim = rounded(new T.Path(), 1.58, 2.02, .21);
  plate(part, 1.72, 2.15, .29, .25, polymer, {holes: [rim], radius: .24, edge: .015});
  plate(part, 1.72, 2.15, .067, .302, polymer, {radius: .24, edge: .017});
  plate(part, 1.77, 2.21, .052, .004, polymer, {holes: [rim], radius: .25, edge: .009});
  return part;
}

function studioEnvironment(renderer) {
  const image = document.createElement('canvas');
  image.width = 512;
  image.height = 256;
  const context = image.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, 0, image.height);
  gradient.addColorStop(0, '#7a8490');
  gradient.addColorStop(.43, '#384657');
  gradient.addColorStop(.64, '#202b36');
  gradient.addColorStop(1, '#0f151a');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 512, 256);
  context.fillStyle = '#f3f8ff';
  context.fillRect(31, 30, 127, 45);
  context.fillRect(292, 40, 48, 111);
  context.fillStyle = '#b4ceed';
  context.fillRect(426, 56, 38, 96);
  context.fillStyle = '#dcb393';
  context.fillRect(201, 73, 19, 92);

  const texture = new T.CanvasTexture(image);
  texture.colorSpace = T.SRGBColorSpace;
  texture.mapping = T.EquirectangularReflectionMapping;
  const generator = new T.PMREMGenerator(renderer);
  const environment = generator.fromEquirectangular(texture);
  generator.dispose();
  texture.dispose();
  return environment;
}

function addFloor(scene) {
  const surface = new T.MeshStandardMaterial({color: 0x101a22, roughness: .95});
  const floor = mesh(scene, new T.PlaneGeometry(100,100), surface, 0, -1.84, 0);
  floor.rotation.x = -Math.PI / 2;

  const image = document.createElement('canvas');
  image.width = image.height = 128;
  const context = image.getContext('2d');
  const gradient = context.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0, 'rgba(0,0,0,.9)');
  gradient.addColorStop(.55, 'rgba(0,0,0,.46)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0,0,128,128);
  const material = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(image), transparent: true, depthWrite: false,
  });
  return [-1, 1].map(() => {
    const shadow = mesh(scene, new T.PlaneGeometry(3.7,4.9), material, 0, -1.831, 0);
    shadow.rotation.x = -Math.PI / 2;
    return shadow;
  });
}

export function setupMold(view, hero, label) {
  const {scene, renderer, camera, group, c: canvas} = view;
  scene.background = new T.Color(0x111c25);
  scene.fog = new T.FogExp2(0x111c25, .074);
  scene.environment = studioEnvironment(renderer).texture;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  const shadows = addFloor(scene);

  const cavity = buildHalf(true);
  const core = buildHalf(false);
  const part = makePart();
  group.add(cavity, core, part);
  const target = new T.Vector2();
  const orbit = new T.Vector2();
  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    const bounds = hero.getBoundingClientRect();
    target.set((event.clientX - bounds.left) / bounds.width - .5,
      (event.clientY - bounds.top) / bounds.height - .5);
  });
  hero.addEventListener('pointerleave', () => target.set(0, 0));

  const smooth = (time, from, to) => T.MathUtils.smoothstep(time, from, to);
  view.update = (time, paused) => {
    const phase = time % 12;
    const open = smooth(phase, 1.15, 3.55) - smooth(phase, 9.9, 11.8);
    const eject = smooth(phase, 5.35, 6.50);
    const drop = smooth(phase, 6.85, 8.30);
    cavity.position.x = -.024 - 1.8 * open;
    core.position.x = .024 + 1.8 * open;
    shadows[0].position.x = cavity.position.x - .53;
    shadows[1].position.x = core.position.x + .69;
    part.position.set(core.position.x + .054 - .88 * eject, -2.9 * drop, 0);
    part.rotation.set(0, -Math.PI / 2, .24 * drop);
    part.visible = phase >= 1.70 && phase < 8.10;
    const stage = phase < 1.15 || phase >= 11.8 ? '금형 닫힘'
      : phase < 5.35 ? '금형 개방'
      : phase < 8.3 ? '성형품 취출' : '복귀';
    if (label.textContent !== stage) label.textContent = stage;

    if (!paused) orbit.lerp(target, .07);
    const turn = smooth(phase, 3.85, 5.6) - smooth(phase, 8, 10.2);
    const angle = .41 - .89 * turn + orbit.x * .15;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === 0 || h === 0) return;
    const compact = w < 850;
    const distance = compact ? Math.max(10.5, 12.8 * h / w) : Math.max(12, 19.4 * h / w);
    camera.position.set(Math.sin(angle) * distance, distance * (.25 + orbit.y * .08), Math.cos(angle) * distance);
    camera.lookAt(0, .10, 0);
    camera.setViewOffset(w, h, compact ? 0 : -Math.min(w * .19, h * .47),
      compact ? Math.min(h * .19, w * .33) : -h * .015, w, h);
  };
}
