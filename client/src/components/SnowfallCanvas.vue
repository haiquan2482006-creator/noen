<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue';

const props = defineProps({
  enabled: {
    type: Boolean,
    default: true,
  },
});

const canvasRef = ref(null);
let animationId = null;
let flakes = [];

function initFlakes(width, height) {
  const count = Math.min(110, Math.floor((width * height) / 14000));
  flakes = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 2.8 + 1.1,
    speedY: Math.random() * 0.9 + 0.45,
    speedX: Math.random() * 0.5 - 0.25,
    opacity: Math.random() * 0.55 + 0.35,
    phase: Math.random() * Math.PI * 2,
  }));
}

function startSnow() {
  const canvas = canvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    initFlakes(canvas.width, canvas.height);
  };

  resize();
  window.addEventListener('resize', resize);

  const draw = () => {
    if (!props.enabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const f of flakes) {
      f.phase += 0.012;
      f.y += f.speedY;
      f.x += f.speedX + Math.sin(f.phase) * 0.35;

      if (f.y > canvas.height + 5) {
        f.y = -5;
        f.x = Math.random() * canvas.width;
      }
      if (f.x > canvas.width + 5) f.x = -5;
      if (f.x < -5) f.x = canvas.width + 5;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${f.opacity})`;
      ctx.fill();
    }

    animationId = requestAnimationFrame(draw);
  };

  draw();

  return () => {
    window.removeEventListener('resize', resize);
    if (animationId) cancelAnimationFrame(animationId);
  };
}

let cleanup = null;

onMounted(() => {
  cleanup = startSnow();
});

watch(
  () => props.enabled,
  (isEnabled) => {
    if (cleanup) cleanup();
    if (isEnabled) {
      cleanup = startSnow();
    } else if (canvasRef.value) {
      const ctx = canvasRef.value.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);
    }
  }
);

onUnmounted(() => {
  if (cleanup) cleanup();
});
</script>

<template>
  <canvas ref="canvasRef" class="snow-canvas" aria-hidden="true"></canvas>
</template>

<style scoped>
.snow-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 5;
}
</style>
