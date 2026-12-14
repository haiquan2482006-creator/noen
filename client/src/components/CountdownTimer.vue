<script setup>
import { ref, onMounted, onUnmounted } from 'vue';

const days = ref('00');
const hours = ref('00');
const minutes = ref('00');
const seconds = ref('00');
const isChristmasDay = ref(false);
const targetYear = ref(new Date().getFullYear());

let intervalId = null;

function pad(n) {
  return String(n).padStart(2, '0');
}

function updateCountdown() {
  const now = new Date();
  let year = now.getFullYear();
  const christmasStart = new Date(year, 11, 25, 0, 0, 0);
  const christmasEnd = new Date(year, 11, 26, 0, 0, 0);

  if (now >= christmasStart && now < christmasEnd) {
    isChristmasDay.value = true;
    targetYear.value = year;
    return;
  }

  isChristmasDay.value = false;
  let target = christmasStart;
  if (now >= christmasEnd) {
    year += 1;
    target = new Date(year, 11, 25, 0, 0, 0);
  }
  targetYear.value = year;

  const diff = Math.max(0, target.getTime() - now.getTime());
  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  const s = Math.floor((diff / 1000) % 60);

  days.value = pad(d);
  hours.value = pad(h);
  minutes.value = pad(m);
  seconds.value = pad(s);
}

onMounted(() => {
  updateCountdown();
  intervalId = setInterval(updateCountdown, 1000);
});

onUnmounted(() => {
  if (intervalId) clearInterval(intervalId);
});
</script>

<template>
  <div class="countdown-wrapper">
    <p class="countdown-label" v-if="!isChristmasDay">
      ⏳ Đếm ngược đến Đêm Giáng Sinh 25/12/{{ targetYear }}
    </p>
    <p class="countdown-celebrate" v-else>
      🎉 Chúc Mừng Giáng Sinh {{ targetYear }}! Hôm nay là ngày Noel! 🎄
    </p>

    <div v-if="!isChristmasDay" class="countdown-grid">
      <div class="time-box">
        <span class="time-value">{{ days }}</span>
        <span class="time-unit">Ngày</span>
      </div>
      <div class="time-box">
        <span class="time-value">{{ hours }}</span>
        <span class="time-unit">Giờ</span>
      </div>
      <div class="time-box">
        <span class="time-value">{{ minutes }}</span>
        <span class="time-unit">Phút</span>
      </div>
      <div class="time-box">
        <span class="time-value">{{ seconds }}</span>
        <span class="time-unit">Giây</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.countdown-wrapper {
  margin-top: 1.75rem;
}

.countdown-label {
  font-size: 0.92rem;
  color: var(--gold-light);
  margin-bottom: 0.9rem;
  letter-spacing: 0.02em;
}

.countdown-celebrate {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.14);
  border: 1px solid var(--border-gold);
  padding: 0.85rem 1.25rem;
  border-radius: 14px;
}

.countdown-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(64px, 92px));
  gap: 0.75rem;
}

.time-box {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid var(--border-gold);
  border-radius: 14px;
  padding: 0.8rem 0.5rem;
  text-align: center;
  backdrop-filter: blur(8px);
}

.time-value {
  display: block;
  font-family: var(--font-display);
  font-size: 1.75rem;
  font-weight: 700;
  color: var(--gold-light);
  line-height: 1.1;
}

.time-unit {
  display: block;
  margin-top: 0.25rem;
  font-size: 0.75rem;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
</style>
