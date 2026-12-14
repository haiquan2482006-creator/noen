<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import GreetingCardStage from '../components/GreetingCardStage.vue';
import { startMusicBox, stopMusicBox } from '../utils/musicBox.js';

const props = defineProps({
  user: {
    type: Object,
    default: null,
  },
  token: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['logout', 'request-login']);

const activeTab = ref('visits'); // 'visits' | 'cards' | 'users' | 'images'
const loading = ref(true);
const error = ref('');
const searchQuery = ref('');
const visitFilter = ref('all'); // 'all' | 'logged-in' | 'guest'

const stats = ref({
  totalUsers: 0,
  totalCards: 0,
  totalPhotos: 0,
  activeSessions: 0,
  totalVisits: 0,
  uniqueVisitors: 0,
});
const users = ref([]);
const cards = ref([]);
const images = ref([]);
const visits = ref([]);

// Fullscreen preview for inspecting any card
const previewCard = ref(null);
const previewAnimKey = ref(0);
const musicPlaying = ref(false);

const relationshipLabels = {
  family: '🏠 Gia đình',
  friend: '🤝 Bạn bè',
  friends: '🤝 Bạn bè',
  lover: '❤️ Người yêu',
};

const characterLabels = {
  santa: '🎅 Ông Già Noel',
  reindeer: '🦌 Tuần Lộc',
  snowman: '⛄ Người Tuyết',
  elf: '🧝 Yêu Tinh',
  angel: '👼 Thiên Thần',
  bear: '🧸 Gấu Bông',
};

const themeLabels = {
  classic: 'Thông Xanh',
  snow: 'Tuyết Bạc',
  royal: 'Vàng Hoàng Gia',
  rose: 'Hồng Pastel',
};

const filteredCards = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return cards.value;
  return cards.value.filter((c) =>
    [c.id, c.recipient, c.sender, c.opening, c.message]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q))
  );
});

const filteredUsers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return users.value;
  return users.value.filter((u) =>
    [u.id, u.username, u.displayName, u.role]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q))
  );
});

const filteredImages = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return images.value;
  return images.value.filter((img) =>
    [img.id, img.filename, img.category, img.cardId, img.userId, img.mimeType]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q))
  );
});

const filteredVisits = computed(() => {
  let list = visits.value;
  if (visitFilter.value === 'logged-in') {
    list = list.filter((v) => Boolean(v.userId));
  } else if (visitFilter.value === 'guest') {
    list = list.filter((v) => !v.userId);
  }
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return list;
  return list.filter((v) =>
    [v.displayName, v.username, v.visitorId, v.path, v.ip, v.device, v.browser, v.os]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q))
  );
});

function formatVisitPath(pathStr) {
  const p = String(pathStr || '/');
  if (p === '/') return '🏠 Trang chủ';
  if (p.startsWith('/tao-loi-chuc')) return '✨ Tạo lời chúc';
  if (p.startsWith('/da-tao')) return '📚 Thiệp đã tạo';
  if (p.startsWith('/card/') || p.startsWith('/thiep/')) return '💌 Xem thiệp QR';
  return `🌐 ${p}`;
}

function deviceIcon(device) {
  if (device === 'Mobile') return '📱';
  if (device === 'Tablet') return '📟';
  return '💻';
}

const imageCategoryLabels = {
  'card-photo': '🎄 Ảnh thiệp',
  avatar: '👤 Avatar',
  other: '🖼️ Khác',
};

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

async function fetchOverview() {
  if (!props.token || props.user?.role !== 'admin') {
    loading.value = false;
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const res = await fetch('/api/admin/overview', {
      headers: { Authorization: `Bearer ${props.token}` },
      cache: 'no-store',
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Không thể tải dữ liệu quản trị.');
    }
    stats.value = data.stats;
    users.value = data.users || [];
    cards.value = data.cards || [];
    images.value = data.images || [];
    visits.value = data.visits || [];
  } catch (err) {
    error.value = err.message;
  } finally {
    loading.value = false;
  }
}

async function deleteCard(card) {
  const ok = window.confirm(`Xóa thiệp "${card.id}" (gửi đến ${card.recipient})?`);
  if (!ok) return;
  try {
    const res = await fetch(`/api/admin/cards/${encodeURIComponent(card.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${props.token}` },
    });
    if (res.ok) {
      cards.value = cards.value.filter((c) => c.id !== card.id);
      images.value = images.value.filter((img) => img.cardId !== card.id);
      stats.value.totalCards = Math.max(0, stats.value.totalCards - 1);
      stats.value.totalPhotos = images.value.length;
    }
  } catch {
    // ignore
  }
}

async function deleteUser(u) {
  const ok = window.confirm(`Xóa tài khoản "${u.username}" (${u.displayName})?`);
  if (!ok) return;
  try {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${props.token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      window.alert(data.error || 'Không thể xóa tài khoản.');
      return;
    }
    users.value = users.value.filter((item) => item.id !== u.id);
    stats.value.totalUsers = Math.max(0, stats.value.totalUsers - 1);
  } catch {
    // ignore
  }
}

async function deleteImage(img) {
  const ok = window.confirm(`Xóa ảnh "${img.id}" khỏi collection images?`);
  if (!ok) return;
  try {
    const res = await fetch(`/api/admin/images/${encodeURIComponent(img.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${props.token}` },
    });
    if (res.ok) {
      images.value = images.value.filter((item) => item.id !== img.id);
      stats.value.totalPhotos = images.value.length;
      cards.value = cards.value.map((c) => ({
        ...c,
        photos: (c.photos || []).filter((url) => url !== img.url),
      }));
    }
  } catch {
    // ignore
  }
}

async function deleteVisit(v) {
  try {
    const res = await fetch(`/api/admin/visits/${encodeURIComponent(v.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${props.token}` },
    });
    if (res.ok) {
      visits.value = visits.value.filter((item) => item.id !== v.id);
      stats.value.totalVisits = Math.max(0, (stats.value.totalVisits || 0) - 1);
    }
  } catch {
    // ignore
  }
}

async function clearAllVisits() {
  const ok = window.confirm('Xóa toàn bộ lịch sử người vào web?');
  if (!ok) return;
  try {
    const res = await fetch('/api/admin/visits', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${props.token}` },
    });
    if (res.ok) {
      visits.value = [];
      stats.value.totalVisits = 0;
      stats.value.uniqueVisitors = 0;
    }
  } catch {
    // ignore
  }
}

function openCardPreview(card) {
  stopMusicBox();
  previewCard.value = { ...card };
  previewAnimKey.value += 1;
  if (card.music && card.music !== 'none') {
    startMusicBox(card.music);
    musicPlaying.value = true;
  } else {
    musicPlaying.value = false;
  }
}

function closeCardPreview() {
  stopMusicBox();
  musicPlaying.value = false;
  previewCard.value = null;
}

function togglePreviewMusic() {
  if (!previewCard.value || previewCard.value.music === 'none') return;
  if (musicPlaying.value) {
    stopMusicBox();
    musicPlaying.value = false;
  } else {
    startMusicBox(previewCard.value.music);
    musicPlaying.value = true;
  }
}

// Change Admin Password Modal state
const pwdModalOpen = ref(false);
const currentPassword = ref('');
const newPassword = ref('');
const confirmPassword = ref('');
const pwdLoading = ref(false);
const pwdError = ref('');
const pwdSuccess = ref('');

function openPasswordModal() {
  currentPassword.value = '';
  newPassword.value = '';
  confirmPassword.value = '';
  pwdError.value = '';
  pwdSuccess.value = '';
  pwdModalOpen.value = true;
}

function closePasswordModal() {
  if (pwdLoading.value) return;
  pwdModalOpen.value = false;
}

async function handleChangePassword() {
  pwdError.value = '';
  pwdSuccess.value = '';

  if (newPassword.value.length < 6) {
    pwdError.value = 'Mật khẩu mới phải có tối thiểu 6 ký tự.';
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    pwdError.value = 'Xác nhận mật khẩu mới không khớp.';
    return;
  }

  pwdLoading.value = true;
  try {
    const res = await fetch('/api/admin/password', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${props.token}`,
      },
      body: JSON.stringify({
        currentPassword: currentPassword.value,
        newPassword: newPassword.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Không thể đổi mật khẩu.');
    }
    pwdSuccess.value = '✅ Đổi mật khẩu thành công! Các phiên đăng nhập cũ khác đã được đăng xuất.';
    currentPassword.value = '';
    newPassword.value = '';
    confirmPassword.value = '';
  } catch (err) {
    pwdError.value = err.message;
  } finally {
    pwdLoading.value = false;
  }
}

watch(
  () => [props.user, props.token],
  () => {
    fetchOverview();
  }
);

onMounted(fetchOverview);

onUnmounted(() => {
  stopMusicBox();
});
</script>

<template>
  <div class="admin-shell">
    <!-- Dedicated Admin Topbar -->
    <header class="admin-topbar">
      <div class="admin-container topbar-inner">
        <div class="admin-brand">
          <span class="shield-badge">🛡️</span>
          <div>
            <h1>Trang Quản Lý Hệ Thống</h1>
            <small>Noel 2026 • MongoDB: noen</small>
          </div>
        </div>

        <div class="admin-right">
          <button type="button" class="admin-btn" @click="fetchOverview">🔄 Làm mới</button>
          <button
            v-if="user?.role === 'admin'"
            type="button"
            class="admin-btn primary"
            @click="openPasswordModal"
          >
            🔑 Đổi mật khẩu
          </button>
          <span v-if="user" class="admin-email-chip">👑 {{ user.username }}</span>
          <button type="button" class="admin-btn danger" @click="emit('logout')">🚪 Đăng xuất</button>
        </div>
      </div>
    </header>

    <main class="admin-container admin-main">
      <!-- Guard if somehow accessed directly without admin login -->
      <div v-if="!user || user.role !== 'admin'" class="guard-box glass-card">
        <h2>🔒 Khu vực dành riêng cho Quản trị viên</h2>
        <p>Vui lòng đăng nhập bằng tài khoản quản trị viên để truy cập.</p>
        <button type="button" class="admin-btn primary" @click="emit('request-login')">
          👤 Đăng nhập Admin
        </button>
      </div>

      <template v-else>
        <!-- KPI Stat Cards -->
        <section class="stats-grid">
          <article class="stat-card glass-card">
            <span class="stat-icon">👀</span>
            <div>
              <small>Lượt vào web</small>
              <strong>{{ stats.totalVisits || 0 }}</strong>
              <span class="stat-sub">{{ stats.uniqueVisitors || 0 }} khách khác nhau</span>
            </div>
          </article>
          <article class="stat-card glass-card">
            <span class="stat-icon">👥</span>
            <div>
              <small>Tổng tài khoản</small>
              <strong>{{ stats.totalUsers }}</strong>
            </div>
          </article>
          <article class="stat-card glass-card">
            <span class="stat-icon">💌</span>
            <div>
              <small>Tổng thiệp đã tạo</small>
              <strong>{{ stats.totalCards }}</strong>
            </div>
          </article>
          <article class="stat-card glass-card">
            <span class="stat-icon">📸</span>
            <div>
              <small>Kho ảnh (images)</small>
              <strong>{{ stats.totalPhotos }}</strong>
            </div>
          </article>
          <article class="stat-card glass-card">
            <span class="stat-icon">🟢</span>
            <div>
              <small>Phiên đang hoạt động</small>
              <strong>{{ stats.activeSessions }}</strong>
            </div>
          </article>
        </section>

        <!-- Tabs & Search Toolbar -->
        <section class="toolbar glass-card">
          <div class="tab-group">
            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'visits' }"
              @click="activeTab = 'visits'; searchQuery = ''"
            >
              👀 Người vào web ({{ visits.length }})
            </button>
            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'cards' }"
              @click="activeTab = 'cards'; searchQuery = ''"
            >
              💌 Quản lý Thiệp ({{ cards.length }})
            </button>
            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'users' }"
              @click="activeTab = 'users'; searchQuery = ''"
            >
              👥 Quản lý Tài khoản ({{ users.length }})
            </button>
            <button
              type="button"
              class="tab-btn"
              :class="{ active: activeTab === 'images' }"
              @click="activeTab = 'images'; searchQuery = ''"
            >
              🖼️ Kho ảnh DB ({{ images.length }})
            </button>
          </div>

          <input
            v-model="searchQuery"
            type="text"
            class="admin-search"
            :placeholder="
              activeTab === 'visits'
                ? '🔍 Tìm tên, IP, trang đã vào, thiết bị...'
                : activeTab === 'cards'
                  ? '🔍 Tìm theo mã thiệp, người nhận, người gửi...'
                  : activeTab === 'users'
                    ? '🔍 Tìm theo tên, email đăng nhập...'
                    : '🔍 Tìm theo mã ảnh, tên file, mã thiệp...'
            "
          />
        </section>

        <p v-if="error" class="admin-error">{{ error }}</p>

        <div v-if="loading" class="loading-panel glass-card">
          <p>⏳ Đang tải dữ liệu từ MongoDB...</p>
        </div>

        <!-- TAB 0: WEBSITE VISITORS LOG -->
        <section v-else-if="activeTab === 'visits'" class="table-panel glass-card">
          <div class="visits-bar">
            <div class="filter-pills">
              <button
                type="button"
                class="filter-pill"
                :class="{ active: visitFilter === 'all' }"
                @click="visitFilter = 'all'"
              >
                Tất cả ({{ visits.length }})
              </button>
              <button
                type="button"
                class="filter-pill"
                :class="{ active: visitFilter === 'logged-in' }"
                @click="visitFilter = 'logged-in'"
              >
                ✅ Đã đăng nhập ({{ visits.filter((v) => v.userId).length }})
              </button>
              <button
                type="button"
                class="filter-pill"
                :class="{ active: visitFilter === 'guest' }"
                @click="visitFilter = 'guest'"
              >
                👤 Khách vãng lai ({{ visits.filter((v) => !v.userId).length }})
              </button>
            </div>
            <button
              v-if="visits.length"
              type="button"
              class="row-btn del"
              @click="clearAllVisits"
            >
              🧹 Xóa lịch sử
            </button>
          </div>

          <div v-if="!filteredVisits.length" class="empty-msg">
            Chưa có lượt truy cập nào được ghi nhận. Khi có người vào trang chủ hoặc mở thiệp QR sẽ hiển thị ngay tại đây.
          </div>
          <div v-else class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Người truy cập</th>
                  <th>Trang đã vào</th>
                  <th>Thiết bị &amp; Trình duyệt</th>
                  <th>Địa chỉ IP</th>
                  <th>Thời gian vào</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="v in filteredVisits" :key="v.id">
                  <td>
                    <div class="user-cell">
                      <span class="mini-avatar" :class="{ guest: !v.userId }">
                        {{ v.userId ? (v.displayName || v.username || 'U').slice(0, 2).toUpperCase() : '👤' }}
                      </span>
                      <div>
                        <div class="cell-main">
                          <strong>{{ v.displayName }}</strong>
                          <span class="visit-type-tag" :class="v.userId ? 'member' : 'guest'">
                            {{ v.userId ? 'Thành viên' : 'Khách' }}
                          </span>
                        </div>
                        <small class="cell-sub">
                          {{ v.username ? `@${v.username}` : `Mã khách: ${v.visitorId}` }}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div class="cell-main">{{ formatVisitPath(v.path) }}</div>
                    <code class="id-code">{{ v.path }}</code>
                  </td>
                  <td>
                    <div class="cell-main">{{ deviceIcon(v.device) }} {{ v.device }} • {{ v.os }}</div>
                    <small class="cell-sub">Trình duyệt: {{ v.browser }}</small>
                  </td>
                  <td><code class="id-code">{{ v.ip }}</code></td>
                  <td><small>{{ formatDate(v.createdAt) }}</small></td>
                  <td>
                    <button type="button" class="row-btn del" @click="deleteVisit(v)">🗑️</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TAB 1: CARDS MANAGEMENT -->
        <section v-else-if="activeTab === 'cards'" class="table-panel glass-card">
          <div v-if="!filteredCards.length" class="empty-msg">Không có thiệp nào phù hợp.</div>
          <div v-else class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Mã thiệp</th>
                  <th>Người gửi → Người nhận</th>
                  <th>Quan hệ</th>
                  <th>Nhân vật &amp; Chủ đề</th>
                  <th>Ảnh</th>
                  <th>Ngày tạo</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="c in filteredCards" :key="c.id">
                  <td><code class="id-code">{{ c.id }}</code></td>
                  <td>
                    <div class="cell-main"><strong>{{ c.sender }}</strong> → <span class="gold-text">{{ c.recipient }}</span></div>
                    <small class="cell-sub">{{ c.opening || c.message }}</small>
                  </td>
                  <td>{{ relationshipLabels[c.relationship] || '🏠 Gia đình' }}</td>
                  <td>
                    <div>{{ characterLabels[c.character] || c.character }}</div>
                    <small class="cell-sub">{{ themeLabels[c.theme] || c.theme }}</small>
                  </td>
                  <td>{{ (c.photos || []).length }} ảnh</td>
                  <td><small>{{ formatDate(c.createdAt) }}</small></td>
                  <td>
                    <div class="row-actions">
                      <button type="button" class="row-btn view" @click="openCardPreview(c)">👁️ Xem</button>
                      <a :href="`/card/${c.id}`" target="_blank" rel="noopener" class="row-btn">🔗 Link</a>
                      <button type="button" class="row-btn del" @click="deleteCard(c)">🗑️</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TAB 2: USERS MANAGEMENT -->
        <section v-else-if="activeTab === 'users'" class="table-panel glass-card">
          <div v-if="!filteredUsers.length" class="empty-msg">Không có tài khoản nào phù hợp.</div>
          <div v-else class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Tên hiển thị</th>
                  <th>Vai trò</th>
                  <th>Số thiệp</th>
                  <th>Ngày tạo</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="u in filteredUsers" :key="u.id">
                  <td>
                    <div class="user-cell">
                      <span class="mini-avatar">
                        <img v-if="u.avatar" :src="u.avatar" :alt="u.displayName" />
                        <template v-else>{{ (u.displayName || u.username || '?').slice(0, 2).toUpperCase() }}</template>
                      </span>
                      <code>{{ u.username }}</code>
                    </div>
                  </td>
                  <td><strong>{{ u.displayName }}</strong></td>
                  <td>
                    <span class="role-badge" :class="u.role">
                      {{ u.role === 'admin' ? '👑 Admin' : '👤 User' }}
                    </span>
                  </td>
                  <td>{{ u.cardCount }} thiệp</td>
                  <td><small>{{ formatDate(u.createdAt) }}</small></td>
                  <td>
                    <button
                      v-if="u.role !== 'admin'"
                      type="button"
                      class="row-btn del"
                      @click="deleteUser(u)"
                    >
                      🗑️ Xóa
                    </button>
                    <small v-else class="locked-note">Hệ thống</small>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- TAB 3: IMAGES COLLECTION MANAGEMENT -->
        <section v-else class="table-panel glass-card">
          <div v-if="!filteredImages.length" class="empty-msg">
            Chưa có ảnh nào trong collection <code>noen.images</code>.
          </div>
          <div v-else class="images-grid">
            <article v-for="img in filteredImages" :key="img.id" class="image-card">
              <a :href="img.url" target="_blank" rel="noopener" class="image-thumb-wrap">
                <img :src="img.url" :alt="img.filename || img.id" loading="lazy" />
              </a>
              <div class="image-meta">
                <div class="image-meta-top">
                  <span class="img-cat-badge">{{ imageCategoryLabels[img.category] || '🖼️ Khác' }}</span>
                  <small>{{ formatBytes(img.size) }}</small>
                </div>
                <code class="id-code img-id">{{ img.id }}</code>
                <small v-if="img.cardId" class="cell-sub">Thiệp: {{ img.cardId }}</small>
                <small class="cell-sub">{{ formatDate(img.createdAt) }}</small>
                <div class="image-actions">
                  <a :href="img.url" target="_blank" rel="noopener" class="row-btn view">👁️ Mở ảnh</a>
                  <button type="button" class="row-btn del" @click="deleteImage(img)">🗑️ Xóa</button>
                </div>
              </div>
            </article>
          </div>
        </section>
      </template>
    </main>

    <!-- Fullscreen Card Preview Overlay -->
    <div v-if="previewCard" class="fullscreen-preview-backdrop">
      <div class="preview-bar">
        <button type="button" class="admin-btn" @click="previewAnimKey += 1">🔄 Phát lại</button>
        <button
          v-if="previewCard.music && previewCard.music !== 'none'"
          type="button"
          class="admin-btn primary"
          @click="togglePreviewMusic"
        >
          {{ musicPlaying ? '🔊 Tắt loa' : '🔇 Bật loa' }}
        </button>
        <button type="button" class="admin-btn danger" @click="closeCardPreview">✕ Đóng</button>
      </div>
      <GreetingCardStage :card="previewCard" :anim-key="previewAnimKey" :fullscreen="true" />
    </div>

    <!-- Change Admin Password Modal -->
    <div v-if="pwdModalOpen" class="pwd-modal-backdrop" @click.self="closePasswordModal">
      <div class="pwd-modal glass-card" role="dialog" aria-modal="true" aria-label="Đổi mật khẩu Admin">
        <button type="button" class="pwd-close-btn" @click="closePasswordModal" aria-label="Đóng">✕</button>
        <h3>🔑 Đổi mật khẩu Admin</h3>
        <p class="pwd-sub">Cập nhật mật khẩu mới cho tài khoản quản trị viên đang đăng nhập.</p>

        <form class="pwd-form" @submit.prevent="handleChangePassword">
          <label class="pwd-field">
            <span>Mật khẩu hiện tại</span>
            <input
              v-model="currentPassword"
              type="password"
              autocomplete="current-password"
              placeholder="Nhập mật khẩu hiện tại"
              required
            />
          </label>

          <label class="pwd-field">
            <span>Mật khẩu mới</span>
            <input
              v-model="newPassword"
              type="password"
              minlength="6"
              autocomplete="new-password"
              placeholder="Tối thiểu 6 ký tự"
              required
            />
          </label>

          <label class="pwd-field">
            <span>Nhập lại mật khẩu mới</span>
            <input
              v-model="confirmPassword"
              type="password"
              minlength="6"
              autocomplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
              required
            />
          </label>

          <p v-if="pwdError" class="pwd-msg error">{{ pwdError }}</p>
          <p v-if="pwdSuccess" class="pwd-msg success">{{ pwdSuccess }}</p>

          <div class="pwd-actions">
            <button type="button" class="admin-btn" @click="closePasswordModal">Hủy</button>
            <button type="submit" class="admin-btn primary" :disabled="pwdLoading">
              {{ pwdLoading ? 'Đang lưu...' : '💾 Lưu mật khẩu mới' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-shell {
  min-height: 100vh;
  background:
    radial-gradient(circle at 15% 10%, rgba(246, 196, 83, 0.1), transparent 36%),
    linear-gradient(180deg, #061218 0%, #0b1f28 100%);
  color: var(--snow);
}

.admin-container {
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 1.25rem;
}

.admin-topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(5, 16, 22, 0.9);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(246, 196, 83, 0.2);
}

.topbar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  padding-top: 0.9rem;
  padding-bottom: 0.9rem;
}

.admin-brand {
  display: flex;
  align-items: center;
  gap: 0.8rem;
}

.shield-badge {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.45rem;
  background: linear-gradient(135deg, rgba(214, 40, 57, 0.35), rgba(246, 196, 83, 0.28));
  border: 1px solid var(--border-gold);
}

.admin-brand h1 {
  font-family: var(--font-display);
  font-size: 1.3rem;
  color: var(--gold-light);
  line-height: 1.2;
}

.admin-brand small {
  color: var(--muted);
  font-size: 0.78rem;
}

.admin-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.admin-email-chip {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.14);
  border: 1px solid var(--border-gold);
  padding: 0.42rem 0.9rem;
  border-radius: 999px;
}

.admin-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: var(--snow);
  border-radius: 999px;
  padding: 0.45rem 0.95rem;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
}

.admin-btn:hover {
  background: rgba(255, 255, 255, 0.16);
}

.admin-btn.primary {
  background: rgba(246, 196, 83, 0.22);
  border-color: var(--gold);
  color: var(--gold-light);
}

.admin-btn.danger {
  background: rgba(214, 40, 57, 0.28);
  border-color: rgba(214, 40, 57, 0.6);
  color: #fff;
}

.admin-main {
  padding-top: 2rem;
  padding-bottom: 3.5rem;
}

.guard-box {
  max-width: 520px;
  margin: 4rem auto;
  padding: 2.5rem 2rem;
  text-align: center;
}

.guard-box h2 {
  font-family: var(--font-display);
  color: var(--gold-light);
  margin-bottom: 0.6rem;
}

.guard-box p {
  color: var(--muted);
  margin-bottom: 1.4rem;
}

/* Stats */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.stat-sub {
  display: block;
  font-size: 0.74rem;
  color: #7dd3fc;
  margin-top: 0.1rem;
}

.visits-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0.85rem 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.filter-pills {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex-wrap: wrap;
}

.filter-pill {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--muted);
  border-radius: 999px;
  padding: 0.34rem 0.8rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.filter-pill.active,
.filter-pill:hover {
  background: rgba(246, 196, 83, 0.18);
  border-color: var(--gold);
  color: var(--gold-light);
}

.mini-avatar.guest {
  background: rgba(148, 163, 184, 0.25);
  border-color: rgba(148, 163, 184, 0.5);
}

.visit-type-tag {
  display: inline-block;
  margin-left: 0.4rem;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  vertical-align: middle;
}

.visit-type-tag.member {
  background: rgba(34, 197, 94, 0.18);
  color: #86efac;
  border: 1px solid rgba(34, 197, 94, 0.35);
}

.visit-type-tag.guest {
  background: rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.3);
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.25rem 1.4rem;
}

.stat-icon {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.55rem;
  background: rgba(246, 196, 83, 0.14);
  border: 1px solid var(--border-gold);
}

.stat-card small {
  display: block;
  color: var(--muted);
  font-size: 0.82rem;
}

.stat-card strong {
  font-family: var(--font-display);
  font-size: 1.85rem;
  color: var(--gold-light);
  line-height: 1.15;
}

/* Toolbar */
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem;
  padding: 1rem 1.25rem;
  margin-bottom: 1.25rem;
}

.tab-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.tab-btn {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--muted);
  border-radius: 12px;
  padding: 0.55rem 1.1rem;
  font-weight: 600;
  font-size: 0.9rem;
  cursor: pointer;
}

.tab-btn.active {
  background: rgba(246, 196, 83, 0.22);
  border-color: var(--gold);
  color: var(--gold-light);
}

.admin-search {
  flex: 1;
  min-width: 240px;
  max-width: 380px;
  background: rgba(6, 18, 24, 0.84);
  border: 1px solid rgba(246, 196, 83, 0.28);
  border-radius: 12px;
  padding: 0.6rem 0.9rem;
  color: var(--snow);
  font-size: 0.88rem;
  outline: none;
}

.admin-search:focus {
  border-color: var(--gold);
}

.admin-error {
  color: #ff8a95;
  margin-bottom: 1rem;
}

.loading-panel {
  padding: 2.5rem;
  text-align: center;
  color: var(--muted);
}

/* Tables */
.table-panel {
  padding: 0.5rem;
  overflow: hidden;
}

.table-scroll {
  overflow-x: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.data-table th,
.data-table td {
  padding: 0.95rem 1rem;
  text-align: left;
  border-bottom: 1px solid rgba(246, 196, 83, 0.12);
  vertical-align: middle;
}

.data-table th {
  color: var(--gold-light);
  font-weight: 700;
  font-size: 0.82rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  white-space: nowrap;
}

.data-table tbody tr:hover {
  background: rgba(246, 196, 83, 0.05);
}

.id-code {
  font-size: 0.78rem;
  color: #7dd3fc;
  background: rgba(56, 189, 248, 0.12);
  padding: 0.2rem 0.5rem;
  border-radius: 6px;
}

.gold-text {
  color: var(--gold-light);
  font-weight: 600;
}

.cell-sub {
  display: block;
  max-width: 280px;
  color: var(--muted);
  font-size: 0.78rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-actions {
  display: flex;
  gap: 0.4rem;
  white-space: nowrap;
}

.row-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  text-decoration: none;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: var(--snow);
  border-radius: 8px;
  padding: 0.32rem 0.65rem;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.row-btn.view {
  background: rgba(246, 196, 83, 0.18);
  border-color: var(--border-gold);
  color: var(--gold-light);
}

.row-btn.del {
  background: rgba(214, 40, 57, 0.22);
  border-color: rgba(214, 40, 57, 0.5);
  color: #ffd5da;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.mini-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1.5px solid var(--gold);
  background: linear-gradient(135deg, #d62839, #f6c453);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.74rem;
  font-weight: 800;
  overflow: hidden;
  flex-shrink: 0;
}

.mini-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.role-badge {
  display: inline-block;
  font-size: 0.76rem;
  font-weight: 700;
  padding: 0.22rem 0.65rem;
  border-radius: 999px;
}

.role-badge.admin {
  background: rgba(246, 196, 83, 0.22);
  border: 1px solid var(--gold);
  color: var(--gold-light);
}

.role-badge.user {
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #bae6fd;
}

.locked-note {
  color: var(--muted);
  font-size: 0.78rem;
}

.images-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 1rem;
  padding: 1rem;
}

.image-card {
  background: rgba(7, 20, 27, 0.72);
  border: 1px solid rgba(246, 196, 83, 0.2);
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.image-thumb-wrap {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  background: rgba(0, 0, 0, 0.35);
  overflow: hidden;
}

.image-thumb-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.25s ease;
}

.image-thumb-wrap:hover img {
  transform: scale(1.05);
}

.image-meta {
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.image-meta-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  font-size: 0.78rem;
  color: var(--muted);
}

.img-cat-badge {
  padding: 0.16rem 0.5rem;
  border-radius: 999px;
  background: rgba(246, 196, 83, 0.16);
  color: var(--gold-light);
  font-weight: 600;
  font-size: 0.74rem;
}

.img-id {
  font-size: 0.72rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.image-actions {
  display: flex;
  gap: 0.45rem;
  margin-top: 0.35rem;
}

.image-actions .row-btn {
  flex: 1;
  justify-content: center;
}

.empty-msg {
  padding: 2.5rem;
  text-align: center;
  color: var(--muted);
}

/* Fullscreen Preview */
.fullscreen-preview-backdrop {
  position: fixed;
  inset: 0;
  z-index: 150;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  background: #061318;
}

.preview-bar {
  position: fixed;
  top: 1.05rem;
  right: 1.25rem;
  z-index: 160;
  display: flex;
  gap: 0.5rem;
}

/* Change Admin Password Modal */
.pwd-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 180;
  background: rgba(3, 10, 15, 0.78);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.pwd-modal {
  position: relative;
  width: 100%;
  max-width: 430px;
  padding: 1.85rem;
  background: rgba(9, 27, 35, 0.96);
}

.pwd-close-btn {
  position: absolute;
  top: 0.9rem;
  right: 0.9rem;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.06);
  color: var(--snow);
  cursor: pointer;
}

.pwd-modal h3 {
  font-family: var(--font-display);
  font-size: 1.4rem;
  color: var(--gold-light);
  margin-bottom: 0.35rem;
}

.pwd-sub {
  font-size: 0.84rem;
  color: var(--muted);
  margin-bottom: 1.2rem;
}

.pwd-field {
  display: block;
  margin-bottom: 0.9rem;
}

.pwd-field span {
  display: block;
  font-size: 0.82rem;
  color: var(--muted);
  margin-bottom: 0.32rem;
}

.pwd-field input {
  width: 100%;
  background: rgba(6, 19, 25, 0.85);
  border: 1px solid rgba(246, 196, 83, 0.3);
  border-radius: 10px;
  padding: 0.68rem 0.85rem;
  color: var(--snow);
  font-size: 0.92rem;
  outline: none;
}

.pwd-field input:focus {
  border-color: var(--gold);
}

.pwd-msg {
  font-size: 0.84rem;
  margin-bottom: 0.9rem;
  line-height: 1.45;
}

.pwd-msg.error {
  color: #ff8a95;
}

.pwd-msg.success {
  color: #86efac;
}

.pwd-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 0.5rem;
}
</style>
