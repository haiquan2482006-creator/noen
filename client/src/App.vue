<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router';
import SnowfallCanvas from './components/SnowfallCanvas.vue';
import SantaSleigh3D from './components/SantaSleigh3D.vue';
import AuthModal from './components/AuthModal.vue';
import AdminView from './views/AdminView.vue';
import { startMusicBox, stopMusicBox } from './utils/musicBox.js';

const route = useRoute();
const router = useRouter();

const snowEnabled = ref(true);
const musicPlaying = ref(false);
const authModalOpen = ref(false);
const user = ref(null);
const token = ref(localStorage.getItem('noel_token') || '');
const adminChecking = ref(Boolean(token.value && localStorage.getItem('noel_role') === 'admin'));
const userMenuOpen = ref(false);
const userMenuRef = ref(null);
const avatarInputRef = ref(null);
const updatingAvatar = ref(false);

const isAdmin = computed(() => user.value?.role === 'admin');
const isPublicCardRoute = computed(
  () => route.path.startsWith('/card/') || route.path.startsWith('/thiep/')
);
const authReady = ref(false);

function getVisitorId() {
  let id = localStorage.getItem('noel_visitor_id');
  if (!id) {
    id = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem('noel_visitor_id', id);
  }
  return id;
}

async function trackVisit(targetPath = route.fullPath || '/') {
  if (user.value?.role === 'admin') return;
  const cleanPath = String(targetPath || '/').split('#')[0] || '/';
  if (cleanPath.startsWith('/admin')) return;
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (token.value) {
      headers.Authorization = `Bearer ${token.value}`;
    }
    await fetch('/api/visits/track', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        visitorId: getVisitorId(),
        path: cleanPath,
        referrer: document.referrer || '',
      }),
    });
  } catch {
    // ignore analytics failures
  }
}

const userInitials = computed(() => {
  const name = String(user.value?.displayName || user.value?.username || '').trim();
  if (!name) return '👤';
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
});

function toggleMusic() {
  if (musicPlaying.value) {
    stopMusicBox();
    musicPlaying.value = false;
  } else {
    startMusicBox();
    musicPlaying.value = true;
  }
}

function handleAuthenticated(payload) {
  user.value = payload.user;
  token.value = payload.token;
  localStorage.setItem('noel_role', payload.user?.role || 'user');
  userMenuOpen.value = false;

  if (payload.user?.role === 'admin') {
    stopMusicBox();
    musicPlaying.value = false;
    router.replace('/admin');
  } else {
    trackVisit(route.fullPath || '/');
  }
}

async function handleLogout() {
  userMenuOpen.value = false;
  const wasAdmin = user.value?.role === 'admin';
  if (token.value) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token.value}` },
      });
    } catch {
      // ignore
    }
  }
  localStorage.removeItem('noel_token');
  localStorage.removeItem('noel_role');
  token.value = '';
  user.value = null;

  if (wasAdmin || route.path === '/admin') {
    router.replace('/');
  }
}

function triggerAvatarPicker() {
  avatarInputRef.value?.click();
}

function compressAvatar(file, size = 180) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function handleAvatarChange(event) {
  const file = event.target.files?.[0];
  if (!file || !token.value) return;
  updatingAvatar.value = true;
  try {
    const dataUrl = await compressAvatar(file);
    const res = await fetch('/api/auth/avatar', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token.value}`,
      },
      body: JSON.stringify({ avatar: dataUrl }),
    });
    if (res.ok) {
      const data = await res.json();
      user.value = data.user;
    }
  } finally {
    updatingAvatar.value = false;
    event.target.value = '';
  }
}

function handleOutsideClick(event) {
  if (userMenuOpen.value && userMenuRef.value && !userMenuRef.value.contains(event.target)) {
    userMenuOpen.value = false;
  }
}

watch(
  [isAdmin, () => route.path],
  ([admin, currentPath]) => {
    if (admin && !isPublicCardRoute.value && currentPath !== '/admin') {
      router.replace('/admin');
    }
  },
  { immediate: true }
);

watch(
  () => route.fullPath,
  (nextPath) => {
    if (authReady.value) {
      trackVisit(nextPath);
    }
  }
);

onMounted(async () => {
  document.addEventListener('click', handleOutsideClick);
  if (token.value) {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token.value}` },
      });
      if (res.ok) {
        const data = await res.json();
        user.value = data.user;
        localStorage.setItem('noel_role', data.user?.role || 'user');
        if (data.user?.role === 'admin' && !isPublicCardRoute.value && route.path !== '/admin') {
          await router.replace('/admin');
        }
      } else {
        localStorage.removeItem('noel_token');
        localStorage.removeItem('noel_role');
        token.value = '';
      }
    } catch {
      // ignore if backend not running yet
    } finally {
      adminChecking.value = false;
      authReady.value = true;
    }
  } else {
    adminChecking.value = false;
    authReady.value = true;
  }

  trackVisit(route.fullPath || '/');
});

onUnmounted(() => {
  document.removeEventListener('click', handleOutsideClick);
  stopMusicBox();
});
</script>

<template>
  <!-- Avoid flashing public homepage when reloading as admin -->
  <div v-if="adminChecking" class="admin-loading-screen">
    <p>🛡️ Đang tải trang quản lý...</p>
  </div>

  <!-- Admin Mode: Dedicated Management Dashboard ONLY (no public homepage/header/footer) -->
  <AdminView
    v-else-if="isAdmin && !isPublicCardRoute"
    :user="user"
    :token="token"
    @logout="handleLogout"
    @request-login="authModalOpen = true"
  />

  <!-- Standard Public Site -->
  <div v-else class="page">
    <SnowfallCanvas :enabled="snowEnabled" />
    <SantaSleigh3D v-if="!isPublicCardRoute" />

    <header class="navbar">
      <!-- Twinkling Fairy Lights Garland integrated into header -->
      <div class="lights-garland" aria-hidden="true">
        <span v-for="n in 18" :key="n" class="light-bulb" :class="`c-${n % 4}`"></span>
      </div>

      <div class="nav-container nav-inner">
        <RouterLink to="/" class="brand">
          <span class="brand-icon">🎄</span>
          <span>giangsinh</span>
        </RouterLink>

        <nav class="nav-links">
          <RouterLink to="/#highlights">Khoảnh khắc</RouterLink>
          <RouterLink to="/#gifts">Mở quà</RouterLink>
          <RouterLink to="/da-tao" active-class="nav-active">Thiệp đã tạo</RouterLink>
        </nav>

        <div class="nav-controls">
          <button type="button" class="pill-btn" @click="snowEnabled = !snowEnabled">
            {{ snowEnabled ? '❄️ Tắt tuyết' : '❄️ Bật tuyết' }}
          </button>
          <button type="button" class="pill-btn gold" @click="toggleMusic">
            {{ musicPlaying ? '🔇 Tắt nhạc' : '🎵 Jingle Bells' }}
          </button>

          <!-- Circular Avatar + Dropdown when logged in -->
          <div v-if="user" ref="userMenuRef" class="avatar-menu-wrap">
            <button
              type="button"
              class="avatar-circle-btn"
              :title="user.displayName"
              aria-label="Tài khoản người dùng"
              @click="userMenuOpen = !userMenuOpen"
            >
              <img v-if="user.avatar" :src="user.avatar" :alt="user.displayName" class="avatar-img" />
              <span v-else class="avatar-initials">{{ userInitials }}</span>
              <span class="online-dot" aria-hidden="true"></span>
            </button>

            <input
              ref="avatarInputRef"
              type="file"
              accept="image/*"
              class="hidden-file-input"
              @change="handleAvatarChange"
            />

            <transition name="drop-fade">
              <div v-if="userMenuOpen" class="user-dropdown glass-card">
                <div class="dropdown-profile">
                  <div class="dropdown-avatar">
                    <img v-if="user.avatar" :src="user.avatar" :alt="user.displayName" class="avatar-img" />
                    <span v-else class="avatar-initials lg">{{ userInitials }}</span>
                  </div>
                  <div class="dropdown-meta">
                    <strong>{{ user.displayName }}</strong>
                    <small>@{{ user.username }}</small>
                  </div>
                </div>

                <div class="dropdown-divider"></div>

                <button
                  type="button"
                  class="dropdown-item"
                  :disabled="updatingAvatar"
                  @click="triggerAvatarPicker"
                >
                  🖼️ {{ updatingAvatar ? 'Đang cập nhật ảnh...' : 'Đổi ảnh đại diện' }}
                </button>
                <RouterLink to="/da-tao" class="dropdown-item" @click="userMenuOpen = false">
                  📚 Thiệp đã tạo
                </RouterLink>
                <RouterLink to="/tao-loi-chuc" class="dropdown-item" @click="userMenuOpen = false">
                  ✨ Tạo lời chúc mới
                </RouterLink>

                <div class="dropdown-divider"></div>

                <button type="button" class="dropdown-item danger" @click="handleLogout">
                  🚪 Đăng xuất
                </button>
              </div>
            </transition>
          </div>

          <button v-else type="button" class="pill-btn crimson" @click="authModalOpen = true">
            👤 Đăng nhập
          </button>
        </div>
      </div>
    </header>

    <main class="container">
      <RouterView
        :user="user"
        :token="token"
        @request-login="authModalOpen = true"
        @logout="handleLogout"
      />
    </main>

    <footer class="footer">
      <div class="container">
        <p>🎄 Chúc bạn và gia đình một mùa Giáng Sinh An Lành &amp; Năm Mới Hạnh Phúc! ❄️</p>
        <small>Xây dựng với Vue.js 3 + Node.js (Express)</small>
      </div>
    </footer>

    <AuthModal
      :open="authModalOpen"
      @close="authModalOpen = false"
      @authenticated="handleAuthenticated"
    />
  </div>
</template>

<style scoped>
.page {
  position: relative;
  z-index: 1;
}

.admin-loading-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at top, #102733, #071319 70%);
  color: var(--gold-light);
  font-size: 1rem;
  font-weight: 600;
}

.container {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 1.25rem;
}

.nav-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 1.25rem;
}

/* Fairy lights */
.lights-garland {
  display: flex;
  justify-content: space-around;
  align-items: flex-start;
  padding: 0.35rem 0.75rem 0.2rem;
  position: relative;
  border-top: 2px solid rgba(246, 196, 83, 0.22);
}

.light-bulb {
  position: relative;
  width: 10px;
  height: 14px;
  border-radius: 50% 50% 50% 50% / 35% 35% 65% 65%;
  animation: glow 1.8s ease-in-out infinite;
}

.light-bulb::before {
  content: '';
  position: absolute;
  top: -4px;
  left: 50%;
  transform: translateX(-50%);
  width: 5px;
  height: 4px;
  border-radius: 2px 2px 0 0;
  background: rgba(246, 196, 83, 0.55);
}

.c-0 { background: #ff595e; box-shadow: 0 2px 12px rgba(255, 89, 94, 0.85); }
.c-1 { background: #ffca3a; box-shadow: 0 2px 12px rgba(255, 202, 58, 0.85); animation-delay: 0.4s; }
.c-2 { background: #8ac926; box-shadow: 0 2px 12px rgba(138, 201, 38, 0.85); animation-delay: 0.8s; }
.c-3 { background: #4cc9f0; box-shadow: 0 2px 12px rgba(76, 201, 240, 0.85); animation-delay: 1.2s; }

@keyframes glow {
  0%, 100% { opacity: 0.5; transform: scale(0.92); }
  50% { opacity: 1; transform: scale(1.08); }
}

/* Navbar */
.navbar {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(6, 19, 24, 0.86);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(246, 196, 83, 0.16);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
}

.nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.6rem;
  padding-bottom: 0.7rem;
  flex-wrap: nowrap;
}

@media (max-width: 900px) {
  .nav-inner {
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 0.65rem;
  }
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  text-decoration: none;
  font-family: var(--font-display);
  font-size: 1.32rem;
  font-weight: 700;
  color: var(--gold-light);
  white-space: nowrap;
  border-radius: 10px;
  padding: 0.2rem 0.35rem;
  outline: none;
  flex-shrink: 0;
  transition: opacity 0.2s ease;
}

.brand:hover {
  opacity: 0.9;
}

.brand:focus-visible,
.nav-links a:focus-visible,
.pill-btn:focus-visible,
.avatar-circle-btn:focus-visible {
  outline: 2px solid rgba(246, 196, 83, 0.7);
  outline-offset: 2px;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.nav-links a {
  color: var(--muted);
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 500;
  white-space: nowrap;
  padding: 0.25rem 0.3rem;
  border-radius: 8px;
  outline: none;
  transition: color 0.2s ease;
}

.nav-links a:hover,
.nav-links a.nav-active {
  color: var(--gold-light);
}

.nav-controls {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-shrink: 0;
}

.pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: var(--snow);
  border-radius: 999px;
  padding: 0.42rem 0.85rem;
  font-size: 0.81rem;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  cursor: pointer;
  outline: none;
  transition: background 0.2s ease, transform 0.15s ease;
}

.pill-btn:hover {
  background: rgba(255, 255, 255, 0.16);
  transform: translateY(-1px);
}

.pill-btn.gold {
  border-color: var(--border-gold);
  background: rgba(246, 196, 83, 0.16);
  color: var(--gold-light);
}

.pill-btn.crimson {
  border-color: rgba(214, 40, 57, 0.6);
  background: rgba(214, 40, 57, 0.28);
  color: #fff;
}

/* Circular User Avatar & Dropdown */
.avatar-menu-wrap {
  position: relative;
}

.avatar-circle-btn {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  padding: 0;
  border: 2px solid var(--gold);
  background: linear-gradient(135deg, #d62839, #f6c453);
  color: #fff;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 14px rgba(246, 196, 83, 0.32);
  outline: none;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.avatar-circle-btn:hover {
  transform: scale(1.07);
  box-shadow: 0 6px 18px rgba(246, 196, 83, 0.5);
}

.avatar-img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.avatar-initials {
  font-size: 0.88rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: #fff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
}

.avatar-initials.lg {
  font-size: 1.05rem;
}

.online-dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #22c55e;
  border: 2px solid #07151b;
}

.hidden-file-input {
  display: none;
}

.user-dropdown {
  position: absolute;
  top: calc(100% + 0.6rem);
  right: 0;
  width: 240px;
  padding: 0.75rem;
  border-radius: 18px;
  background: rgba(10, 28, 35, 0.96);
  z-index: 60;
}

.dropdown-profile {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.35rem 0.4rem 0.55rem;
}

.dropdown-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 2px solid var(--gold);
  background: linear-gradient(135deg, #d62839, #f6c453);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}

.dropdown-meta {
  min-width: 0;
}

.dropdown-meta strong {
  display: block;
  color: var(--gold-light);
  font-size: 0.94rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dropdown-meta small {
  display: block;
  color: var(--muted);
  font-size: 0.78rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.dropdown-divider {
  height: 1px;
  background: rgba(246, 196, 83, 0.16);
  margin: 0.4rem 0;
}

.dropdown-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.55rem 0.65rem;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--snow);
  text-decoration: none;
  font-size: 0.86rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.dropdown-item:hover:not(:disabled) {
  background: rgba(246, 196, 83, 0.14);
  color: var(--gold-light);
}

.dropdown-item.danger {
  color: #ff95a0;
}

.dropdown-item.danger:hover {
  background: rgba(214, 40, 57, 0.22);
  color: #fff;
}

.drop-fade-enter-active,
.drop-fade-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.drop-fade-enter-from,
.drop-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* Footer */
.footer {
  margin-top: 2rem;
  padding: 2.5rem 0;
  text-align: center;
  border-top: 1px solid rgba(246, 196, 83, 0.14);
  color: var(--gold-light);
}

.footer small {
  display: block;
  margin-top: 0.4rem;
  color: var(--muted);
}

@media (max-width: 640px) {
  .container,
  .nav-container {
    padding: 0 0.85rem;
  }

  .lights-garland {
    padding: 0.25rem 0.4rem 0.12rem;
  }

  .light-bulb {
    width: 7px;
    height: 10px;
  }

  .nav-inner {
    padding-top: 0.45rem;
    padding-bottom: 0.55rem;
    gap: 0.45rem 0.75rem;
  }

  .brand {
    font-size: 1.12rem;
  }

  .nav-links {
    gap: 0.85rem;
    order: 3;
    width: 100%;
    justify-content: center;
  }

  .nav-links a {
    font-size: 0.83rem;
  }

  .pill-btn {
    padding: 0.36rem 0.68rem;
    font-size: 0.74rem;
  }

  .avatar-circle-btn {
    width: 34px;
    height: 34px;
  }
}
</style>
