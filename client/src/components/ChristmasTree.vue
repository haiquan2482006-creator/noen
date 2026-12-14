<script setup>
import { ref } from 'vue';
import ChristmasTree3D from './ChristmasTree3D.vue';

const lightsOn = ref(true);

function toggleLights() {
  lightsOn.value = !lightsOn.value;
}
</script>

<template>
  <div class="tree-wrapper">
    <div class="tree3d-box">
      <ChristmasTree3D
        theme="classic"
        :lights-lit="lightsOn"
        speed="normal"
        :interactive="true"
        @tree-click="toggleLights"
      />
    </div>
    <span class="tree-hint">
      {{ lightsOn ? '✨ Kéo để xoay cây thông 3D 360° • Nhấn để bật/tắt đèn' : '💡 Nhấn vào cây thông 3D để thắp sáng đèn' }}
    </span>
  </div>
</template>

<style scoped>
.tree-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  user-select: none;
}

.tree3d-box {
  width: min(470px, 92vw);
  height: min(510px, 68vh);
}

.tree-hint {
  margin-top: 0.25rem;
  font-size: 0.82rem;
  color: var(--muted);
  opacity: 0.88;
  text-align: center;
}
</style>
