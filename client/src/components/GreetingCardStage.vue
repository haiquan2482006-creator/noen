<script setup>
import { ref, computed } from 'vue';

const props = defineProps({
  card: {
    type: Object,
    required: true,
  },
  animKey: {
    type: Number,
    default: 0,
  },
});

const zoomedPhoto = ref('');
const MAX_PHOTOS = 10;

const treeThemes = [
  {
    id: 'classic',
    top: '#27ae60',
    bottom: '#0e5234',
    star: '#ffe380',
    stageBg:
      'radial-gradient(circle at 26% 48%, rgba(39, 174, 96, 0.2), transparent 55%), rgba(11, 31, 38, 0.88)',
  },
  {
    id: 'snow',
    top: '#b8e0f5',
    bottom: '#4a89a8',
    star: '#ffffff',
    stageBg:
      'radial-gradient(circle at 26% 48%, rgba(184, 224, 245, 0.24), transparent 55%), linear-gradient(135deg, rgba(13, 35, 52, 0.92), rgba(24, 58, 82, 0.88))',
  },
  {
    id: 'royal',
    top: '#f6c453',
    bottom: '#9b6b12',
    star: '#fff6c2',
    stageBg:
      'radial-gradient(circle at 26% 48%, rgba(246, 196, 83, 0.24), transparent 55%), linear-gradient(135deg, rgba(34, 23, 12, 0.92), rgba(20, 29, 36, 0.9))',
  },
  {
    id: 'rose',
    top: '#f48fb1',
    bottom: '#ad3b68',
    star: '#ffe394',
    stageBg:
      'radial-gradient(circle at 26% 48%, rgba(244, 143, 177, 0.24), transparent 55%), linear-gradient(135deg, rgba(42, 16, 33, 0.92), rgba(20, 26, 40, 0.9))',
  },
];

const characters = [
  { id: 'santa', name: 'Ông Già Noel', emoji: '🎅' },
  { id: 'reindeer', name: 'Tuần Lộc Rudolph', emoji: '🦌' },
  { id: 'snowman', name: 'Người Tuyết', emoji: '⛄' },
  { id: 'elf', name: 'Yêu Tinh Noel', emoji: '🧝' },
  { id: 'angel', name: 'Thiên Thần Tuyết', emoji: '👼' },
  { id: 'bear', name: 'Gấu Bông Mùa Đông', emoji: '🧸' },
];

const relationships = [
  { id: 'family', shortLabel: 'Gia đình', emoji: '🏠' },
  { id: 'friend', shortLabel: 'Bạn bè', emoji: '🤝' },
  { id: 'friends', shortLabel: 'Bạn bè', emoji: '🤝' },
  { id: 'lover', shortLabel: 'Người yêu', emoji: '❤️' },
];

const currentThemeObj = computed(
  () => treeThemes.find((t) => t.id === props.card.theme) || treeThemes[0]
);

const currentCharacterObj = computed(
  () => characters.find((c) => c.id === props.card.character) || characters[0]
);

const currentRelationshipObj = computed(
  () => relationships.find((r) => r.id === props.card.relationship) || relationships[0]
);

const speedDuration = computed(() => {
  if (props.card.speed === 'slow') return '2.8s';
  if (props.card.speed === 'fast') return '0.95s';
  return '1.7s';
});

const activePhotos = computed(() => {
  if (Array.isArray(props.card.photos) && props.card.photos.length) {
    return props.card.photos.slice(0, MAX_PHOTOS);
  }
  if (props.card.customImage) {
    return [props.card.customImage];
  }
  return [];
});

const treeHangingPhotos = computed(() => {
  const list = activePhotos.value;
  const count = list.length;
  if (!count) return [];

  const layouts = {
    1: [{ left: '50%', top: '56%', size: 68, delay: '0s' }],
    2: [
      { left: '37%', top: '55%', size: 58, delay: '0s' },
      { left: '63%', top: '55%', size: 58, delay: '0.45s' },
    ],
    3: [
      { left: '50%', top: '37%', size: 54, delay: '0s' },
      { left: '35%', top: '65%', size: 56, delay: '0.35s' },
      { left: '65%', top: '65%', size: 56, delay: '0.7s' },
    ],
    4: [
      { left: '50%', top: '36%', size: 52, delay: '0s' },
      { left: '37%', top: '55%', size: 52, delay: '0.3s' },
      { left: '63%', top: '55%', size: 52, delay: '0.6s' },
      { left: '50%', top: '74%', size: 54, delay: '0.9s' },
    ],
    5: [
      { left: '50%', top: '35%', size: 48, delay: '0s' },
      { left: '36%', top: '53%', size: 50, delay: '0.25s' },
      { left: '64%', top: '53%', size: 50, delay: '0.5s' },
      { left: '34%', top: '74%', size: 52, delay: '0.75s' },
      { left: '66%', top: '74%', size: 52, delay: '1s' },
    ],
    6: [
      { left: '50%', top: '34%', size: 46, delay: '0s' },
      { left: '36%', top: '52%', size: 48, delay: '0.25s' },
      { left: '64%', top: '52%', size: 48, delay: '0.5s' },
      { left: '28%', top: '73%', size: 48, delay: '0.2s' },
      { left: '50%', top: '71%', size: 48, delay: '0.65s' },
      { left: '72%', top: '73%', size: 48, delay: '0.9s' },
    ],
    7: [
      { left: '50%', top: '33%', size: 44, delay: '0s' },
      { left: '33%', top: '52%', size: 44, delay: '0.2s' },
      { left: '50%', top: '50%', size: 44, delay: '0.45s' },
      { left: '67%', top: '52%', size: 44, delay: '0.7s' },
      { left: '28%', top: '73%', size: 45, delay: '0.15s' },
      { left: '50%', top: '72%', size: 45, delay: '0.55s' },
      { left: '72%', top: '73%', size: 45, delay: '0.85s' },
    ],
    8: [
      { left: '50%', top: '33%', size: 42, delay: '0s' },
      { left: '33%', top: '51%', size: 42, delay: '0.2s' },
      { left: '50%', top: '49%', size: 42, delay: '0.45s' },
      { left: '67%', top: '51%', size: 42, delay: '0.7s' },
      { left: '24%', top: '74%', size: 42, delay: '0.15s' },
      { left: '41%', top: '71%', size: 42, delay: '0.4s' },
      { left: '59%', top: '71%', size: 42, delay: '0.65s' },
      { left: '76%', top: '74%', size: 42, delay: '0.9s' },
    ],
    9: [
      { left: '42%', top: '35%', size: 40, delay: '0s' },
      { left: '58%', top: '35%', size: 40, delay: '0.3s' },
      { left: '32%', top: '53%', size: 40, delay: '0.15s' },
      { left: '50%', top: '52%', size: 40, delay: '0.45s' },
      { left: '68%', top: '53%', size: 40, delay: '0.75s' },
      { left: '23%', top: '74%', size: 40, delay: '0.2s' },
      { left: '41%', top: '72%', size: 40, delay: '0.5s' },
      { left: '59%', top: '72%', size: 40, delay: '0.8s' },
      { left: '77%', top: '74%', size: 40, delay: '1s' },
    ],
    10: [
      { left: '50%', top: '28%', size: 38, delay: '0s' },
      { left: '40%', top: '41%', size: 38, delay: '0.25s' },
      { left: '60%', top: '41%', size: 38, delay: '0.5s' },
      { left: '31%', top: '56%', size: 38, delay: '0.15s' },
      { left: '50%', top: '55%', size: 38, delay: '0.45s' },
      { left: '69%', top: '56%', size: 38, delay: '0.75s' },
      { left: '22%', top: '74%', size: 38, delay: '0.2s' },
      { left: '41%', top: '73%', size: 38, delay: '0.5s' },
      { left: '59%', top: '73%', size: 38, delay: '0.8s' },
      { left: '78%', top: '74%', size: 38, delay: '1s' },
    ],
  };

  const slots = layouts[count] || layouts[10];
  return list.map((src, idx) => ({
    src,
    ...slots[idx],
  }));
});

function formatDob(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}
</script>

<template>
  <div>
    <div
      :key="animKey"
      class="stage glass-card"
      :class="[`effect-${card.effect || 'twinkle'}`]"
      :style="{ '--anim-speed': speedDuration, background: currentThemeObj.stageBg }"
    >
      <!-- Ambient Particles -->
      <div class="stage-particles" aria-hidden="true">
        <span v-for="n in 18" :key="n" class="particle" :style="{ '--i': n }">
          {{
            card.effect === 'snowfall'
              ? '❄️'
              : card.effect === 'fireworks'
                ? '✦'
                : '✨'
          }}
        </span>
      </div>

      <div class="stage-tree">
        <div class="tree-ornament-stage">
          <svg viewBox="0 0 260 310" class="animated-tree-svg" role="img" aria-label="Hoạt ảnh cây thông Noel">
            <defs>
              <linearGradient id="cardStageTreeGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" :stop-color="currentThemeObj.top" />
                <stop offset="100%" :stop-color="currentThemeObj.bottom" />
              </linearGradient>
              <radialGradient id="cardStageStarGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#fff8cc" stop-opacity="1" />
                <stop offset="60%" stop-color="#f6c453" stop-opacity="0.65" />
                <stop offset="100%" stop-color="#f6c453" stop-opacity="0" />
              </radialGradient>
            </defs>

            <circle cx="130" cy="36" r="38" fill="url(#cardStageStarGlow)" class="star-halo" />
            <polygon
              points="130,12 137,29 154,29 140,39 145,56 130,45 115,56 120,39 106,29 123,29"
              :fill="currentThemeObj.star"
              stroke="#f6c453"
              stroke-width="1.5"
              class="star-spin"
            />
            <rect x="114" y="252" width="32" height="40" rx="5" fill="#6b3e26" />
            <polygon points="130,52 72,135 188,135" fill="url(#cardStageTreeGrad)" />
            <polygon points="130,98 52,195 208,195" fill="url(#cardStageTreeGrad)" />
            <polygon points="130,148 34,258 226,258" fill="url(#cardStageTreeGrad)" />

            <path d="M88 122 Q130 144 172 122" fill="none" stroke="#ffe394" stroke-width="3" stroke-dasharray="6 5" class="garland" />
            <path d="M68 180 Q130 208 192 180" fill="none" stroke="#ffe394" stroke-width="3" stroke-dasharray="6 5" class="garland" />
            <path d="M52 240 Q130 268 208 240" fill="none" stroke="#ffe394" stroke-width="3" stroke-dasharray="6 5" class="garland" />

            <circle cx="114" cy="112" r="6.5" fill="#ff595e" class="orn o1" />
            <circle cx="148" cy="118" r="6" fill="#ffca3a" class="orn o2" />
            <circle cx="94" cy="168" r="7" fill="#4cc9f0" class="orn o3" />
            <circle cx="132" cy="158" r="6.5" fill="#ff595e" class="orn o2" />
            <circle cx="168" cy="172" r="6.5" fill="#ffca3a" class="orn o1" />
            <circle cx="78" cy="228" r="7" fill="#ffca3a" class="orn o3" />
            <circle cx="118" cy="218" r="6.5" fill="#8ac926" class="orn o1" />
            <circle cx="154" cy="226" r="7" fill="#ff595e" class="orn o2" />
            <circle cx="188" cy="236" r="6.5" fill="#4cc9f0" class="orn o3" />
          </svg>

          <!-- Uploaded Photos Hung Directly on the Christmas Tree -->
          <button
            v-for="(item, idx) in treeHangingPhotos"
            :key="idx"
            type="button"
            class="tree-photo-ornament"
            :style="{
              left: item.left,
              top: item.top,
              width: `${item.size}px`,
              height: `${item.size}px`,
              animationDelay: item.delay,
            }"
            title="Nhấn để phóng to ảnh kỷ niệm"
            @click="zoomedPhoto = item.src"
          >
            <span class="ornament-hook" aria-hidden="true"></span>
            <img :src="item.src" :alt="`Ảnh kỷ niệm ${idx + 1}`" />
          </button>
        </div>

        <div class="character-badge" :title="currentCharacterObj.name">
          <span class="char-bounce">{{ currentCharacterObj.emoji }}</span>
          <small>{{ currentCharacterObj.name }}</small>
        </div>

        <p v-if="treeHangingPhotos.length" class="tree-photo-tip">
          📸 Nhấn vào ảnh treo trên cây thông để xem rõ hơn
        </p>
      </div>

      <div class="stage-greeting">
        <div class="recipient-meta">
          <span class="greeting-tag">
            {{ card.gender === 'male' ? '👨 Gửi anh / bạn' : '👩 Gửi chị / bạn' }}: {{ card.recipient }}
          </span>
          <span class="dob-tag">{{ currentRelationshipObj.emoji }} {{ currentRelationshipObj.shortLabel }}</span>
          <span v-if="card.dob" class="dob-tag">🎂 {{ formatDob(card.dob) }}</span>
        </div>

        <h3 v-if="card.opening" class="greeting-opening">{{ card.opening }}</h3>

        <blockquote class="greeting-body">“{{ card.message }}”</blockquote>

        <div class="greeting-footer">
          <p class="greeting-from">— Thương mến, <span>{{ card.sender }}</span> ✨</p>
        </div>

        <div v-if="activePhotos.length" class="photo-strip">
          <button
            v-for="(src, idx) in activePhotos"
            :key="idx"
            type="button"
            class="strip-thumb"
            title="Nhấn để phóng to ảnh"
            @click="zoomedPhoto = src"
          >
            <img :src="src" :alt="`Ảnh kỷ niệm ${idx + 1}`" />
          </button>
        </div>
      </div>
    </div>

    <!-- Photo Lightbox Modal -->
    <transition name="fade">
      <div v-if="zoomedPhoto" class="lightbox-backdrop" @click.self="zoomedPhoto = ''">
        <div class="lightbox-box glass-card">
          <button type="button" class="lightbox-close" @click="zoomedPhoto = ''" aria-label="Đóng">✕</button>
          <img :src="zoomedPhoto" alt="Ảnh kỷ niệm phóng to" />
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.stage {
  position: relative;
  overflow: hidden;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2.25rem;
  align-items: center;
  padding: 2.75rem;
  background:
    radial-gradient(circle at 26% 48%, rgba(246, 196, 83, 0.16), transparent 52%),
    rgba(11, 31, 38, 0.84);
}

@media (max-width: 820px) {
  .stage {
    grid-template-columns: 1fr;
    text-align: center;
    padding: 2rem 1.25rem;
  }

  .recipient-meta,
  .greeting-footer {
    justify-content: center;
  }
}

.stage-particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}

.particle {
  position: absolute;
  left: calc((var(--i) * 5.7%) % 96%);
  top: calc((var(--i) * 16%) % 90%);
  font-size: 0.98rem;
  color: var(--gold-light);
  opacity: 0;
  animation: floatSparkle var(--anim-speed) ease-in-out infinite;
  animation-delay: calc(var(--i) * 0.16s);
}

.effect-snowfall .particle {
  top: -10%;
  animation-name: fallSnow;
  animation-duration: calc(var(--anim-speed) * 2.2);
}

.effect-fireworks .particle {
  font-size: 1.35rem;
  animation-name: burstFirework;
}

.stage-tree {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tree-ornament-stage {
  position: relative;
  width: min(335px, 82vw);
  animation: treeEntrance 0.9s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.animated-tree-svg {
  width: 100%;
  display: block;
  height: auto;
  filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.45));
}

.tree-photo-ornament {
  position: absolute;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  padding: 2px;
  background: linear-gradient(135deg, #fff2b2, #f6c453, #d69d2c);
  border: none;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.55), 0 0 14px rgba(246, 196, 83, 0.55);
  cursor: pointer;
  z-index: 4;
  transform-origin: top center;
  animation: ornamentSway 3.4s ease-in-out infinite;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.tree-photo-ornament:hover {
  transform: translate(-50%, -50%) scale(1.22);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.65), 0 0 22px rgba(255, 227, 148, 0.95);
  z-index: 6;
}

.tree-photo-ornament img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.ornament-hook {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 2px;
  height: 9px;
  background: #ffe394;
  border-radius: 2px;
}

.character-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin-top: -0.5rem;
  padding: 0.4rem 0.95rem;
  border-radius: 999px;
  background: rgba(7, 21, 27, 0.78);
  border: 1px solid var(--border-gold);
  color: var(--gold-light);
}

.char-bounce {
  font-size: 1.6rem;
  display: inline-block;
  animation: charHop 1.8s ease-in-out infinite;
}

.tree-photo-tip {
  margin-top: 0.6rem;
  font-size: 0.8rem;
  color: var(--muted);
}

.stage-greeting {
  position: relative;
  z-index: 2;
  animation: greetingReveal 0.95s ease both 0.2s;
}

.recipient-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-bottom: 1rem;
}

.greeting-tag,
.dob-tag {
  display: inline-block;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.16);
  border: 1px solid var(--border-gold);
  padding: 0.3rem 0.85rem;
  border-radius: 999px;
}

.greeting-opening {
  font-family: var(--font-display);
  font-size: clamp(1.4rem, 2.6vw, 1.9rem);
  color: var(--gold-light);
  margin-bottom: 0.9rem;
  line-height: 1.3;
  animation: staggerFade 0.7s ease both 0.25s;
}

.greeting-body {
  font-size: 1.05rem;
  line-height: 1.7;
  color: var(--snow);
  white-space: pre-line;
  margin-bottom: 1.35rem;
  animation: staggerFade 0.7s ease both 0.55s;
}

.greeting-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  animation: staggerFade 0.7s ease both 0.85s;
}

.photo-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-top: 1.25rem;
  animation: staggerFade 0.7s ease both 1.05s;
}

.strip-thumb {
  width: 56px;
  height: 56px;
  padding: 2px;
  border-radius: 12px;
  border: 1px solid var(--border-gold);
  background: rgba(246, 196, 83, 0.14);
  cursor: pointer;
  overflow: hidden;
  transition: transform 0.18s ease, border-color 0.18s ease;
}

.strip-thumb:hover {
  transform: translateY(-2px) scale(1.06);
  border-color: var(--gold-light);
}

.strip-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 9px;
  display: block;
}

@keyframes staggerFade {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}

.greeting-from {
  font-size: 0.98rem;
  color: var(--muted);
}

.greeting-from span {
  color: var(--gold-light);
  font-weight: 700;
}

/* Lightbox */
.lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(3, 10, 14, 0.82);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
}

.lightbox-box {
  position: relative;
  max-width: 520px;
  width: 100%;
  padding: 0.85rem;
  background: rgba(11, 31, 38, 0.96);
}

.lightbox-box img {
  width: 100%;
  max-height: 75vh;
  object-fit: contain;
  border-radius: 14px;
  display: block;
}

.lightbox-close {
  position: absolute;
  top: -12px;
  right: -12px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 2px solid var(--gold-light);
  background: var(--crimson);
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.22s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.star-halo {
  animation: pulseHalo var(--anim-speed) ease-in-out infinite;
}

.star-spin {
  transform-origin: 130px 35px;
  animation: gentleTilt var(--anim-speed) ease-in-out infinite;
}

.garland {
  animation: dashFlow calc(var(--anim-speed) * 1.4) linear infinite;
}

.orn {
  animation: ornamentGlow var(--anim-speed) ease-in-out infinite;
}

.o2 { animation-delay: 0.45s; }
.o3 { animation-delay: 0.9s; }

@keyframes treeEntrance {
  from { opacity: 0; transform: scale(0.86) translateY(20px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

@keyframes greetingReveal {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes charHop {
  0%, 100% { transform: translateY(0) rotate(-3deg); }
  50% { transform: translateY(-6px) rotate(4deg); }
}

@keyframes ornamentSway {
  0%, 100% { transform: translate(-50%, -50%) rotate(-4deg); }
  50% { transform: translate(-50%, -50%) rotate(4deg); }
}

@keyframes pulseHalo {
  0%, 100% { opacity: 0.55; }
  50% { opacity: 1; }
}

@keyframes gentleTilt {
  0%, 100% { transform: rotate(-5deg) scale(0.98); }
  50% { transform: rotate(5deg) scale(1.07); }
}

@keyframes ornamentGlow {
  0%, 100% { opacity: 0.55; filter: brightness(0.9); }
  50% { opacity: 1; filter: brightness(1.55) drop-shadow(0 0 8px currentColor); }
}

@keyframes dashFlow {
  to { stroke-dashoffset: -22; }
}

@keyframes floatSparkle {
  0%, 100% { opacity: 0; transform: scale(0.6) translateY(6px); }
  50% { opacity: 0.9; transform: scale(1.15) translateY(-8px); }
}

@keyframes fallSnow {
  0% { opacity: 0; transform: translateY(0) translateX(0); }
  15% { opacity: 0.9; }
  100% { opacity: 0; transform: translateY(380px) translateX(18px); }
}

@keyframes burstFirework {
  0% { opacity: 0; transform: scale(0.2); }
  40% { opacity: 1; transform: scale(1.5); }
  100% { opacity: 0; transform: scale(2.1); }
}
</style>
