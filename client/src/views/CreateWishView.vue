<script setup>
import { RouterLink } from 'vue-router';
import TreeCardStudio from '../components/TreeCardStudio.vue';

defineProps({
  user: {
    type: Object,
    default: null,
  },
  token: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['request-login']);
</script>

<template>
  <div class="create-wish-page">
    <div class="back-bar">
      <RouterLink to="/" class="back-link">← Quay lại trang chủ</RouterLink>
    </div>

    <!-- Require Login Gate: Guests cannot create cards/wishes until signed in -->
    <section v-if="!user" class="login-gate glass-card">
      <div class="gate-icon" aria-hidden="true">🔒🎄</div>
      <h2>Vui lòng đăng nhập để tạo thiệp</h2>
      <p>
        Bạn cần đăng nhập tài khoản để tạo hoạt ảnh cây thông 3D, viết lời chúc Giáng Sinh,
        tải ảnh kỷ niệm và xuất mã QR gửi tặng người thân.
      </p>

      <div class="gate-actions">
        <button type="button" class="gate-login-btn" @click="emit('request-login')">
          👤 Đăng nhập / Đăng ký ngay
        </button>
        <RouterLink to="/" class="gate-home-btn">← Về trang chủ</RouterLink>
      </div>

      <small class="gate-note">
        ✨ Đăng ký tài khoản hoàn toàn miễn phí chỉ mất 5 giây để lưu lại toàn bộ thiệp bạn đã tạo.
      </small>
    </section>

    <TreeCardStudio
      v-else
      :user="user"
      :token="token"
      @request-login="emit('request-login')"
    />
  </div>
</template>

<style scoped>
.create-wish-page {
  padding-top: 1.75rem;
  min-height: 72vh;
}

.back-bar {
  margin-bottom: 0.75rem;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--gold-light);
  text-decoration: none;
  font-size: 0.92rem;
  font-weight: 600;
  padding: 0.45rem 0.95rem;
  border-radius: 999px;
  background: rgba(246, 196, 83, 0.12);
  border: 1px solid var(--border-gold);
  transition: background 0.2s ease, transform 0.15s ease;
}

.back-link:hover {
  background: rgba(246, 196, 83, 0.22);
  transform: translateX(-2px);
}

.login-gate {
  max-width: 560px;
  margin: 2.5rem auto 4rem;
  padding: 2.75rem 2rem;
  text-align: center;
  background:
    radial-gradient(circle at 50% 15%, rgba(246, 196, 83, 0.18), transparent 55%),
    rgba(10, 29, 36, 0.9);
}

.gate-icon {
  font-size: 3.4rem;
  line-height: 1.1;
  margin-bottom: 0.9rem;
}

.login-gate h2 {
  font-family: var(--font-display);
  font-size: clamp(1.55rem, 3.5vw, 2.05rem);
  color: var(--gold-light);
  margin-bottom: 0.7rem;
}

.login-gate p {
  color: var(--muted);
  font-size: 0.96rem;
  line-height: 1.65;
  max-width: 440px;
  margin: 0 auto 1.65rem;
}

.gate-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.75rem;
}

.gate-login-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  background: linear-gradient(135deg, var(--crimson), #b81d2c);
  color: #fff;
  border: 1.5px solid rgba(255, 227, 148, 0.55);
  border-radius: 999px;
  padding: 0.85rem 1.75rem;
  font-size: 0.96rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 12px 28px rgba(214, 40, 57, 0.38);
  transition: transform 0.18s ease, filter 0.18s ease;
}

.gate-login-btn:hover {
  transform: translateY(-2px);
  filter: brightness(1.08);
}

.gate-home-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.12);
  border: 1px solid var(--border-gold);
  border-radius: 999px;
  padding: 0.82rem 1.35rem;
  font-size: 0.9rem;
  font-weight: 600;
  transition: background 0.18s ease;
}

.gate-home-btn:hover {
  background: rgba(246, 196, 83, 0.22);
}

.gate-note {
  display: block;
  margin-top: 1.35rem;
  font-size: 0.82rem;
  color: var(--muted);
}

@media (max-width: 640px) {
  .login-gate {
    margin: 1.5rem auto 2.5rem;
    padding: 2rem 1.25rem;
  }

  .gate-actions {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
