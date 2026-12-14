<script setup>
import { ref } from 'vue';

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['close', 'authenticated']);

const mode = ref('login'); // 'login' | 'register'
const username = ref('');
const displayName = ref('');
const password = ref('');
const loading = ref(false);
const error = ref('');

function switchMode(nextMode) {
  mode.value = nextMode;
  error.value = '';
}

async function handleSubmit() {
  error.value = '';
  loading.value = true;

  try {
    const endpoint = mode.value === 'login' ? '/api/auth/login' : '/api/auth/register';
    const payload =
      mode.value === 'login'
        ? { username: username.value.trim(), password: password.value }
        : {
            username: username.value.trim(),
            displayName: displayName.value.trim(),
            password: password.value,
          };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Đã xảy ra lỗi, vui lòng thử lại.');
    }

    localStorage.setItem('noel_token', data.token);
    emit('authenticated', { user: data.user, token: data.token });
    username.value = '';
    displayName.value = '';
    password.value = '';
    emit('close');
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <transition name="modal-fade">
    <div v-if="open" class="modal-backdrop" @click.self="emit('close')">
      <div class="auth-modal glass-card" role="dialog" aria-modal="true" aria-label="Đăng nhập tài khoản">
        <button class="close-btn" @click="emit('close')" aria-label="Đóng">✕</button>

        <div class="auth-header">
          <span class="auth-emoji">🎅</span>
          <h3>{{ mode === 'login' ? 'Đăng Nhập Noel 2026' : 'Tạo Tài Khoản Mới' }}</h3>
          <p>
            {{
              mode === 'login'
                ? 'Đăng nhập để lưu và quản lý các hoạt ảnh cây thông & lời chúc của bạn.'
                : 'Chỉ mất vài giây để bắt đầu tạo và lưu những lời chúc lung linh.'
            }}
          </p>
        </div>

        <div class="auth-tabs">
          <button
            type="button"
            class="tab-btn"
            :class="{ active: mode === 'login' }"
            @click="switchMode('login')"
          >
            Đăng nhập
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: mode === 'register' }"
            @click="switchMode('register')"
          >
            Đăng ký
          </button>
        </div>

        <form class="auth-form" @submit.prevent="handleSubmit">
          <label class="field">
            <span>Tên đăng nhập / Email</span>
            <input
              v-model="username"
              type="text"
              minlength="3"
              maxlength="60"
              placeholder="Ví dụ: admin@gmail.com hoặc minhanh2026"
              required
            />
          </label>

          <label v-if="mode === 'register'" class="field">
            <span>Tên hiển thị</span>
            <input
              v-model="displayName"
              type="text"
              maxlength="40"
              placeholder="Ví dụ: Minh Anh"
            />
          </label>

          <label class="field">
            <span>Mật khẩu</span>
            <input
              v-model="password"
              type="password"
              minlength="4"
              placeholder="Tối thiểu 4 ký tự"
              required
            />
          </label>

          <p v-if="error" class="auth-error">{{ error }}</p>

          <button class="submit-btn" type="submit" :disabled="loading">
            {{
              loading
                ? 'Đang xử lý...'
                : mode === 'login'
                  ? '✨ Đăng nhập ngay'
                  : '🎄 Đăng ký & Đăng nhập'
            }}
          </button>
        </form>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(3, 10, 14, 0.78);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.auth-modal {
  position: relative;
  width: 100%;
  max-width: 430px;
  padding: 2rem;
  background: rgba(11, 31, 38, 0.94);
}

.close-btn {
  position: absolute;
  top: 1rem;
  right: 1rem;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: var(--snow);
  cursor: pointer;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.16);
}

.auth-header {
  text-align: center;
  margin-bottom: 1.25rem;
}

.auth-emoji {
  font-size: 2.3rem;
  display: block;
  margin-bottom: 0.35rem;
}

.auth-header h3 {
  font-family: var(--font-display);
  font-size: 1.55rem;
  color: var(--gold-light);
  margin-bottom: 0.35rem;
}

.auth-header p {
  font-size: 0.88rem;
  color: var(--muted);
}

.auth-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  background: rgba(7, 21, 27, 0.7);
  padding: 0.35rem;
  border-radius: 12px;
  margin-bottom: 1.25rem;
}

.tab-btn {
  border: none;
  background: transparent;
  color: var(--muted);
  padding: 0.55rem;
  border-radius: 9px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.2s ease, color 0.2s ease;
}

.tab-btn.active {
  background: rgba(246, 196, 83, 0.2);
  color: var(--gold-light);
}

.field {
  display: block;
  margin-bottom: 0.95rem;
}

.field span {
  display: block;
  font-size: 0.85rem;
  color: var(--muted);
  margin-bottom: 0.35rem;
}

input {
  width: 100%;
  background: rgba(7, 21, 27, 0.78);
  border: 1px solid rgba(246, 196, 83, 0.28);
  border-radius: 11px;
  padding: 0.72rem 0.9rem;
  color: var(--snow);
  font-size: 0.94rem;
  outline: none;
}

input:focus {
  border-color: var(--gold);
}

.auth-error {
  color: #ff8a95;
  font-size: 0.86rem;
  margin-bottom: 0.9rem;
}

.submit-btn {
  width: 100%;
  background: linear-gradient(135deg, var(--crimson), #b81d2c);
  color: #fff;
  border: none;
  border-radius: 12px;
  padding: 0.85rem 1.2rem;
  font-weight: 700;
  font-size: 0.95rem;
  cursor: pointer;
  transition: transform 0.15s ease, filter 0.15s ease;
}

.submit-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.22s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
