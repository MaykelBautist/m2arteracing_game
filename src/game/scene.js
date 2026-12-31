import * as THREE from 'three';
import {
  createRallyCar,
  createRallyCarAsync,
  loadPolyPizzaPack,
  createSpectator,
  createObstacleMesh,
} from './models.js';
import { loadSettings, createSettingsUI } from './settings.js';
import { createEffects } from './effects.js';
import { createRallyAudio } from './audio.js';

const STAGE_LENGTH = 1400; // metros del tramo
const DENSITY = { normal: 8, dificil: 10 };
const CAR_GLB_URL = '/models/coche.glb'; // ajusta al nombre exacto en public/models/
const TREE_URLS = ['/models/arbol1.glb', '/models/arbol2.glb']; // ajusta a tus nombres exactos
const BUILDING_URLS = ['/models/building1.glb', '/models/building2.glb'];

function getRoadCurve(d) {
  return Math.sin(d * 0.0085) * 2.1 + Math.sin(d * 0.021) * 1.45 + Math.cos(d * 0.0042) * 1.25;
}

function getPaceNote(distance) {
  if (distance < 35) return { text: 'SALIDA · A FONDO', dir: 'straight', severity: 'normal' };
  if (STAGE_LENGTH - distance < 110) return { text: '¡ÚLTIMOS METROS · META!', dir: 'straight', severity: 'fast' };

  const cAhead = getRoadCurve(distance + 55);
  const turn = (cAhead - getRoadCurve(distance)) * 1.8 + (getRoadCurve(distance + 90) - cAhead) * 1.2;
  const abs = Math.abs(turn);
  const left = turn < 0;
  const dir = left ? 'left' : 'right';

  if (abs > 1.35) return { text: left ? '◀◀ IZQUIERDA 1 (CERRADA)' : 'DERECHA 1 (CERRADA) ▶▶', dir, severity: 'hard' };
  if (abs > 0.72) return { text: left ? '◀ IZQUIERDA 2' : 'DERECHA 2 ▶', dir, severity: 'medium' };
  if (abs > 0.3) return { text: left ? '↙ Izquierda 3' : 'Derecha 3 ↘', dir, severity: 'normal' };
  return { text: '↑ Recta rápida', dir: 'straight', severity: 'fast' };
}

function createArch(color) {
  const group = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: 0x18181b });
  const add = (w, h, d, x, y, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, 0);
    group.add(m);
  };
  add(0.5, 5.4, 0.5, -4.7, 2.7, dark);
  add(0.5, 5.4, 0.5, 4.7, 2.7, dark);
  add(10, 1.25, 0.55, 0, 5.1, new THREE.MeshStandardMaterial({ color }));
  add(9.6, 0.28, 0.6, 0, 5.1, dark);
  return group;
}

export function initGame(container, callbacks = {}) {
  const audio = createRallyAudio();

  const { onHudUpdate, onPaceNote, onFinish, onCountdown } = callbacks;
  const settings = loadSettings();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1f2937);
  scene.fog = new THREE.Fog(0x1f2937, 38, 138);

  const getSize = () => [container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight];
  const [width, height] = getSize();
  const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 260);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  container.appendChild(renderer.domElement);

  const sun = new THREE.DirectionalLight(0xfffbeb, 1.5);
  sun.position.set(18, 26, 14);
  const ambient = new THREE.AmbientLight(0xfde68a, 0.7);
  scene.add(ambient, sun);

  const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.95 });

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 280), std(0x365314));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.25, -60);
  scene.add(ground);

  const mountainGeo = new THREE.ConeGeometry(20, 30, 5);
  const mountainMat = std(0x334155);
  for (let i = -3; i <= 3; i++) {
    const m = new THREE.Mesh(mountainGeo, mountainMat);
    m.position.set(i * 24, 13, -135 - (Math.abs(i) % 2) * 16);
    scene.add(m);
  }

  // Pista, árboles y público
  const SEGMENTS = 30;
  const SEG_LEN = 4.6;
  const roadSegments = [];
  const spectators = [];
  const proceduralTrees = [];
  const buildingSpots = [];
  const roadGeo = new THREE.BoxGeometry(8.8, 0.2, SEG_LEN + 0.4);
  const stripeGeo = new THREE.BoxGeometry(0.28, 0.05, 2.2);
  const curbGeo = new THREE.BoxGeometry(0.68, 0.16, SEG_LEN + 0.2);
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.28, 2.8, 6);
  const crownGeo = new THREE.ConeGeometry(1.4, 3.2, 6);
  const [roadMat, white, red, trunkMat, crownMat] = [0x3f3f46, 0xfafafa, 0xdc2626, 0x5c4033, 0x166534].map(std);
  const crowdColors = [0xef4444, 0x3b82f6, 0xeab308, 0xf97316, 0x10b981, 0xf4f4f5];

  for (let i = 0; i < SEGMENTS; i++) {
    const seg = new THREE.Group();
    const add = (geo, mat, x, y, z = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      seg.add(m);
    };
    add(roadGeo, roadMat, 0, -0.1);
    if (i % 2 === 0) add(stripeGeo, white, 0, 0.03);

    for (const side of [-1, 1]) {
      add(curbGeo, i % 2 === 0 ? red : white, side * 4.7, -0.02);
      if (i < 14 || i % 3 === 0) {
        const person = createSpectator(crowdColors[(i + (side > 0 ? 2 : 0)) % crowdColors.length], i * 0.8);
        person.position.set(side * 6.3, -0.15, side * 0.7);
        seg.add(person);
        spectators.push(person);
      }
      if (i % 3 === 1) {
        const x = side * (13.8 + (i % 4) * 2.1);
        const treeGroup = new THREE.Group();

        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.set(x, 1.2, 0);

        const crown = new THREE.Mesh(crownGeo, crownMat);
        crown.position.set(x, 3.4, 0);

        treeGroup.add(trunk, crown);
        seg.add(treeGroup);

        proceduralTrees.push({
          seg,
          treeGroup,
          x,
          variant: (i + (side > 0 ? 1 : 0)) % 2,
        });
      }
    }

    // Un solo edificio por segmento, separado y alternando lado
    if (i === 4 || i === 16 || i === 28) {
      const bSide = i === 16 ? -1 : 1;
      const bx = bSide * 28; // más atrás/afuera de la pista
      const placeholder = new THREE.Group();
      placeholder.position.set(bx, -0.25, 0);
      seg.add(placeholder);

      buildingSpots.push({
        seg,
        placeholder,
        x: bx,
        side: bSide,
        variant: 1,
      });
    }

    seg.userData.z = 14 - i * SEG_LEN;
    scene.add(seg);
    roadSegments.push(seg);
  }

  const startArch = createArch(0x22c55e);
  const finishArch = createArch(0xeab308);
  scene.add(startArch, finishArch);

  // Obstáculos
  const lanes = [-2.6, 0, 2.6];
  const types = ['cone', 'hay', 'rock', 'mud'];
  const randomLane = () => lanes[Math.floor(Math.random() * lanes.length)];
  const obstacles = [];
  for (let i = 0; i < 10; i++) {
    const type = types[i % types.length];
    const obs = createObstacleMesh(type);
    obs.userData = { type, dist: 55 + i * 38, lane: lanes[i % 3], hitCooldown: 0, active: true };
    scene.add(obs);
    obstacles.push(obs);
  }

  // Coche inicial procedural + reemplazo asíncrono por .glb de Poly Pizza
  const carRig = new THREE.Group();
  scene.add(carRig);

  let rallyCar = createRallyCar(settings.color);
  carRig.add(rallyCar.root);
  let disposed = false;

  createRallyCarAsync(settings.color, {
    url: CAR_GLB_URL,
    targetHeight: 1.45,
    rotationY: Math.PI / 2,
  }).then((glbCar) => {
    if (disposed || !glbCar || glbCar.root === rallyCar.root) return;
    const prev = rallyCar;
    rallyCar = glbCar;
    carRig.remove(prev.root);
    prev.dispose?.();
    carRig.add(rallyCar.root);
    rallyCar.setColor?.(settings.color);
    rallyCar.setBraking?.(mode === 'finished');
  });

  // Árboles de Poly Pizza (reemplaza los conos/troncos en segundo plano)
  loadPolyPizzaPack({
    tree1: { url: TREE_URLS[0], targetHeight: 7.8, groundY: 0 },
    tree2: { url: TREE_URLS[1], targetHeight: 7.2, groundY: 0 },
  }).then(({ tree1, tree2 }) => {
    if (disposed) return;
    const variants = [tree1, tree2].filter(Boolean);
    if (!variants.length) return;

    for (const item of proceduralTrees) {
      const template = variants[item.variant % variants.length];
      const glbTree = template.clone(true);
      glbTree.position.set(item.x, 3.8, 0);
      item.seg.remove(item.treeGroup);
      item.seg.add(glbTree);
    }
  });

  // Edificio estable (building2)
  loadPolyPizzaPack({
    building2: { url: BUILDING_URLS[1], targetHeight: 15, groundY: -0.25 },
  }).then(({ building2 }) => {
    if (disposed || !building2) return;

    buildingSpots.forEach((spot) => {
      const glbBuilding = building2.clone(true);
      const box = new THREE.Box3().setFromObject(glbBuilding);
      if (!box.isEmpty()) {
        glbBuilding.position.y += -0.25 - box.min.y;
      }

      glbBuilding.position.x = spot.x;
      glbBuilding.position.z = 0;
      glbBuilding.rotation.y = spot.side > 0 ? -Math.PI / 2 : Math.PI / 2;

      spot.seg.remove(spot.placeholder);
      spot.seg.add(glbBuilding);
    });
  });

  let mode = 'menu';
  let paused = false;
  let userPaused = false;
  let countdownTimer = 0;
  let speed = 0;
  let distance = 0;
  let elapsedTime = 0;
  let carOffsetX = 0;
  let slipVelocity = 0;
  let shakeTime = 0;
  let hudThrottle = 0;
  let menuAngle = 0;
  let lastPaceText = '';
  const controls = { left: false, right: false, gas: false, brake: false };
  const releaseControls = () => Object.keys(controls).forEach((k) => (controls[k] = false));

  function startRace() {
    mode = 'countdown';
    userPaused = false;
    countdownTimer = 2.6;
    speed = distance = elapsedTime = carOffsetX = slipVelocity = shakeTime = 0;
    lastPaceText = '';
    carRig.position.set(0, 0, 0);
    carRig.rotation.set(0, 0, 0);
    rallyCar.root.position.set(0, 0, 0);
    rallyCar.root.rotation.set(0, 0, 0);
    rallyCar.setBraking(false);
    const total = DENSITY[settings.difficulty] ?? DENSITY.normal;
    obstacles.forEach((obs, i) => {
      Object.assign(obs.userData, { dist: 55 + i * 38, lane: randomLane(), hitCooldown: 0, active: i < total });
    });
    onHudUpdate?.({ speedKmh: 0, time: 0, distanceLeft: STAGE_LENGTH });
  }

  const keys = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'gas', w: 'gas', arrowdown: 'brake', s: 'brake' };
  const onKey = (e) => {
    audio.unlock();
    const control = keys[e.key.toLowerCase()];
    if (control) controls[control] = e.type === 'keydown';
  };
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);

  const handleResize = () => {
    const [w, h] = getSize();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);

  const fx = createEffects({ renderer, scene, sun, ambient, ground, roadMat, car: carRig, obstacles, spectators });

  function applySettings() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.quality));
    handleResize();
    spectators.forEach((p) => (p.visible = Boolean(settings.crowd)));
    rallyCar.setColor(settings.color);
    fx.apply(settings.quality);
  }
  applySettings();
  createSettingsUI(settings, {
    onChange: applySettings,
    onToggle(open) {
      paused = open;
      releaseControls();
    },
  });

  function moveRoad(delta) {
    for (const seg of roadSegments) {
      seg.userData.z += delta;
      if (seg.userData.z > 16) seg.userData.z -= SEGMENTS * SEG_LEN;
    }
  }

  function updateWorld(base, time) {
    const zero = getRoadCurve(base);
    const offsetAt = (d) => (getRoadCurve(d) - zero) * 4.5;

    for (const seg of roadSegments) {
      const d = base - seg.userData.z;
      seg.position.set(offsetAt(d), 0, seg.userData.z);
      seg.rotation.y = (getRoadCurve(d + 6) - getRoadCurve(d - 6)) * 0.34;
    }
    if (settings.crowd) {
      for (const p of spectators) p.position.y = -0.15 + Math.abs(Math.sin(time * 7 + p.userData.phase)) * 0.42;
    }
    for (const [arch, at] of [[startArch, 0], [finishArch, STAGE_LENGTH]]) {
      const z = base - at;
      arch.visible = z > -140 && z < 24;
      arch.position.set(offsetAt(at), 0, z);
    }
    for (const obs of obstacles) {
      const u = obs.userData;
      if (base - u.dist > 16 && base < STAGE_LENGTH - 95) {
        u.dist = base + 130 + Math.random() * 60;
        u.lane = randomLane();
        u.hitCooldown = 0;
      }
      const z = base - u.dist;
      obs.position.set(offsetAt(u.dist) + u.lane, 0, z);
      obs.visible = u.active && u.dist < STAGE_LENGTH - 14 && z > -135 && z < 16;
    }
  }

  function hitObstacle(type) {
    audio.playCrash(type);
    if (type === 'mud') {
      speed *= 0.78;
      slipVelocity += (Math.random() < 0.5 ? -1 : 1) * 5.5;
      return;
    }
    const [factor, min, shake] = { hay: [0.45, 8, 0.25], rock: [0.3, 6, 0.4], cone: [0.55, 10, 0.22] }[type];
    speed = Math.max(speed * factor, min);
    shakeTime = shake;
  }

  let animationId = 0;
  let lastTime = performance.now();

  function animate(now) {
    animationId = requestAnimationFrame(animate);
    if ((paused || userPaused) && (mode === 'racing' || mode === 'countdown')) {
      lastTime = now;
      audio.update({ active: false, speed: 0, gas: false, brake: false });
      return;
    }
    if (now - lastTime < 1000 / settings.fps - 2) return;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    const time = now * 0.001;

    if (mode === 'menu') {
      menuAngle += dt * 0.35;
      updateWorld(4, time);
      camera.position.set(Math.sin(menuAngle) * 6.4, 3.8, Math.cos(menuAngle) * 6.4 + 1.5);
      camera.lookAt(0, 1.1, 0);
      audio.update({ active: false, speed: 0, gas: false, brake: false });
      renderer.render(scene, camera);
      return;
    }

    if (mode === 'countdown') {
      countdownTimer -= dt;
      if (countdownTimer > 0) {
        onCountdown?.(String(Math.ceil(countdownTimer)));
      } else {
        mode = 'racing';
        onCountdown?.('');
      }
    }

    if (mode === 'racing') {
      elapsedTime += dt;
      if (controls.gas) speed = Math.min(speed + 38 * dt, 62);
      else speed = Math.max(speed - (controls.brake ? 54 : 14) * dt, 0);
      rallyCar.setBraking(controls.brake && speed > 1);

      const slope = getRoadCurve(distance + 9) - getRoadCurve(distance);
      const steer = Number(controls.right) - Number(controls.left);
      slipVelocity = THREE.MathUtils.lerp(slipVelocity, -slope * speed * 0.22, Math.min(1, dt * 4));
      carOffsetX = THREE.MathUtils.clamp(carOffsetX + (steer * 12.6 * settings.steer + slipVelocity) * dt, -3.3, 3.3);

      distance += speed * dt;
      moveRoad(speed * dt);

      carRig.position.x = carOffsetX;
      carRig.rotation.z = THREE.MathUtils.lerp(carRig.rotation.z, -steer * 0.12, Math.min(1, dt * 12));
      carRig.rotation.y = THREE.MathUtils.lerp(carRig.rotation.y, -steer * 0.09, Math.min(1, dt * 10));
      rallyCar.wheels?.forEach((w, i) => {
        w.children[0].rotation.x -= speed * dt * 2.3;
        if (i < 2) w.rotation.y = THREE.MathUtils.lerp(w.rotation.y, -steer * 0.32, Math.min(1, dt * 14));
      });

      for (const obs of obstacles) {
        const u = obs.userData;
        if (u.hitCooldown > 0) u.hitCooldown -= dt;
        if (obs.visible && u.hitCooldown <= 0 && Math.abs(u.lane - carOffsetX) < 1.25 && Math.abs(u.dist - distance) < 1.9) {
          u.hitCooldown = 1.2;
          hitObstacle(u.type);
        }
      }

      const note = getPaceNote(distance);
      if (note.text !== lastPaceText) {
        lastPaceText = note.text;
        onPaceNote?.(note);
      }

      hudThrottle += dt;
      if (hudThrottle >= 0.05) {
        hudThrottle = 0;
        onHudUpdate?.({
          speedKmh: Math.round(speed * 3.6),
          time: elapsedTime,
          distanceLeft: Math.max(0, Math.round(STAGE_LENGTH - distance)),
        });
      }

      if (distance >= STAGE_LENGTH) {
        mode = 'finished';
        rallyCar.setBraking(true);
        onFinish?.(elapsedTime);
      }
    } else if (mode === 'finished') {
      speed = Math.max(speed - 24 * dt, 0);
      distance += speed * dt;
      moveRoad(speed * dt);
    }

    updateWorld(distance, time);
    fx.update(dt, speed, distance);

    shakeTime = Math.max(0, shakeTime - dt);
    const sx = shakeTime > 0 ? (Math.random() - 0.5) * 0.5 : 0;
    const sy = shakeTime > 0 ? (Math.random() - 0.5) * 0.38 : 0;

    const fov = 60 + (speed / 62) * 11;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, fov, Math.min(1, dt * 6));
      camera.updateProjectionMatrix();
    }
    camera.position.set(
      THREE.MathUtils.lerp(camera.position.x, carOffsetX * 0.65 + sx, Math.min(1, dt * 9)),
      4.6 + sy,
      9.4
    );
    camera.lookAt(carOffsetX * 0.45, 0.9, -10);

    audio.update({
      active: mode === 'racing' && !paused && !userPaused,
      speed,
      gas: controls.gas,
      brake: controls.brake,
    });
    renderer.render(scene, camera);
  }

  animationId = requestAnimationFrame(animate);

  return {
    startRace,
    setPaused(value) {
      userPaused = value;
      releaseControls();
    },
    goToMenu() {
      mode = 'menu';
      userPaused = false;
      speed = distance = carOffsetX = shakeTime = 0;
      releaseControls();
      carRig.position.set(0, 0, 0);
      carRig.rotation.set(0, 0, 0);
      rallyCar.root.position.set(0, 0, 0);
      rallyCar.root.rotation.set(0, 0, 0);
      rallyCar.setBraking(false);
      onCountdown?.('');
    },
    setControl(name, value) {
      audio.unlock();
      if (name in controls) controls[name] = Boolean(value);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(animationId);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('resize', handleResize);
      rallyCar.dispose?.();
      audio.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}