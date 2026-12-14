<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue';
import * as THREE from 'three';

const props = defineProps({
  theme: {
    type: String,
    default: 'classic', // 'classic' | 'snow' | 'royal' | 'rose'
  },
  lightsLit: {
    type: Boolean,
    default: true,
  },
  speed: {
    type: String,
    default: 'normal', // 'slow' | 'normal' | 'fast'
  },
  interactive: {
    type: Boolean,
    default: true,
  },
  photos: {
    type: Array,
    default: () => [],
  },
  photosVisible: {
    type: Boolean,
    default: true,
  },
  highlightedPhotoIndex: {
    type: Number,
    default: -1,
  },
  disperse: {
    type: Boolean,
    default: false,
  },
  handPos: {
    type: Object,
    default: () => ({ x: 0, y: 0, active: false }),
  },
  fullViewport: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['tree-click', 'photo-click']);

const containerRef = ref(null);
const hoveringPhoto = ref(false);

const THEME_PALETTES = {
  classic: {
    foliageTop: 0x22995d,
    foliageBottom: 0x0c4a2e,
    snowTint: 0xe6f7ff,
    star: 0xffdf73,
    garland: 0xf6c453,
    baubles: [0xe63946, 0xffca3a, 0x4cc9f0, 0xf8fafc, 0xff758f],
    bulbs: [0xffd166, 0xff595e, 0x8ac926, 0x4cc9f0, 0xfff3b0],
    gifts: [0xd62839, 0x1d70a2, 0xf6c453, 0x1f8a5b, 0x9b5de5],
    sparkle: 0xffe89e,
  },
  snow: {
    foliageTop: 0x8fd3f4,
    foliageBottom: 0x2b6285,
    snowTint: 0xffffff,
    star: 0xffffff,
    garland: 0xe0f2fe,
    baubles: [0x38bdf8, 0xfef08a, 0xf472b6, 0xffffff, 0x818cf8],
    bulbs: [0xe0f2fe, 0x7dd3fc, 0xfef08a, 0xffffff, 0xc4b5fd],
    gifts: [0x0284c7, 0xe11d48, 0xf59e0b, 0x6366f1, 0x14b8a6],
    sparkle: 0xe0f2fe,
  },
  royal: {
    foliageTop: 0xf4c553,
    foliageBottom: 0x7c530e,
    snowTint: 0xfff7d6,
    star: 0xfff5b8,
    garland: 0xfff1a8,
    baubles: [0xd62839, 0xfffbeb, 0xf59e0b, 0xbe123c, 0xfde047],
    bulbs: [0xfff3b0, 0xfbbf24, 0xff6b6b, 0xffffff, 0xfde68a],
    gifts: [0xb91c1c, 0x1e293b, 0xd97706, 0x7f1d1d, 0xf59e0b],
    sparkle: 0xfff0a6,
  },
  rose: {
    foliageTop: 0xf497b6,
    foliageBottom: 0x8d2b57,
    snowTint: 0xffeef4,
    star: 0xffe8a3,
    garland: 0xfde2e4,
    baubles: [0xffffff, 0xf6c453, 0xf43f5e, 0xfbcfe8, 0xc084fc],
    bulbs: [0xffd6e7, 0xffe394, 0xffffff, 0xf9a8d4, 0xe9d5ff],
    gifts: [0xe11d48, 0xf59e0b, 0xc026d3, 0xfb7185, 0xf8fafc],
    sparkle: 0xffd6e7,
  },
};

let renderer = null;
let scene = null;
let camera = null;
let treeGroup = null;
let starMesh = null;
let starHaloSprite = null;
let starPointLight = null;
let warmTreeLight = null;
let bulbEntries = [];
let photoEntries = [];
let photoHitMeshes = [];
let sparklePoints = null;
let morphPoints = null;
let morphData = null;
let treeFadeMaterials = [];
let animationFrameId = null;
let resizeObserver = null;

const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

// Smooth interactive drag, light intensity, & hand-driven light-particle dispersion
let isDragging = false;
let pointerDownPos = { x: 0, y: 0 };
let lastPointerX = 0;
let dragVelocity = 0;
let currentLightLevel = props.lightsLit ? 1 : 0.14;
let photosAppearStartTime = -1;
let currentDisperse = 0;
let smoothHandX = 0;
let smoothHandY = 0;

function getSpeedFactor() {
  if (props.speed === 'slow') return 0.55;
  if (props.speed === 'fast') return 1.8;
  return 1.0;
}

function createGlowTexture(colorHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  // Fade completely to 0 well before radius 64 so sprite edges are 100% invisible
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 52);
  const c = new THREE.Color(colorHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, 0.72)`);
  grad.addColorStop(0.58, `rgba(${r}, ${g}, ${b}, 0.16)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Create crisp square-cropped circular CanvasTexture from any photo URL / data URI
function createPhotoTexture(src) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Warm placeholder while image loads
  ctx.fillStyle = '#1b3540';
  ctx.fillRect(0, 0, 256, 256);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 256, 256);
    texture.needsUpdate = true;
  };
  img.src = src;

  return texture;
}

// Sculpted organic pine cone tier with fluted boughs
function createSculptedPineTier(radius, height, ridges = 14) {
  const geo = new THREE.ConeGeometry(radius, height, ridges * 4, 6, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const yNorm = (v.y + height / 2) / height;
    const radialDist = Math.hypot(v.x, v.z);

    if (radialDist > 0.001) {
      const angle = Math.atan2(v.z, v.x);
      const edgeWeight = Math.pow(1 - yNorm, 1.35);
      const flute = Math.sin(angle * ridges) * 0.12 + Math.cos(angle * (ridges / 2)) * 0.05;
      const scale = 1 + flute * edgeWeight;
      v.x *= scale;
      v.z *= scale;
      v.y -= Math.max(0, flute) * 0.14 * edgeWeight;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

// Extruded beveled 3D 5-point Christmas Star
function create3DStarGeometry(outerR = 0.42, innerR = 0.18, depth = 0.09) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

// Compute 3D surface slots wrapping naturally 360° around the pine branches
function buildPhotoOrnamentsOnTree() {
  if (!treeGroup) return;

  // Clean up old photo medallions if rebuilding
  for (const entry of photoEntries) {
    treeGroup.remove(entry.group);
    disposeGroup(entry.group);
  }
  photoEntries = [];
  photoHitMeshes = [];

  const list = Array.isArray(props.photos) ? props.photos.slice(0, 10) : [];
  if (!list.length) return;

  const count = list.length;
  // Slightly larger medallions when fewer photos, balanced when up to 10
  const photoRadius = count <= 3 ? 0.34 : count <= 6 ? 0.29 : 0.25;

  const rimGeo = new THREE.TorusGeometry(photoRadius + 0.025, 0.034, 14, 36);
  const backGeo = new THREE.CylinderGeometry(photoRadius + 0.02, photoRadius + 0.02, 0.036, 32);
  backGeo.rotateX(Math.PI / 2);
  const faceGeo = new THREE.CircleGeometry(photoRadius, 32);
  const hookGeo = new THREE.TorusGeometry(0.055, 0.015, 8, 16);

  const goldenAngle = 2.3999632; // Even 360° distribution so photos wrap all around the tree

  list.forEach((src, idx) => {
    // Distribute nicely from upper-middle to lower pine tiers
    const progress = count === 1 ? 0.52 : 0.14 + (idx / Math.max(1, count - 1)) * 0.7;
    // Start first few photos facing viewer (near angle = 0 / front +Z) so they're immediately visible, then wrap 360°
    const angle = idx === 0 ? 0.05 : idx === 1 ? -0.95 : idx === 2 ? 0.95 : idx * goldenAngle;

    const targetY = -1.25 + progress * 2.95; // spans lower to upper pine foliage
    // Tree surface radius at targetY (matches cone tiers closely + slight proud offset so it sits right on branch tips)
    const heightNorm = (targetY + 1.85) / 4.25; // 0 bottom -> 1 top
    const surfaceRadius = Math.max(0.45, 1.98 * (1 - heightNorm * 0.82)) + 0.12;

    const targetPos = new THREE.Vector3(
      Math.sin(angle) * surfaceRadius,
      targetY,
      Math.cos(angle) * surfaceRadius
    );

    // Start far outside in all 3D directions for flying entrance animation
    const flyAngle = angle + (idx % 2 === 0 ? 0.7 : -0.7);
    const startPos = new THREE.Vector3(
      Math.sin(flyAngle) * 7.2,
      targetY + ((idx % 3) - 1) * 2.4,
      Math.cos(flyAngle) * 7.2
    );

    const ornamentGroup = new THREE.Group();

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xffdf73,
      emissive: 0xf6c453,
      emissiveIntensity: 0.25,
      metalness: 0.88,
      roughness: 0.18,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);

    const backMat = new THREE.MeshStandardMaterial({
      color: 0xd69d2c,
      metalness: 0.75,
      roughness: 0.28,
    });
    const backMesh = new THREE.Mesh(backGeo, backMat);

    const photoTex = createPhotoTexture(src);
    const photoMat = new THREE.MeshBasicMaterial({
      map: photoTex,
    });
    const frontFace = new THREE.Mesh(faceGeo, photoMat);
    frontFace.position.z = 0.022;
    frontFace.userData = { photoIndex: idx };

    // Also place photo on the back face so it looks gorgeous from every angle while spinning!
    const backFace = new THREE.Mesh(faceGeo, photoMat);
    backFace.position.z = -0.022;
    backFace.rotation.y = Math.PI;
    backFace.userData = { photoIndex: idx };

    const hookMesh = new THREE.Mesh(hookGeo, rimMat);
    hookMesh.position.y = photoRadius + 0.07;

    ornamentGroup.add(backMesh, rimMesh, frontFace, backFace, hookMesh);

    // Orient radially outward from the tree axis and slightly tilted backward matching the pine slope
    ornamentGroup.rotation.y = angle;
    ornamentGroup.rotation.x = -0.18;

    if (props.photosVisible) {
      ornamentGroup.position.copy(targetPos);
      ornamentGroup.scale.setScalar(1);
      ornamentGroup.visible = true;
    } else {
      ornamentGroup.position.copy(startPos);
      ornamentGroup.scale.setScalar(0.25);
      ornamentGroup.visible = false;
    }

    treeGroup.add(ornamentGroup);
    photoHitMeshes.push(frontFace, backFace);
    photoEntries.push({
      idx,
      group: ornamentGroup,
      rimMat,
      targetPos,
      startPos,
      baseRotY: angle,
      delay: idx * 0.18,
      swayPhase: idx * 0.9,
    });
  });

  // Reset fly timer if visible from start
  photosAppearStartTime = props.photosVisible ? -2 : -1;
  cacheTreeFadeMaterials();
}

function cacheTreeFadeMaterials() {
  treeFadeMaterials = [];
  if (!treeGroup) return;
  const seen = new Set();
  treeGroup.traverse((obj) => {
    if (!obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (seen.has(m)) return;
      seen.add(m);
      if (m.userData._origOpacity === undefined) {
        m.userData._origOpacity = m.opacity !== undefined ? m.opacity : 1;
        m.userData._origTransparent = Boolean(m.transparent);
      }
      treeFadeMaterials.push(m);
    });
  });
}

function buildMorphParticles(palette) {
  if (!scene) return;
  if (morphPoints) {
    scene.remove(morphPoints);
    if (morphPoints.geometry) morphPoints.geometry.dispose();
    if (morphPoints.material) {
      if (morphPoints.material.map) morphPoints.material.map.dispose();
      morphPoints.material.dispose();
    }
    morphPoints = null;
    morphData = null;
  }

  const count = 2800;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const homePos = new Float32Array(count * 3);
  const scatterPos = new Float32Array(count * 3);
  const delays = new Float32Array(count);
  const seeds = new Float32Array(count);

  const topCol = new THREE.Color(palette.foliageTop);
  const botCol = new THREE.Color(palette.foliageBottom);
  const starCol = new THREE.Color(palette.star);
  const snowCol = new THREE.Color(palette.snowTint);
  const bulbCols = palette.bulbs.map((hex) => new THREE.Color(hex));
  const tmpCol = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const i3 = i * 3;
    const rPick = i / count;
    let hx = 0;
    let hy = 0;
    let hz = 0;

    if (rPick < 0.08) {
      // Top star burst cluster
      const a = Math.random() * Math.PI * 2;
      const rad = Math.pow(Math.random(), 0.7) * 0.46;
      hx = Math.cos(a) * rad;
      hy = 2.68 + (Math.random() - 0.5) * 0.52;
      hz = Math.sin(a) * rad;
      tmpCol.copy(starCol).lerp(new THREE.Color(0xffffff), Math.random() * 0.45);
    } else if (rPick < 0.26) {
      // Helical garland & glowing fairy lights
      const p = Math.random();
      const angle = p * Math.PI * 2 * 4.8 + (Math.random() - 0.5) * 0.2;
      const rad = 1.9 * (1 - p * 0.86) + 0.06 + (Math.random() - 0.5) * 0.08;
      hx = Math.cos(angle) * rad;
      hy = -1.6 + p * 3.92;
      hz = Math.sin(angle) * rad;
      tmpCol.copy(bulbCols[i % bulbCols.length]);
    } else if (rPick < 0.9) {
      // Sculpted pine cone body (concentrated near lush outer boughs)
      const p = Math.pow(Math.random(), 0.82); // slightly denser at wider lower tiers
      const yNorm = 1 - p; // 0 bottom -> 1 top
      const angle = Math.random() * Math.PI * 2;
      const maxRad = Math.max(0.08, 1.98 * (1 - yNorm * 0.86));
      const shell = 0.55 + 0.45 * Math.sqrt(Math.random());
      const rad = maxRad * shell;
      hx = Math.cos(angle) * rad;
      hy = -1.72 + yNorm * 4.18;
      hz = Math.sin(angle) * rad;
      tmpCol.copy(botCol).lerp(topCol, yNorm);
      // Add subtle golden sparkle tint to 28% of pine particles so dispersed cloud shimmers brightly
      if (Math.random() < 0.28) {
        tmpCol.lerp(starCol, 0.55 + Math.random() * 0.35);
      } else {
        tmpCol.offsetHSL(0, 0.08, 0.16);
      }
    } else {
      // Snow mound & gift boxes at base
      const a = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * 1.98;
      hx = Math.cos(a) * rad;
      hy = -2.32 + Math.random() * 0.42;
      hz = Math.sin(a) * rad;
      tmpCol.copy(snowCol);
    }

    homePos[i3] = hx;
    homePos[i3 + 1] = hy;
    homePos[i3 + 2] = hz;

    positions[i3] = hx;
    positions[i3 + 1] = hy;
    positions[i3 + 2] = hz;

    // Scatter targets spread generously across the ENTIRE 100vw x 100dvh viewport!
    const outAngle = Math.atan2(hz, hx) + (Math.random() - 0.5) * 1.9;
    const spreadX = (Math.random() - 0.5) * 21.5 + Math.cos(outAngle) * (1.5 + Math.random() * 2.5);
    const spreadY = (Math.random() - 0.5) * 11.8 + (hy * 0.35);
    const spreadZ = (Math.random() - 0.5) * 8.5 + Math.sin(outAngle) * 1.8;

    scatterPos[i3] = spreadX;
    scatterPos[i3 + 1] = spreadY;
    scatterPos[i3 + 2] = spreadZ;

    colors[i3] = Math.min(1, tmpCol.r);
    colors[i3 + 1] = Math.min(1, tmpCol.g);
    colors[i3 + 2] = Math.min(1, tmpCol.b);

    // Outer & upper particles lift slightly earlier for a magical wave dissolve
    delays[i] = Math.random() * 0.32;
    seeds[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    map: createGlowTexture(0xffffff),
    size: 0.26,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });

  morphPoints = new THREE.Points(geo, mat);
  morphPoints.position.y = props.fullViewport ? 0.42 : 0.12;
  morphPoints.visible = false;
  scene.add(morphPoints);

  morphData = { count, homePos, scatterPos, delays, seeds };
}

function buildTreeModel() {
  if (!scene) return;

  if (treeGroup) {
    scene.remove(treeGroup);
    disposeGroup(treeGroup);
  }

  bulbEntries = [];
  photoEntries = [];
  photoHitMeshes = [];

  const palette = THEME_PALETTES[props.theme] || THEME_PALETTES.classic;
  treeGroup = new THREE.Group();

  // 1. Soft Natural 3D Snow Cushion Under Tree
  const moundGeo = new THREE.SphereGeometry(1.98, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
  moundGeo.scale(1, 0.22, 1);
  const moundMat = new THREE.MeshStandardMaterial({
    color: palette.snowTint,
    roughness: 0.82,
    metalness: 0.02,
  });
  const mound = new THREE.Mesh(moundGeo, moundMat);
  mound.position.y = -2.35;
  treeGroup.add(mound);

  // 2. Sculpted Wood Trunk
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.05, 16);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5c341d,
    roughness: 0.9,
    metalness: 0.04,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = -1.92;
  treeGroup.add(trunk);

  // 3. Nine Overlapping Organic Sculpted 3D Pine-Bough Tiers
  const tiers = [
    { y: -1.32, r: 1.94, h: 1.14, ridges: 18 },
    { y: -0.82, r: 1.74, h: 1.08, ridges: 17 },
    { y: -0.34, r: 1.54, h: 1.04, ridges: 16 },
    { y: 0.14, r: 1.34, h: 1.0, ridges: 15 },
    { y: 0.6, r: 1.12, h: 0.96, ridges: 14 },
    { y: 1.04, r: 0.92, h: 0.9, ridges: 13 },
    { y: 1.46, r: 0.72, h: 0.84, ridges: 12 },
    { y: 1.84, r: 0.52, h: 0.76, ridges: 10 },
    { y: 2.18, r: 0.32, h: 0.66, ridges: 8 },
  ];

  const topColor = new THREE.Color(palette.foliageTop);
  const bottomColor = new THREE.Color(palette.foliageBottom);

  tiers.forEach((t, idx) => {
    const mix = idx / (tiers.length - 1);
    const tierColor = bottomColor.clone().lerp(topColor, mix);
    const pineMat = new THREE.MeshStandardMaterial({
      color: tierColor,
      roughness: 0.68,
      metalness: props.theme === 'royal' ? 0.34 : 0.06,
      flatShading: false,
    });

    const tierGeo = createSculptedPineTier(t.r, t.h, t.ridges);
    const tierMesh = new THREE.Mesh(tierGeo, pineMat);
    tierMesh.position.y = t.y;
    tierMesh.rotation.y = idx * 0.52;
    treeGroup.add(tierMesh);
  });

  // 4. 3D Helical Golden Garland Ribbon
  const curvePoints = [];
  const turns = 4.6;
  const steps = 140;
  for (let i = 0; i <= steps; i += 1) {
    const p = i / steps;
    const angle = p * Math.PI * 2 * turns;
    const y = -1.62 + p * 3.92;
    const radius = 1.88 * (1 - p * 0.86) + 0.05;
    curvePoints.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  const garlandCurve = new THREE.CatmullRomCurve3(curvePoints);
  const garlandGeo = new THREE.TubeGeometry(garlandCurve, 160, 0.026, 8, false);
  const garlandMat = new THREE.MeshStandardMaterial({
    color: palette.garland,
    emissive: palette.garland,
    emissiveIntensity: 0.25,
    metalness: 0.85,
    roughness: 0.2,
  });
  const garlandMesh = new THREE.Mesh(garlandGeo, garlandMat);
  treeGroup.add(garlandMesh);

  // 5. 76 Glowing Emissive 3D Fairy Light Bulbs spiraling around the tree
  const bulbGeo = new THREE.SphereGeometry(0.056, 12, 12);
  const bulbCount = 76;
  for (let i = 0; i < bulbCount; i += 1) {
    const p = i / bulbCount;
    const angle = p * Math.PI * 2 * (turns + 0.35) + 0.25;
    const y = -1.58 + p * 3.88;
    const radius = 1.9 * (1 - p * 0.86) + 0.06;
    const colorHex = palette.bulbs[i % palette.bulbs.length];
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: currentLightLevel * 1.8,
      roughness: 0.2,
      metalness: 0.1,
    });
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    treeGroup.add(bulb);
    bulbEntries.push({
      mesh: bulb,
      mat,
      phase: i * 0.55,
      speed: 2.2 + (i % 5) * 0.45,
    });
  }

  // 6. 34 Glossy Metallic 3D Christmas Baubles
  const baubleGeo = new THREE.SphereGeometry(0.11, 20, 20);
  const capGeo = new THREE.CylinderGeometry(0.026, 0.033, 0.04, 10);
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf6c453, metalness: 0.9, roughness: 0.18 });

  const baubleCount = 34;
  for (let i = 0; i < baubleCount; i += 1) {
    const p = 0.05 + (i / baubleCount) * 0.84;
    const angle = i * 2.39996 + 0.6;
    const y = -1.55 + p * 3.72;
    const radius = 1.82 * (1 - p * 0.84) + 0.02;
    const colorHex = palette.baubles[i % palette.baubles.length];

    const baubleMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.12,
      metalness: 0.78,
      roughness: 0.14,
    });

    const baubleGroup = new THREE.Group();
    const sphere = new THREE.Mesh(baubleGeo, baubleMat);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.11;
    baubleGroup.add(sphere, cap);

    const scale = 0.8 + (1 - p) * 0.34;
    baubleGroup.scale.setScalar(scale);
    baubleGroup.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    treeGroup.add(baubleGroup);
  }

  // 7. Faceted 3D Double-Crossed Star Topper + Halo Sprite
  const starGeo = create3DStarGeometry(0.42, 0.18, 0.09);
  const starMat = new THREE.MeshStandardMaterial({
    color: palette.star,
    emissive: palette.star,
    emissiveIntensity: currentLightLevel * 1.15,
    metalness: 0.78,
    roughness: 0.18,
  });
  starMesh = new THREE.Group();
  const starFront = new THREE.Mesh(starGeo, starMat);
  const starCross = new THREE.Mesh(starGeo, starMat);
  starCross.rotation.y = Math.PI / 2;
  starMesh.add(starFront, starCross);
  starMesh.position.y = 2.68;
  treeGroup.add(starMesh);

  const haloMat = new THREE.SpriteMaterial({
    map: createGlowTexture(palette.star),
    transparent: true,
    opacity: currentLightLevel * 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  starHaloSprite = new THREE.Sprite(haloMat);
  starHaloSprite.position.set(0, 2.68, 0);
  starHaloSprite.scale.set(1.55, 1.55, 1);
  treeGroup.add(starHaloSprite);

  // 8. 5 Colorful 3D Ribbon-Wrapped Gift Boxes Under the Tree
  const giftSpecs = [
    { x: -1.04, z: 0.65, w: 0.56, h: 0.44, d: 0.56, rot: 0.3 },
    { x: 1.0, z: 0.72, w: 0.62, h: 0.52, d: 0.54, rot: -0.35 },
    { x: 0.1, z: 1.18, w: 0.48, h: 0.38, d: 0.48, rot: 0.2 },
    { x: -0.8, z: -0.94, w: 0.58, h: 0.46, d: 0.58, rot: -0.25 },
    { x: 0.84, z: -0.86, w: 0.52, h: 0.42, d: 0.52, rot: 0.45 },
  ];

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xffdf73,
    metalness: 0.75,
    roughness: 0.25,
  });

  giftSpecs.forEach((g, idx) => {
    const giftGroup = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({
      color: palette.gifts[idx % palette.gifts.length],
      roughness: 0.38,
      metalness: 0.15,
    });
    const box = new THREE.Mesh(new THREE.BoxGeometry(g.w, g.h, g.d), boxMat);
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(g.w + 0.02, g.h + 0.02, 0.09), ribbonMat);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.09, g.h + 0.02, g.d + 0.02), ribbonMat);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 16), ribbonMat);
    bow.position.y = g.h / 2 + 0.04;
    bow.rotation.x = Math.PI / 2;

    giftGroup.add(box, rib1, rib2, bow);
    giftGroup.position.set(g.x, -2.14 + g.h / 2, g.z);
    giftGroup.rotation.y = g.rot;
    treeGroup.add(giftGroup);
  });

  // 9. Orbiting 3D Magic Sparkles around the tree
  const sparkleCount = 85;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const rad = 1.5 + Math.random() * 1.5;
    const y = -2.1 + Math.random() * 5.1;
    sparklePositions[i * 3] = Math.cos(angle) * rad;
    sparklePositions[i * 3 + 1] = y;
    sparklePositions[i * 3 + 2] = Math.sin(angle) * rad;
  }
  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    map: createGlowTexture(palette.sparkle),
    color: palette.sparkle,
    size: 0.24,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  treeGroup.add(sparklePoints);

  // 10. Attach 3D Photo Ornament Medallions directly onto the treeGroup
  buildPhotoOrnamentsOnTree();

  treeGroup.position.y = props.fullViewport ? 0.42 : 0.12;
  scene.add(treeGroup);
  cacheTreeFadeMaterials();
  buildMorphParticles(palette);
}

function disposeGroup(group) {
  group.traverse((obj) => {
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

function hitTestPhoto(clientX, clientY) {
  if (!renderer || !camera || !photoHitMeshes.length || !props.photosVisible || currentDisperse > 0.15) {
    return -1;
  }
  const rect = renderer.domElement.getBoundingClientRect();
  if (!rect.width || !rect.height) return -1;

  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(photoHitMeshes, false);
  if (hits.length > 0 && typeof hits[0].object.userData?.photoIndex === 'number') {
    return hits[0].object.userData.photoIndex;
  }
  return -1;
}

function applyResponsiveCamera(width, height) {
  if (!camera || !width || !height) return;
  const aspect = width / height;
  camera.aspect = aspect;

  if (props.fullViewport) {
    const isPortrait = aspect < 0.85;
    const baseZ = isPortrait ? Math.min(16.6, 11.4 / Math.max(0.55, aspect * 1.2)) : 11.4;
    const treeY = isPortrait ? 0.62 : 0.42;
    camera.position.set(0, isPortrait ? 0.25 : 0.12, baseZ);
    camera.lookAt(0, isPortrait ? 0.15 : 0.18, 0);
    if (treeGroup) treeGroup.position.y = treeY;
    if (morphPoints) morphPoints.position.y = treeY;
  } else {
    const isPortrait = aspect < 0.85;
    const baseZ = isPortrait ? Math.min(14.5, 10.2 / Math.max(0.62, aspect * 1.15)) : 10.2;
    camera.position.set(0, 0.2, baseZ);
    camera.lookAt(0, 0.05, 0);
  }
  camera.updateProjectionMatrix();
}

function initThree() {
  const container = containerRef.value;
  if (!container) return;

  const width = container.clientWidth || 600;
  const height = container.clientHeight || 620;

  scene = new THREE.Scene();

  // Balanced responsive camera framing for both desktop widescreen & mobile portrait screens
  camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
  applyResponsiveCamera(width, height);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  // Studio 3-point + warm festive lighting
  const ambient = new THREE.AmbientLight(0xdbeafe, 0.78);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight(0xfff5dc, 0x0b2533, 0.68);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1d0, 1.45);
  keyLight.position.set(4.5, 6.5, 5.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
  rimLight.position.set(-5, 3.5, -4);
  scene.add(rimLight);

  starPointLight = new THREE.PointLight(0xffdf73, currentLightLevel * 3.2, 8);
  starPointLight.position.set(0, 2.85, 0.6);
  scene.add(starPointLight);

  warmTreeLight = new THREE.PointLight(0xffca6b, currentLightLevel * 2.2, 9);
  warmTreeLight.position.set(0, 0.2, 2.2);
  scene.add(warmTreeLight);

  buildTreeModel();
  applyResponsiveCamera(width, height);

  const clock = new THREE.Clock();

  const animate = () => {
    animationFrameId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();
    const spd = getSpeedFactor();

    const targetLight = props.lightsLit ? 1 : 0.14;
    currentLightLevel += (targetLight - currentLightLevel) * Math.min(1, dt * 2.6);

    if (treeGroup) {
      if (!isDragging) {
        treeGroup.rotation.y += (0.28 * spd + dragVelocity) * dt;
        dragVelocity *= 0.92;
      }
    }

    if (starMesh) {
      starMesh.rotation.y = elapsed * 0.85 * spd;
      const starEmissive = 0.2 + currentLightLevel * (1.05 + Math.sin(elapsed * 3 * spd) * 0.2);
      starMesh.children.forEach((child) => {
        if (child.material) child.material.emissiveIntensity = starEmissive;
      });
    }

    if (starHaloSprite) {
      const haloScale = 1.45 + Math.sin(elapsed * 2.6 * spd) * 0.16;
      starHaloSprite.scale.set(haloScale, haloScale, 1);
      starHaloSprite.material.opacity = currentLightLevel * 0.78;
    }

    if (starPointLight) {
      starPointLight.intensity = currentLightLevel * 3.4;
    }
    if (warmTreeLight) {
      warmTreeLight.intensity = currentLightLevel * 2.1;
    }

    // Individual twinkling 3D fairy bulbs
    for (let i = 0; i < bulbEntries.length; i += 1) {
      const b = bulbEntries[i];
      const wave = 0.55 + 0.45 * Math.sin(elapsed * b.speed * spd + b.phase);
      b.mat.emissiveIntensity = currentLightLevel * (0.65 + wave * 1.9);
      const s = 0.88 + currentLightLevel * wave * 0.26;
      b.mesh.scale.setScalar(s);
    }

    // Animate 3D Photo Ornaments flying from all directions onto the tree & gently swaying
    if (photoEntries.length && props.photosVisible) {
      if (photosAppearStartTime === -1) {
        photosAppearStartTime = elapsed;
      }
      const flyElapsed = photosAppearStartTime === -2 ? 99 : elapsed - photosAppearStartTime;

      for (let i = 0; i < photoEntries.length; i += 1) {
        const entry = photoEntries[i];
        const localT = Math.max(0, Math.min(1, (flyElapsed - entry.delay) / 1.15));

        if (localT <= 0) {
          entry.group.visible = false;
          continue;
        }
        entry.group.visible = true;

        // Smooth ease-out cubic flight from outer 3D space onto the pine branch
        const eased = 1 - Math.pow(1 - localT, 3);
        entry.group.position.lerpVectors(entry.startPos, entry.targetPos, eased);

        const isHighlighted = props.highlightedPhotoIndex === entry.idx;
        const targetScale = isHighlighted ? 1.24 : 1;
        const s = 0.25 + (targetScale - 0.25) * eased;
        entry.group.scale.setScalar(s);

        // Gentle hanging sway once landed + spin while flying in
        const flySpin = (1 - eased) * Math.PI * 1.6;
        const swayZ = eased >= 0.98 ? Math.sin(elapsed * 2.1 + entry.swayPhase) * 0.06 : 0;
        entry.group.rotation.y = entry.baseRotY + flySpin;
        entry.group.rotation.z = swayZ;

        // Golden rim glows brighter when tree lights ignite or when spotlighted
        entry.rimMat.emissiveIntensity = isHighlighted
          ? 1.35
          : 0.15 + currentLightLevel * 0.65;
      }
    }

    // Drift 3D sparkles gently upward
    if (sparklePoints) {
      sparklePoints.rotation.y = -elapsed * 0.18 * spd;
      const posAttr = sparklePoints.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i += 1) {
        let y = posAttr.getY(i) + dt * 0.24 * spd;
        if (y > 3.1) y = -2.2;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
      sparklePoints.material.opacity = (0.25 + currentLightLevel * 0.7) * Math.max(0, 1 - currentDisperse * 2.2);
    }

    // ==================== HAND-DRIVEN LIGHT PARTICLE DISPERSION ====================
    const targetDisperse = props.disperse ? 1 : 0;
    const rate = targetDisperse > currentDisperse ? 2.15 : 1.75;
    currentDisperse += (targetDisperse - currentDisperse) * Math.min(1, dt * rate);
    if (Math.abs(targetDisperse - currentDisperse) < 0.002) {
      currentDisperse = targetDisperse;
    }

    // Smooth hand position parallax when spreading light particles across screen
    const targetHX = props.handPos?.active ? (props.handPos.x || 0) : 0;
    const targetHY = props.handPos?.active ? (props.handPos.y || 0) : 0;
    smoothHandX += (targetHX - smoothHandX) * Math.min(1, dt * 4.5);
    smoothHandY += (targetHY - smoothHandY) * Math.min(1, dt * 4.5);

    // Fade solid 3D tree cleanly out/in as particles burst or reassemble
    if (treeGroup) {
      const solidAlpha = Math.max(0, 1 - currentDisperse * 2.15);
      if (solidAlpha <= 0.01) {
        treeGroup.visible = false;
      } else {
        treeGroup.visible = true;
        const treeScale = 0.9 + solidAlpha * 0.1;
        treeGroup.scale.setScalar(treeScale);
        for (let i = 0; i < treeFadeMaterials.length; i += 1) {
          const m = treeFadeMaterials[i];
          const origOp = m.userData._origOpacity ?? 1;
          const origTrans = Boolean(m.userData._origTransparent);
          if (solidAlpha < 0.995) {
            if (!m.transparent) {
              m.transparent = true;
              m.needsUpdate = true;
            }
            m.opacity = origOp * solidAlpha;
          } else {
            if (m.transparent !== origTrans) {
              m.transparent = origTrans;
              m.needsUpdate = true;
            }
            m.opacity = origOp;
          }
        }
      }
    }

    // Animate 2,800 glowing light particles exploding across full screen & swirling back into the tree
    if (morphPoints && morphData) {
      if (currentDisperse <= 0.003) {
        morphPoints.visible = false;
      } else {
        morphPoints.visible = true;
        const posAttr = morphPoints.geometry.attributes.position;
        const arr = posAttr.array;
        const { count, homePos, scatterPos, delays, seeds } = morphData;

        const rotY = treeGroup ? treeGroup.rotation.y : 0;
        const cosR = Math.cos(rotY);
        const sinR = Math.sin(rotY);

        for (let i = 0; i < count; i += 1) {
          const i3 = i * 3;
          const d = delays[i];
          const rawT = Math.max(0, Math.min(1, (currentDisperse - d * 0.34) / (1 - d * 0.34)));
          // Smooth cubic ease-in-out
          const eased = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

          // Match exact current rotation of the 3D tree so departure & reassembly are seamless
          const hx0 = homePos[i3];
          const hy0 = homePos[i3 + 1];
          const hz0 = homePos[i3 + 2];
          const hx = hx0 * cosR + hz0 * sinR;
          const hz = -hx0 * sinR + hz0 * cosR;

          const seed = seeds[i];
          // Floating cosmic firefly shimmer when spread out
          const floatAmp = eased * 0.42;
          const sx =
            scatterPos[i3] +
            Math.sin(elapsed * 0.9 + seed) * floatAmp +
            smoothHandX * 2.2 * eased;
          const sy =
            scatterPos[i3 + 1] +
            Math.cos(elapsed * 0.78 + seed * 1.3) * floatAmp +
            smoothHandY * 1.4 * eased;
          const sz = scatterPos[i3 + 2] + Math.sin(elapsed * 0.65 + seed * 0.7) * floatAmp;

          let px = hx + (sx - hx) * eased;
          let py = hy0 + (sy - hy0) * eased;
          let pz = hz + (sz - hz) * eased;

          // Swirling golden vortex during dissolve & gather transition
          const swirl = Math.sin(eased * Math.PI) * (2.4 + (seed % 1.4));
          if (swirl > 0.001) {
            const sc = Math.cos(swirl);
            const ss = Math.sin(swirl);
            const rx = px * sc - pz * ss;
            const rz = px * ss + pz * sc;
            px = rx;
            pz = rz;
          }

          arr[i3] = px;
          arr[i3 + 1] = py;
          arr[i3 + 2] = pz;
        }

        posAttr.needsUpdate = true;
        morphPoints.material.opacity = Math.min(0.96, currentDisperse * 3.8);
        morphPoints.material.size = 0.22 + currentDisperse * 0.14 + Math.sin(elapsed * 3.2) * 0.025;
      }
    }

    renderer.render(scene, camera);
  };

  animate();

  resizeObserver = new ResizeObserver(() => {
    if (!containerRef.value || !renderer || !camera) return;
    const w = containerRef.value.clientWidth;
    const h = containerRef.value.clientHeight;
    if (w > 0 && h > 0) {
      applyResponsiveCamera(w, h);
      renderer.setSize(w, h);
    }
  });
  resizeObserver.observe(container);
}

function onPointerDown(e) {
  if (!props.interactive) return;
  isDragging = true;
  lastPointerX = e.clientX;
  pointerDownPos = { x: e.clientX, y: e.clientY };
}

function onPointerMove(e) {
  if (isDragging && treeGroup) {
    const dx = e.clientX - lastPointerX;
    lastPointerX = e.clientX;
    treeGroup.rotation.y += dx * 0.011;
    dragVelocity = dx * 0.08;
    return;
  }

  if (props.interactive && photoHitMeshes.length) {
    const hitIdx = hitTestPhoto(e.clientX, e.clientY);
    hoveringPhoto.value = hitIdx >= 0;
  }
}

function onPointerUp(e) {
  if (!isDragging) return;
  isDragging = false;
  const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  // Generous 16px tap tolerance so finger taps on mobile phones register reliably
  if (moved < 16) {
    const hitIdx = hitTestPhoto(e.clientX, e.clientY);
    if (hitIdx >= 0) {
      emit('photo-click', hitIdx);
    } else {
      emit('tree-click');
    }
  }
}

watch(
  () => props.theme,
  () => {
    buildTreeModel();
    if (containerRef.value) {
      applyResponsiveCamera(containerRef.value.clientWidth, containerRef.value.clientHeight);
    }
  }
);

watch(
  () => props.photos,
  () => {
    buildPhotoOrnamentsOnTree();
  },
  { deep: true }
);

watch(
  () => props.photosVisible,
  (visible) => {
    if (visible) {
      photosAppearStartTime = -1; // Triggers smooth 3D flight from outer space onto branches!
    } else {
      photosAppearStartTime = -1;
      for (const entry of photoEntries) {
        entry.group.position.copy(entry.startPos);
        entry.group.scale.setScalar(0.25);
        entry.group.visible = false;
      }
    }
  }
);

onMounted(() => {
  initThree();
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
});

onUnmounted(() => {
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  if (resizeObserver) resizeObserver.disconnect();
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
  if (treeGroup) disposeGroup(treeGroup);
  if (morphPoints) {
    if (morphPoints.geometry) morphPoints.geometry.dispose();
    if (morphPoints.material) {
      if (morphPoints.material.map) morphPoints.material.map.dispose();
      morphPoints.material.dispose();
    }
    morphPoints = null;
  }
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }
});
</script>

<template>
  <div
    ref="containerRef"
    class="tree3d-canvas-host"
    :class="{ interactive, 'hover-photo': hoveringPhoto }"
    @pointerdown="onPointerDown"
  ></div>
</template>

<style scoped>
.tree3d-canvas-host {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: pan-y;
}

.tree3d-canvas-host.interactive {
  cursor: grab;
  touch-action: none;
}

.tree3d-canvas-host.interactive:active {
  cursor: grabbing;
}

.tree3d-canvas-host.hover-photo {
  cursor: pointer;
}

.tree3d-canvas-host :deep(canvas) {
  width: 100% !important;
  height: 100% !important;
  display: block;
}
</style>
