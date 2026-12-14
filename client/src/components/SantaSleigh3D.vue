<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import * as THREE from 'three';

const wrapRef = ref(null);
const canvasHostRef = ref(null);

let renderer = null;
let scene = null;
let camera = null;
let rigGroup = null;
let reindeerParts = [];
let santaArm = null;
let trailPoints = null;
let trailPositions = null;
let trailAges = null;
let animId = null;

// Flight choreography across the whole screen (desktop & mobile)
const flight = {
  x: -240,
  y: 120,
  dir: 1, // 1 = left -> right, -1 = right -> left
  baseYRatio: 0.22,
  ampY: 55,
  phase: 0,
  speed: 82, // px per second
  passIndex: 0,
};

function createGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(255, 252, 224, 1)');
  g.addColorStop(0.35, 'rgba(246, 196, 83, 0.78)');
  g.addColorStop(0.7, 'rgba(246, 196, 83, 0.18)');
  g.addColorStop(1, 'rgba(246, 196, 83, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createReindeer(isRudolph) {
  const deer = new THREE.Group();

  const furMat = new THREE.MeshStandardMaterial({
    color: isRudolph ? 0x9c5a2d : 0x824722,
    roughness: 0.65,
    metalness: 0.05,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xd9a87c,
    roughness: 0.75,
  });
  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x24150d,
    roughness: 0.5,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0xe6c88a,
    roughness: 0.45,
    metalness: 0.15,
  });
  const harnessMat = new THREE.MeshStandardMaterial({
    color: 0xd62839,
    emissive: 0x5c0c14,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xffdf73,
    emissive: 0xf6c453,
    emissiveIntensity: 0.45,
    metalness: 0.85,
    roughness: 0.2,
  });

  // Sculpted torso
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.52, 8, 16), furMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 0.38, 0);
  deer.add(body);

  // Soft chest patch
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), bellyMat);
  chest.position.set(0.22, 0.36, 0);
  deer.add(chest);

  // Tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 8), bellyMat);
  tail.position.set(-0.42, 0.47, 0);
  tail.rotation.z = 0.75;
  deer.add(tail);

  // Neck + Head group (bobs softly while galloping)
  const headGroup = new THREE.Group();
  headGroup.position.set(0.32, 0.56, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.32, 10), furMat);
  neck.rotation.z = -0.4;
  neck.position.set(0.04, 0.08, 0);
  headGroup.add(neck);

  // Red collar + golden bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.03, 8, 16), harnessMat);
  collar.position.set(0.02, 0.02, 0);
  collar.rotation.y = Math.PI / 2;
  collar.rotation.x = 0.4;
  headGroup.add(collar);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), bellMat);
  bell.position.set(0.11, -0.05, 0);
  headGroup.add(bell);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), furMat);
  head.scale.set(1.22, 0.92, 0.9);
  head.position.set(0.17, 0.24, 0);
  headGroup.add(head);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), bellyMat);
  snout.scale.set(1.2, 0.85, 0.85);
  snout.position.set(0.32, 0.21, 0);
  headGroup.add(snout);

  // Glowing red Rudolph nose or dark cute nose
  const noseMat = isRudolph
    ? new THREE.MeshStandardMaterial({
        color: 0xff2a3c,
        emissive: 0xff2a3c,
        emissiveIntensity: 1.9,
        roughness: 0.15,
      })
    : new THREE.MeshStandardMaterial({ color: 0x2a1810, roughness: 0.4 });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(isRudolph ? 0.056 : 0.042, 10, 10), noseMat);
  nose.position.set(0.41, 0.22, 0);
  headGroup.add(nose);

  // Eyes
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
    eye.position.set(0.24, 0.28, side * 0.11);
    headGroup.add(eye);

    // Cute ear
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 8), furMat);
    ear.position.set(0.08, 0.34, side * 0.12);
    ear.rotation.z = 0.5;
    ear.rotation.x = side * 0.4;
    headGroup.add(ear);

    // Branching antlers
    const mainAntler = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.3, 6), antlerMat);
    mainAntler.position.set(0.12, 0.47, side * 0.08);
    mainAntler.rotation.z = 0.25;
    mainAntler.rotation.x = side * 0.32;
    headGroup.add(mainAntler);

    const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.14, 6), antlerMat);
    tine.position.set(0.16, 0.51, side * 0.13);
    tine.rotation.z = -0.45;
    tine.rotation.x = side * 0.25;
    headGroup.add(tine);
  }

  deer.add(headGroup);

  // 4 Articulated Legs (front & back pivot groups for galloping)
  function makeLeg(xPos, zPos) {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 0.28, zPos);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.34, 8), furMat);
    upper.position.y = -0.17;
    pivot.add(upper);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.07, 8), hoofMat);
    hoof.position.y = -0.35;
    pivot.add(hoof);

    deer.add(pivot);
    return pivot;
  }

  const frontLeft = makeLeg(0.24, 0.11);
  const frontRight = makeLeg(0.24, -0.11);
  const backLeft = makeLeg(-0.24, 0.11);
  const backRight = makeLeg(-0.24, -0.11);

  return {
    group: deer,
    headGroup,
    frontLeft,
    frontRight,
    backLeft,
    backRight,
    phaseOffset: isRudolph ? 0 : 1.15,
  };
}

function buildSleighAndSanta() {
  rigGroup = new THREE.Group();
  reindeerParts = [];

  const redMat = new THREE.MeshStandardMaterial({
    color: 0xc91e32,
    emissive: 0x3b070e,
    emissiveIntensity: 0.25,
    roughness: 0.3,
    metalness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffdf73,
    emissive: 0x8a5a08,
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.2,
  });
  const whiteFurMat = new THREE.MeshStandardMaterial({
    color: 0xfefefe,
    roughness: 0.82,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffd1b3,
    roughness: 0.6,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d24,
    roughness: 0.5,
  });

  // ==================== 1. 3D SLEIGH ====================
  const sleigh = new THREE.Group();
  sleigh.position.set(-1.35, 0, 0);

  // Sleigh base & cabin walls
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.86), redMat);
  floor.position.set(0, 0.24, 0);
  sleigh.add(floor);

  const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.88), redMat);
  backRest.position.set(-0.68, 0.58, 0);
  backRest.rotation.z = 0.22;
  sleigh.add(backRest);

  const frontDash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.86), redMat);
  frontDash.position.set(0.7, 0.48, 0);
  frontDash.rotation.z = -0.35;
  sleigh.add(frontDash);

  for (const side of [-1, 1]) {
    const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.38, 0.08), redMat);
    sidePanel.position.set(0, 0.44, side * 0.42);
    sleigh.add(sidePanel);

    const trimRail = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.055, 0.1), goldMat);
    trimRail.position.set(0, 0.64, side * 0.42);
    sleigh.add(trimRail);

    // Curved golden ski runner underneath
    const runnerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.98, 0.06, side * 0.38),
      new THREE.Vector3(-0.2, 0.02, side * 0.38),
      new THREE.Vector3(0.68, 0.04, side * 0.38),
      new THREE.Vector3(1.06, 0.26, side * 0.38),
      new THREE.Vector3(0.96, 0.42, side * 0.38),
    ]);
    const runner = new THREE.Mesh(new THREE.TubeGeometry(runnerCurve, 28, 0.034, 8, false), goldMat);
    sleigh.add(runner);

    // Struts connecting runners to sleigh floor
    for (const sx of [-0.5, 0.42]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 8), goldMat);
      strut.position.set(sx, 0.13, side * 0.38);
      sleigh.add(strut);
    }
  }

  // Toy sack & mini gift boxes in back of sleigh
  const sack = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0x8e202c, roughness: 0.78 })
  );
  sack.scale.set(0.9, 1.12, 1.05);
  sack.position.set(-0.36, 0.68, 0);
  sleigh.add(sack);

  const giftColors = [0x22c55e, 0x38bdf8, 0xfacc15];
  const giftPos = [
    [-0.45, 0.94, 0.16],
    [-0.24, 0.98, -0.14],
    [-0.52, 0.72, -0.22],
  ];
  giftPos.forEach((gp, idx) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: giftColors[idx], roughness: 0.35 })
    );
    box.position.set(gp[0], gp[1], gp[2]);
    box.rotation.set(0.2 * idx, 0.4 * idx, 0.15);
    sleigh.add(box);
  });

  // ==================== 2. 3D SANTA CLAUS ====================
  const santa = new THREE.Group();
  santa.position.set(0.2, 0.54, 0);

  // Round belly torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 16), redMat);
  torso.scale.set(1, 1.08, 0.95);
  torso.position.y = 0.22;
  santa.add(torso);

  // Black belt + gold buckle
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 20), darkMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.18;
  santa.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.11), goldMat);
  buckle.position.set(0.28, 0.18, 0);
  santa.add(buckle);

  // White fur collar
  const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 8, 16), whiteFurMat);
  furCollar.rotation.x = Math.PI / 2;
  furCollar.position.y = 0.48;
  santa.add(furCollar);

  // Head + rosy nose + fluffy beard
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), skinMat);
  head.position.set(0.02, 0.64, 0);
  santa.add(head);

  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 14), whiteFurMat);
  beard.scale.set(0.95, 1.05, 0.95);
  beard.position.set(0.11, 0.55, 0);
  santa.add(beard);

  const santaNose = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xf47b7b, roughness: 0.45 })
  );
  santaNose.position.set(0.19, 0.64, 0);
  santa.add(santaNose);

  // Santa Hat + Pom-Pom
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.048, 8, 16), whiteFurMat);
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.set(0.01, 0.77, 0);
  santa.add(hatBrim);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 14), redMat);
  hatCone.position.set(-0.06, 0.95, 0);
  hatCone.rotation.z = 0.42;
  santa.add(hatCone);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), whiteFurMat);
  pom.position.set(-0.18, 1.12, 0);
  santa.add(pom);

  // Waving arm holding cheer
  santaArm = new THREE.Group();
  santaArm.position.set(0.08, 0.42, 0.24);
  const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 6, 10), redMat);
  armMesh.position.set(0.08, 0.12, 0.06);
  armMesh.rotation.z = -0.65;
  santaArm.add(armMesh);
  const mitten = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), whiteFurMat);
  mitten.position.set(0.2, 0.23, 0.08);
  santaArm.add(mitten);
  santa.add(santaArm);

  // Reins arm on far side
  const reinArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 6, 10), redMat);
  reinArm.position.set(0.2, 0.36, -0.2);
  reinArm.rotation.z = -1.1;
  santa.add(reinArm);

  sleigh.add(santa);
  rigGroup.add(sleigh);

  // ==================== 3. TWO 3D REINDEER PULLING ====================
  const rearDeer = createReindeer(false);
  rearDeer.group.position.set(0.55, 0.08, 0.14);
  rearDeer.group.scale.setScalar(0.94);
  rigGroup.add(rearDeer.group);
  reindeerParts.push(rearDeer);

  const leadRudolph = createReindeer(true);
  leadRudolph.group.position.set(1.75, 0.14, -0.1);
  leadRudolph.group.scale.setScalar(1.0);
  rigGroup.add(leadRudolph.group);
  reindeerParts.push(leadRudolph);

  // ==================== 4. GOLDEN GLOWING REINS ====================
  for (const zOff of [-0.14, 0.16]) {
    const reinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.85, 0.85, zOff),
      new THREE.Vector3(-0.08, 0.56, zOff * 0.9),
      new THREE.Vector3(0.85, 0.62, 0.14 + zOff * 0.4),
      new THREE.Vector3(2.02, 0.72, -0.1 + zOff * 0.4),
    ]);
    const rein = new THREE.Mesh(new THREE.TubeGeometry(reinCurve, 28, 0.015, 6, false), goldMat);
    rigGroup.add(rein);
  }

  // ==================== 5. MAGICAL STARDUST TRAIL BEHIND SLEIGH ====================
  const trailCount = 34;
  trailPositions = new Float32Array(trailCount * 3);
  trailAges = new Float32Array(trailCount);
  for (let i = 0; i < trailCount; i += 1) {
    trailAges[i] = i / trailCount;
    trailPositions[i * 3] = -2.2 - trailAges[i] * 2.2;
    trailPositions[i * 3 + 1] = 0.18 + (Math.random() - 0.5) * 0.55;
    trailPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.55;
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  const trailMat = new THREE.PointsMaterial({
    map: createGlowTexture(),
    color: 0xffe380,
    size: 0.24,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  trailPoints = new THREE.Points(trailGeo, trailMat);
  rigGroup.add(trailPoints);

  // Subtle heroic 3/4 viewing angle so all 3D depth shines
  rigGroup.rotation.y = 0.22;
  rigGroup.position.set(-0.08, -0.22, 0);
  scene.add(rigGroup);
}

function initFlightPass(initial = false) {
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const isMobile = vw < 640;

  // Alternate flying across top, upper-middle, middle, and lower-middle sky so Santa covers the whole screen
  const laneRatios = [0.14, 0.42, 0.26, 0.62, 0.18, 0.52];
  flight.baseYRatio = laneRatios[flight.passIndex % laneRatios.length];
  flight.ampY = isMobile ? 32 : 52;
  flight.speed = isMobile ? 64 : 88;
  flight.dir = flight.passIndex % 2 === 0 ? 1 : -1;
  flight.phase = Math.random() * Math.PI * 2;
  flight.x = initial
    ? -190
    : flight.dir === 1
      ? -250
      : vw + 60;
  flight.y = Math.max(55, Math.min(vh - 125, vh * flight.baseYRatio));
}

function initThree() {
  const host = canvasHostRef.value;
  if (!host) return;

  const w = host.clientWidth || 230;
  const h = host.clientHeight || 120;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
  camera.position.set(0, 0.65, 7.6);
  camera.lookAt(0.1, 0.2, 0);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  host.innerHTML = '';
  host.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xe0f2fe, 0.95));

  const hemi = new THREE.HemisphereLight(0xfff7dc, 0x102838, 0.85);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff1c9, 1.55);
  key.position.set(4, 6, 6);
  scene.add(key);

  const rudolphGlow = new THREE.PointLight(0xff3b4e, 1.8, 4.5);
  rudolphGlow.position.set(2.3, 0.6, 0.3);
  scene.add(rudolphGlow);

  buildSleighAndSanta();
  initFlightPass(true);

  const clock = new THREE.Clock();

  const animate = () => {
    animId = requestAnimationFrame(animate);
    if (document.hidden) {
      clock.getDelta();
      return;
    }

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();

    // 1. Animate reindeer galloping & Santa waving in 3D
    for (const d of reindeerParts) {
      const g = t * 7.8 + d.phaseOffset;
      const frontSwing = Math.sin(g) * 0.68;
      const backSwing = -Math.sin(g + 0.5) * 0.65;
      d.frontLeft.rotation.z = frontSwing;
      d.frontRight.rotation.z = Math.sin(g + 0.4) * 0.68;
      d.backLeft.rotation.z = backSwing;
      d.backRight.rotation.z = -Math.sin(g + 0.9) * 0.65;
      d.group.position.y = 0.1 + Math.sin(g) * 0.065;
      d.headGroup.rotation.z = Math.sin(g - 0.5) * 0.1;
    }

    if (santaArm) {
      santaArm.rotation.z = Math.sin(t * 4.5) * 0.32;
    }

    if (rigGroup) {
      // Gentle airborne float
      rigGroup.position.y = -0.22 + Math.sin(t * 2.4) * 0.06;
    }

    // 2. Animate sparkling golden trail flowing behind the sleigh
    if (trailPoints && trailPositions && trailAges) {
      const count = trailAges.length;
      for (let i = 0; i < count; i += 1) {
        trailAges[i] += dt * 0.85;
        if (trailAges[i] >= 1) {
          trailAges[i] -= 1;
          trailPositions[i * 3 + 1] = 0.12 + (Math.random() - 0.5) * 0.42;
          trailPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.48;
        }
        trailPositions[i * 3] = -2.15 - trailAges[i] * 2.55;
        trailPositions[i * 3 + 1] += Math.sin(t * 4 + i) * dt * 0.12;
      }
      trailPoints.geometry.attributes.position.needsUpdate = true;
    }

    // 3. Glide across the entire viewport smoothly
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    flight.x += flight.dir * flight.speed * dt;
    const waveArg = t * 1.15 + flight.phase;
    const waveY = Math.sin(waveArg) * flight.ampY;
    const slopeY = Math.cos(waveArg) * flight.ampY * 1.15;
    flight.y = Math.max(48, Math.min(vh - 115, vh * flight.baseYRatio + waveY));

    // Tilt subtly along flight tangent
    const tiltDeg = Math.max(-13, Math.min(13, (slopeY / Math.max(40, flight.speed)) * 12));

    if (wrapRef.value) {
      const flipX = flight.dir === 1 ? 1 : -1;
      wrapRef.value.style.transform = `translate3d(${flight.x.toFixed(1)}px, ${flight.y.toFixed(1)}px, 0) scaleX(${flipX}) rotate(${tiltDeg.toFixed(2)}deg)`;
    }

    if ((flight.dir === 1 && flight.x > vw + 100) || (flight.dir === -1 && flight.x < -280)) {
      flight.passIndex += 1;
      initFlightPass(false);
    }

    renderer.render(scene, camera);
  };

  animate();
}

onMounted(() => {
  initThree();
});

onUnmounted(() => {
  if (animId) cancelAnimationFrame(animId);
  if (scene) {
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
  }
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }
});
</script>

<template>
  <div class="santa-sky-layer" aria-hidden="true">
    <div ref="wrapRef" class="santa-sleigh-floater">
      <div ref="canvasHostRef" class="santa-sleigh-canvas"></div>
    </div>
  </div>
</template>

<style scoped>
.santa-sky-layer {
  position: fixed;
  inset: 0;
  z-index: 20;
  pointer-events: none;
  overflow: hidden;
}

.santa-sleigh-floater {
  position: absolute;
  top: 0;
  left: 0;
  width: 215px;
  height: 112px;
  will-change: transform;
  filter: drop-shadow(0 8px 18px rgba(0, 0, 0, 0.35)) drop-shadow(0 0 14px rgba(246, 196, 83, 0.25));
}

.santa-sleigh-canvas {
  width: 100%;
  height: 100%;
}

.santa-sleigh-canvas :deep(canvas) {
  width: 100% !important;
  height: 100% !important;
  display: block;
}

@media (max-width: 640px) {
  .santa-sleigh-floater {
    width: 152px;
    height: 82px;
  }
}
</style>
