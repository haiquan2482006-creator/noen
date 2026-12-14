<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { RouterLink } from 'vue-router';
import QrcodeVue from 'qrcode.vue';
import GreetingCardStage from './GreetingCardStage.vue';
import AmbientEffectsCanvas from './AmbientEffectsCanvas.vue';
import { MUSIC_TRACKS, startMusicBox, stopMusicBox } from '../utils/musicBox.js';
import { CHARACTER_LIST, getCharacter3DThumbnails } from '../utils/characterModels3D.js';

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

const TOTAL_STEPS = 7;
const MAX_PHOTOS = 10;

const currentStep = ref(1);
const viewMode = ref('wizard'); // 'wizard' | 'preview' | 'qr'
const stepError = ref('');
const publishing = ref(false);
const statusMessage = ref('');
const animKey = ref(0);
const savedCards = ref([]);
const previewTrackId = ref('');
const resultMusicPlaying = ref(false);

// QR state
const qrFrameRef = ref(null);
const customPublicUrl = ref(localStorage.getItem('noel_public_url') || '');
const localSharePath = ref('');
const copied = ref(false);
const publishedCardId = ref('');

function normalizeBaseUrl(rawUrl) {
  return String(rawUrl || '')
    .trim()
    .replace(/\/+$/, '');
}

const resolvedBaseUrl = computed(() => {
  const manual = normalizeBaseUrl(customPublicUrl.value);
  if (manual) return manual;

  const envUrl = normalizeBaseUrl(import.meta.env.VITE_PUBLIC_URL);
  if (envUrl) return envUrl;

  return normalizeBaseUrl(window.location.origin);
});

const shareUrl = computed(() => {
  if (!publishedCardId.value) return '';
  return `${resolvedBaseUrl.value}/card/${publishedCardId.value}`;
});

watch(customPublicUrl, (val) => {
  const cleaned = normalizeBaseUrl(val);
  if (cleaned) {
    localStorage.setItem('noel_public_url', cleaned);
  } else {
    localStorage.removeItem('noel_public_url');
  }
});

// Wizard form data
const form = ref({
  sender: '',
  recipient: '',
  gender: 'female',
  relationship: 'family',
  dob: '',
  opening: '',
  message: '',
  photos: [],
  character: 'santa',
  theme: 'classic',
  effect: 'twinkle',
  speed: 'normal',
  music: 'jingle-bells',
});

// Active card for preview / QR
const activeCard = ref(null);

const stepLabels = [
  'Thông tin',
  'Lời mở đầu',
  'Lời nhắn',
  'Hình ảnh',
  'Nhân vật',
  'Cây thông',
  'Âm nhạc',
];

const relationships = [
  { id: 'family', label: 'Người thân (Gia đình)', shortLabel: 'Gia đình', emoji: '🏠' },
  { id: 'friend', label: 'Bạn bè', shortLabel: 'Bạn bè', emoji: '🤝' },
  { id: 'lover', label: 'Người yêu', shortLabel: 'Người yêu', emoji: '❤️' },
];

const characters = CHARACTER_LIST;
const characterThumbs = ref({});

const treeThemes = [
  { id: 'classic', name: 'Thông Xanh Cổ Điển', swatch: '#1f8a5b' },
  { id: 'snow', name: 'Thông Tuyết Bạc', swatch: '#7cc4e4' },
  { id: 'royal', name: 'Thông Vàng Hoàng Gia', swatch: '#e5b240' },
  { id: 'rose', name: 'Thông Hồng Pastel', swatch: '#e46c98' },
];

const effectOptions = [
  { id: 'twinkle', label: '✨ Đèn nhấp nháy lung linh' },
  { id: 'sparkle', label: '🌟 Sao lấp lánh quanh cây' },
  { id: 'snowfall', label: '❄️ Tuyết rơi huyền ảo' },
  { id: 'fireworks', label: '🎆 Pháo hoa Giáng Sinh' },
];

const speedOptions = [
  { id: 'slow', label: 'Êm dịu' },
  { id: 'normal', label: 'Vừa phải' },
  { id: 'fast', label: 'Sôi động' },
];

const openingSuggestions = computed(() => {
  const name = form.value.recipient.trim() || 'bạn';
  if (form.value.relationship === 'lover') {
    return [
      `Giáng Sinh an lành nhé người yêu thương của anh/em, ${name} ❤️`,
      `Gửi ${name} — món quà Giáng Sinh tuyệt vời nhất của cuộc đời này...`,
      `Noel năm nay thật ấm áp vì có ${name} ở bên cạnh!`,
    ];
  }
  if (form.value.relationship === 'friend') {
    return [
      `Giáng Sinh vui vẻ nhé bạn thân ${name}! 🎄`,
      `Chào ${name}, chúc cậu một mùa Noel thật rực rỡ và tràn đầy niềm vui!`,
      `Cảm ơn ${name} đã luôn đồng hành cùng mình trong năm qua!`,
    ];
  }
  return [
    `Giáng Sinh an lành và thật nhiều sức khỏe đến với ${name}! 🏠`,
    `Gửi ${name} thương yêu, chúc gia đình mình một mùa Noel thật ấm áp...`,
    `Chúc mừng Giáng Sinh 2026 đến với ${name} tràn đầy bình an và hạnh phúc!`,
  ];
});

const currentMusicObj = computed(() => {
  const id = activeCard.value?.music || form.value.music;
  return MUSIC_TRACKS.find((m) => m.id === id) || MUSIC_TRACKS[0];
});

function buildCurrentPayload() {
  return {
    sender: form.value.sender.trim(),
    recipient: form.value.recipient.trim(),
    gender: form.value.gender,
    relationship: form.value.relationship,
    dob: form.value.dob,
    opening: form.value.opening.trim(),
    message: form.value.message.trim(),
    photos: [...form.value.photos],
    character: form.value.character,
    theme: form.value.theme,
    effect: form.value.effect,
    speed: form.value.speed,
    music: form.value.music,
  };
}

function compressImage(file, maxDimension = 540) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function handleImageUpload(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;
  stepError.value = '';

  const remaining = MAX_PHOTOS - form.value.photos.length;
  if (remaining <= 0) {
    stepError.value = `Bạn đã chọn tối đa ${MAX_PHOTOS} ảnh treo trên cây thông.`;
    event.target.value = '';
    return;
  }

  const filesToProcess = files.slice(0, remaining);
  for (const file of filesToProcess) {
    if (!file.type.startsWith('image/')) continue;
    try {
      const dataUrl = await compressImage(file);
      form.value.photos.push(dataUrl);
    } catch {
      stepError.value = 'Không thể đọc một số tệp ảnh, vui lòng thử ảnh khác.';
    }
  }

  if (files.length > remaining) {
    stepError.value = `Chỉ có thể treo tối đa ${MAX_PHOTOS} ảnh lên cây thông.`;
  }
  event.target.value = '';
}

function removePhoto(index) {
  form.value.photos.splice(index, 1);
  stepError.value = '';
}

function togglePreviewMusic(trackId) {
  if (trackId === 'none') {
    stopMusicBox();
    previewTrackId.value = '';
    return;
  }
  if (previewTrackId.value === trackId) {
    stopMusicBox();
    previewTrackId.value = '';
  } else {
    startMusicBox(trackId);
    previewTrackId.value = trackId;
  }
}

function validateAndNext() {
  stepError.value = '';

  if (currentStep.value === 1) {
    if (!form.value.sender.trim()) {
      stepError.value = 'Vui lòng nhập tên người gửi.';
      return;
    }
    if (!form.value.recipient.trim()) {
      stepError.value = 'Vui lòng nhập tên người nhận.';
      return;
    }
    if (!form.value.dob) {
      stepError.value = 'Vui lòng chọn ngày tháng năm sinh của người nhận.';
      return;
    }
  } else if (currentStep.value === 2) {
    if (!form.value.opening.trim()) {
      stepError.value = 'Vui lòng nhập lời mở đầu cho thiệp chúc.';
      return;
    }
  } else if (currentStep.value === 3) {
    if (!form.value.message.trim()) {
      stepError.value = 'Vui lòng nhập lời muốn nói (lời nhắn).';
      return;
    }
  }

  if (currentStep.value < TOTAL_STEPS) {
    currentStep.value += 1;
  }
}

function prevStep() {
  stepError.value = '';
  if (previewTrackId.value) {
    stopMusicBox();
    previewTrackId.value = '';
  }
  if (currentStep.value > 1) {
    currentStep.value -= 1;
  }
}

// Button 1 after Music step: "Xem thử"
function openPreview() {
  stepError.value = '';
  stopMusicBox();
  previewTrackId.value = '';

  const payload = buildCurrentPayload();
  activeCard.value = { ...payload };
  viewMode.value = 'preview';
  animKey.value += 1;
  statusMessage.value = '';

  if (payload.music !== 'none') {
    startMusicBox(payload.music);
    resultMusicPlaying.value = true;
  } else {
    resultMusicPlaying.value = false;
  }
}

function recordLocalCreatedId(cardId) {
  try {
    const existing = JSON.parse(localStorage.getItem('noel_created_card_ids') || '[]');
    const list = Array.isArray(existing) ? existing.filter((id) => id !== cardId) : [];
    list.unshift(cardId);
    localStorage.setItem('noel_created_card_ids', JSON.stringify(list.slice(0, 50)));
  } catch {
    // ignore storage errors
  }
}

function renderQrForCard(card) {
  localSharePath.value = `/card/${card.id}`;
  publishedCardId.value = card.id;
  activeCard.value = { ...card };
  copied.value = false;
  viewMode.value = 'qr';
}

// Button 2 after Music step (and also available in Preview toolbar): "Xuất QR"
async function exportQr() {
  stepError.value = '';
  stopMusicBox();
  previewTrackId.value = '';
  resultMusicPlaying.value = false;
  publishing.value = true;

  try {
    const payload = activeCard.value && viewMode.value === 'preview'
      ? activeCard.value
      : buildCurrentPayload();

    const headers = { 'Content-Type': 'application/json' };
    if (props.token) {
      headers.Authorization = `Bearer ${props.token}`;
    }

    const res = await fetch('/api/cards/publish', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Không thể xuất mã QR lúc này.');
    }

    recordLocalCreatedId(data.card.id);

    if (props.user && !savedCards.value.some((c) => c.id === data.card.id)) {
      savedCards.value.unshift(data.card);
    }

    await renderQrForCard(data.card);
    statusMessage.value = '✅ Đã tạo mã QR thành công! Quét mã để mở nội dung hoàn chỉnh.';
  } catch (err) {
    stepError.value = err.message;
  } finally {
    publishing.value = false;
  }
}

async function copyShareUrl() {
  if (!shareUrl.value) return;
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2500);
  } catch {
    copied.value = false;
  }
}

function downloadQrImage() {
  const sourceCanvas = qrFrameRef.value?.querySelector('canvas');
  if (!sourceCanvas) return;

  // Export crisp padded PNG from qrcode.vue canvas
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
  link.download = `qr-thiep-noel-${publishedCardId.value || 'card'}.png`;
  link.click();
}

function toggleResultMusic() {
  if (!activeCard.value || activeCard.value.music === 'none') return;
  if (resultMusicPlaying.value) {
    stopMusicBox();
    resultMusicPlaying.value = false;
  } else {
    startMusicBox(activeCard.value.music);
    resultMusicPlaying.value = true;
  }
}

function replayAnimation() {
  animKey.value += 1;
}

function backToStep7() {
  stopMusicBox();
  resultMusicPlaying.value = false;
  viewMode.value = 'wizard';
  currentStep.value = TOTAL_STEPS;
}

function editAgain() {
  stopMusicBox();
  resultMusicPlaying.value = false;
  viewMode.value = 'wizard';
  currentStep.value = 1;
}

function startFresh() {
  stopMusicBox();
  resultMusicPlaying.value = false;
  publishedCardId.value = '';
  localSharePath.value = '';
  form.value = {
    sender: props.user?.displayName || '',
    recipient: '',
    gender: 'female',
    relationship: 'family',
    dob: '',
    opening: '',
    message: '',
    photos: [],
    character: 'santa',
    theme: 'classic',
    effect: 'twinkle',
    speed: 'normal',
    music: 'jingle-bells',
  };
  viewMode.value = 'wizard';
  currentStep.value = 1;
}

function playSavedCard(card) {
  stopMusicBox();
  activeCard.value = { ...card };
  viewMode.value = 'preview';
  animKey.value += 1;
  if (card.music && card.music !== 'none') {
    startMusicBox(card.music);
    resultMusicPlaying.value = true;
  } else {
    resultMusicPlaying.value = false;
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function openQrForSavedCard(card) {
  stopMusicBox();
  resultMusicPlaying.value = false;
  statusMessage.value = '📱 Mã QR cho thiệp Giáng Sinh đã lưu của bạn:';
  await renderQrForCard(card);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function fetchSavedCards() {
  if (!props.token) {
    savedCards.value = [];
    return;
  }
  try {
    const res = await fetch('/api/cards', {
      headers: { Authorization: `Bearer ${props.token}` },
    });
    if (res.ok) {
      const data = await res.json();
      savedCards.value = data.cards || [];
    }
  } catch {
    // ignore
  }
}

async function deleteSavedCard(id) {
  if (!props.token) return;
  try {
    const res = await fetch(`/api/cards/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${props.token}` },
    });
    if (res.ok) {
      savedCards.value = savedCards.value.filter((c) => c.id !== id);
    }
  } catch {
    // ignore
  }
}

watch(
  () => [props.user, props.token],
  () => {
    if (props.user && !form.value.sender) {
      form.value.sender = props.user.displayName;
    }
    fetchSavedCards();
  }
);

onMounted(() => {
  characterThumbs.value = getCharacter3DThumbnails();
  if (props.user && !form.value.sender) {
    form.value.sender = props.user.displayName;
  }
  fetchSavedCards();
});

onUnmounted(() => {
  stopMusicBox();
});
</script>

<template>
  <section id="studio" class="studio-section">
    <h2 class="section-title">🎄 Tạo Hoạt Ảnh Cây Thông &amp; Lời Chúc</h2>
    <p class="section-subtitle">
      Điền lần lượt từng bảng thông tin, xem thử nội dung hoàn chỉnh và xuất mã QR để gửi tặng người thương.
    </p>

    <!-- MULTI-STEP WIZARD -->
    <div v-if="viewMode === 'wizard'" class="wizard-wrapper">
      <!-- Progress Stepper -->
      <div class="stepper" role="list" aria-label="Các bước tạo lời chúc">
        <div
          v-for="(label, idx) in stepLabels"
          :key="label"
          class="step-item"
          :class="{
            active: currentStep === idx + 1,
            done: currentStep > idx + 1,
          }"
        >
          <span class="step-circle">{{ currentStep > idx + 1 ? '✓' : idx + 1 }}</span>
          <span class="step-label">{{ label }}</span>
        </div>
      </div>

      <!-- Step Panels -->
      <div class="panel-container">
        <transition name="panel-slide" mode="out-in">
          <!-- BẢNG 1: Thông tin người gửi & người nhận -->
          <form
            v-if="currentStep === 1"
            key="step-1"
            class="step-card glass-card"
            @submit.prevent="validateAndNext"
          >
            <div class="panel-head">
              <span class="step-badge">Bảng 1 / {{ TOTAL_STEPS }}</span>
              <h3>👤 Thông tin người gửi &amp; người nhận</h3>
              <p>Nhập tên của bạn và thông tin cơ bản về người bạn muốn gửi lời chúc.</p>
            </div>

            <div class="form-grid">
              <label class="field">
                <span>Tên người gửi *</span>
                <input
                  v-model="form.sender"
                  type="text"
                  maxlength="60"
                  placeholder="Ví dụ: Minh Quân"
                  required
                />
              </label>

              <label class="field">
                <span>Tên người nhận *</span>
                <input
                  v-model="form.recipient"
                  type="text"
                  maxlength="60"
                  placeholder="Ví dụ: Ngọc Linh"
                  required
                />
              </label>
            </div>

            <div class="form-grid">
              <div class="field">
                <span>Giới tính người nhận *</span>
                <div class="gender-grid">
                  <button
                    type="button"
                    class="choice-card"
                    :class="{ selected: form.gender === 'male' }"
                    @click="form.gender = 'male'"
                  >
                    <span class="choice-emoji">👨</span>
                    <span>Nam</span>
                  </button>
                  <button
                    type="button"
                    class="choice-card"
                    :class="{ selected: form.gender === 'female' }"
                    @click="form.gender = 'female'"
                  >
                    <span class="choice-emoji">👩</span>
                    <span>Nữ</span>
                  </button>
                </div>
              </div>

              <label class="field">
                <span>Ngày tháng năm sinh người nhận *</span>
                <input v-model="form.dob" type="date" required />
              </label>
            </div>

            <div class="field">
              <span>Mối quan hệ với người nhận *</span>
              <div class="relationship-grid">
                <button
                  v-for="rel in relationships"
                  :key="rel.id"
                  type="button"
                  class="choice-card"
                  :class="{ selected: form.relationship === rel.id }"
                  @click="form.relationship = rel.id"
                >
                  <span class="choice-emoji">{{ rel.emoji }}</span>
                  <span>{{ rel.label }}</span>
                </button>
              </div>
            </div>

            <p v-if="stepError" class="step-error">{{ stepError }}</p>

            <div class="panel-actions end">
              <button type="submit" class="btn-confirm">Xác nhận →</button>
            </div>
          </form>

          <!-- BẢNG 2: Lời mở đầu -->
          <form
            v-else-if="currentStep === 2"
            key="step-2"
            class="step-card glass-card"
            @submit.prevent="validateAndNext"
          >
            <div class="panel-head">
              <span class="step-badge">Bảng 2 / {{ TOTAL_STEPS }}</span>
              <h3>✨ Điền lời mở đầu</h3>
              <p>Một câu mở đầu thật ấm áp dành cho <strong>{{ form.recipient }}</strong>.</p>
            </div>

            <label class="field">
              <span>Lời mở đầu *</span>
              <input
                v-model="form.opening"
                type="text"
                maxlength="180"
                placeholder="Ví dụ: Giáng Sinh an lành nhé người thương..."
                required
              />
            </label>

            <div class="suggestions">
              <span class="suggest-title">Gợi ý nhanh:</span>
              <button
                v-for="item in openingSuggestions"
                :key="item"
                type="button"
                class="suggest-chip"
                @click="form.opening = item"
              >
                {{ item }}
              </button>
            </div>

            <p v-if="stepError" class="step-error">{{ stepError }}</p>

            <div class="panel-actions">
              <button type="button" class="btn-back" @click="prevStep">← Quay lại</button>
              <button type="submit" class="btn-confirm">Xác nhận →</button>
            </div>
          </form>

          <!-- BẢNG 3: Lời muốn nói (Lời nhắn) -->
          <form
            v-else-if="currentStep === 3"
            key="step-3"
            class="step-card glass-card"
            @submit.prevent="validateAndNext"
          >
            <div class="panel-head">
              <span class="step-badge">Bảng 3 / {{ TOTAL_STEPS }}</span>
              <h3>💌 Điền lời muốn nói (Lời nhắn)</h3>
              <p>Gửi gắm những tâm sự và lời chúc chân thành nhất tới <strong>{{ form.recipient }}</strong>.</p>
            </div>

            <label class="field">
              <span>Lời nhắn Giáng Sinh *</span>
              <textarea
                v-model="form.message"
                rows="5"
                maxlength="500"
                placeholder="Chúc bạn một mùa Giáng Sinh tràn đầy niềm vui, sức khỏe và luôn mỉm cười thật tươi..."
                required
              ></textarea>
              <small class="char-count">{{ form.message.length }} / 500 ký tự</small>
            </label>

            <p v-if="stepError" class="step-error">{{ stepError }}</p>

            <div class="panel-actions">
              <button type="button" class="btn-back" @click="prevStep">← Quay lại</button>
              <button type="submit" class="btn-confirm">Xác nhận →</button>
            </div>
          </form>

          <!-- BẢNG 4: Tải hình ảnh treo lên cây thông -->
          <div v-else-if="currentStep === 4" key="step-4" class="step-card glass-card">
            <div class="panel-head">
              <span class="step-badge">Bảng 4 / {{ TOTAL_STEPS }}</span>
              <h3>🖼️ Tải hình ảnh treo lên cây thông</h3>
              <p>
                Những tấm ảnh bạn tải lên ở đây sẽ được trang trí và treo lung linh trực tiếp trên cây thông Noel (tối đa {{ MAX_PHOTOS }} ảnh).
              </p>
            </div>

            <label class="upload-dropzone" :class="{ disabled: form.photos.length >= MAX_PHOTOS }">
              <span class="dropzone-icon">📸</span>
              <strong>Nhấn để chọn ảnh từ máy tính hoặc điện thoại</strong>
              <small>Hỗ trợ chọn nhiều ảnh cùng lúc • Đã chọn {{ form.photos.length }} / {{ MAX_PHOTOS }} ảnh</small>
              <input
                type="file"
                accept="image/*"
                multiple
                :disabled="form.photos.length >= MAX_PHOTOS"
                @change="handleImageUpload"
              />
            </label>

            <div v-if="form.photos.length" class="uploaded-grid">
              <div v-for="(photo, idx) in form.photos" :key="idx" class="uploaded-item">
                <img :src="photo" :alt="`Ảnh treo cây thông ${idx + 1}`" />
                <span class="ornament-order">#{{ idx + 1 }}</span>
                <button
                  type="button"
                  class="remove-photo-btn"
                  title="Xóa ảnh này"
                  @click="removePhoto(idx)"
                >
                  ✕
                </button>
              </div>
            </div>

            <p v-else class="upload-empty-hint">
              ✨ Bạn có thể tải từ 1 đến {{ MAX_PHOTOS }} ảnh kỷ niệm để treo lên cây thông, hoặc nhấn Xác nhận nếu chưa muốn gắn ảnh.
            </p>

            <p v-if="stepError" class="step-error">{{ stepError }}</p>

            <div class="panel-actions">
              <button type="button" class="btn-back" @click="prevStep">← Quay lại</button>
              <button type="button" class="btn-confirm" @click="validateAndNext">Xác nhận →</button>
            </div>
          </div>

          <!-- BẢNG 5: Chọn nhân vật -->
          <div v-else-if="currentStep === 5" key="step-5" class="step-card glass-card">
            <div class="panel-head">
              <span class="step-badge">Bảng 5 / {{ TOTAL_STEPS }}</span>
              <h3>🎅 Chọn nhân vật đồng hành</h3>
              <p>Chọn nhân vật Giáng Sinh sẽ xuất hiện cùng cây thông để trao lời chúc.</p>
            </div>

            <div class="character-grid">
              <button
                v-for="char in characters"
                :key="char.id"
                type="button"
                class="character-card"
                :class="{ selected: form.character === char.id }"
                @click="form.character = char.id"
              >
                <div class="char-thumb-box">
                  <img
                    v-if="characterThumbs[char.id]"
                    :src="characterThumbs[char.id]"
                    :alt="char.name"
                    class="char-3d-thumb"
                  />
                </div>
                <strong>{{ char.name }}</strong>
                <small>{{ char.desc }}</small>
              </button>
            </div>

            <div class="panel-actions">
              <button type="button" class="btn-back" @click="prevStep">← Quay lại</button>
              <button type="button" class="btn-confirm" @click="validateAndNext">Xác nhận →</button>
            </div>
          </div>

          <!-- BẢNG 6: Chọn hiệu ứng cho cây thông -->
          <div v-else-if="currentStep === 6" key="step-6" class="step-card glass-card">
            <div class="panel-head">
              <span class="step-badge">Bảng 6 / {{ TOTAL_STEPS }}</span>
              <h3>🎄 Chọn hiệu ứng cho cây thông</h3>
              <p>Tùy chỉnh màu sắc, hiệu ứng tỏa sáng và tốc độ hoạt ảnh của cây thông Noel.</p>
            </div>

            <div class="field">
              <span>Màu sắc cây thông</span>
              <div class="pill-group">
                <button
                  v-for="t in treeThemes"
                  :key="t.id"
                  type="button"
                  class="option-pill"
                  :class="{ active: form.theme === t.id }"
                  @click="form.theme = t.id"
                >
                  <span class="dot" :style="{ background: t.swatch }"></span>
                  {{ t.name }}
                </button>
              </div>
            </div>

            <div class="field">
              <span>Hiệu ứng hoạt ảnh</span>
              <div class="pill-group">
                <button
                  v-for="e in effectOptions"
                  :key="e.id"
                  type="button"
                  class="option-pill"
                  :class="{ active: form.effect === e.id }"
                  @click="form.effect = e.id"
                >
                  {{ e.label }}
                </button>
              </div>
              <div class="fx-live-preview" :class="`fx-theme-${form.theme}`">
                <AmbientEffectsCanvas
                  :effect="form.effect"
                  :speed="form.speed"
                  :theme="form.theme"
                  :compact="true"
                />
                <span class="fx-preview-badge">
                  ✨ Xem trước trực tiếp: {{ effectOptions.find((x) => x.id === form.effect)?.label }}
                </span>
              </div>
            </div>

            <div class="field">
              <span>Tốc độ chuyển động</span>
              <div class="pill-group">
                <button
                  v-for="s in speedOptions"
                  :key="s.id"
                  type="button"
                  class="option-pill"
                  :class="{ active: form.speed === s.id }"
                  @click="form.speed = s.id"
                >
                  {{ s.label }}
                </button>
              </div>
            </div>

            <div class="panel-actions">
              <button type="button" class="btn-back" @click="prevStep">← Quay lại</button>
              <button type="button" class="btn-confirm" @click="validateAndNext">Xác nhận →</button>
            </div>
          </div>

          <!-- BẢNG 7: Chọn âm nhạc + Xem thử & Xuất QR -->
          <div v-else-if="currentStep === 7" key="step-7" class="step-card glass-card">
            <div class="panel-head">
              <span class="step-badge">Bảng 7 / {{ TOTAL_STEPS }}</span>
              <h3>🎵 Chọn âm nhạc Giáng Sinh</h3>
              <p>Chọn giai điệu phát kèm thiệp. Sau khi chọn xong, bạn có thể nhấn <strong>Xem thử</strong> hoặc <strong>Xuất QR</strong> ngay!</p>
            </div>

            <div class="music-list">
              <div
                v-for="track in MUSIC_TRACKS"
                :key="track.id"
                class="music-row"
                :class="{ selected: form.music === track.id }"
                @click="form.music = track.id"
              >
                <div class="music-info">
                  <span class="music-icon">{{ track.icon }}</span>
                  <div>
                    <strong>{{ track.name }}</strong>
                    <small>{{ track.mood }}</small>
                  </div>
                </div>
                <button
                  v-if="track.id !== 'none'"
                  type="button"
                  class="preview-music-btn"
                  @click.stop="togglePreviewMusic(track.id)"
                >
                  {{ previewTrackId === track.id ? '⏹ Dừng' : '▶ Nghe thử' }}
                </button>
              </div>
            </div>

            <div v-if="!user" class="login-banner">
              💡
              <button type="button" class="inline-link" @click="emit('request-login')">
                Đăng nhập
              </button>
              nếu bạn muốn lưu thiệp vào bộ sưu tập cá nhân (bạn vẫn có thể <strong>Xem thử</strong> và <strong>Xuất QR</strong> ngay không cần đăng nhập).
            </div>

            <p v-if="stepError" class="step-error">{{ stepError }}</p>

            <div class="panel-actions final-actions">
              <button type="button" class="btn-back" @click="prevStep">← Quay lại</button>
              <div class="final-btn-group">
                <button type="button" class="btn-preview" @click="openPreview">
                  👁️ Xem thử
                </button>
                <button type="button" class="btn-finish" :disabled="publishing" @click="exportQr">
                  {{ publishing ? 'Đang tạo mã QR...' : '📱 Xuất QR' }}
                </button>
              </div>
            </div>
          </div>
        </transition>
      </div>
    </div>

    <!-- FULLSCREEN PREVIEW SCREEN (Shown when clicking "Xem thử") -->
    <div v-else-if="viewMode === 'preview' && activeCard" class="fullscreen-preview-overlay">
      <div class="result-toolbar">
        <button type="button" class="tool-btn" @click="backToStep7">← Quay lại</button>
        <button type="button" class="tool-btn" @click="replayAnimation">🔄 Phát lại</button>
        <button
          v-if="activeCard.music !== 'none'"
          type="button"
          class="tool-btn gold"
          @click="toggleResultMusic"
        >
          {{ resultMusicPlaying ? '🔊 Tắt loa' : '🔇 Bật loa' }}
        </button>
        <button type="button" class="tool-btn green" :disabled="publishing" @click="exportQr">
          {{ publishing ? 'Đang tạo mã QR...' : '📱 Xuất QR ngay' }}
        </button>
        <button type="button" class="tool-btn" @click="editAgain">✏️ Sửa từ đầu</button>
      </div>

      <p v-if="stepError" class="step-error floating-error">{{ stepError }}</p>

      <GreetingCardStage :card="activeCard" :anim-key="animKey" :fullscreen="true" />
    </div>

    <!-- QR EXPORT SCREEN (Shown when clicking "Xuất QR") -->
    <div v-else-if="viewMode === 'qr' && activeCard" class="qr-wrapper">
      <div class="qr-card glass-card">
        <span class="step-badge">📱 Mã QR Quà Tặng Giáng Sinh</span>
        <h3>Quét mã QR để mở thiệp hoàn chỉnh!</h3>
        <p class="qr-subtitle">
          Gửi mã QR này cho <strong>{{ activeCard.recipient }}</strong> — khi quét bằng camera điện thoại, toàn bộ cây thông, ảnh treo, nhân vật, nhạc và lời chúc sẽ hiện ra ngay.
        </p>

        <div ref="qrFrameRef" class="qr-frame">
          <QrcodeVue
            v-if="shareUrl"
            :value="shareUrl"
            :size="260"
            level="H"
            render-as="canvas"
            background="#ffffff"
            foreground="#07151b"
            :margin="2"
          />
        </div>

        <div class="public-url-box">
          <label class="public-url-label">
            <span>🌐 Tên miền công khai / Link Tunnel (tùy chọn — dán link https://... để quét bằng 4G hoặc Wi-Fi khác)</span>
            <div class="public-url-row">
              <input
                v-model="customPublicUrl"
                type="url"
                placeholder="Ví dụ: https://ten-mien-cua-ban.trycloudflare.com"
              />
              <button
                v-if="customPublicUrl"
                type="button"
                class="clear-url-btn"
                @click="customPublicUrl = ''"
              >
                Xóa
              </button>
            </div>
          </label>
        </div>

        <div class="qr-link-box">
          <input type="text" :value="shareUrl" readonly aria-label="Đường dẫn chia sẻ thiệp" />
          <button type="button" class="copy-btn" @click="copyShareUrl">
            {{ copied ? '✓ Đã sao chép' : '📋 Sao chép liên kết' }}
          </button>
        </div>

        <div class="qr-actions">
          <button type="button" class="btn-finish" @click="downloadQrImage">
            ⬇️ Tải mã QR về máy (.png)
          </button>
          <a :href="shareUrl || localSharePath" target="_blank" rel="noopener" class="btn-preview link-btn">
            🔗 Mở xem trang /card/{{ publishedCardId }}
          </a>
        </div>

        <div class="qr-secondary-actions">
          <button type="button" class="tool-btn" @click="openPreview">👁️ Xem thử lại</button>
          <RouterLink to="/da-tao" class="tool-btn link-tool">📚 Xem thiệp đã tạo</RouterLink>
          <button type="button" class="tool-btn" @click="editAgain">✏️ Chỉnh sửa nội dung</button>
          <button type="button" class="tool-btn crimson" @click="startFresh">✨ Tạo thiệp mới</button>
        </div>
      </div>
    </div>

    <!-- Saved Cards Collection (visible when logged in and has saved cards) -->
    <div v-if="user && savedCards.length" class="saved-section">
      <h3 class="saved-title">📚 Bộ sưu tập thiệp đã lưu của {{ user.displayName }}</h3>
      <div class="saved-grid">
        <article v-for="card in savedCards" :key="card.id" class="saved-card glass-card">
          <div class="saved-card-top">
            <strong>Gửi: {{ card.recipient }}</strong>
            <button class="delete-btn" @click="deleteSavedCard(card.id)" title="Xóa thiệp">🗑️</button>
          </div>
          <p v-if="card.opening" class="saved-opening">{{ card.opening }}</p>
          <p class="saved-preview">“{{ card.message }}”</p>
          <div class="saved-card-actions">
            <button class="play-saved-btn" @click="playSavedCard(card)">
              ▶ Xem thử
            </button>
            <button class="play-saved-btn qr-mini" @click="openQrForSavedCard(card)">
              📱 Mã QR
            </button>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.studio-section {
  padding: 1.25rem 0 4rem;
}

/* Stepper */
.wizard-wrapper {
  max-width: 780px;
  margin: 0 auto;
}

.stepper {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.4rem;
  margin-bottom: 1.75rem;
}

@media (max-width: 680px) {
  .stepper {
    grid-template-columns: repeat(4, 1fr);
    row-gap: 0.75rem;
  }
}

.step-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;
  opacity: 0.52;
  transition: opacity 0.2s ease;
}

.step-item.active,
.step-item.done {
  opacity: 1;
}

.step-circle {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.82rem;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: var(--snow);
}

.step-item.active .step-circle {
  background: var(--crimson);
  border-color: var(--gold-light);
  box-shadow: 0 0 14px rgba(214, 40, 57, 0.55);
}

.step-item.done .step-circle {
  background: var(--emerald);
  border-color: rgba(255, 255, 255, 0.35);
}

.step-label {
  font-size: 0.75rem;
  color: var(--muted);
}

.step-item.active .step-label {
  color: var(--gold-light);
  font-weight: 600;
}

/* Step Card */
.step-card {
  padding: 2rem;
}

@media (max-width: 600px) {
  .step-card {
    padding: 1.4rem;
  }
}

.panel-head {
  margin-bottom: 1.5rem;
}

.step-badge {
  display: inline-block;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.16);
  border: 1px solid var(--border-gold);
  padding: 0.2rem 0.7rem;
  border-radius: 999px;
  margin-bottom: 0.55rem;
}

.panel-head h3 {
  font-family: var(--font-display);
  font-size: 1.55rem;
  color: var(--gold-light);
  margin-bottom: 0.3rem;
}

.panel-head p {
  color: var(--muted);
  font-size: 0.92rem;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
}

.field {
  display: block;
  margin-bottom: 1.15rem;
}

.field span {
  display: block;
  font-size: 0.86rem;
  color: var(--muted);
  margin-bottom: 0.4rem;
}

input[type='text'],
input[type='date'],
textarea {
  width: 100%;
  background: rgba(7, 21, 27, 0.8);
  border: 1px solid rgba(246, 196, 83, 0.3);
  border-radius: 12px;
  padding: 0.78rem 0.95rem;
  color: var(--snow);
  font-size: 0.95rem;
  outline: none;
  color-scheme: dark;
}

input:focus,
textarea:focus {
  border-color: var(--gold);
}

.char-count {
  display: block;
  text-align: right;
  font-size: 0.78rem;
  color: var(--muted);
  margin-top: 0.3rem;
}

/* Gender & Relationship Choice Cards */
.gender-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.65rem;
}

.relationship-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.65rem;
}

@media (max-width: 640px) {
  .relationship-grid {
    grid-template-columns: 1fr;
  }
}

.choice-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.72rem;
  border-radius: 12px;
  background: rgba(7, 21, 27, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: var(--snow);
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.choice-card.selected {
  border-color: var(--gold);
  background: rgba(246, 196, 83, 0.2);
  color: var(--gold-light);
}

.choice-emoji {
  font-size: 1.25rem;
}

/* Suggestions */
.suggestions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.suggest-title {
  font-size: 0.82rem;
  color: var(--muted);
}

.suggest-chip {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(246, 196, 83, 0.24);
  color: var(--snow);
  border-radius: 999px;
  padding: 0.35rem 0.8rem;
  font-size: 0.82rem;
  cursor: pointer;
}

.suggest-chip:hover {
  background: rgba(246, 196, 83, 0.18);
  color: var(--gold-light);
}

/* Photo Upload Dropzone & Gallery */
.upload-dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 2rem 1.25rem;
  border-radius: 18px;
  background: rgba(7, 21, 27, 0.65);
  border: 2px dashed rgba(246, 196, 83, 0.42);
  text-align: center;
  cursor: pointer;
  margin-bottom: 1.25rem;
  transition: border-color 0.2s ease, background 0.2s ease;
}

.upload-dropzone:hover:not(.disabled) {
  border-color: var(--gold-light);
  background: rgba(246, 196, 83, 0.08);
}

.upload-dropzone.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.upload-dropzone input {
  display: none;
}

.dropzone-icon {
  font-size: 2.3rem;
}

.upload-dropzone strong {
  color: var(--gold-light);
  font-size: 0.98rem;
}

.upload-dropzone small {
  color: var(--muted);
  font-size: 0.82rem;
}

.uploaded-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(105px, 1fr));
  gap: 0.85rem;
  margin-bottom: 1.25rem;
}

.uploaded-item {
  position: relative;
  aspect-ratio: 1 / 1;
  border-radius: 50%;
  overflow: hidden;
  border: 3px solid var(--gold);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.38);
}

.uploaded-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.ornament-order {
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(6, 19, 24, 0.82);
  color: var(--gold-light);
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
}

.remove-photo-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: none;
  background: rgba(214, 40, 57, 0.92);
  color: #fff;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
}

.upload-empty-hint {
  text-align: center;
  color: var(--muted);
  font-size: 0.86rem;
  margin-bottom: 1rem;
}

/* Characters */
.character-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
  gap: 0.85rem;
  margin-bottom: 1.25rem;
}

.character-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.3rem;
  padding: 1.15rem 0.85rem;
  border-radius: 16px;
  background: rgba(7, 21, 27, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--snow);
  text-align: center;
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease;
}

.character-card:hover {
  transform: translateY(-3px);
}

.character-card.selected {
  border-color: var(--gold-light);
  background: rgba(246, 196, 83, 0.18);
}

.char-thumb-box {
  width: 96px;
  height: 96px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 0.25rem;
}

.char-3d-thumb {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.4));
  transition: transform 0.2s ease;
}

.character-card:hover .char-3d-thumb,
.character-card.selected .char-3d-thumb {
  transform: scale(1.1);
}

.character-card small {
  color: var(--muted);
  font-size: 0.78rem;
}

/* Tree options */
.pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.option-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: var(--snow);
  border-radius: 999px;
  padding: 0.5rem 0.95rem;
  font-size: 0.88rem;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.option-pill.active {
  border-color: var(--gold);
  background: rgba(246, 196, 83, 0.22);
  color: var(--gold-light);
}

.dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
}

/* Music List */
.music-list {
  display: grid;
  gap: 0.65rem;
  margin-bottom: 1.25rem;
}

.music-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: 14px;
  background: rgba(7, 21, 27, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.14);
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.music-row.selected {
  border-color: var(--gold-light);
  background: rgba(246, 196, 83, 0.18);
}

.music-info {
  display: flex;
  align-items: center;
  gap: 0.8rem;
}

.music-icon {
  font-size: 1.45rem;
}

.music-info strong {
  display: block;
  color: var(--snow);
  font-size: 0.95rem;
}

.music-info small {
  color: var(--muted);
  font-size: 0.8rem;
}

.preview-music-btn {
  background: rgba(246, 196, 83, 0.16);
  border: 1px solid var(--border-gold);
  color: var(--gold-light);
  border-radius: 999px;
  padding: 0.35rem 0.85rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.login-banner {
  font-size: 0.86rem;
  color: var(--muted);
  background: rgba(246, 196, 83, 0.08);
  border: 1px solid rgba(246, 196, 83, 0.22);
  padding: 0.7rem 0.95rem;
  border-radius: 12px;
  margin-bottom: 1rem;
}

.inline-link {
  background: none;
  border: none;
  color: var(--gold-light);
  font-weight: 700;
  text-decoration: underline;
  cursor: pointer;
}

/* Panel Actions */
.step-error {
  color: #ff8a95;
  font-size: 0.88rem;
  margin-bottom: 0.85rem;
}

.center-text {
  text-align: center;
}

.panel-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.85rem;
  margin-top: 1.25rem;
}

.panel-actions.end {
  justify-content: flex-end;
}

.final-btn-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
}

.btn-back {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: var(--snow);
  border-radius: 12px;
  padding: 0.78rem 1.25rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-back:hover {
  background: rgba(255, 255, 255, 0.15);
}

.btn-confirm {
  background: linear-gradient(135deg, var(--crimson), #b81d2c);
  color: #fff;
  border: none;
  border-radius: 12px;
  padding: 0.82rem 1.65rem;
  font-weight: 700;
  font-size: 0.96rem;
  cursor: pointer;
  box-shadow: 0 10px 24px rgba(214, 40, 57, 0.35);
  transition: transform 0.15s ease, filter 0.15s ease;
}

.btn-preview {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  text-decoration: none;
  background: rgba(246, 196, 83, 0.2);
  border: 1px solid var(--gold);
  color: var(--gold-light);
  border-radius: 12px;
  padding: 0.82rem 1.45rem;
  font-weight: 700;
  font-size: 0.95rem;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.15s ease;
}

.btn-preview:hover {
  background: rgba(246, 196, 83, 0.3);
  transform: translateY(-2px);
}

.btn-finish {
  background: linear-gradient(135deg, #1f8a5b, #146340);
  color: #fff;
  border: none;
  border-radius: 12px;
  padding: 0.85rem 1.65rem;
  font-weight: 700;
  font-size: 0.96rem;
  cursor: pointer;
  box-shadow: 0 10px 24px rgba(31, 138, 91, 0.35);
  transition: transform 0.15s ease, filter 0.15s ease;
}

.btn-confirm:hover,
.btn-finish:hover:not(:disabled) {
  transform: translateY(-2px);
  filter: brightness(1.08);
}

.btn-finish:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

/* Fullscreen Preview Overlay */
.fullscreen-preview-overlay {
  position: fixed;
  inset: 0;
  z-index: 120;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  background: #061318;
}

.result-toolbar {
  position: fixed;
  top: 1.05rem;
  right: 1.25rem;
  z-index: 140;
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.floating-error {
  position: fixed;
  bottom: 1.25rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 145;
  background: rgba(20, 10, 14, 0.9);
  padding: 0.5rem 1rem;
  border-radius: 999px;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  text-decoration: none;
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

.tool-btn.gold {
  border-color: var(--border-gold);
  background: rgba(246, 196, 83, 0.18);
  color: var(--gold-light);
}

.tool-btn.green {
  border-color: rgba(31, 138, 91, 0.7);
  background: rgba(31, 138, 91, 0.35);
  color: #eafff4;
}

.tool-btn.crimson {
  border-color: rgba(214, 40, 57, 0.55);
  background: rgba(214, 40, 57, 0.32);
  color: #fff;
}

/* QR Export Screen */
.qr-wrapper {
  max-width: 620px;
  margin: 0 auto;
}

.qr-card {
  padding: 2.25rem 2rem;
  text-align: center;
}

.qr-card h3 {
  font-family: var(--font-display);
  font-size: 1.7rem;
  color: var(--gold-light);
  margin-bottom: 0.5rem;
}

.qr-subtitle {
  color: var(--muted);
  font-size: 0.94rem;
  margin-bottom: 1.5rem;
}

.qr-frame {
  display: inline-flex;
  padding: 1rem;
  background: #ffffff;
  border-radius: 22px;
  border: 4px solid var(--gold);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45), 0 0 28px rgba(246, 196, 83, 0.25);
  margin-bottom: 1.25rem;
}

.qr-frame canvas {
  display: block;
  max-width: 100%;
  height: auto;
}

.public-url-box {
  max-width: 500px;
  margin: 0 auto 1rem;
  text-align: left;
}

.public-url-label span {
  display: block;
  font-size: 0.8rem;
  color: var(--gold-light);
  margin-bottom: 0.4rem;
}

.public-url-row {
  display: flex;
  gap: 0.5rem;
}

.public-url-row input {
  flex: 1;
  background: rgba(7, 21, 27, 0.82);
  border: 1px solid rgba(246, 196, 83, 0.35);
  border-radius: 12px;
  padding: 0.62rem 0.85rem;
  color: var(--snow);
  font-size: 0.84rem;
  outline: none;
}

.public-url-row input:focus {
  border-color: var(--gold);
}

.clear-url-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: var(--snow);
  border-radius: 12px;
  padding: 0 0.85rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.qr-link-box {
  display: flex;
  gap: 0.5rem;
  max-width: 500px;
  margin: 0 auto 0.85rem;
}

.qr-link-box input {
  flex: 1;
  font-size: 0.84rem;
  padding: 0.62rem 0.85rem;
}

.copy-btn {
  background: rgba(246, 196, 83, 0.2);
  border: 1px solid var(--border-gold);
  color: var(--gold-light);
  border-radius: 12px;
  padding: 0 1rem;
  font-weight: 700;
  font-size: 0.84rem;
  white-space: nowrap;
  cursor: pointer;
}

.qr-lan-note {
  font-size: 0.8rem;
  color: var(--muted);
  margin-bottom: 1.4rem;
}

.qr-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-bottom: 1.25rem;
}

.qr-secondary-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.55rem;
  padding-top: 1rem;
  border-top: 1px solid rgba(246, 196, 83, 0.14);
}

/* Saved Collection */
.saved-section {
  margin-top: 3rem;
}

.saved-title {
  font-family: var(--font-display);
  font-size: 1.35rem;
  color: var(--gold-light);
  margin-bottom: 1rem;
}

.saved-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1rem;
}

.saved-card {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.saved-card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  color: var(--gold-light);
}

.saved-opening {
  font-size: 0.86rem;
  color: var(--snow);
  font-weight: 600;
}

.saved-preview {
  color: var(--muted);
  font-size: 0.85rem;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}

.delete-btn {
  background: none;
  border: none;
  cursor: pointer;
  opacity: 0.75;
}

.delete-btn:hover {
  opacity: 1;
}

.saved-card-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.play-saved-btn {
  background: rgba(246, 196, 83, 0.16);
  border: 1px solid var(--border-gold);
  color: var(--gold-light);
  border-radius: 999px;
  padding: 0.35rem 0.85rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.play-saved-btn.qr-mini {
  background: rgba(31, 138, 91, 0.25);
  border-color: rgba(31, 138, 91, 0.6);
  color: #d8ffec;
}

/* Panel Transitions */
.panel-slide-enter-active,
.panel-slide-leave-active {
  transition: opacity 0.24s ease, transform 0.24s ease;
}

.panel-slide-enter-from {
  opacity: 0;
  transform: translateX(18px);
}

.panel-slide-leave-to {
  opacity: 0;
  transform: translateX(-18px);
}

.fx-live-preview {
  position: relative;
  margin-top: 0.85rem;
  height: 155px;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid rgba(246, 196, 83, 0.3);
  background: linear-gradient(155deg, #071920 0%, #0d2a2f 55%, #07171d 100%);
  box-shadow: inset 0 0 28px rgba(0, 0, 0, 0.45);
}

.fx-live-preview.fx-theme-snow {
  background: linear-gradient(155deg, #0a1f33 0%, #153a54 55%, #0b2235 100%);
}

.fx-live-preview.fx-theme-royal {
  background: linear-gradient(155deg, #1d140a 0%, #2c1e10 55%, #121820 100%);
}

.fx-live-preview.fx-theme-rose {
  background: linear-gradient(155deg, #251020 0%, #38182e 55%, #121928 100%);
}

.fx-preview-badge {
  position: absolute;
  left: 0.75rem;
  bottom: 0.65rem;
  z-index: 2;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--gold-light);
  background: rgba(6, 18, 24, 0.72);
  border: 1px solid rgba(246, 196, 83, 0.32);
  border-radius: 999px;
  padding: 0.22rem 0.7rem;
  backdrop-filter: blur(6px);
}
</style>
