<script setup>
import { ref } from 'vue';

const lightsOn = ref(true);

function toggleLights() {
  lightsOn.value = !lightsOn.value;
}
</script>

<template>
  <div class="tree-wrapper" @click="toggleLights" title="Nhấn để bật/tắt đèn cây thông">
    <svg viewBox="0 0 260 310" class="christmas-tree" role="img" aria-label="Cây thông Noel lung linh">
      <defs>
        <radialGradient id="starGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff4b8" stop-opacity="1" />
          <stop offset="60%" stop-color="#f6c453" stop-opacity="0.7" />
          <stop offset="100%" stop-color="#f6c453" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="pineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#229b68" />
          <stop offset="100%" stop-color="#0f533a" />
        </linearGradient>
      </defs>

      <!-- Star Glow -->
      <circle v-if="lightsOn" cx="130" cy="36" r="34" fill="url(#starGlow)" class="pulse-glow" />

      <!-- Star -->
      <polygon
        points="130,14 136,29 152,29 139,38 144,54 130,44 116,54 121,38 108,29 124,29"
        :fill="lightsOn ? '#ffe380' : '#a89660'"
        stroke="#f6c453"
        stroke-width="1.5"
      />

      <!-- Trunk -->
      <rect x="114" y="252" width="32" height="40" rx="5" fill="#6b3e26" />

      <!-- Tree Layers -->
      <polygon points="130,52 72,135 188,135" fill="url(#pineGrad)" />
      <polygon points="130,98 52,195 208,195" fill="url(#pineGrad)" />
      <polygon points="130,148 34,258 226,258" fill="url(#pineGrad)" />

      <!-- Gold Garlands -->
      <path d="M88 122 Q130 144 172 122" fill="none" stroke="#f6c453" stroke-width="3" stroke-dasharray="5 5" opacity="0.85" />
      <path d="M68 180 Q130 208 192 180" fill="none" stroke="#f6c453" stroke-width="3" stroke-dasharray="5 5" opacity="0.85" />
      <path d="M52 240 Q130 268 208 240" fill="none" stroke="#f6c453" stroke-width="3" stroke-dasharray="5 5" opacity="0.85" />

      <!-- Ornaments -->
      <g :class="{ 'ornaments-on': lightsOn }">
        <circle cx="115" cy="112" r="6" fill="#ef476f" class="bulb b1" />
        <circle cx="148" cy="118" r="5.5" fill="#ffd166" class="bulb b2" />
        <circle cx="96" cy="166" r="6.5" fill="#06d6a0" class="bulb b3" />
        <circle cx="132" cy="158" r="6.5" fill="#ef476f" class="bulb b2" />
        <circle cx="166" cy="172" r="6" fill="#ffd166" class="bulb b1" />
        <circle cx="80" cy="228" r="7" fill="#ffd166" class="bulb b2" />
        <circle cx="118" cy="218" r="6.5" fill="#4cc9f0" class="bulb b1" />
        <circle cx="154" cy="226" r="7" fill="#ef476f" class="bulb b3" />
        <circle cx="188" cy="236" r="6" fill="#06d6a0" class="bulb b2" />
      </g>

      <!-- Small Gifts Under Tree -->
      <rect x="64" y="268" width="30" height="24" rx="4" fill="#d62839" />
      <rect x="76" y="268" width="6" height="24" fill="#f6c453" />
      <rect x="166" y="264" width="34" height="28" rx="4" fill="#1d70a2" />
      <rect x="180" y="264" width="6" height="28" fill="#ffe380" />
    </svg>
    <span class="tree-hint">
      {{ lightsOn ? '✨ Nhấn vào cây thông để tắt/bật đèn' : '💡 Nhấn để thắp sáng cây thông' }}
    </span>
  </div>
</template>

<style scoped>
.tree-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  user-select: none;
}

.christmas-tree {
  width: min(290px, 75vw);
  height: auto;
  filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.45));
  transition: transform 0.25s ease;
}

.tree-wrapper:hover .christmas-tree {
  transform: scale(1.03);
}

.tree-hint {
  margin-top: 0.5rem;
  font-size: 0.82rem;
  color: var(--muted);
  opacity: 0.85;
}

.pulse-glow {
  animation: pulse 2.2s ease-in-out infinite;
}

.ornaments-on .b1 {
  animation: twinkle 1.6s ease-in-out infinite;
}

.ornaments-on .b2 {
  animation: twinkle 2.1s ease-in-out infinite 0.5s;
}

.ornaments-on .b3 {
  animation: twinkle 1.8s ease-in-out infinite 1s;
}

@keyframes pulse {
  0%, 100% { opacity: 0.65; }
  50% { opacity: 1; }
}

@keyframes twinkle {
  0%, 100% {
    opacity: 0.55;
    filter: brightness(0.9);
  }
  50% {
    opacity: 1;
    filter: brightness(1.45) drop-shadow(0 0 6px currentColor);
  }
}
</style>
