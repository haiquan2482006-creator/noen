<script setup>
import { RouterLink } from 'vue-router';
import ChristmasTree from '../components/ChristmasTree.vue';
import CountdownTimer from '../components/CountdownTimer.vue';
import GiftSection from '../components/GiftSection.vue';

const highlights = [
  {
    icon: '🕯️',
    title: 'Đêm Giáng Sinh Ấm Áp',
    text: 'Ánh nến lung linh, mùi quế và ly ca cao nóng tạo nên bầu không khí sum vầy khó quên.',
  },
  {
    icon: '🎶',
    title: 'Giai Điệu Mùa Lễ Hội',
    text: 'Bật hộp nhạc Jingle Bells ngay trên góc phải để cảm nhận trọn vẹn tinh thần Noel.',
  },
  {
    icon: '🤝',
    title: 'Trao Gửi Yêu Thương',
    text: 'Một lời chúc chân thành kèm hoạt ảnh cây thông lung linh sẽ là món quà thật ý nghĩa.',
  },
];
</script>

<template>
  <!-- Hero Section -->
  <section class="hero">
    <div class="hero-content">
      <span class="hero-badge">✨ Mùa Lễ Hội An Lành 2026</span>
      <h1 class="hero-title">
        Giáng Sinh Ấm Áp &amp; <span>Tràn Đầy Yêu Thương</span>
      </h1>
      <p class="hero-desc">
        Cùng đếm ngược tới đêm Giáng Sinh lung linh, mở những hộp quà bất ngờ và tự tạo hoạt ảnh cây thông kèm lời chúc gửi tới người bạn yêu thương.
      </p>

      <div class="hero-actions">
        <RouterLink to="/tao-loi-chuc" class="btn-primary">
          ✨ Tạo lời chúc
        </RouterLink>
        <a href="#gifts" class="btn-secondary">🎁 Mở hộp quà bí mật</a>
      </div>

      <CountdownTimer />
    </div>

    <div class="hero-visual">
      <ChristmasTree />
    </div>
  </section>

  <!-- Highlights Section -->
  <section id="highlights" class="highlights-section">
    <h2 class="section-title">✨ Không Khí Giáng Sinh</h2>
    <p class="section-subtitle">
      Những điều giản dị làm nên một mùa đông thật ấm áp và đáng nhớ.
    </p>

    <div class="highlights-grid">
      <article v-for="item in highlights" :key="item.title" class="highlight-card glass-card">
        <div class="highlight-icon">{{ item.icon }}</div>
        <h3>{{ item.title }}</h3>
        <p>{{ item.text }}</p>
      </article>
    </div>
  </section>

  <!-- Secret Gift Box -->
  <GiftSection />
</template>

<style scoped>
/* Hero */
.hero {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr;
  gap: 2.5rem;
  align-items: center;
  padding: 4rem 0 3rem;
}

@media (max-width: 860px) {
  .hero {
    grid-template-columns: 1fr;
    text-align: center;
    padding-top: 2.5rem;
  }

  .hero-actions {
    justify-content: center;
  }
}

.hero-badge {
  display: inline-block;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.14);
  border: 1px solid var(--border-gold);
  padding: 0.35rem 0.95rem;
  border-radius: 999px;
  margin-bottom: 1.15rem;
}

.hero-title {
  font-family: var(--font-display);
  font-size: clamp(2.2rem, 4.6vw, 3.6rem);
  line-height: 1.15;
  margin-bottom: 1rem;
}

.hero-title span {
  color: var(--gold-light);
}

.hero-desc {
  color: var(--muted);
  font-size: 1.03rem;
  max-width: 560px;
  margin-bottom: 1.75rem;
}

@media (max-width: 860px) {
  .hero-desc {
    margin-left: auto;
    margin-right: auto;
  }
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
}

.btn-primary,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.85rem 1.45rem;
  border-radius: 14px;
  text-decoration: none;
  font-weight: 700;
  font-size: 0.95rem;
  cursor: pointer;
  border: none;
  transition: transform 0.2s ease, filter 0.2s ease;
}

.btn-primary {
  background: linear-gradient(135deg, var(--crimson), #b81d2c);
  color: #fff;
  box-shadow: 0 10px 25px rgba(214, 40, 57, 0.35);
}

.btn-secondary {
  background: rgba(246, 196, 83, 0.14);
  border: 1px solid var(--border-gold);
  color: var(--gold-light);
}

.btn-primary:hover,
.btn-secondary:hover {
  transform: translateY(-2px);
  filter: brightness(1.08);
}

/* Highlights */
.highlights-section {
  padding: 3.5rem 0;
}

.highlights-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 1.25rem;
}

.highlight-card {
  padding: 1.75rem;
  text-align: center;
  transition: transform 0.2s ease;
}

.highlight-card:hover {
  transform: translateY(-4px);
}

.highlight-icon {
  font-size: 2.2rem;
  margin-bottom: 0.75rem;
}

.highlight-card h3 {
  font-family: var(--font-display);
  font-size: 1.25rem;
  color: var(--gold-light);
  margin-bottom: 0.5rem;
}

.highlight-card p {
  color: var(--muted);
  font-size: 0.92rem;
}

@media (max-width: 640px) {
  .hero {
    padding: 1.75rem 0 2rem;
    gap: 1.5rem;
  }

  .hero-title {
    font-size: clamp(1.85rem, 8.2vw, 2.4rem);
  }

  .hero-desc {
    font-size: 0.94rem;
    margin-bottom: 1.35rem;
  }

  .hero-actions {
    flex-direction: column;
    align-items: stretch;
  }

  .btn-primary,
  .btn-secondary {
    justify-content: center;
    padding: 0.8rem 1.15rem;
    font-size: 0.92rem;
  }

  .highlights-section {
    padding: 2rem 0;
  }
}
</style>
