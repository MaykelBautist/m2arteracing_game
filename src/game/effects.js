// src/game/effects.js — efectos V2 ligeros: todo se genera por código
import * as THREE from 'three';

// Ruido procedural repetible (sin costuras)
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(a % p, b % p);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(h(xi, yi), h(xi + 1, yi), u),
    THREE.MathUtils.lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
const fbm = (u, v) => noise(u * 8, v * 8, 8) * 0.5 + noise(u * 24, v * 24, 24) * 0.3 + noise(u * 64, v * 64, 64) * 0.2;

function dataTexture(size, pixel) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) data.set(pixel(x / size, y / size), (y * size + x) * 4);
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Textura de color y normal map a partir del mismo ruido
function surface(rx, ry) {
  const s = 1 / 128;
  const map = dataTexture(128, (u, v) => { const c = 140 + fbm(u, v) * 115; return [c, c, c, 255]; });
  map.colorSpace = THREE.SRGBColorSpace;
  const normal = dataTexture(128, (u, v) => {
    const n = new THREE.Vector3((fbm(u, v) - fbm(u + s, v)) * 4, (fbm(u, v) - fbm(u, v + s)) * 4, 1).normalize();
    return [n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128, 255];
  });
  map.repeat.set(rx, ry);
  normal.repeat.set(rx, ry);
  return { map, normal };
}

// Cielo de alto rango dinámico (sirve de fondo y de luz ambiental)
function createSky(horizon) {
  const W = 512, H = 256;
  const data = new Uint16Array(W * H * 4);
  const top = new THREE.Color(0x1d4e89), ground = new THREE.Color(0x2f3b1f), white = new THREE.Color(0xfff1d6);
  const c = new THREE.Color();
  for (let y = 0; y < H; y++) {
    const e = (y / H - 0.5) * 2; // -1 abajo, 1 arriba
    for (let x = 0; x < W; x++) {
      c.copy(horizon).lerp(e > 0 ? top : ground, Math.min(1, Math.abs(e) * 2.5));
      if (e > 0.02) c.lerp(white, Math.max(0, fbm(x / W, (y / H) * 3) - 0.55) * 1.8);
      const sun = Math.exp(-((x / W - 0.82) ** 2 * 900 + (e - 0.2) ** 2 * 250)) * 8;
      data.set([c.r + sun, c.g + sun * 0.8, c.b + sun * 0.5, 1].map(THREE.DataUtils.toHalfFloat), (y * W + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function createEffects({ renderer, scene, sun, ambient, ground, roadMat, car, obstacles, spectators }) {
  const horizon = new THREE.Color(0xc98f6b);
  const sky = createSky(horizon);
  const road = surface(3, 2);
  const grass = surface(40, 44);
  scene.fog.color.copy(horizon);

  // Oclusión ambiental de contacto: mancha suave bajo cada objeto
  const soft = dataTexture(64, (u, v) => [255, 255, 255, Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.5) * 2) * 255]);
  const aoMat = new THREE.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: 0.8, depthWrite: false });
  const aoGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (const [obj, w, d] of [[car, 3.2, 5.4], ...obstacles.map((o) => [o, 2.6, 2])]) {
    const m = new THREE.Mesh(aoGeo, aoMat);
    m.scale.set(w, 1, d);
    m.position.y = 0.08;
    obj.add(m);
  }

  // Sombras suaves (solo en gráficos altos)
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 30, bottom: -18, far: 90 });
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.001;
  sun.shadow.normalBias = 0.03;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  [car, ...obstacles, ...spectators].forEach((o) => o.traverse((m) => { if (m.isMesh && m.material !== aoMat) m.castShadow = true; }));
  scene.traverse((m) => { if (m === ground || m.material === roadMat) m.receiveShadow = true; });

  // Luz volumétrica: haces aditivos
  const beamTex = dataTexture(64, (u, v) => [255, 255, 255, Math.sin(u * Math.PI) ** 3 * v * 255]);
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffd9a0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const beams = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2 + i, 34), beamMat);
    b.position.set(6 + i * 4, 10, -35 - i * 9);
    b.rotation.z = -0.6;
    beams.add(b);
  }

  // Partículas de polvo
  const N = 100;
  const pos = new Float32Array(N * 3).fill(-20);
  const life = new Float32Array(N);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: soft, color: 0xc2a27a, size: 1.1, transparent: true, opacity: 0.4, depthWrite: false }));
  dust.frustumCulled = false;

  // Desenfoque de velocidad simulado: líneas en los laterales
  const lines = new Float32Array(30 * 6);
  for (let i = 0; i < 30; i++) {
    const x = (i % 2 ? 1 : -1) * (5 + hash(i, 1) * 6), y = 0.5 + hash(i, 2) * 5, z = -hash(i, 3) * 40;
    lines.set([x, y, z, x, y, z - 4], i * 6);
  }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(lines, 3));
  const streaks = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  streaks.frustumCulled = false;

  scene.add(beams, dust, streaks);
  let next = 0;

  return {
    apply(quality) {
      const mid = quality >= 1, high = quality >= 1.5;
      scene.background = sky;
      scene.environment = mid ? sky : null;
      ambient.intensity = mid ? 0.25 : 0.7;
      for (const [mat, tex] of [[roadMat, road], [ground.material, grass]]) {
        mat.map = tex.map;
        mat.normalMap = mid ? tex.normal : null;
        mat.needsUpdate = true;
      }
      renderer.shadowMap.enabled = high;
      sun.castShadow = high;
      beams.visible = mid;
      // Color grading
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.domElement.style.filter = mid ? 'saturate(1.15) contrast(1.06) sepia(0.08)' : '';
      scene.traverse((m) => { if (m.material) m.material.needsUpdate = true; });
    },
    update(dt, speed, distance) {
      for (const t of [grass.map, grass.normal]) t.offset.y = (distance * 44 / 280) % 1;
      if (speed > 12) {
        for (let k = 0; k < 2; k++) {
          pos.set([car.position.x + (k ? 0.9 : -0.9) + (Math.random() - 0.5) * 0.3, 0.3, 1.8], next * 3);
          life[next] = 0.6;
          next = (next + 1) % N;
        }
      }
      for (let i = 0; i < N; i++) {
        life[i] -= dt;
        if (life[i] <= 0) pos[i * 3 + 1] = -20;
        else {
          pos[i * 3 + 1] += dt * 1.2;
          pos[i * 3 + 2] += dt * speed * 0.2;
        }
      }
      dustGeo.attributes.position.needsUpdate = true;
      streaks.material.opacity = Math.max(0, (speed - 35) / 27) * 0.35;
      streaks.position.z = (streaks.position.z + speed * dt) % 12;
    },
  };
}