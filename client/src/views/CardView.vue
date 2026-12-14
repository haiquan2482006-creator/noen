<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import GreetingCardStage from '../components/GreetingCardStage.vue';
import { MUSIC_TRACKS, startMusicBox, stopMusicBox } from '../utils/musicBox.js';

const route = useRoute();
const card = ref(null);
const loading = ref(true);
const error = ref('');
const opened = ref(false);
const animKey = ref(0);
const musicPlaying = ref(false);

const currentMusicObj = computed(() => {
  const id = card.value?.music || 'none';
  return MUSIC_TRACKS.find((m) => m.id === id) || MUSIC_TRACKS[0];
});

// Tap-to-open gesture unlocks Web Audio autoplay on iOS Safari & Android Chrome
function openGiftCard() {
  opened.value = true;
  animKey.value += 1;

  if (card.value?.music && card.value.music !== 'none') {
    startMusicBox(card.value.music);
    musicPlaying.value = true;
  }
}

function toggleMusic() {
  if (!card.value || card.value.music === 'none') return;
  if (musicPlaying.value) {
    stopMusicBox();
    musicPlaying.value = false;
  } else {
    startMusicBox(card.value.music);
    musicPlaying.value = true;
  }
}

function replay() {
  animKey.value += 1;
}

onMounted(async () => {
  loading.value = true;
  error.value = '';
  opened.value = false;
  try {
    const res = await fetch(`/api/cards/${encodeURIComponent(route.params.id)}`, {
      cache: 'no-store',
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Không tìm thấy thiệp Giáng Sinh này.');
    }
    card.value = data.card;
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
});

onUnmounted(() => {
  stopMusicBox();
});
</script>

<template>
  <section class="shared-card-page">
    <!-- Loading -->
    <div v-if="loading" class="state-box glass-card">
      <div class="gift-pulse">🎄</div>
      <p>Đang tải món quà Giáng Sinh dành riêng cho bạn...</p>
    </div>

    <!-- Error / 404 -->
    <div v-else-if="error" class="state-box glass-card">
      <h2>❄️ Không tìm thấy thiệp</h2>
      <p>{{ error }}</p>
      <RouterLink to="/tao-loi-chuc" class="cta-link">✨ Tự tạo thiệp Giáng Sinh của bạn</RouterLink>
    </div>

    <!-- Waiting Gift Screen: Tap to Open (unlocks mobile iOS/Android music autoplay) -->
    <transition v-else-if="card" name="reveal-card" mode="out-in">
      <div v-if="!opened" key="gift-cover" class="gift-cover glass-card" @click="openGiftCard">
        <div class="cover-sparkles" aria-hidden="true">✨ ❄️ ⭐ ❄️ ✨</div>
        <div class="cover-gift-box">🎁</div>
        <span class="cover-badge">🎄 Bạn có một tấm thiệp Giáng Sinh!</span>
        <h1 class="cover-title">
          Gửi đến <span>{{ card.recipient }}</span>
        </h1>
        <p class="cover-from">
          Một món quà bất ngờ từ <strong>{{ card.sender }}</strong>
        </p>

        <button type="button" class="open-gift-btn" @click.stop="openGiftCard">
          🎁 Chạm để mở thiệp
        </button>

        <small v-if="card.music && card.music !== 'none'" class="cover-music-hint">
          🎵 Nhạc nền: {{ currentMusicObj.name }} sẽ tự động phát khi bạn mở thiệp
        </small>
      </div>

      <!-- Opened Completed Greeting Card -->
      <div v-else key="gift-opened" class="shared-content">
        <div class="shared-header">
          <span class="shared-badge">🎁 Thiệp Giáng Sinh Dành Riêng Cho {{ card.recipient }}</span>
          <div class="shared-actions">
            <button type="button" class="tool-btn" @click="replay">🔄 Phát lại hoạt ảnh</button>
            <button
              v-if="card.music && card.music !== 'none'"
              type="button"
              class="tool-btn gold"
              @click="toggleMusic"
            >
              {{ musicPlaying ? `🔊 Tắt loa (${currentMusicObj.name})` : `🔇 Bật loa (${currentMusicObj.name})` }}
            </button>
            <RouterLink to="/tao-loi-chuc" class="tool-btn crimson">✨ Tạo thiệp của riêng bạn</RouterLink>
          </div>
        </div>

        <GreetingCardStage :card="card" :anim-key="animKey" />
      </div>
    </transition>
  </section>
</template>

<style scoped>
.shared-card-page {
  padding: 2.25rem 0 4rem;
  min-height: 72vh;
}

.state-box {
  max-width: 540px;
  margin: 3rem auto;
  padding: 2.5rem 2rem;
  text-align: center;
}

.gift-pulse {
  font-size: 3rem;
  margin-bottom: 0.75rem;
  animation: giftBob 1.6s ease-in-out infinite;
}

.state-box h2 {
  font-family: var(--font-display);
  color: var(--gold-light);
  margin-bottom: 0.6rem;
}

.state-box p {
  color: var(--muted);
  margin-bottom: 1.5rem;
}

.cta-link {
  display: inline-block;
  text-decoration: none;
  background: linear-gradient(135deg, var(--crimson), #b81d2c);
  color: #fff;
  padding: 0.8rem 1.4rem;
  border-radius: 12px;
  font-weight: 700;
}

/* Tap-to-Open Gift Cover */
.gift-cover {
  max-width: 580px;
  margin: 2rem auto;
  padding: 3rem 2rem;
  text-align: center;
  cursor: pointer;
  background:
    radial-gradient(circle at 50% 25%, rgba(246, 196, 83, 0.2), transparent 55%),
    rgba(11, 31, 38, 0.88);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.gift-cover:hover {
  transform: translateY(-3px);
  box-shadow: 0 26px 60px rgba(0, 0, 0, 0.45), 0 0 32px rgba(246, 196, 83, 0.18);
}

.cover-sparkles {
  font-size: 1.15rem;
  letter-spacing: 0.4rem;
  margin-bottom: 0.8rem;
  opacity: 0.85;
}

.cover-gift-box {
  font-size: 5rem;
  line-height: 1.1;
  margin-bottom: 1rem;
  display: inline-block;
  filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.45));
  animation: giftWiggle 2s ease-in-out infinite;
}

.cover-badge {
  display: block;
  width: fit-content;
  margin: 0 auto 0.9rem;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.16);
  border: 1px solid var(--border-gold);
  padding: 0.32rem 0.95rem;
  border-radius: 999px;
}

.cover-title {
  font-family: var(--font-display);
  font-size: clamp(1.85rem, 4vw, 2.5rem);
  color: var(--snow);
  margin-bottom: 0.45rem;
}

.cover-title span {
  color: var(--gold-light);
}

.cover-from {
  color: var(--muted);
  font-size: 1rem;
  margin-bottom: 1.75rem;
}

.cover-from strong {
  color: var(--gold-light);
}

.open-gift-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  background: linear-gradient(135deg, var(--crimson), #b81d2c);
  color: #fff;
  border: 2px solid rgba(255, 227, 148, 0.6);
  border-radius: 999px;
  padding: 1rem 2.2rem;
  font-size: 1.08rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 14px 32px rgba(214, 40, 57, 0.45);
  animation: btnGlow 2.2s ease-in-out infinite;
  transition: transform 0.18s ease, filter 0.18s ease;
}

.open-gift-btn:hover {
  transform: scale(1.05);
  filter: brightness(1.08);
}

.cover-music-hint {
  display: block;
  margin-top: 1.15rem;
  font-size: 0.82rem;
  color: var(--muted);
}

/* Opened Header */
.shared-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  margin-bottom: 1.5rem;
  text-align: center;
}

.shared-badge {
  display: inline-block;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.16);
  border: 1px solid var(--border-gold);
  padding: 0.4rem 1.1rem;
  border-radius: 999px;
}

.shared-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.65rem;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  text-decoration: none;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: var(--snow);
  border-radius: 999px;
  padding: 0.55rem 1.05rem;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.tool-btn.gold {
  border-color: var(--border-gold);
  background: rgba(246, 196, 83, 0.18);
  color: var(--gold-light);
}

.tool-btn.crimson {
  border-color: rgba(214, 40, 57, 0.55);
  background: rgba(214, 40, 57, 0.32);
  color: #fff;
}

/* Animations */
.reveal-card-enter-active,
.reveal-card-leave-active {
  transition: opacity 0.35s ease, transform 0.35s ease;
}

.reveal-card-enter-from {
  opacity: 0;
  transform: scale(0.95) translateY(14px);
}

.reveal-card-leave-to {
  opacity: 0;
  transform: scale(1.03);
}

@keyframes giftWiggle {
  0%, 100% { transform: rotate(-4deg) scale(1); }
  25% { transform: rotate(5deg) scale(1.05); }
  50% { transform: rotate(-3deg) scale(1); }
  75% { transform: rotate(4deg) scale(1.04); }
}

@keyframes giftBob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
}

@keyframes btnGlow {
  0%, 100% { box-shadow: 0 12px 28px rgba(214, 40, 57, 0.45); }
  50% { box-shadow: 0 14px 36px rgba(246, 196, 83, 0.5); }
}
</style>
