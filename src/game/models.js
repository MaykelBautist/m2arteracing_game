// src/game/models.js — modelos low-poly procedurales + cargador seguro de .glb (Poly Pizza)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  flatShading: true,
  roughness: 0.65,
});

// Coloca y pinta una pieza
function part(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

const box = (w, h, d, ...a) => part(new THREE.BoxGeometry(w, h, d), ...a);
const cyl = (r1, r2, h, s, ...a) => part(new THREE.CylinderGeometry(r1, r2, h, s), ...a);

// Caja con la cara superior estrechada (cabina y capó con forma)
function wedge(w, h, d, front, back, color, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * 0.85);
      p.setZ(i, p.getZ(i) + (p.getZ(i) < 0 ? front : -back));
    }
  }
  g.computeVertexNormals();
  return part(g, color, 0, y, z);
}

function carBody(color) {
  const dark = 0x18181b;
  const glass = 0x1e3a5f;
  const white = 0xf4f4f5;
  const parts = [
    wedge(1.9, 0.5, 3.8, 0.25, 0.08, color, 0.62, 0),
    wedge(1.62, 0.55, 2.0, 0.6, 0.3, glass, 1.14, 0.15),
    box(1.2, 0.08, 1.05, color, 0, 1.45, 0.3),
    box(0.4, 0.1, 0.45, dark, 0, 1.53, 0.0), // toma de aire
    box(0.36, 0.03, 1.15, white, 0, 0.88, -1.15), // franja del capó
    box(2.0, 0.1, 0.5, dark, 0, 1.38, 1.65), // alerón
    box(1.96, 0.2, 0.25, dark, 0, 0.42, -1.9), // paragolpes
    box(1.96, 0.2, 0.25, dark, 0, 0.42, 1.9),
  ];
  for (const s of [-1, 1]) {
    parts.push(box(0.1, 0.5, 0.3, dark, s * 0.6, 1.12, 1.65));
    parts.push(box(0.04, 0.22, 0.8, white, s * 0.955, 0.66, 0)); // dorsal
    parts.push(box(0.38, 0.16, 0.05, 0xfef9c3, s * 0.6, 0.66, -1.91)); // faros
    parts.push(box(0.32, 0.34, 0.06, dark, s * 0.82, 0.25, 1.72)); // faldillas
    for (const z of [-1.22, 1.22]) {
      parts.push(box(0.14, 0.14, 1.0, dark, s * 0.97, 0.84, z));
    }
  }
  return mergeGeometries(parts);
}

export function createRallyCar(color = 0xeab308) {
  const root = new THREE.Group();
  const bodyGeo = carBody(color);
  const body = new THREE.Mesh(bodyGeo, MAT);
  root.add(body);

  const wheelGeo = mergeGeometries([
    cyl(0.41, 0.41, 0.36, 12, 0x27272a, 0, 0, 0, 0, 0, Math.PI / 2),
    cyl(0.23, 0.23, 0.38, 6, 0xe4e4e7, 0, 0, 0, 0, 0, Math.PI / 2),
  ]);
  const wheels = [
    [-0.98, -1.22],
    [0.98, -1.22],
    [-0.98, 1.22],
    [0.98, 1.22],
  ].map(([x, z]) => {
    const g = new THREE.Group();
    g.position.set(x, 0.41, z);
    g.add(new THREE.Mesh(wheelGeo, MAT));
    root.add(g);
    return g;
  });

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xef4444,
    emissiveIntensity: 0.3,
  });
  const tailGeo = mergeGeometries(
    [-0.62, 0.62].map((x) => new THREE.BoxGeometry(0.46, 0.18, 0.08).translate(x, 0.7, 2.0))
  );
  root.add(new THREE.Mesh(tailGeo, tailMat));

  return {
    root,
    wheels,
    setColor(c) {
      body.geometry.dispose();
      body.geometry = carBody(c);
    },
    setBraking(on) {
      tailMat.emissiveIntensity = on ? 2.5 : 0.3;
    },
    dispose() {
      body.geometry.dispose();
      wheelGeo.dispose();
      tailGeo.dispose();
      tailMat.dispose();
    },
  };
}

const builders = {
  cone: () => [
    box(1.0, 0.1, 1.0, 0x18181b, 0, 0.05),
    cyl(0.09, 0.42, 1.25, 8, 0xf97316, 0, 0.72),
    cyl(0.23, 0.29, 0.22, 8, 0xfafafa, 0, 0.72),
  ],
  hay: () => [
    box(1.75, 0.9, 0.95, 0xd9a520, 0, 0.45),
    box(0.1, 0.94, 0.99, 0x78350f, -0.45, 0.46),
    box(0.1, 0.94, 0.99, 0x78350f, 0.45, 0.46),
  ],
  rock: () =>
    [
      [0.75, 0x57534e, 0, 0.55, 0],
      [0.45, 0x78716c, 0.62, 0.3, 0.25],
      [0.35, 0x44403c, -0.6, 0.22, -0.15],
    ].map(([r, c, x, y, z]) => part(new THREE.DodecahedronGeometry(r, 0), c, x, y, z, x, z)),
  mud: () => [
    cyl(1.2, 1.25, 0.05, 10, 0x451a03, 0, 0.04),
    cyl(0.6, 0.6, 0.05, 8, 0x2a1002, 0.25, 0.055, 0.2),
    cyl(0.3, 0.3, 0.05, 7, 0x451a03, -1.2, 0.04, -0.6),
  ],
};

const cache = {};

export function createObstacleMesh(type) {
  cache[type] ??= mergeGeometries(builders[type]());
  return new THREE.Mesh(cache[type], MAT);
}

export function createSpectator(shirt, phase) {
  cache[shirt] ??= mergeGeometries([
    box(0.16, 0.5, 0.18, 0x1e293b, -0.12, 0.25),
    box(0.16, 0.5, 0.18, 0x1e293b, 0.12, 0.25),
    box(0.48, 0.65, 0.28, shirt, 0, 0.82),
    box(0.12, 0.6, 0.14, shirt, -0.36, 1.25, 0, 0, 0, 0.4),
    box(0.12, 0.6, 0.14, shirt, 0.36, 1.25, 0, 0, 0, -0.4),
    part(new THREE.IcosahedronGeometry(0.22, 0), 0xfcd9a8, 0, 1.38),
  ]);
  const m = new THREE.Mesh(cache[shirt], MAT);
  m.userData.phase = phase;
  return m;
}

// --- Cargador seguro de .glb (Poly Pizza) ---
const gltfLoader = new GLTFLoader();
const glbCache = new Map();

function safeClone(obj) {
  try {
    return cloneSkinned(obj);
  } catch {
    return obj.clone(true);
  }
}

function normalizeModel(root, { targetHeight = null, groundY = 0 } = {}) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const box3 = new THREE.Box3().setFromObject(root);
  if (box3.isEmpty()) return root;

  const size = new THREE.Vector3();
  box3.getSize(size);

  if (targetHeight && size.y > 0) {
    root.scale.multiplyScalar(targetHeight / size.y);
    box3.setFromObject(root);
  }

  root.position.y += groundY - box3.min.y;
  return root;
}

export async function loadGlbAsset(key, url, opts = {}) {
  if (!url) return null;
  if (glbCache.has(key)) {
    return safeClone(glbCache.get(key));
  }

  return new Promise((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const normalized = normalizeModel(gltf.scene, opts);
        glbCache.set(key, normalized);
        resolve(safeClone(normalized));
      },
      undefined,
      (err) => {
        console.warn(`[models.js] Falló ${key} (${url}):`, err);
        resolve(null);
      }
    );
  });
}

export async function loadPolyPizzaPack(paths = {}) {
  const entries = await Promise.all(
    Object.entries(paths).map(async ([key, cfg]) => {
      if (!cfg) return [key, null];
      const { url, ...opts } = typeof cfg === 'string' ? { url: cfg } : cfg;
      const model = await loadGlbAsset(key, url, opts);
      return [key, model];
    })
  );
  return Object.fromEntries(entries);
}

export async function createRallyCarAsync(color = 0xeab308, opts = {}) {
  const fallback = createRallyCar(color);
  const url = opts.url ?? '/models/car.glb';

  const glbCar = await loadGlbAsset(`car:${url}`, url, {
    targetHeight: opts.targetHeight ?? 1.45,
    groundY: 0,
  });

  if (!glbCar) {
    console.warn(`[models.js] No cargó ${url}, se mantiene coche procedural.`);
    return fallback;
  }

  const root = new THREE.Group();
  glbCar.rotation.y = opts.rotationY ?? 0;
  root.add(glbCar);

  return {
    root,
    wheels: [], // el .glb no tiene ruedas separadas en este wrapper
    setColor() {},
    setBraking() {},
    dispose() {
      fallback.dispose();
      glbCar.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material?.dispose();
        }
      });
    },
  };
}