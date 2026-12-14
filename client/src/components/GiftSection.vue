<script setup>
import { ref } from 'vue';

const boxes = [
  { id: 1, label: 'Hộp quà Đỏ', color: 'red' },
  { id: 2, label: 'Hộp quà Vàng', color: 'gold' },
  { id: 3, label: 'Hộp quà Xanh', color: 'green' },
];

const selectedBox = ref(null);
const gift = ref(null);
const loading = ref(false);
const giftKey = ref(0);

async function openGift(boxId) {
  if (loading.value) return;
  selectedBox.value = boxId;
  loading.value = true;
  try {
    const res = await fetch('/api/gift');
    if (!res.ok) throw new Error('API error');
    const data = await res.json();
    gift.value = data.gift;
    giftKey.value += 1;
  } catch {
    gift.value = {
      title: 'Ngôi Sao May Mắn',
      emoji: '🌟',
      description: 'Chúc bạn một mùa Giáng Sinh tràn đầy yêu thương, bình an và thật nhiều niềm vui bất ngờ!',
    };
    giftKey.value += 1;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section id="gifts" class="gift-section">
    <h2 class="section-title">🎁 Mở Hộp Quà Bí Mật</h2>
    <p class="section-subtitle">
      Chọn một trong ba hộp quà dưới cây thông để nhận thông điệp Giáng Sinh đặc biệt dành riêng cho bạn.
    </p>

    <div class="gift-grid">
      <button
        v-for="box in boxes"
        :key="box.id"
        type="button"
        class="gift-box"
        :class="[box.color, { active: selectedBox === box.id }]"
        @click="openGift(box.id)"
      >
        <span class="gift-icon">🎁</span>
        <span class="gift-label">{{ box.label }}</span>
        <span class="gift-cta">Nhấn để mở</span>
      </button>
    </div>

    <div class="gift-result glass-card" :class="{ 'is-loading': loading }">
      <transition name="fade" mode="out-in">
        <div v-if="gift" :key="giftKey" class="gift-content">
          <div class="gift-emoji">{{ gift.emoji }}</div>
          <h3>{{ gift.title }}</h3>
          <p>{{ gift.description }}</p>
        </div>
        <div v-else key="placeholder" class="gift-placeholder">
          <div class="gift-emoji muted-emoji">✨</div>
          <p class="loading-text">Chọn một hộp quà phía trên để mở thông điệp Giáng Sinh bí mật nhé!</p>
        </div>
      </transition>
    </div>
  </section>
</template>

<style scoped>
.gift-section {
  padding: 4rem 0;
}

.gift-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1.25rem;
  max-width: 780px;
  margin: 0 auto;
}

.gift-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  padding: 2rem 1.25rem;
  border-radius: 20px;
  border: 1px solid var(--border-gold);
  color: var(--snow);
  cursor: pointer;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.gift-box.red {
  background: linear-gradient(145deg, rgba(214, 40, 57, 0.35), rgba(110, 18, 28, 0.55));
}

.gift-box.gold {
  background: linear-gradient(145deg, rgba(246, 196, 83, 0.3), rgba(133, 95, 22, 0.5));
}

.gift-box.green {
  background: linear-gradient(145deg, rgba(31, 138, 91, 0.35), rgba(13, 66, 44, 0.55));
}

.gift-box:hover {
  transform: translateY(-6px) rotate(-1deg);
  box-shadow: 0 18px 34px rgba(0, 0, 0, 0.38);
}

.gift-box.active {
  border-color: var(--gold-light);
  box-shadow: 0 0 0 2px rgba(255, 227, 148, 0.35);
}

.gift-icon {
  font-size: 2.75rem;
}

.gift-label {
  font-weight: 700;
  font-size: 1.05rem;
}

.gift-cta {
  font-size: 0.82rem;
  color: var(--gold-light);
}

.gift-result {
  max-width: 620px;
  min-height: 225px;
  margin: 2rem auto 0;
  padding: 2rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: opacity 0.2s ease;
}

.gift-result.is-loading {
  opacity: 0.7;
}

.gift-content,
.gift-placeholder {
  width: 100%;
}

.gift-emoji {
  font-size: 3rem;
  line-height: 1.1;
  margin-bottom: 0.5rem;
}

.muted-emoji {
  opacity: 0.75;
}

.gift-result h3 {
  font-family: var(--font-display);
  font-size: 1.55rem;
  color: var(--gold-light);
  margin-bottom: 0.5rem;
}

.gift-result p {
  color: var(--snow);
  opacity: 0.92;
}

.loading-text {
  color: var(--muted);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
</style>
