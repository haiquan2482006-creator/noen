<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import * as THREE from 'three';
import {
  CHARACTER_LIST,
  normalizeCharacterId,
  createCharacter3DModel,
  disposeThreeObject,
} from '../utils/characterModels3D.js';

const props = defineProps({
  character: {
    type: String,
    default: 'santa',
  },
  size: {
    type: Number,
    default: 180,
  },
});

const hostRef = ref(null);

const normalizedId = computed(() => normalizeCharacterId(props.character));
const characterLabel = computed(
  () => CHARACTER_LIST.find((c) => c.id === normalizedId.value)?.name || 'Ông Già Noel'
);

let renderer = null;
let scene = null;
let camera = null;
let activeModel = null;
let animFrameId = null;

function mountCharacterModel() {
  if (!scene) return;
  if (activeModel) {
    scene.remove(activeModel.group);
    disposeThreeObject(activeModel.group);
    activeModel = null;
  }
  activeModel = createCharacter3DModel(normalizedId.value);
  scene.add(activeModel.group);
}

function initWebGL() {
  const el = hostRef.value;
  if (!el) return;

  const px = Math.max(80, props.size);
  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(34, 1, 0.1, 30);
  camera.position.set(0, 0.22, 5.7);
  camera.lookAt(0, 0.08, 0);

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(px, px);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  el.innerHTML = '';
  el.appendChild(renderer.domElement);

  // Soft 3-point festive studio lighting
  scene.add(new THREE.AmbientLight(0xeef6ff, 0.92));
  scene.add(new THREE.HemisphereLight(0xfff6e0, 0x152b38, 0.72));

  const keyLight = new THREE.DirectionalLight(0xfff1d0, 1.5);
  keyLight.position.set(3.5, 4.8, 4.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
  rimLight.position.set(-4, 2.5, -3);
  scene.add(rimLight);

  const fillLight = new THREE.PointLight(0xffdf85, 0.9, 10);
  fillLight.position.set(0, -1, 3.2);
  scene.add(fillLight);

  mountCharacterModel();

  const clock = new THREE.Clock();
  const loop = () => {
    animFrameId = requestAnimationFrame(loop);
    const t = clock.getElapsedTime();
    if (activeModel?.animate) {
      activeModel.animate(t);
    }
    renderer.render(scene, camera);
  };
  loop();
}

watch(normalizedId, () => {
  mountCharacterModel();
});

watch(
  () => props.size,
  (nextSize) => {
    if (renderer) {
      const px = Math.max(80, nextSize);
      renderer.setSize(px, px);
    }
  }
);

onMounted(() => {
  initWebGL();
});

onUnmounted(() => {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  if (activeModel && scene) {
    scene.remove(activeModel.group);
    disposeThreeObject(activeModel.group);
    activeModel = null;
  }
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }
});
</script>

<template>
  <div
    ref="hostRef"
    class="char3d-webgl-wrap"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :aria-label="characterLabel"
    role="img"
  ></div>
</template>

<style scoped>
.char3d-webgl-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  user-select: none;
  pointer-events: none;
}

.char3d-webgl-wrap :deep(canvas) {
  width: 100% !important;
  height: 100% !important;
  display: block;
}
</style>
