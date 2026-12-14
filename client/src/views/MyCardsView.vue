<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { RouterLink } from 'vue-router';
import QrcodeVue from 'qrcode.vue';
import GreetingCardStage from '../components/GreetingCardStage.vue';
import { MUSIC_TRACKS, startMusicBox, stopMusicBox } from '../utils/musicBox.js';
import { getCharacter3DThumbnails, normalizeCharacterId } from '../utils/characterModels3D.js';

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

const emit = defineEmits(['request-login']);

const cards = ref([]);
const loading = ref(true);
const searchQuery = ref('');
const relationshipFilter = ref('all');
const characterThumbs = ref({});

// Preview modal state
const previewCard = ref(null);
const previewAnimKey = ref(0);
const musicPlaying = ref(false);

// QR modal state
const qrCard = ref(null);
const qrFrameRef = ref(null);
const customPublicUrl = ref(localStorage.getItem('noel_public_url') || '');
const copied = ref(false);

const characterMap = {
  santa: { emoji: '🎅', name: 'Ông Già Noel' },
  reindeer: { emoji: '🦌', name: 'Tuần Lộc Rudolph' },
  snowman: { emoji: '⛄', name: 'Người Tuyết' },
  elf: { emoji: '🧝', name: 'Yêu Tinh Noel' },
  angel: { emoji: '👼', name: 'Thiên Thần Tuyết' },
  bear: { emoji: '🧸', name: 'Gấu Bông Mùa Đông' },
};

const relationshipMap = {
  family: { emoji: '🏠', label: 'Gia đình' },
  friend: { emoji: '🤝', label: 'Bạn bè' },
  friends: { emoji: '🤝', label: 'Bạn bè' },
  lover: { emoji: '❤️', label: 'Người yêu' },
};

const themeMap = {
  classic: 'Thông Xanh Cổ Điển',
  snow: 'Thông Tuyết Bạc',
  royal: 'Thông Vàng Hoàng Gia',
  rose: 'Thông Hồng Pastel',
};

const filterOptions = [
  { id: 'all', label: '✨ Tất cả' },
  { id: 'family', label: '🏠 Gia đình' },
  { id: 'friend', label: '🤝 Bạn bè' },
  { id: 'lover', label: '❤️ Người yêu' },
];

function getLocalCreatedIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem('noel_created_card_ids') || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function removeLocalCreatedId(id) {
  const next = getLocalCreatedIds().filter((item) => item !== id);
  localStorage.setItem('noel_created_card_ids', JSON.stringify(next));
}

function normalizeBaseUrl(rawUrl) {
  return String(rawUrl || '')
    .trim()
    .replace(/\/+$/, '');
}

const qrShareUrl = computed(() => {
  if (!qrCard.value) return '';
  const manual = normalizeBaseUrl(customPublicUrl.value);
  const envUrl = normalizeBaseUrl(import.meta.env.VITE_PUBLIC_URL);
  const baseUrl = manual || envUrl || normalizeBaseUrl(window.location.origin);
  return `${baseUrl}/card/${qrCard.value.id}`;
});

const previewMusicObj = computed(() => {
  const id = previewCard.value?.music || 'none';
  return MUSIC_TRACKS.find((m) => m.id === id) || MUSIC_TRACKS[0];
});

const filteredCards = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return cards.value.filter((card) => {
    if (relationshipFilter.value !== 'all') {
      const rel = card.relationship === 'friends' ? 'friend' : card.relationship;
      if (rel !== relationshipFilter.value) return false;
    }
    if (!q) return true;
    return [card.recipient, card.sender, card.opening, card.message]
      .filter(Boolean)
      .some((field) => String(field).toLowerCase().includes(q));
  });
});

function getMusicLabel(trackId) {
  const track = MUSIC_TRACKS.find((m) => m.id === trackId);
  return track ? `${track.icon} ${track.name}` : '🔔 Jingle Bells';
}

function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} • ${hh}:${min}`;
}

async function loadCreatedCards() {
  loading.value = true;
  try {
    const mergedMap = new Map();

    // 1. Fetch cards belonging to logged-in user
    if (props.token) {
      const res = await fetch('/api/cards', {
        headers: { Authorization: `Bearer ${props.token}` },
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        for (const c of data.cards || []) {
          mergedMap.set(c.id, c);
        }
      }
    }

    // 2. Also fetch any cards created locally on this browser
    const localIds = getLocalCreatedIds();
    if (localIds.length) {
      const res = await fetch('/api/cards/by-ids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: localIds }),
      });
      if (res.ok) {
        const data = await res.json();
        for (const c of data.cards || []) {
          if (!mergedMap.has(c.id)) {
            mergedMap.set(c.id, c);
          }
        }
      }
    }

    cards.value = Array.from(mergedMap.values()).sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  } catch {
    // ignore offline error
  } finally {
    loading.value = false;
  }
}

function openPreviewModal(card) {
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

function closePreviewModal() {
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

function replayPreview() {
  previewAnimKey.value += 1;
}

function openQrModal(card) {
  closePreviewModal();
  qrCard.value = { ...card };
  copied.value = false;
}

function closeQrModal() {
  qrCard.value = null;
  copied.value = false;
}

async function copyQrLink() {
  if (!qrShareUrl.value) return;
  try {
    await navigator.clipboard.writeText(qrShareUrl.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2200);
  } catch {
    copied.value = false;
  }
}

function downloadQrPng() {
  const sourceCanvas = qrFrameRef.value?.querySelector('canvas');
  if (!sourceCanvas || !qrCard.value) return;

  const padding = 24;
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = sourceCanvas.width + padding * 2;
  exportCanvas.height = sourceCanvas.height + padding * 2;
  const ctx = exportCanvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  ctx.drawImage(sourceCanvas, padding, padding);

  const link = document.createElement('a');
  link.href = exportCanvas.toDataURL('image/png');
  link.download = `qr-thiep-noel-${qrCard.value.id}.png`;
  link.click();
}

async function deleteCard(card) {
  const confirmed = window.confirm(`Bạn có chắc muốn xóa thiệp gửi đến "${card.recipient}" không?`);
  if (!confirmed) return;

  removeLocalCreatedId(card.id);
  if (props.token && card.userId && props.user?.id === card.userId) {
    try {
      await fetch(`/api/cards/${card.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${props.token}` },
      });
    } catch {
      // ignore
    }
  }
  cards.value = cards.value.filter((c) => c.id !== card.id);
}

watch(customPublicUrl, (val) => {
  const cleaned = normalizeBaseUrl(val);
  if (cleaned) {
    localStorage.setItem('noel_public_url', cleaned);
  } else {
    localStorage.removeItem('noel_public_url');
  }
});

watch(
  () => [props.user, props.token],
  () => {
    loadCreatedCards();
  }
);

onMounted(() => {
  characterThumbs.value = getCharacter3DThumbnails();
  loadCreatedCards();
});

onUnmounted(() => {
  stopMusicBox();
});
</script>

<template>
  <section class="my-cards-page">
    <div class="page-top">
      <RouterLink to="/" class="back-link">← Quay lại trang chủ</RouterLink>
      <RouterLink to="/tao-loi-chuc" class="create-new-btn">✨ Tạo thiệp mới</RouterLink>
    </div>

    <h1 class="section-title">📚 Những Thiệp Giáng Sinh Đã Tạo</h1>
    <p class="section-subtitle">
      Xem lại toàn bộ lời chúc, hoạt ảnh cây thông, hình ảnh đã treo và xuất lại mã QR bất cứ lúc nào.
    </p>

    <div v-if="!user" class="sync-banner glass-card">
      <span>
        💡 Bạn đang xem các thiệp được tạo trên trình duyệt này.
        <button type="button" class="inline-link" @click="emit('request-login')">Đăng nhập</button>
        để đồng bộ và quản lý bộ sưu tập trên mọi thiết bị!
      </span>
    </div>

    <!-- Search & Relationship Filters -->
    <div v-if="cards.length" class="filter-bar glass-card">
      <input
        v-model="searchQuery"
        type="text"
        class="search-input"
        placeholder="🔍 Tìm theo tên người nhận, người gửi hoặc lời chúc..."
      />

      <div class="filter-pills">
        <button
          v-for="opt in filterOptions"
          :key="opt.id"
          type="button"
          class="filter-pill"
          :class="{ active: relationshipFilter === opt.id }"
          @click="relationshipFilter = opt.id"
        >
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="empty-box glass-card">
      <p>🎄 Đang tải danh sách thiệp bạn đã tạo...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="!cards.length" class="empty-box glass-card">
      <div class="empty-emoji">🎁</div>
      <h3>Bạn chưa tạo thiệp Giáng Sinh nào</h3>
      <p>Hãy bắt đầu thiết kế hoạt ảnh cây thông kèm lời chúc, ảnh kỷ niệm và mã QR gửi tặng người thương nhé!</p>
      <RouterLink to="/tao-loi-chuc" class="create-new-btn large">✨ Tạo lời chúc ngay</RouterLink>
    </div>

    <!-- No Match State -->
    <div v-else-if="!filteredCards.length" class="empty-box glass-card">
      <p>Không tìm thấy thiệp nào khớp với bộ lọc hiện tại.</p>
      <button type="button" class="reset-btn" @click="searchQuery = ''; relationshipFilter = 'all'">
        Hiển thị tất cả ({{ cards.length }})
      </button>
    </div>

    <!-- Cards Grid -->
    <div v-else class="cards-grid">
      <article v-for="card in filteredCards" :key="card.id" class="history-card glass-card">
        <div class="card-head">
          <div class="card-title-group">
            <span class="char-avatar">
              <img
                v-if="characterThumbs[normalizeCharacterId(card.character)]"
                :src="characterThumbs[normalizeCharacterId(card.character)]"
                :alt="(characterMap[card.character] || characterMap.santa).name"
                class="char-avatar-img"
              />
              <template v-else>{{ (characterMap[card.character] || characterMap.santa).emoji }}</template>
            </span>
            <div>
              <h3>Gửi: {{ card.recipient }}</h3>
              <small>Từ {{ card.sender }} • {{ formatDateTime(card.createdAt) }}</small>
            </div>
          </div>

          <button type="button" class="icon-delete-btn" title="Xóa thiệp" @click="deleteCard(card)">
            🗑️
          </button>
        </div>

        <div class="card-tags">
          <span class="meta-tag">
            {{ (relationshipMap[card.relationship] || relationshipMap.family).emoji }}
            {{ (relationshipMap[card.relationship] || relationshipMap.family).label }}
          </span>
          <span class="meta-tag">🎄 {{ themeMap[card.theme] || 'Thông Xanh Cổ Điển' }}</span>
          <span class="meta-tag">{{ getMusicLabel(card.music) }}</span>
        </div>

        <p v-if="card.opening" class="card-opening">{{ card.opening }}</p>
        <p class="card-message">“{{ card.message }}”</p>

        <!-- Uploaded Photos Preview Strip -->
        <div v-if="card.photos && card.photos.length" class="card-photos">
          <img
            v-for="(src, idx) in card.photos.slice(0, 4)"
            :key="idx"
            :src="src"
            :alt="`Ảnh kỷ niệm ${idx + 1}`"
            class="mini-photo"
          />
          <span v-if="card.photos.length > 4" class="more-photos">
            +{{ card.photos.length - 4 }}
          </span>
        </div>

        <div class="card-actions">
          <button type="button" class="action-btn primary" @click="openPreviewModal(card)">
            👁️ Xem lại
          </button>
          <button type="button" class="action-btn green" @click="openQrModal(card)">
            📱 Mã QR
          </button>
          <RouterLink :to="`/card/${card.id}`" class="action-btn">
            🔗 Trang thiệp
          </RouterLink>
        </div>
      </article>
    </div>

    <!-- Fullscreen Animated Preview Overlay (100vw x 100dvh) -->
    <transition name="modal-fade">
      <div v-if="previewCard" class="fullscreen-preview-backdrop">
        <div class="preview-modal-bar">
          <button type="button" class="bar-btn" @click="replayPreview">🔄 Phát lại</button>
          <button
            v-if="previewCard.music && previewCard.music !== 'none'"
            type="button"
            class="bar-btn gold"
            @click="togglePreviewMusic"
          >
            {{ musicPlaying ? `🔊 Tắt loa` : `🔇 Bật loa` }}
          </button>
          <button type="button" class="bar-btn green" @click="openQrModal(previewCard)">
            📱 Xuất mã QR
          </button>
          <button type="button" class="bar-btn close" @click="closePreviewModal">✕ Đóng</button>
        </div>

        <GreetingCardStage :card="previewCard" :anim-key="previewAnimKey" :fullscreen="true" />
      </div>
    </transition>

    <!-- QR Modal -->
    <transition name="modal-fade">
      <div v-if="qrCard" class="modal-backdrop" @click.self="closeQrModal">
        <div class="qr-modal glass-card">
          <button type="button" class="modal-x" @click="closeQrModal" aria-label="Đóng">✕</button>
          <span class="qr-badge">📱 Mã QR Thiệp Giáng Sinh</span>
          <h3>Gửi đến {{ qrCard.recipient }}</h3>

          <div ref="qrFrameRef" class="qr-frame">
            <QrcodeVue
              v-if="qrShareUrl"
              :value="qrShareUrl"
              :size="240"
              level="H"
              render-as="canvas"
              background="#ffffff"
              foreground="#07151b"
              :margin="2"
            />
          </div>

          <div class="public-url-box">
            <label>
              <span>🌐 Link tên miền công khai / Tunnel (tùy chọn để quét bằng 4G):</span>
              <input
                v-model="customPublicUrl"
                type="url"
                placeholder="https://ten-mien-cua-ban.trycloudflare.com"
              />
            </label>
          </div>

          <div class="qr-link-row">
            <input type="text" :value="qrShareUrl" readonly />
            <button type="button" class="copy-btn" @click="copyQrLink">
              {{ copied ? '✓ Đã chép' : '📋 Sao chép' }}
            </button>
          </div>

          <div class="qr-modal-actions">
            <button type="button" class="action-btn green" @click="downloadQrPng">
              ⬇️ Tải mã QR (.png)
            </button>
            <a :href="qrShareUrl" target="_blank" rel="noopener" class="action-btn primary">
              🔗 Mở trang thiệp
            </a>
          </div>
        </div>
      </div>
    </transition>
  </section>
</template>

<style scoped>
.my-cards-page {
  padding: 1.75rem 0 4rem;
  min-height: 74vh;
}

.page-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--gold-light);
  text-decoration: none;
  font-size: 0.9rem;
  font-weight: 600;
  padding: 0.45rem 0.95rem;
  border-radius: 999px;
  background: rgba(246, 196, 83, 0.12);
  border: 1px solid var(--border-gold);
}

.create-new-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  text-decoration: none;
  background: linear-gradient(135deg, var(--crimson), #b81d2c);
  color: #fff;
  padding: 0.55rem 1.2rem;
  border-radius: 999px;
  font-weight: 700;
  font-size: 0.88rem;
  box-shadow: 0 10px 22px rgba(214, 40, 57, 0.32);
}

.create-new-btn.large {
  padding: 0.85rem 1.6rem;
  font-size: 0.98rem;
}

.sync-banner {
  padding: 0.85rem 1.25rem;
  margin-bottom: 1.25rem;
  font-size: 0.88rem;
  color: var(--muted);
  text-align: center;
}

.inline-link {
  background: none;
  border: none;
  color: var(--gold-light);
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.9rem;
  padding: 1rem 1.25rem;
  margin-bottom: 1.75rem;
}

.search-input {
  flex: 1;
  min-width: 220px;
  background: rgba(7, 21, 27, 0.8);
  border: 1px solid rgba(246, 196, 83, 0.28);
  border-radius: 12px;
  padding: 0.65rem 0.95rem;
  color: var(--snow);
  font-size: 0.9rem;
  outline: none;
}

.search-input:focus {
  border-color: var(--gold);
}

.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.filter-pill {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--muted);
  border-radius: 999px;
  padding: 0.42rem 0.85rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.filter-pill.active {
  background: rgba(246, 196, 83, 0.22);
  border-color: var(--gold);
  color: var(--gold-light);
}

.empty-box {
  max-width: 560px;
  margin: 2rem auto;
  padding: 2.75rem 2rem;
  text-align: center;
}

.empty-emoji {
  font-size: 3.5rem;
  margin-bottom: 0.75rem;
}

.empty-box h3 {
  font-family: var(--font-display);
  font-size: 1.5rem;
  color: var(--gold-light);
  margin-bottom: 0.5rem;
}

.empty-box p {
  color: var(--muted);
  margin-bottom: 1.4rem;
}

.reset-btn {
  background: rgba(246, 196, 83, 0.18);
  border: 1px solid var(--border-gold);
  color: var(--gold-light);
  border-radius: 999px;
  padding: 0.55rem 1.2rem;
  font-weight: 600;
  cursor: pointer;
}

/* Cards Grid */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 1.25rem;
}

.history-card {
  padding: 1.4rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  transition: transform 0.2s ease, border-color 0.2s ease;
}

.history-card:hover {
  transform: translateY(-3px);
  border-color: rgba(246, 196, 83, 0.45);
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.card-title-group {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.char-avatar {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.6rem;
  background: rgba(246, 196, 83, 0.14);
  border: 1px solid var(--border-gold);
  flex-shrink: 0;
  overflow: hidden;
  padding: 2px;
}

.char-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.card-title-group h3 {
  font-family: var(--font-display);
  font-size: 1.18rem;
  color: var(--gold-light);
  line-height: 1.25;
}

.card-title-group small {
  color: var(--muted);
  font-size: 0.78rem;
}

.icon-delete-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1.05rem;
  opacity: 0.65;
  padding: 0.2rem;
}

.icon-delete-btn:hover {
  opacity: 1;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.meta-tag {
  font-size: 0.75rem;
  color: var(--muted);
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
}

.card-opening {
  color: var(--snow);
  font-weight: 600;
  font-size: 0.94rem;
}

.card-message {
  color: var(--muted);
  font-size: 0.88rem;
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}

.card-photos {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.mini-photo {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--gold);
}

.more-photos {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.18);
  border: 1px solid var(--border-gold);
}

.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding-top: 0.5rem;
  border-top: 1px solid rgba(246, 196, 83, 0.14);
}

.action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  text-decoration: none;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: var(--snow);
  border-radius: 999px;
  padding: 0.45rem 0.9rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.action-btn.primary {
  background: rgba(246, 196, 83, 0.2);
  border-color: var(--gold);
  color: var(--gold-light);
}

.action-btn.green {
  background: rgba(31, 138, 91, 0.32);
  border-color: rgba(31, 138, 91, 0.7);
  color: #e6fff2;
}

/* Modals */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 110;
  background: rgba(3, 10, 14, 0.84);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  overflow-y: auto;
}

.fullscreen-preview-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  background: #061318;
}

.preview-modal-bar {
  position: fixed;
  top: 1.05rem;
  right: 1.25rem;
  z-index: 140;
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.bar-btn {
  background: rgba(6, 19, 24, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(10px);
  color: var(--snow);
  border-radius: 999px;
  padding: 0.48rem 0.95rem;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
}

.bar-btn.gold {
  background: rgba(246, 196, 83, 0.22);
  border-color: var(--gold);
  color: var(--gold-light);
}

.bar-btn.green {
  background: rgba(31, 138, 91, 0.35);
  border-color: rgba(31, 138, 91, 0.7);
  color: #e6fff2;
}

.bar-btn.close {
  background: rgba(214, 40, 57, 0.35);
  border-color: rgba(214, 40, 57, 0.65);
}

.qr-modal {
  position: relative;
  width: 100%;
  max-width: 480px;
  padding: 2rem;
  text-align: center;
  background: rgba(11, 31, 38, 0.96);
}

.modal-x {
  position: absolute;
  top: 0.9rem;
  right: 0.9rem;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(255, 255, 255, 0.08);
  color: var(--snow);
  cursor: pointer;
}

.qr-badge {
  display: inline-block;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.16);
  border: 1px solid var(--border-gold);
  padding: 0.22rem 0.75rem;
  border-radius: 999px;
  margin-bottom: 0.55rem;
}

.qr-modal h3 {
  font-family: var(--font-display);
  font-size: 1.45rem;
  color: var(--gold-light);
  margin-bottom: 1.1rem;
}

.qr-frame {
  display: inline-flex;
  padding: 0.9rem;
  background: #ffffff;
  border-radius: 18px;
  border: 4px solid var(--gold);
  margin-bottom: 1.1rem;
}

.public-url-box {
  text-align: left;
  margin-bottom: 0.85rem;
}

.public-url-box span {
  display: block;
  font-size: 0.78rem;
  color: var(--gold-light);
  margin-bottom: 0.35rem;
}

.public-url-box input,
.qr-link-row input {
  width: 100%;
  background: rgba(7, 21, 27, 0.84);
  border: 1px solid rgba(246, 196, 83, 0.3);
  border-radius: 10px;
  padding: 0.58rem 0.8rem;
  color: var(--snow);
  font-size: 0.82rem;
  outline: none;
}

.qr-link-row {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1.15rem;
}

.copy-btn {
  background: rgba(246, 196, 83, 0.2);
  border: 1px solid var(--border-gold);
  color: var(--gold-light);
  border-radius: 10px;
  padding: 0 0.85rem;
  font-size: 0.82rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.qr-modal-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.22s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .fullscreen-top-bar {
    top: max(0.65rem, env(safe-area-inset-top));
    left: 0.65rem;
    right: 0.65rem;
    justify-content: center;
    gap: 0.35rem;
  }

  .fs-btn {
    padding: 0.38rem 0.7rem;
    font-size: 0.75rem;
  }

  .cards-grid {
    grid-template-columns: 1fr;
  }
}
</style>
