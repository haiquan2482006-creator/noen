<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import Character3D from './Character3D.vue';
import ChristmasTree3D from './ChristmasTree3D.vue';
import AmbientEffectsCanvas from './AmbientEffectsCanvas.vue';
import { normalizeCharacterId } from '../utils/characterModels3D.js';
import { createHandController } from '../utils/handTracker.js';

const props = defineProps({
  card: {
    type: Object,
    required: true,
  },
  animKey: {
    type: Number,
    default: 0,
  },
  fullscreen: {
    type: Boolean,
    default: true,
  },
});

const MAX_PHOTOS = 10;

// Storyboard state: 'intro' -> 'opening' -> 'letter' -> 'tree' -> 'outro'
const phase = ref('intro');
// Intro sub-steps: 'fly-in' -> 'arriving' -> 'line-1' -> 'line-2' -> 'fly-out'
const introStep = ref('fly-in');
// Letter sub-steps: 'sealed' -> 'opening' -> 'paper'
const letterState = ref('sealed');
const typedMessage = ref('');
const typingDone = ref(false);
// Tree sub-steps: 0 -> 1 (tree appears) -> 2 (photos fly in & hang) -> 3 (lights glow on) -> 4 (photo showcase)
const treeStep = ref(0);
const lightsLit = ref(false);

// Spotlight / Lightbox photo viewer (opens ONLY when recipient clicks a photo)
const spotlightIndex = ref(-1);

// Hand-tracking particle dispersion state (Act 4)
const handModeActive = ref(false);
const handLoading = ref(false);
const handError = ref('');
const handDetected = ref(false);
const handGesture = ref('none'); // 'none' | 'open' | 'fist'
const handDisperse = ref(false);
const manualDisperse = ref(false);
const handPosition = ref({ x: 0, y: 0, active: false });
const handVideoRef = ref(null);
let handController = null;

const isTreeDispersed = computed(() => handDisperse.value || manualDisperse.value);

let activeTimers = [];
let typingInterval = null;

function clearAllTimers() {
  for (const id of activeTimers) {
    clearTimeout(id);
  }
  activeTimers = [];
  if (typingInterval) {
    clearInterval(typingInterval);
    typingInterval = null;
  }
}

function schedule(fn, ms) {
  const id = setTimeout(fn, ms);
  activeTimers.push(id);
  return id;
}

const treeThemes = [
  {
    id: 'classic',
    top: '#27ae60',
    bottom: '#0e5234',
    star: '#ffe380',
    stageBg:
      'radial-gradient(circle at 50% 35%, rgba(39, 174, 96, 0.24), transparent 58%), linear-gradient(160deg, #071920 0%, #0d2a2f 55%, #07171d 100%)',
  },
  {
    id: 'snow',
    top: '#b8e0f5',
    bottom: '#4a89a8',
    star: '#ffffff',
    stageBg:
      'radial-gradient(circle at 50% 30%, rgba(184, 224, 245, 0.26), transparent 58%), linear-gradient(160deg, #0a1f33 0%, #153a54 55%, #0b2235 100%)',
  },
  {
    id: 'royal',
    top: '#f6c453',
    bottom: '#9b6b12',
    star: '#fff6c2',
    stageBg:
      'radial-gradient(circle at 50% 30%, rgba(246, 196, 83, 0.25), transparent 58%), linear-gradient(160deg, #1d140a 0%, #2c1e10 55%, #121820 100%)',
  },
  {
    id: 'rose',
    top: '#f48fb1',
    bottom: '#ad3b68',
    star: '#ffe394',
    stageBg:
      'radial-gradient(circle at 50% 30%, rgba(244, 143, 177, 0.25), transparent 58%), linear-gradient(160deg, #251020 0%, #38182e 55%, #121928 100%)',
  },
];

const relationships = [
  { id: 'family', shortLabel: 'Gia đình', emoji: '🏠' },
  { id: 'friend', shortLabel: 'Bạn bè', emoji: '🤝' },
  { id: 'friends', shortLabel: 'Bạn bè', emoji: '🤝' },
  { id: 'lover', shortLabel: 'Người yêu', emoji: '❤️' },
];

const currentThemeObj = computed(
  () => treeThemes.find((t) => t.id === props.card.theme) || treeThemes[0]
);

const currentRelationshipObj = computed(
  () => relationships.find((r) => r.id === props.card.relationship) || relationships[0]
);

const normalizedRelationship = computed(() => {
  const rel = props.card.relationship;
  if (rel === 'lover') return 'lover';
  if (rel === 'friend' || rel === 'friends') return 'friend';
  return 'family';
});

const speedMultiplier = computed(() => {
  if (props.card.speed === 'slow') return 1.45;
  if (props.card.speed === 'fast') return 0.65;
  return 1;
});

const speedDuration = computed(() => {
  if (props.card.speed === 'slow') return '3.1s';
  if (props.card.speed === 'fast') return '1.05s';
  return '1.85s';
});

// 6 Characters x 3 Relationships = 18 tailored Noel dialogue scripts
const dialogues = computed(() => {
  const rec = props.card.recipient || 'bạn';
  const snd = props.card.sender || 'người thương';
  const rel = normalizedRelationship.value;
  const charId = normalizeCharacterId(props.card.character);

  const scripts = {
    santa: {
      crest: '🎅 Hô Hô Hô! Merry Christmas',
      family: {
        greeting: `Hô hô hô! Chào ${rec} thương yêu! Ông Già Noel vượt ngàn dặm tuyết đến chúc ${rec} và gia đình một mùa Noel thật hạnh phúc, khỏe mạnh và ấm áp sum vầy nhé! 🎅🏠`,
        transition: `Trong túi quà của ông có một bức thư chan chứa yêu thương của ${snd} gửi riêng cho ${rec} — cùng khám phá nha! 💌`,
        letterPrompt: `Hô hô hô! Mở phong thư ra xem ${snd} nhắn nhủ điều gì ấm áp đến gia đình mình nào! 🎅💌`,
      },
      friend: {
        greeting: `Hô hô hô! Chào ${rec} bạn hiền! Ông Già Noel mang theo cả túi niềm vui chúc ${rec} một mùa Noel thật hạnh phúc, rạng rỡ và gặp thật nhiều may mắn nha! 🎅🎄`,
        transition: `Sau đây hãy khám phá bức thư siêu dễ thương mà ${snd} đã gửi nhờ ông chuyển tới cho bạn nha! 💌`,
        letterPrompt: `Hô hô hô! Cùng mở thư xem ${snd} viết gì bất ngờ cho bạn nào! 🎅💌`,
      },
      lover: {
        greeting: `Hô hô hô! Chào ${rec} người thương! Ông Già Noel chứng giám tình cảm ngọt ngào này và chúc ${rec} một mùa Noel thật hạnh phúc, ấm áp bên nửa kia nhé! 🎅❤️`,
        transition: `Ông giữ cẩn thận lắm đấy — sau đây hãy khám phá bức thư ngọt ngào của ${snd} gửi riêng đến cho bạn nha! ❤️💌`,
        letterPrompt: `Hô hô hô! Mở thư ra đọc những lời yêu thương ${snd} gửi gắm đến bạn nào! 🎅❤️`,
      },
    },
    reindeer: {
      crest: '🦌 Leng Keng Đêm Noel',
      family: {
        greeting: `Leng keng leng keng! Chào ${rec}! Tuần lộc Rudolph thắp sáng chiếc mũi đỏ để soi đường bình an, chúc ${rec} và gia đình một mùa Noel thật hạnh phúc nhé! 🦌🏠`,
        transition: `Rudolph vừa phi nước đại mang theo lá thư ấm áp của ${snd} đến cho ${rec} — cùng khám phá ngay nha! 💌`,
        letterPrompt: `Leng keng! Hãy mở thư ra xem ${snd} nhắn nhủ điều gì thật ấm lòng cho bạn nào! 🦌🏠`,
      },
      friend: {
        greeting: `Leng keng! Chào cạ cứng ${rec}! Rudolph chạy hết tốc lực tới chúc ${rec} một mùa Noel thật hạnh phúc, cười thả ga và tràn đầy kỷ niệm đẹp nhé! 🦌✨`,
        transition: `Sau đây hãy khám phá bức thư mà ${snd} nhờ Rudolph gửi tận tay cho bạn nha! 💌`,
        letterPrompt: `Leng keng! Mở thư ngay xem ${snd} tâm sự gì với bạn nào! 🦌🤝`,
      },
      lover: {
        greeting: `Leng keng! Chào ${rec} yêu dấu! Mũi đỏ của Rudolph còn không sáng bằng tình cảm ${snd} dành cho bạn — chúc ${rec} một mùa Noel thật hạnh phúc và lãng mạn nhé! 🦌❤️`,
        transition: `Rudolph mang tới một bức thư chứa đầy rung động của ${snd} gửi riêng cho bạn — cùng khám phá nha! ❤️💌`,
        letterPrompt: `Leng keng! Mở thư ra đọc lời yêu ngọt lịm ${snd} viết cho bạn nào! 🦌❤️`,
      },
    },
    snowman: {
      crest: '⛄ Ấm Áp Mùa Đông',
      family: {
        greeting: `Chào ${rec} thân yêu! Dù mình làm từ tuyết nhưng trái tim luôn ấm nóng — chúc ${rec} và gia đình một mùa Noel thật hạnh phúc, bình an và mãi bên nhau nhé! ⛄🏠`,
        transition: `Sau đây hãy khám phá bức thư ấm áp của ${snd} gửi đến cho ${rec} để sưởi ấm cả mùa đông nha! 💌`,
        letterPrompt: `Bây giờ hãy mở thư ra đọc xem ${snd} nhắn nhủ lời chúc ấm áp gì đến bạn nào! ⛄🏠`,
      },
      friend: {
        greeting: `Ê ${rec} ơi! Người Tuyết tới chơi Noel cùng bạn đây! Chúc ${rec} một mùa Noel thật hạnh phúc, lúc nào cũng tươi rói và gặp toàn điều tuyệt vời nha! ⛄❄️`,
        transition: `Sau đây hãy khám phá bức thư thú vị của ${snd} gửi đến cho bạn nha! 💌`,
        letterPrompt: `Nhấn mở thư ngay để xem ${snd} nhắn nhủ gì cho cậu nào! ⛄🤝`,
      },
      lover: {
        greeting: `Chào ${rec} người thương! Ngoài trời đông có lạnh đến mấy cũng tan chảy trước tình yêu của hai bạn — chúc ${rec} một mùa Noel thật hạnh phúc và ngọt ngào nhé! ⛄❤️`,
        transition: `Người Tuyết giữ giùm một bức thư tràn ngập yêu thương của ${snd} gửi đến cho bạn — cùng mở xem nha! ❤️💌`,
        letterPrompt: `Bây giờ hãy mở thư xem ${snd} gửi lời ngọt ngào gì đến trái tim bạn nào! ⛄❤️`,
      },
    },
    elf: {
      crest: '🧝 Phép Màu Bắc Cực',
      family: {
        greeting: `Tadaa! Chào ${rec}! Yêu Tinh từ xưởng quà Bắc Cực gửi trọn phép màu bình an, chúc ${rec} và cả nhà một mùa Noel thật hạnh phúc, vẹn tròn yêu thương nhé! 🧝🏠`,
        transition: `Yêu Tinh đã gói thật kỹ bức thư tâm tình của ${snd} gửi đến cho bạn — cùng khám phá nha! 💌`,
        letterPrompt: `Tadaa! Mở phong thư ra xem ${snd} nhắn gửi điều gì đặc biệt đến bạn nào! 🧝🏠`,
      },
      friend: {
        greeting: `Ting ting! Chào ${rec} nha! Yêu Tinh Noel vừa gói xong thật nhiều niềm vui và may mắn, chúc ${rec} một mùa Noel thật hạnh phúc và bùng nổ tiếng cười nhé! 🧝🎁`,
        transition: `Sau đây hãy khám phá bức thư bí mật mà ${snd} đã gửi đến cho bạn nha! 💌`,
        letterPrompt: `Ting ting! Mở thư xem ${snd} viết gì siêu dễ thương cho bạn nào! 🧝🤝`,
      },
      lover: {
        greeting: `Suỵt, chào ${rec} nha! Yêu Tinh Noel nhận nhiệm vụ mang phép màu tình yêu đến chúc ${rec} một mùa Noel thật hạnh phúc và ngập tràn rung động ngọt ngào! 🧝❤️`,
        transition: `Có một bức thư tình đầy phép màu từ ${snd} đang chờ bạn mở — cùng khám phá nha! ❤️💌`,
        letterPrompt: `Suỵt! Mở thư ra đọc xem ${snd} thì thầm lời yêu gì đến bạn nào! 🧝❤️`,
      },
    },
    angel: {
      crest: '👼 Ánh Sao An Lành',
      family: {
        greeting: `Chào ${rec} yêu quý! Thiên Thần Tuyết mang ánh sao bình an đến chúc ${rec} và gia đình một mùa Noel thật hạnh phúc, an yên và tràn đầy phước lành nhé! 👼🏠`,
        transition: `Sau đây hãy cùng khám phá lá thư dịu dàng và ấm áp của ${snd} gửi đến cho ${rec} nha! 💌`,
        letterPrompt: `Hãy nhẹ nhàng mở thư ra đọc những lời chúc an lành từ ${snd} nhé! 👼🏠`,
      },
      friend: {
        greeting: `Chào ${rec} dễ thương! Thiên Thần Tuyết rắc ngàn bụi sao may mắn chúc ${rec} một mùa Noel thật hạnh phúc, mọi ước mơ đều tỏa sáng rực rỡ nha! 👼✨`,
        transition: `Sau đây hãy khám phá bức thư đầy chân thành của ${snd} gửi đến cho bạn nha! 💌`,
        letterPrompt: `Bây giờ hãy mở thư ra xem ${snd} gửi gắm lời chúc đẹp đẽ gì đến bạn nào! 👼✨`,
      },
      lover: {
        greeting: `Chào ${rec} người thương! Đôi cánh Thiên Thần Tuyết nâng niu chúc ${rec} một mùa Noel thật hạnh phúc, dịu dàng và mãi ngọt ngào bên người ấy nhé! 👼❤️`,
        transition: `Sau đây hãy mở lòng khám phá bức thư yêu thương mà ${snd} gửi riêng đến cho bạn nha! ❤️💌`,
        letterPrompt: `Hãy chạm mở thư để đón nhận trọn vẹn yêu thương từ ${snd} nhé! 👼❤️`,
      },
    },
    bear: {
      crest: '🧸 Cái Ôm Giáng Sinh',
      family: {
        greeting: `Chào ${rec} thương yêu! Gấu Bông Mùa Đông gửi một cái ôm thật chặt, chúc ${rec} và gia đình một mùa Noel thật hạnh phúc, bình an và ấm cúng nhé! 🧸🏠`,
        transition: `Trong vòng tay Gấu Bông có một lá thư đầy thương mến của ${snd} gửi đến bạn — cùng mở xem nha! 💌`,
        letterPrompt: `Cùng mở thư ra đọc xem ${snd} nhắn nhủ điều gì thật ấm áp đến bạn nào! 🧸🏠`,
      },
      friend: {
        greeting: `Chào ${rec} bạn thân! Gấu Bông mang theo thật nhiều năng lượng ấm áp chúc ${rec} một mùa Noel thật hạnh phúc, lúc nào cũng vui vẻ và yêu đời nha! 🧸🎄`,
        transition: `Sau đây hãy khám phá bức thư dễ thương mà ${snd} gửi tặng cho bạn nha! 💌`,
        letterPrompt: `Mở thư ngay để xem ${snd} nhắn nhủ gì cho bạn thân nào! 🧸🤝`,
      },
      lover: {
        greeting: `Chào ${rec} người thương! Gấu Bông thay ${snd} gửi một cái ôm thật ấm áp, chúc ${rec} một mùa Noel thật hạnh phúc, ngọt ngào và luôn được yêu chiều nhé! 🧸❤️`,
        transition: `Gấu Bông ôm kỹ lắm đấy — sau đây hãy khám phá bức thư ngọt ngào của ${snd} gửi đến cho bạn nha! ❤️💌`,
        letterPrompt: `Mở thư ra xem ${snd} gửi lời yêu thương dịu ngọt gì đến bạn nào! 🧸❤️`,
      },
    },
  };

  const charScript = scripts[charId] || scripts.santa;
  const relScript = charScript[rel] || charScript.family;

  const closingByRel = {
    family: {
      headline: 'Giáng Sinh An Lành & Sum Vầy 2026',
      closing: `Cảm ơn ${rec} vì đã luôn là điểm tựa bình yên và ấm áp nhất. Chúc ${rec} cùng cả gia đình một mùa Giáng Sinh tràn đầy sức khỏe và năm mới 2027 vạn sự như ý!`,
      badge: '🏠 Mãi Bên Gia Đình Yêu Thương',
    },
    friend: {
      headline: 'Giáng Sinh Rực Rỡ & Tình Bạn Bền Lâu',
      closing: `Cảm ơn ${rec} vì đã đồng hành và mang đến thật nhiều tiếng cười trong suốt năm qua! Chúc ${rec} một mùa Noel thật vui và năm mới 2027 bứt phá mọi ước mơ!`,
      badge: '🤝 Tình Bạn Đẹp Mãi Mãi',
    },
    lover: {
      headline: 'Mùa Đông Ấm Áp Vì Có Nhau ❤️',
      closing: `Cảm ơn ${rec} đã đến và biến những ngày đông trở nên ngọt ngào hơn bao giờ hết. Mong rằng mọi mùa Giáng Sinh sau này, chúng ta vẫn luôn nắm tay nhau thật chặt!`,
      badge: '❤️ Yêu Thương Trọn Vẹn',
    },
  };

  return {
    crest: charScript.crest,
    ...relScript,
    outro: closingByRel[rel] || closingByRel.family,
  };
});

// Dedicated fireworks & shooting stars for Act 5 Grand Finale
const finaleFireworks = [
  { left: '14%', top: '24%', color: '#ff595e', delay: '0s' },
  { left: '84%', top: '20%', color: '#ffca3a', delay: '0.7s' },
  { left: '20%', top: '72%', color: '#4cc9f0', delay: '1.3s' },
  { left: '82%', top: '68%', color: '#f48fb1', delay: '1.9s' },
  { left: '50%', top: '16%', color: '#ffe380', delay: '2.4s' },
  { left: '34%', top: '34%', color: '#8ac926', delay: '0.4s' },
  { left: '68%', top: '32%', color: '#c084fc', delay: '1.5s' },
];

const shootingStars = [
  { top: '12%', left: '18%', delay: '0.2s', dur: '3.2s' },
  { top: '22%', left: '58%', delay: '1.6s', dur: '3.8s' },
  { top: '8%', left: '78%', delay: '2.9s', dur: '3.4s' },
  { top: '35%', left: '12%', delay: '4.1s', dur: '3.6s' },
];

// Evenly distributed continuous ambient particles covering the ENTIRE card stage
const ambientParticles = computed(() => {
  const effect = props.card.effect || 'twinkle';
  const mult = speedMultiplier.value;
  const count = 28;
  const fireworkColors = ['#ff595e', '#ffca3a', '#8ac926', '#4cc9f0', '#f48fb1', '#ffffff'];

  return Array.from({ length: count }, (_, idx) => {
    const left = ((idx * 37 + 11) % 94) + 3;
    const top = ((idx * 29 + 7) % 88) + 5;
    const size = 0.72 + ((idx * 17) % 8) * 0.11;
    const delay = ((idx * 0.31) % 3.6).toFixed(2);
    const dur = ((effect === 'snowfall' ? 4.4 : 2.1) + ((idx * 13) % 5) * 0.45) * mult;
    const drift = ((idx % 2 === 0 ? 1 : -1) * (16 + (idx % 4) * 9));

    return {
      id: idx,
      symbol:
        effect === 'snowfall'
          ? idx % 3 === 0
            ? '❅'
            : '❄️'
          : effect === 'fireworks'
            ? '✦'
            : effect === 'sparkle'
              ? '✨'
              : '★',
      style: {
        left: `${left}%`,
        top: effect === 'snowfall' ? '-8%' : `${top}%`,
        fontSize: `${size}rem`,
        color: effect === 'fireworks' ? fireworkColors[idx % fireworkColors.length] : undefined,
        animationDelay: `${delay}s`,
        animationDuration: `${dur.toFixed(2)}s`,
        '--drift': `${drift}px`,
      },
    };
  });
});

const activePhotos = computed(() => {
  if (Array.isArray(props.card.photos) && props.card.photos.length) {
    return props.card.photos.slice(0, MAX_PHOTOS);
  }
  if (props.card.customImage) {
    return [props.card.customImage];
  }
  return [];
});

// Photos fly in from all directions around the stage onto exact pine branches
const flyOrigins = [
  { x: '-260px', y: '-170px', rot: '-35deg' },
  { x: '270px', y: '-150px', rot: '38deg' },
  { x: '-290px', y: '40px', rot: '-28deg' },
  { x: '290px', y: '60px', rot: '30deg' },
  { x: '-240px', y: '210px', rot: '-40deg' },
  { x: '250px', y: '200px', rot: '34deg' },
  { x: '0px', y: '-240px', rot: '-20deg' },
  { x: '-280px', y: '-70px', rot: '25deg' },
  { x: '280px', y: '-60px', rot: '-25deg' },
  { x: '0px', y: '240px', rot: '22deg' },
];

const treeHangingPhotos = computed(() => {
  const list = activePhotos.value;
  const count = list.length;
  if (!count) return [];

  const layouts = {
    1: [{ left: '50%', top: '56%', size: 70 }],
    2: [
      { left: '37%', top: '55%', size: 60 },
      { left: '63%', top: '55%', size: 60 },
    ],
    3: [
      { left: '50%', top: '37%', size: 56 },
      { left: '35%', top: '65%', size: 58 },
      { left: '65%', top: '65%', size: 58 },
    ],
    4: [
      { left: '50%', top: '36%', size: 54 },
      { left: '37%', top: '55%', size: 54 },
      { left: '63%', top: '55%', size: 54 },
      { left: '50%', top: '74%', size: 56 },
    ],
    5: [
      { left: '50%', top: '35%', size: 50 },
      { left: '36%', top: '53%', size: 52 },
      { left: '64%', top: '53%', size: 52 },
      { left: '34%', top: '74%', size: 54 },
      { left: '66%', top: '74%', size: 54 },
    ],
    6: [
      { left: '50%', top: '34%', size: 48 },
      { left: '36%', top: '52%', size: 50 },
      { left: '64%', top: '52%', size: 50 },
      { left: '28%', top: '73%', size: 50 },
      { left: '50%', top: '71%', size: 50 },
      { left: '72%', top: '73%', size: 50 },
    ],
    7: [
      { left: '50%', top: '33%', size: 46 },
      { left: '33%', top: '52%', size: 46 },
      { left: '50%', top: '50%', size: 46 },
      { left: '67%', top: '52%', size: 46 },
      { left: '28%', top: '73%', size: 46 },
      { left: '50%', top: '72%', size: 46 },
      { left: '72%', top: '73%', size: 46 },
    ],
    8: [
      { left: '50%', top: '33%', size: 44 },
      { left: '33%', top: '51%', size: 44 },
      { left: '50%', top: '49%', size: 44 },
      { left: '67%', top: '51%', size: 44 },
      { left: '24%', top: '74%', size: 44 },
      { left: '41%', top: '71%', size: 44 },
      { left: '59%', top: '71%', size: 44 },
      { left: '76%', top: '74%', size: 44 },
    ],
    9: [
      { left: '42%', top: '35%', size: 42 },
      { left: '58%', top: '35%', size: 42 },
      { left: '32%', top: '53%', size: 42 },
      { left: '50%', top: '52%', size: 42 },
      { left: '68%', top: '53%', size: 42 },
      { left: '23%', top: '74%', size: 42 },
      { left: '41%', top: '72%', size: 42 },
      { left: '59%', top: '72%', size: 42 },
      { left: '77%', top: '74%', size: 42 },
    ],
    10: [
      { left: '50%', top: '28%', size: 40 },
      { left: '40%', top: '41%', size: 40 },
      { left: '60%', top: '41%', size: 40 },
      { left: '31%', top: '56%', size: 40 },
      { left: '50%', top: '55%', size: 40 },
      { left: '69%', top: '56%', size: 40 },
      { left: '22%', top: '74%', size: 40 },
      { left: '41%', top: '73%', size: 40 },
      { left: '59%', top: '73%', size: 40 },
      { left: '78%', top: '74%', size: 40 },
    ],
  };

  const slots = layouts[count] || layouts[10];
  return list.map((src, idx) => {
    const origin = flyOrigins[idx % flyOrigins.length];
    return {
      src,
      ...slots[idx],
      flyDelay: `${(idx * 0.22).toFixed(2)}s`,
      swayDelay: `${((idx * 0.35) % 2).toFixed(2)}s`,
      fromX: origin.x,
      fromY: origin.y,
      fromRot: origin.rot,
    };
  });
});

function formatDob(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// ACT 1: 3D Character flies in -> greeting (waits for user tap to advance to line 2 & fly out)
function startStory() {
  clearAllTimers();
  phase.value = 'intro';
  introStep.value = 'fly-in';
  treeStep.value = 0;
  lightsLit.value = false;
  spotlightIndex.value = -1;

  // Trigger smooth flight from left into center, then show line 1 and wait for tap
  schedule(() => {
    introStep.value = 'arriving';
  }, 60);

  schedule(() => {
    introStep.value = 'line-1';
  }, 950);
}

function enterLetterScene() {
  clearAllTimers();
  phase.value = 'letter';
  letterState.value = 'sealed';
  typedMessage.value = '';
  typingDone.value = false;
}

function startHandwriting() {
  if (typingInterval) clearInterval(typingInterval);
  const fullText = String(props.card.message || '');
  typedMessage.value = '';
  typingDone.value = false;

  if (!fullText) {
    typingDone.value = true;
    return;
  }

  let cursor = 0;
  // Adaptive speed so short letters feel gentle and long letters finish briskly
  const stepMs = fullText.length > 220 ? 18 : fullText.length > 120 ? 26 : 36;
  typingInterval = setInterval(() => {
    cursor += 1;
    typedMessage.value = fullText.slice(0, cursor);
    if (cursor >= fullText.length) {
      clearInterval(typingInterval);
      typingInterval = null;
      typingDone.value = true;
    }
  }, stepMs);
}

function openEnvelope() {
  if (letterState.value !== 'sealed') return;
  letterState.value = 'opening';
  schedule(() => {
    letterState.value = 'paper';
    schedule(() => {
      startHandwriting();
    }, 350);
  }, 1450);
}

function finishTypingImmediately() {
  if (typingInterval) {
    clearInterval(typingInterval);
    typingInterval = null;
  }
  typedMessage.value = String(props.card.message || '');
  typingDone.value = true;
}

// Advance on screen tap/click
function handleStageClick() {
  if (phase.value === 'intro') {
    clearAllTimers();
    if (introStep.value === 'fly-in' || introStep.value === 'arriving') {
      introStep.value = 'line-1';
    } else if (introStep.value === 'line-1') {
      introStep.value = 'line-2';
    } else if (introStep.value === 'line-2') {
      introStep.value = 'fly-out';
      schedule(() => {
        phase.value = 'opening';
      }, 950);
    } else if (introStep.value === 'fly-out') {
      phase.value = 'opening';
    }
    return;
  }

  if (phase.value === 'opening') {
    enterLetterScene();
    return;
  }

  if (phase.value === 'letter') {
    if (letterState.value === 'sealed') {
      openEnvelope();
      return;
    }
    if (letterState.value === 'opening') {
      return;
    }
    if (!typingDone.value) {
      finishTypingImmediately();
      return;
    }
    startTreeFinale();
    return;
  }

  if (phase.value === 'tree' && spotlightIndex.value === -1 && !isTreeDispersed.value) {
    enterOutroScene();
  }
}

function handleTreeBlankClick() {
  if (spotlightIndex.value === -1 && !isTreeDispersed.value) {
    enterOutroScene();
  }
}

function stopHandTracking() {
  if (handController) {
    handController.stop();
    handController = null;
  }
  handModeActive.value = false;
  handLoading.value = false;
  handError.value = '';
  handDetected.value = false;
  handGesture.value = 'none';
  handDisperse.value = false;
  manualDisperse.value = false;
  handPosition.value = { x: 0, y: 0, active: false };
}

async function toggleHandMode() {
  if (handModeActive.value) {
    stopHandTracking();
    return;
  }

  handError.value = '';
  handModeActive.value = true;
  handLoading.value = true;
  await nextTick();

  if (!handVideoRef.value) {
    handLoading.value = false;
    handModeActive.value = false;
    return;
  }

  handController = createHandController({
    videoEl: handVideoRef.value,
    canvasEl: null,
    onUpdate: (state) => {
      handLoading.value = false;
      handDetected.value = state.handDetected;
      handGesture.value = state.gesture;
      handDisperse.value = state.disperse;
      handPosition.value = {
        x: state.x,
        y: state.y,
        active: state.handDetected,
      };
    },
    onError: (msg) => {
      handLoading.value = false;
      handError.value = msg;
      handModeActive.value = false;
      if (handController) {
        handController.stop();
        handController = null;
      }
    },
  });

  await handController.start();
  handLoading.value = false;
}

// ACT 4: Tree appears -> Photos fly from every direction to hang on tree -> Lights illuminate (photos zoom ONLY on click)
function startTreeFinale() {
  clearAllTimers();
  phase.value = 'tree';
  treeStep.value = 0;
  lightsLit.value = false;
  spotlightIndex.value = -1;

  const hasPhotos = activePhotos.value.length > 0;

  // Step 1: Tree smoothly fades & rises into view
  schedule(() => {
    treeStep.value = 1;
  }, 80);

  // Step 2: Photos fly from all directions onto the tree
  schedule(() => {
    treeStep.value = 2;
  }, 1150);

  // Step 3: Tree lights gradually illuminate brightly
  const flyDuration = hasPhotos ? Math.min(2700, 1250 + activePhotos.value.length * 190) : 900;
  schedule(() => {
    treeStep.value = 3;
    lightsLit.value = true;
  }, 1150 + flyDuration);
}

function openPhotoManually(idx) {
  spotlightIndex.value = idx;
}

function closeSpotlight() {
  spotlightIndex.value = -1;
}

function stepSpotlight(delta) {
  const len = activePhotos.value.length;
  if (!len) return;
  spotlightIndex.value = (spotlightIndex.value + delta + len) % len;
}

function enterOutroScene() {
  clearAllTimers();
  spotlightIndex.value = -1;
  phase.value = 'outro';
}

function jumpToPhase(target) {
  if (target === 'intro') {
    startStory();
  } else if (target === 'opening') {
    clearAllTimers();
    phase.value = 'opening';
  } else if (target === 'letter') {
    enterLetterScene();
  } else if (target === 'tree') {
    startTreeFinale();
  } else if (target === 'outro') {
    enterOutroScene();
  }
}

watch(
  () => phase.value,
  (nextPhase) => {
    if (nextPhase !== 'tree' && (handModeActive.value || manualDisperse.value)) {
      stopHandTracking();
    }
  }
);

watch(
  () => [props.animKey, props.card?.id],
  () => {
    stopHandTracking();
    startStory();
  }
);

onMounted(() => {
  startStory();
});

onUnmounted(() => {
  stopHandTracking();
  clearAllTimers();
});
</script>

<template>
  <div
    class="cinema-stage"
    :class="[
      `effect-${card.effect || 'twinkle'}`,
      { clickable: phase !== 'outro' && spotlightIndex === -1, 'is-fullscreen': fullscreen, 'glass-card': !fullscreen },
    ]"
    :style="{ '--anim-speed': speedDuration, background: currentThemeObj.stageBg }"
    @click="handleStageClick"
  >
    <!-- Continuous Realistic Canvas Ambient Effect Across ALL Acts -->
    <div class="ambient-layer" aria-hidden="true">
      <AmbientEffectsCanvas
        :effect="card.effect || 'twinkle'"
        :speed="card.speed || 'normal'"
        :theme="card.theme || 'classic'"
      />
    </div>

    <!-- ==================== ACT 1: 3D CHARACTER GREETING ==================== -->
    <transition name="scene-fade" mode="out-in">
      <div v-if="phase === 'intro'" key="act-intro" class="scene scene-intro">
        <div
          class="flying-character-group"
          :class="{
            'state-fly-in': introStep === 'fly-in',
            'state-center': introStep === 'arriving' || introStep === 'line-1' || introStep === 'line-2',
            'state-fly-out': introStep === 'fly-out',
          }"
        >
          <transition name="bubble-pop" mode="out-in">
            <div v-if="introStep === 'line-1'" key="speech-1" class="speech-bubble">
              <span class="bubble-crest" aria-hidden="true">{{ dialogues.crest }}</span>
              <p class="bubble-text">{{ dialogues.greeting }}</p>
            </div>
            <div v-else-if="introStep === 'line-2'" key="speech-2" class="speech-bubble">
              <span class="bubble-crest" aria-hidden="true">{{ dialogues.crest }}</span>
              <p class="bubble-text">{{ dialogues.transition }}</p>
            </div>
          </transition>

          <div class="char-stage-pedestal">
            <Character3D :key="card.character" :character="card.character" :size="215" />
          </div>
        </div>

        <p class="tap-hint">
          {{
            introStep === 'line-1'
              ? '✨ Nhấn vào màn hình để nghe nhân vật nói câu tiếp theo'
              : introStep === 'line-2'
                ? '✨ Nhấn vào màn hình để khám phá lời mở đầu'
                : '✨ Nhấn vào màn hình để tiếp tục'
          }}
        </p>
      </div>

      <!-- ==================== ACT 2: OPENING LINE ==================== -->
      <div v-else-if="phase === 'opening'" key="act-opening" class="scene scene-opening">
        <div class="recipient-meta">
          <span class="meta-pill">
            {{ card.gender === 'male' ? '👨 Gửi anh / bạn' : '👩 Gửi chị / bạn' }}: <strong>{{ card.recipient }}</strong>
          </span>
          <span class="meta-pill">{{ currentRelationshipObj.emoji }} {{ currentRelationshipObj.shortLabel }}</span>
          <span v-if="card.dob" class="meta-pill">🎂 {{ formatDob(card.dob) }}</span>
        </div>

        <div class="opening-showcase">
          <span class="opening-ornament" aria-hidden="true">✨ 🎄 ✨</span>
          <h2 class="opening-headline">
            {{ card.opening || `Giáng Sinh an lành đến với ${card.recipient}!` }}
          </h2>
          <div class="opening-divider"></div>
        </div>

        <p class="tap-hint pulse-hint">👆 Chạm vào màn hình để mở bức thư</p>
      </div>

      <!-- ==================== ACT 3: SEALED ENVELOPE -> OPEN FLAP -> FLYING PAPER + HANDWRITING ==================== -->
      <div v-else-if="phase === 'letter'" key="act-letter" class="scene scene-letter">
        <!-- Stage 3A & 3B: Sealed Envelope + Flap Opening + Paper Flying Out -->
        <transition name="letter-morph" mode="out-in">
          <div
            v-if="letterState === 'sealed' || letterState === 'opening'"
            key="envelope-view"
            class="envelope-stage"
          >
            <!-- 3D Character hovering at the corner of the envelope -->
            <div class="envelope-corner-char">
              <div class="corner-bubble">
                <span class="corner-crest" aria-hidden="true">{{ dialogues.crest }}</span>
                <p>{{ dialogues.letterPrompt }}</p>
              </div>
              <Character3D :key="`env-${card.character}`" :character="card.character" :size="136" />
            </div>

            <button
              type="button"
              class="envelope-3d"
              :class="{ 'is-opening': letterState === 'opening' }"
              aria-label="Nhấn để mở bức thư Giáng Sinh"
              @click.stop="openEnvelope"
            >
              <!-- Envelope Interior Back -->
              <div class="env-back"></div>

              <!-- Sheet of Paper Rising & Flying Out From Inside -->
              <div class="env-rising-paper" :class="{ fly: letterState === 'opening' }">
                <div class="mini-paper-lines">
                  <span class="mini-paper-title">✨ Thư Giáng Sinh ✨</span>
                  <span class="mini-line"></span>
                  <span class="mini-line short"></span>
                  <span class="mini-line"></span>
                </div>
              </div>

              <!-- Envelope Front Pocket Folds -->
              <div class="env-left-fold"></div>
              <div class="env-right-fold"></div>
              <div class="env-bottom-fold">
                <span class="env-address">
                  Gửi đến: <strong>{{ card.recipient }}</strong>
                </span>
              </div>

              <!-- 3D Top Flap with Wax Seal -->
              <div class="env-top-flap" :class="{ open: letterState === 'opening' }"></div>
              <div class="env-wax-seal" :class="{ broken: letterState === 'opening' }">
                <span>🎄</span>
              </div>
            </button>

            <p class="tap-hint pulse-hint">
              {{ letterState === 'opening' ? '✨ Tờ thư đang bay ra từ trong phong bì...' : '💌 Nhấn vào bức thư để mở ra' }}
            </p>
          </div>

          <!-- Stage 3C: Unfolded Parchment Paper Flying In & Writing Letter Content -->
          <div v-else key="paper-view" class="paper-stage">
            <div class="parchment-paper">
              <!-- 3D Character perched on the top-right corner of the paper -->
              <div class="corner-character">
                <div class="corner-bubble">
                  <span class="corner-crest" aria-hidden="true">✨ Noel 2026 ✨</span>
                  <p>{{ dialogues.letterPrompt }}</p>
                </div>
                <Character3D :key="`paper-${card.character}`" :character="card.character" :size="132" />
              </div>

              <div class="paper-inner-border">
                <div class="paper-header">
                  <span class="paper-seal">💌</span>
                  <div>
                    <small>Thư Giáng Sinh gửi đến</small>
                    <h3>{{ card.recipient }}</h3>
                  </div>
                </div>

                <div class="paper-body">
                  <p class="paper-opening-echo" v-if="card.opening">“{{ card.opening }}”</p>
                  <blockquote class="paper-handwriting">
                    {{ typedMessage }}<span v-if="!typingDone" class="pen-cursor" aria-hidden="true">✍️</span>
                  </blockquote>
                </div>

                <div class="paper-footer" :class="{ visible: typingDone }">
                  <span>{{ currentRelationshipObj.emoji }} {{ currentRelationshipObj.shortLabel }}</span>
                  <p class="paper-sign">— Thương mến, <strong>{{ card.sender }}</strong> ✨</p>
                </div>
              </div>
            </div>

            <p class="tap-hint pulse-hint">
              {{ typingDone ? '🎄 Chạm vào màn hình để ngắm cây thông & ảnh kỷ niệm' : '✍️ Đang viết lời nhắn... (chạm để hiện toàn bộ)' }}
            </p>
          </div>
        </transition>
      </div>

      <!-- ==================== ACT 4: CHRISTMAS TREE + FLYING PHOTOS + LIGHTING UP + HAND MAGIC ==================== -->
      <div v-else-if="phase === 'tree'" key="act-tree" class="scene scene-tree">
        <div class="tree-finale-layout">
          <div
            class="tree-showcase-area"
            :class="{ 'tree-visible': treeStep >= 1, 'tree-lit': lightsLit, 'is-full-viewport': fullscreen }"
          >
            <div
              class="tree-ornament-stage"
              :class="{ 'full-viewport-tree': fullscreen }"
              @click.stop
            >
              <ChristmasTree3D
                :theme="card.theme || 'classic'"
                :lights-lit="lightsLit"
                :speed="card.speed || 'normal'"
                :interactive="true"
                :photos="activePhotos"
                :photos-visible="treeStep >= 2"
                :highlighted-photo-index="spotlightIndex"
                :disperse="isTreeDispersed"
                :hand-pos="handPosition"
                :full-viewport="fullscreen"
                @photo-click="openPhotoManually"
                @tree-click="handleTreeBlankClick"
              />
            </div>

            <!-- 3D Character cheering beside the glowing tree -->
            <div class="tree-side-char" :class="{ lit: lightsLit && !isTreeDispersed, 'viewport-pinned': fullscreen }">
              <Character3D :key="`tree-${card.character}`" :character="card.character" :size="140" />
            </div>
          </div>

          <!-- Status Caption, Hand Magic Controls & Photo Strip -->
          <div class="tree-finale-caption" :class="{ 'viewport-bottom': fullscreen }" @click.stop>
            <p class="finale-status" v-if="isTreeDispersed">
              ✨ Các hạt ánh sáng đang tỏa khắp màn hình — <strong>nắm tay lại</strong> hoặc <strong>bỏ tay ra</strong> để tụ lại thành cây thông 🎄
            </p>
            <p class="finale-status" v-else-if="treeStep === 1">🎄 Cây thông Giáng Sinh đang dần hiện ra...</p>
            <p class="finale-status" v-else-if="treeStep === 2 && activePhotos.length">
              ✨ Những khoảnh khắc kỷ niệm đang bay lên cây thông...
            </p>
            <p class="finale-status" v-else-if="lightsLit">
              🌟 Chúc <strong>{{ card.recipient }}</strong> mùa Giáng Sinh rực rỡ yêu thương! — <em>{{ card.sender }}</em>
            </p>

            <!-- Hand Gesture Magic Controls -->
            <div v-if="lightsLit" class="hand-control-row">
              <button
                type="button"
                class="hand-magic-btn"
                :class="{ active: handModeActive }"
                :disabled="handLoading"
                @click="toggleHandMode"
              >
                {{
                  handLoading
                    ? '⏳ Đang bật camera nhận diện tay...'
                    : handModeActive
                      ? '🖐️ Tắt điều khiển bàn tay'
                      : '✋ Bật hiệu ứng theo bàn tay'
                }}
              </button>

              <button
                type="button"
                class="hand-test-btn"
                :class="{ active: manualDisperse }"
                @pointerdown="manualDisperse = true"
                @pointerup="manualDisperse = false"
                @pointerleave="manualDisperse = false"
                @pointercancel="manualDisperse = false"
              >
                ✨ Giữ để thử tan hạt
              </button>
            </div>

            <p v-if="handError" class="hand-error-msg">{{ handError }}</p>

            <p v-if="lightsLit && !isTreeDispersed" class="hand-guide-line" :class="{ active: handModeActive }">
              {{
                handModeActive
                  ? '🖐️ Đang bật nhận diện tay: Giơ tay xòe ra để cây thông tan thành hạt ánh sáng • Nắm tay hoặc bỏ tay ra để tụ lại thành cây thông'
                  : '🖐️ Hiệu ứng bàn tay: Giơ tay xòe ra trước màn hình để cây thông tan thành hạt sáng • Nắm tay hoặc bỏ tay xuống để tụ lại thành cây thông'
              }}
            </p>

            <small v-if="lightsLit && !handModeActive" class="tree-click-tip">
              {{
                activePhotos.length
                  ? '📸 Nhấn vào ảnh để phóng to • Kéo để xoay cây 360° • Chạm màn hình để xem đoạn kết ✨'
                  : '✨ Kéo để xoay cây 360° • Chạm màn hình để xem đoạn kết ✨'
              }}
            </small>

            <div v-if="activePhotos.length && treeStep >= 2 && !isTreeDispersed" class="finale-photo-bar">
              <button
                v-for="(src, idx) in activePhotos"
                :key="idx"
                type="button"
                class="finale-thumb"
                :class="{ active: spotlightIndex === idx }"
                @click.stop="openPhotoManually(idx)"
              >
                <img :src="src" :alt="`Kỷ niệm ${idx + 1}`" />
              </button>
            </div>
          </div>

          <!-- Hidden video element for background hand tracking (no visible camera preview on screen) -->
          <video
            v-if="handModeActive"
            ref="handVideoRef"
            class="hidden-hand-video"
            playsinline
            muted
            aria-hidden="true"
          ></video>
        </div>

        <!-- Interactive Zoomed Photo Spotlight Overlay -->
        <transition name="spotlight-zoom">
          <div v-if="spotlightIndex >= 0 && activePhotos[spotlightIndex]" class="spotlight-backdrop" @click.stop="closeSpotlight">
            <div class="spotlight-card glass-card" @click.stop>
              <button type="button" class="spotlight-close" @click="closeSpotlight" aria-label="Đóng">✕</button>

              <div class="spotlight-img-wrap">
                <transition name="photo-swap" mode="out-in">
                  <img
                    :key="spotlightIndex"
                    :src="activePhotos[spotlightIndex]"
                    :alt="`Ảnh kỷ niệm ${spotlightIndex + 1}`"
                    class="spotlight-img"
                  />
                </transition>
              </div>

              <div class="spotlight-controls">
                <button
                  v-if="activePhotos.length > 1"
                  type="button"
                  class="spot-btn"
                  @click="stepSpotlight(-1)"
                >
                  ◀ Trước
                </button>
                <span class="spot-counter">
                  📸 Kỷ niệm {{ spotlightIndex + 1 }} / {{ activePhotos.length }}
                </span>
                <button
                  v-if="activePhotos.length > 1"
                  type="button"
                  class="spot-btn"
                  @click="stepSpotlight(1)"
                >
                  Sau ▶
                </button>
              </div>
            </div>
          </div>
        </transition>
      </div>

      <!-- ==================== ACT 5: GRAND FINALE ENDING WITH FIREWORKS & SHOOTING STARS ==================== -->
      <div v-else key="act-outro" class="scene scene-outro" @click.stop>
        <!-- Shooting Stars & Expanding Firework Bursts -->
        <div class="outro-fx-layer" aria-hidden="true">
          <span
            v-for="(s, i) in shootingStars"
            :key="`star-${i}`"
            class="shooting-star"
            :style="{ top: s.top, left: s.left, animationDelay: s.delay, animationDuration: s.dur }"
          ></span>

          <div
            v-for="(fw, i) in finaleFireworks"
            :key="`fw-${i}`"
            class="firework-burst"
            :style="{ left: fw.left, top: fw.top, '--fw-color': fw.color, animationDelay: fw.delay }"
          >
            <span v-for="r in 8" :key="r" class="fw-ray" :style="{ '--r': r }"></span>
          </div>
        </div>

        <div class="outro-content">
          <span class="outro-pill">{{ dialogues.outro.badge }}</span>

          <h2 class="outro-shimmer-title">Merry Christmas &amp; Happy New Year 2027 ✨</h2>
          <h3 class="outro-subheadline">{{ dialogues.outro.headline }}</h3>

          <div class="outro-char-wrap">
            <Character3D :key="`outro-${card.character}`" :character="card.character" :size="168" />
          </div>

          <p class="outro-closing-text">{{ dialogues.outro.closing }}</p>

          <div class="outro-signature">
            <span class="sig-line"></span>
            <p>Gửi trọn yêu thương từ <strong>{{ card.sender }}</strong> 🎄</p>
            <span class="sig-line"></span>
          </div>

          <div class="outro-actions">
            <button type="button" class="outro-btn primary" @click="startStory">
              🔄 Xem lại từ đầu
            </button>
            <button type="button" class="outro-btn secondary" @click="startTreeFinale">
              🎄 Ngắm lại cây thông 3D
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.cinema-stage {
  position: relative;
  overflow: hidden;
  width: 100%;
  min-height: min(78vh, 720px);
  padding: 4.5rem 2.5rem 2.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: background 0.6s ease;
}

.cinema-stage.is-fullscreen {
  width: 100vw;
  height: 100dvh;
  min-height: 100dvh;
  border-radius: 0;
  border: none;
  box-shadow: none;
  padding: 4.1rem 2rem 1.4rem;
}

.cinema-stage.clickable {
  cursor: pointer;
}

@media (max-width: 680px) {
  .cinema-stage,
  .cinema-stage.is-fullscreen {
    padding: 5.5rem 1.15rem 1.75rem;
  }
}

/* ==================== CONTINUOUS AMBIENT EFFECTS ==================== */
.ambient-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
  overflow: hidden;
}

.ambient-particle {
  position: absolute;
  color: var(--gold-light);
  opacity: 0;
  animation: twinkleStar var(--anim-speed) ease-in-out infinite;
}

.effect-snowfall .ambient-particle {
  color: #e0f2fe;
  animation-name: snowfallDrop;
  animation-timing-function: linear;
}

.effect-sparkle .ambient-particle {
  animation-name: sparkleFloat;
}

.effect-fireworks .ambient-particle {
  font-size: 1.35rem;
  animation-name: fireworkBurst;
}

@keyframes snowfallDrop {
  0% {
    opacity: 0;
    transform: translate3d(0, -10px, 0) rotate(0deg);
  }
  12% {
    opacity: 0.92;
  }
  88% {
    opacity: 0.85;
  }
  100% {
    opacity: 0;
    transform: translate3d(var(--drift, 20px), 108vh, 0) rotate(220deg);
  }
}

@keyframes twinkleStar {
  0%, 100% {
    opacity: 0.15;
    transform: scale(0.65);
  }
  50% {
    opacity: 1;
    transform: scale(1.2);
    text-shadow: 0 0 12px currentColor;
  }
}

@keyframes sparkleFloat {
  0%, 100% {
    opacity: 0;
    transform: translateY(10px) scale(0.5);
  }
  50% {
    opacity: 0.95;
    transform: translateY(-14px) scale(1.25);
  }
}

@keyframes fireworkBurst {
  0% {
    opacity: 0;
    transform: scale(0.2);
  }
  35% {
    opacity: 1;
    transform: scale(1.6);
    text-shadow: 0 0 16px currentColor;
  }
  100% {
    opacity: 0;
    transform: scale(2.4);
  }
}

/* ==================== ACT NAVIGATOR ==================== */
.act-nav {
  position: absolute;
  top: 1.15rem;
  left: 1.25rem;
  z-index: 15;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  gap: 0.35rem;
  padding: 0.28rem 0.48rem;
  border-radius: 999px;
  background: rgba(5, 16, 22, 0.68);
  border: 1px solid rgba(246, 196, 83, 0.24);
  backdrop-filter: blur(10px);
}

@media (max-width: 780px) {
  .act-nav {
    left: 50%;
    transform: translateX(-50%);
    top: 3.7rem;
  }
}

.act-dot {
  border: none;
  background: transparent;
  color: var(--muted);
  font-size: 0.74rem;
  font-weight: 600;
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease, color 0.2s ease;
}

.act-dot.active {
  background: rgba(246, 196, 83, 0.24);
  color: var(--gold-light);
}

/* ==================== COMMON SCENE STYLES ==================== */
.scene {
  position: relative;
  z-index: 4;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.tap-hint {
  margin-top: 1.75rem;
  font-size: 0.86rem;
  color: var(--gold-light);
  opacity: 0.88;
}

.pulse-hint {
  padding: 0.45rem 1.15rem;
  border-radius: 999px;
  background: rgba(246, 196, 83, 0.14);
  border: 1px solid rgba(246, 196, 83, 0.35);
  animation: hintPulse 1.9s ease-in-out infinite;
}

@keyframes hintPulse {
  0%, 100% { transform: translateY(0); opacity: 0.78; }
  50% { transform: translateY(-3px); opacity: 1; }
}

/* ==================== ACT 1: INTRO FLYING 3D CHARACTER ==================== */
.flying-character-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  max-width: 560px;
  transition: transform 0.9s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.85s ease;
}

.flying-character-group.state-fly-in {
  transform: translate3d(-120%, -45px, 0) scale(0.65) rotate(-14deg);
  opacity: 0;
}

.flying-character-group.state-center {
  transform: translate3d(0, 0, 0) scale(1) rotate(0deg);
  opacity: 1;
}

.flying-character-group.state-fly-out {
  transform: translate3d(130%, -120px, 0) scale(0.5) rotate(18deg);
  opacity: 0;
}

.speech-bubble {
  position: relative;
  background:
    radial-gradient(circle at 18% 20%, rgba(255, 227, 148, 0.2), transparent 52%),
    radial-gradient(circle at 85% 82%, rgba(246, 196, 83, 0.16), transparent 50%),
    linear-gradient(155deg, rgba(154, 24, 42, 0.94), rgba(88, 13, 27, 0.96));
  color: #fffaf0;
  border: 2px solid #f6c453;
  border-radius: 26px;
  padding: 1.45rem 2rem 1.35rem;
  box-shadow:
    0 18px 42px rgba(0, 0, 0, 0.45),
    0 0 28px rgba(246, 196, 83, 0.28),
    inset 0 0 0 4px rgba(154, 24, 42, 0.85),
    inset 0 0 0 5.5px rgba(255, 227, 148, 0.42);
}

.bubble-crest {
  display: inline-block;
  font-family: 'Dancing Script', var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  color: #ffe380;
  letter-spacing: 0.03em;
  margin-bottom: 0.4rem;
  text-shadow: 0 2px 10px rgba(246, 196, 83, 0.45);
}

.bubble-text {
  font-family: 'Mali', var(--font-sans);
  font-size: clamp(1.08rem, 2.1vw, 1.28rem);
  font-weight: 600;
  line-height: 1.65;
  color: #fffbf2;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.32);
}

.speech-bubble::after {
  content: '';
  position: absolute;
  bottom: -11px;
  left: 50%;
  transform: translateX(-50%) rotate(45deg);
  width: 18px;
  height: 18px;
  background: rgba(96, 15, 30, 0.96);
  border-right: 2px solid #f6c453;
  border-bottom: 2px solid #f6c453;
}

/* ==================== ACT 2: OPENING LINE ==================== */
.recipient-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.55rem;
  margin-bottom: 1.75rem;
  animation: fadeUp 0.7s ease both;
}

.meta-pill {
  font-size: 0.84rem;
  color: var(--gold-light);
  background: rgba(246, 196, 83, 0.14);
  border: 1px solid var(--border-gold);
  padding: 0.35rem 0.95rem;
  border-radius: 999px;
}

.opening-showcase {
  max-width: 860px;
  padding: 2.5rem 2rem;
  animation: openingReveal 0.95s cubic-bezier(0.22, 1, 0.36, 1) both 0.15s;
}

.opening-ornament {
  display: block;
  font-size: 1.65rem;
  letter-spacing: 0.45rem;
  margin-bottom: 1rem;
}

.opening-headline {
  font-family: 'Charm', 'Dancing Script', var(--font-display);
  font-size: clamp(2.1rem, 4.6vw, 3.4rem);
  font-weight: 700;
  line-height: 1.38;
  color: var(--gold-light);
  text-shadow: 0 4px 24px rgba(246, 196, 83, 0.38);
}

.opening-divider {
  width: 120px;
  height: 3px;
  margin: 1.4rem auto 0;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, var(--gold), transparent);
}

/* ==================== ACT 3: 3D ENVELOPE -> FLYING PAPER -> HANDWRITTEN LETTER ==================== */
.envelope-stage,
.paper-stage {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.envelope-corner-char {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  margin-bottom: 1.5rem;
  animation: cornerFlyIn 0.85s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.envelope-3d {
  position: relative;
  width: min(440px, 88vw);
  height: min(285px, 56vw);
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
  perspective: 1100px;
  outline: none;
  filter: drop-shadow(0 28px 46px rgba(0, 0, 0, 0.55));
  animation: envelopeFloat 2.8s ease-in-out infinite;
  transition: transform 0.3s ease;
}

.envelope-3d:hover:not(.is-opening) {
  transform: scale(1.04) translateY(-4px);
}

.envelope-3d.is-opening {
  animation: none;
}

.env-back {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  background: linear-gradient(160deg, #6d1022, #470815);
  border: 2px solid #f6c453;
  z-index: 1;
}

.env-rising-paper {
  position: absolute;
  left: 9%;
  right: 9%;
  bottom: 8%;
  height: 76%;
  border-radius: 10px;
  background: linear-gradient(180deg, #fffdf6, #f7ecd2);
  border: 2px solid #e6be6a;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.28);
  z-index: 2;
  padding: 1rem 1.2rem;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  transform: translateY(0) scale(0.96);
  transition: transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.45s;
}

/* Keep z-index: 2 so the paper slides UP from strictly INSIDE the front pocket folds (z-index 3 & 4) */
.env-rising-paper.fly {
  transform: translateY(-178px) scale(1.04);
  z-index: 2;
}

.mini-paper-lines {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
}

.mini-paper-title {
  font-family: 'Dancing Script', var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  color: #9e1b2e;
}

.mini-line {
  width: 82%;
  height: 6px;
  border-radius: 999px;
  background: rgba(158, 27, 46, 0.16);
}

.mini-line.short {
  width: 58%;
}

.env-left-fold {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  background: linear-gradient(135deg, #b81e34, #8c1326);
  clip-path: polygon(0 0, 52% 52%, 0 100%);
  z-index: 3;
}

.env-right-fold {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  background: linear-gradient(225deg, #b81e34, #8c1326);
  clip-path: polygon(100% 0, 48% 52%, 100% 100%);
  z-index: 3;
}

.env-bottom-fold {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  background: linear-gradient(0deg, #9d162a, #c7243c);
  clip-path: polygon(0 100%, 50% 44%, 100% 100%);
  border-bottom: 2px solid #f6c453;
  z-index: 4;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 1.15rem;
}

.env-address {
  font-family: 'Mali', var(--font-sans);
  font-size: 0.96rem;
  color: #fff6dc;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
}

.env-address strong {
  color: #ffe380;
}

.env-top-flap {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 58%;
  background: linear-gradient(180deg, #d62839, #a5182b);
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  transform-origin: top center;
  transform: rotateX(0deg);
  transition: transform 0.55s cubic-bezier(0.35, 0, 0.25, 1), z-index 0s linear 0.28s;
  z-index: 5;
  border-top: 2px solid #f6c453;
}

.env-top-flap.open {
  transform: rotateX(-180deg);
  z-index: 1;
}

.env-wax-seal {
  position: absolute;
  top: 52%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: radial-gradient(circle at 32% 30%, #fff4b8, #f6c453 55%, #b57b14 100%);
  border: 3px solid #fff5c8;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45), 0 0 22px rgba(246, 196, 83, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.7rem;
  z-index: 6;
  transition: transform 0.35s ease, opacity 0.35s ease;
}

.env-wax-seal.broken {
  transform: translate(-50%, -50%) scale(1.45);
  opacity: 0;
}

/* Unfolded Flying Parchment Letter Paper */
.parchment-paper {
  position: relative;
  width: 100%;
  max-width: 940px;
  min-height: min(60vh, 520px);
  padding: 1rem;
  border-radius: 26px;
  background:
    radial-gradient(circle at 12% 12%, rgba(246, 196, 83, 0.2), transparent 40%),
    radial-gradient(circle at 88% 88%, rgba(214, 40, 57, 0.12), transparent 42%),
    linear-gradient(170deg, #fffdf7 0%, #fdf4e0 55%, #f8e8c8 100%);
  border: 3px solid #e6b952;
  box-shadow:
    0 30px 75px rgba(0, 0, 0, 0.55),
    0 0 36px rgba(246, 196, 83, 0.25);
  animation: paperFlyLand 0.85s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.paper-inner-border {
  width: 100%;
  min-height: calc(min(60vh, 520px) - 2rem);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  text-align: left;
  padding: 2.3rem 2.8rem 2rem;
  border-radius: 18px;
  border: 1.5px dashed rgba(180, 120, 28, 0.45);
  background-image: repeating-linear-gradient(
    to bottom,
    transparent 0px,
    transparent 38px,
    rgba(180, 130, 50, 0.1) 39px
  );
}

@media (max-width: 640px) {
  .parchment-paper {
    margin-top: 3.4rem;
    padding: 0.65rem;
  }

  .paper-inner-border {
    padding: 1.6rem 1.25rem 1.4rem;
  }
}

.corner-character {
  position: absolute;
  top: -54px;
  right: -12px;
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  z-index: 6;
  animation: cornerFlyIn 0.85s cubic-bezier(0.22, 1, 0.36, 1) both 0.2s;
}

@media (max-width: 640px) {
  .corner-character {
    top: -72px;
    right: 6px;
  }
}

.corner-bubble {
  max-width: 295px;
  margin-top: 6px;
  background:
    radial-gradient(circle at 20% 20%, rgba(255, 227, 148, 0.2), transparent 55%),
    linear-gradient(155deg, rgba(154, 24, 42, 0.95), rgba(88, 13, 27, 0.97));
  color: #fffbf2;
  border: 2px solid #f6c453;
  border-radius: 20px 20px 4px 20px;
  padding: 0.72rem 1rem 0.8rem;
  font-family: 'Mali', var(--font-sans);
  font-size: 0.92rem;
  font-weight: 600;
  line-height: 1.5;
  box-shadow:
    0 12px 28px rgba(0, 0, 0, 0.42),
    0 0 18px rgba(246, 196, 83, 0.24),
    inset 0 0 0 3px rgba(154, 24, 42, 0.85),
    inset 0 0 0 4px rgba(255, 227, 148, 0.38);
}

.corner-crest {
  display: block;
  font-family: 'Dancing Script', var(--font-display);
  font-size: 1.05rem;
  font-weight: 700;
  color: #ffe380;
  margin-bottom: 0.15rem;
}

.paper-header {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  margin-bottom: 1.45rem;
  padding-bottom: 1rem;
  border-bottom: 1.5px solid rgba(180, 120, 28, 0.24);
}

.paper-seal {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.55rem;
  background: linear-gradient(135deg, #d62839, #9b1625);
  border: 2px solid #f6c453;
  box-shadow: 0 6px 14px rgba(155, 22, 37, 0.35);
}

.paper-header small {
  display: block;
  font-family: 'Playfair Display', serif;
  font-style: italic;
  font-size: 0.92rem;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: #8c4a1d;
}

.paper-header h3 {
  font-family: 'Dancing Script', 'Charm', cursive;
  font-size: clamp(2rem, 3.6vw, 2.7rem);
  font-weight: 700;
  color: #9e1b2e;
  line-height: 1.15;
  text-shadow: 0 2px 10px rgba(214, 158, 46, 0.2);
}

.paper-body {
  flex: 1;
}

.paper-opening-echo {
  font-family: 'Charm', 'Dancing Script', cursive;
  font-weight: 700;
  color: #a1560b;
  font-size: clamp(1.26rem, 2.35vw, 1.58rem);
  line-height: 1.55;
  margin-bottom: 1.1rem;
}

.paper-handwriting {
  font-family: 'Charm', 'Dancing Script', cursive;
  font-size: clamp(1.38rem, 2.6vw, 1.82rem);
  font-weight: 400;
  line-height: 1.92;
  letter-spacing: 0.015em;
  color: #4b1818;
  white-space: pre-line;
  overflow-wrap: anywhere;
  min-height: 120px;
  margin-bottom: 1.65rem;
}

.pen-cursor {
  display: inline-block;
  margin-left: 4px;
  animation: penWiggle 0.55s ease-in-out infinite;
}

.paper-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.85rem;
  padding-top: 1rem;
  border-top: 1.5px solid rgba(180, 120, 28, 0.24);
  font-family: 'Charm', 'Playfair Display', serif;
  font-size: 1.14rem;
  font-weight: 700;
  color: #7c3f1c;
  opacity: 0;
  transform: translateY(8px);
  transition: opacity 0.6s ease, transform 0.6s ease;
}

.paper-footer.visible {
  opacity: 1;
  transform: translateY(0);
}

.paper-sign strong {
  color: #9e1b2e;
  font-family: 'Dancing Script', 'Charm', cursive;
  font-size: 1.9rem;
}

.letter-morph-enter-active,
.letter-morph-leave-active {
  transition: opacity 0.35s ease, transform 0.35s ease;
}

.letter-morph-enter-from,
.letter-morph-leave-to {
  opacity: 0;
  transform: scale(0.92);
}

@keyframes envelopeFloat {
  0%, 100% { transform: translateY(0) rotate(-1deg); }
  50% { transform: translateY(-9px) rotate(1deg); }
}

@keyframes paperFlyLand {
  0% {
    opacity: 0;
    transform: translateY(-45px) scale(0.62) rotate(-2deg);
  }
  70% {
    opacity: 1;
    transform: translateY(6px) scale(1.015) rotate(0.4deg);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1) rotate(0deg);
  }
}

@keyframes penWiggle {
  0%, 100% { transform: rotate(-10deg) translateY(0); }
  50% { transform: rotate(12deg) translateY(-3px); }
}

/* ==================== ACT 4: TREE + FLYING PHOTOS + LIGHTS + SPOTLIGHT ==================== */
.tree-finale-layout {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.tree-showcase-area {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  opacity: 0;
  transform: scale(0.76) translateY(28px);
  transition: opacity 1s ease, transform 1s cubic-bezier(0.22, 1, 0.36, 1);
}

.tree-showcase-area.tree-visible {
  opacity: 1;
  transform: scale(1) translateY(0);
}

.tree-showcase-area.is-full-viewport {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  z-index: 2;
}

.tree-showcase-area.is-full-viewport.tree-visible {
  transform: none;
}

.tree-ornament-stage {
  position: relative;
  width: min(860px, 96vw);
  height: min(73vh, 690px);
  z-index: 2;
}

.tree-ornament-stage.full-viewport-tree {
  position: relative;
  width: 100%;
  height: 100%;
  z-index: 2;
}

.animated-tree-svg {
  width: 100%;
  display: block;
  height: auto;
  filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.45));
  transition: filter 1.2s ease;
}

.tree-showcase-area.tree-lit .animated-tree-svg {
  filter: drop-shadow(0 0 26px rgba(246, 196, 83, 0.34)) drop-shadow(0 18px 28px rgba(0, 0, 0, 0.5));
}

/* Tree Lights Gradually Turning On */
.star-halo {
  opacity: 0.15;
  transition: opacity 1.3s ease;
}

.star-halo.lit {
  opacity: 1;
  animation: pulseHalo var(--anim-speed) ease-in-out infinite;
}

.star-shape {
  transform-origin: 130px 35px;
  opacity: 0.65;
  transition: opacity 1.2s ease, filter 1.2s ease;
}

.star-shape.lit {
  opacity: 1;
  filter: drop-shadow(0 0 12px #ffe380);
  animation: gentleTilt var(--anim-speed) ease-in-out infinite;
}

.garland-group {
  opacity: 0.32;
  transition: opacity 1.3s ease;
}

.garland-group.lit {
  opacity: 1;
}

.garland-group.lit .garland {
  animation: dashFlow calc(var(--anim-speed) * 1.3) linear infinite;
}

.bulbs-group .orn {
  opacity: 0.35;
  transition: opacity 1.2s ease;
}

.bulbs-group.lit .orn {
  opacity: 1;
  animation: ornamentGlow var(--anim-speed) ease-in-out infinite;
}

.bulbs-group.lit .o2 { animation-delay: 0.45s; }
.bulbs-group.lit .o3 { animation-delay: 0.9s; }

/* Flying Photos That Land & Hang on the Tree */
.tree-photo-ornament {
  position: absolute;
  border-radius: 50%;
  padding: 2.5px;
  background: linear-gradient(135deg, #fff5c0, #f6c453, #d69d2c);
  border: none;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.55);
  cursor: pointer;
  z-index: 4;
  opacity: 0;
  transform: translate(calc(-50% + var(--from-x)), calc(-50% + var(--from-y))) scale(0.45) rotate(var(--from-rot));
  transition:
    transform 1.15s cubic-bezier(0.22, 1, 0.36, 1) var(--fly-delay),
    opacity 0.65s ease var(--fly-delay),
    box-shadow 1.2s ease;
}

.tree-photo-ornament.has-landed {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1) rotate(0deg);
}

.tree-photo-ornament.is-lit {
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55), 0 0 18px rgba(255, 227, 148, 0.8);
  animation: ornamentSway 3.4s ease-in-out infinite;
  animation-delay: var(--sway-delay);
}

.tree-photo-ornament.is-active-spotlight {
  box-shadow: 0 0 0 3px #fff, 0 0 26px #ffe380;
  z-index: 7;
}

.tree-photo-ornament:hover {
  transform: translate(-50%, -50%) scale(1.24) !important;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.65), 0 0 24px rgba(255, 227, 148, 0.95);
  z-index: 8;
}

.tree-photo-ornament img {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.ornament-hook {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 2px;
  height: 9px;
  background: #ffe394;
  border-radius: 2px;
}

.tree-side-char {
  position: absolute;
  right: max(1rem, 4vw);
  bottom: 1.5rem;
  z-index: 3;
  opacity: 0;
  transform: translateX(30px) scale(0.8);
  transition: opacity 0.9s ease 0.6s, transform 0.9s ease 0.6s;
}

.tree-side-char.lit {
  opacity: 1;
  transform: translateX(0) scale(1);
}

.tree-side-char.viewport-pinned {
  position: fixed;
  right: clamp(1rem, 8vw, 8.5rem);
  bottom: clamp(7rem, 16vh, 10.5rem);
  z-index: 5;
  pointer-events: none;
}

@media (max-width: 560px) {
  .tree-side-char {
    display: none;
  }
}

.tree-finale-caption {
  margin-top: 0.15rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  position: relative;
  z-index: 8;
}

.tree-finale-caption.viewport-bottom {
  position: fixed;
  left: 50%;
  bottom: 1.15rem;
  transform: translateX(-50%);
  width: min(92vw, 760px);
  z-index: 8;
  margin-top: 0;
}

.hand-control-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-top: 0.1rem;
}

.hand-magic-btn,
.hand-test-btn {
  border-radius: 999px;
  padding: 0.44rem 1.05rem;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.15s ease, background 0.2s ease, box-shadow 0.2s ease;
  user-select: none;
  -webkit-user-select: none;
}

.hand-magic-btn {
  background: linear-gradient(135deg, rgba(246, 196, 83, 0.22), rgba(214, 40, 57, 0.28));
  border: 1.5px solid rgba(246, 196, 83, 0.65);
  color: #fff3c4;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
}

.hand-magic-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 8px 22px rgba(246, 196, 83, 0.34);
}

.hand-magic-btn.active {
  background: linear-gradient(135deg, #f6c453, #d97706);
  color: #1c1005;
  border-color: #fff3c4;
  box-shadow: 0 0 22px rgba(246, 196, 83, 0.55);
}

.hand-test-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: var(--snow);
}

.hand-test-btn:hover,
.hand-test-btn.active {
  background: rgba(246, 196, 83, 0.22);
  border-color: var(--gold);
  color: var(--gold-light);
}

.hand-error-msg {
  color: #ff99a4;
  font-size: 0.8rem;
  background: rgba(154, 24, 42, 0.45);
  border: 1px solid rgba(255, 138, 149, 0.4);
  border-radius: 10px;
  padding: 0.35rem 0.8rem;
}

.hand-guide-line {
  font-size: 0.78rem;
  line-height: 1.45;
  color: #fde68a;
  background: rgba(6, 20, 28, 0.62);
  border: 1px solid rgba(246, 196, 83, 0.28);
  border-radius: 999px;
  padding: 0.28rem 0.9rem;
  max-width: min(92vw, 760px);
  backdrop-filter: blur(6px);
}

.hand-guide-line.active {
  color: #fff3c4;
  border-color: rgba(246, 196, 83, 0.72);
  background: rgba(180, 118, 12, 0.28);
  box-shadow: 0 0 16px rgba(246, 196, 83, 0.22);
}

.hidden-hand-video {
  position: fixed;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
  left: -9999px;
  top: -9999px;
}

.finale-bottom-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.85rem;
}

.finale-status {
  color: var(--gold-light);
  font-size: 0.98rem;
}

.tree-click-tip {
  color: var(--muted);
  font-size: 0.8rem;
}

.finale-photo-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
}

.finale-thumb {
  width: 52px;
  height: 52px;
  padding: 2px;
  border-radius: 12px;
  border: 2px solid rgba(246, 196, 83, 0.35);
  background: rgba(246, 196, 83, 0.14);
  cursor: pointer;
  overflow: hidden;
  transition: transform 0.18s ease, border-color 0.18s ease;
}

.finale-thumb.active,
.finale-thumb:hover {
  transform: translateY(-2px) scale(1.08);
  border-color: var(--gold-light);
}

.finale-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 8px;
  display: block;
}

.next-outro-btn {
  margin-top: 0.25rem;
  background: linear-gradient(135deg, #d62839, #a6192e);
  color: #fffaf0;
  border: 1.5px solid #f6c453;
  border-radius: 999px;
  padding: 0.6rem 1.45rem;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 10px 26px rgba(214, 40, 57, 0.4), 0 0 18px rgba(246, 196, 83, 0.3);
  animation: fadeUp 0.7s ease both, hintPulse 2.2s ease-in-out infinite 0.8s;
  transition: transform 0.18s ease, filter 0.18s ease;
}

.next-outro-btn:hover {
  transform: translateY(-2px) scale(1.04);
  filter: brightness(1.1);
}

/* ==================== ACT 5: GRAND FINALE ENDING ==================== */
.scene-outro {
  position: relative;
  min-height: 76vh;
  justify-content: center;
}

.outro-fx-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 2;
}

.shooting-star {
  position: absolute;
  width: 130px;
  height: 2.5px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(255, 245, 196, 0), #ffe380 75%, #ffffff 100%);
  box-shadow: 0 0 12px #ffe380;
  opacity: 0;
  transform: rotate(28deg) translateX(-180px);
  animation: shootStar 3.4s ease-in infinite;
}

.firework-burst {
  position: absolute;
  width: 8px;
  height: 8px;
  animation: fwCycle 2.9s ease-out infinite;
  opacity: 0;
}

.fw-ray {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 4px;
  height: 26px;
  border-radius: 999px;
  background: linear-gradient(180deg, var(--fw-color), transparent);
  box-shadow: 0 0 12px var(--fw-color);
  transform-origin: center -14px;
  transform: translate(-50%, -50%) rotate(calc(var(--r) * 45deg));
}

.outro-content {
  position: relative;
  z-index: 5;
  max-width: 780px;
  padding: 2.2rem 2rem;
  border-radius: 28px;
  background:
    radial-gradient(circle at 50% 0%, rgba(246, 196, 83, 0.2), transparent 55%),
    rgba(9, 25, 33, 0.72);
  border: 1.5px solid rgba(246, 196, 83, 0.42);
  backdrop-filter: blur(12px);
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.48), 0 0 42px rgba(246, 196, 83, 0.16);
  animation: outroEntrance 0.95s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.outro-pill {
  display: inline-block;
  font-size: 0.85rem;
  font-weight: 700;
  color: #ffe380;
  background: rgba(214, 40, 57, 0.32);
  border: 1px solid rgba(246, 196, 83, 0.55);
  padding: 0.35rem 1.05rem;
  border-radius: 999px;
  margin-bottom: 0.9rem;
}

.outro-shimmer-title {
  font-family: 'Dancing Script', var(--font-display);
  font-size: clamp(2.1rem, 4.8vw, 3.6rem);
  font-weight: 700;
  line-height: 1.18;
  background: linear-gradient(90deg, #ffe380 0%, #fff8dc 32%, #f6c453 55%, #fff8dc 78%, #ffe380 100%);
  background-size: 220% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: goldShimmer 3.8s linear infinite;
  margin-bottom: 0.4rem;
}

.outro-subheadline {
  font-family: var(--font-display);
  font-size: clamp(1.1rem, 2.2vw, 1.45rem);
  color: #fff6dc;
  opacity: 0.94;
  margin-bottom: 0.75rem;
}

.outro-char-wrap {
  display: flex;
  justify-content: center;
  margin: 0.35rem 0;
  animation: fadeUp 0.9s ease both 0.25s;
}

.outro-closing-text {
  font-family: 'Mali', var(--font-sans);
  font-size: clamp(1.02rem, 1.9vw, 1.24rem);
  font-weight: 600;
  line-height: 1.75;
  color: #fffaf0;
  max-width: 650px;
  margin: 0.5rem auto 1.35rem;
  animation: fadeUp 0.9s ease both 0.45s;
}

.outro-signature {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.9rem;
  margin-bottom: 1.5rem;
  color: var(--muted);
  font-size: 0.98rem;
  animation: fadeUp 0.9s ease both 0.65s;
}

.outro-signature strong {
  font-family: 'Dancing Script', var(--font-display);
  font-size: 1.7rem;
  color: #ffe380;
}

.sig-line {
  width: 52px;
  height: 1.5px;
  background: linear-gradient(90deg, transparent, #f6c453, transparent);
}

.outro-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 0.75rem;
  animation: fadeUp 0.9s ease both 0.85s;
}

.outro-btn {
  border-radius: 999px;
  padding: 0.68rem 1.4rem;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.18s ease, filter 0.18s ease;
}

.outro-btn:hover {
  transform: translateY(-2px);
  filter: brightness(1.08);
}

.outro-btn.primary {
  background: linear-gradient(135deg, #d62839, #a6192e);
  color: #fff;
  border: 1.5px solid rgba(255, 227, 148, 0.55);
  box-shadow: 0 10px 24px rgba(214, 40, 57, 0.38);
}

.outro-btn.secondary {
  background: rgba(246, 196, 83, 0.18);
  color: #ffe380;
  border: 1.5px solid rgba(246, 196, 83, 0.48);
}

@keyframes shootStar {
  0% {
    opacity: 0;
    transform: rotate(28deg) translateX(-120px) scaleX(0.4);
  }
  12% {
    opacity: 1;
  }
  42% {
    opacity: 0;
    transform: rotate(28deg) translateX(460px) scaleX(1.1);
  }
  100% {
    opacity: 0;
    transform: rotate(28deg) translateX(460px);
  }
}

@keyframes fwCycle {
  0% {
    opacity: 0;
    transform: scale(0.15);
  }
  20% {
    opacity: 1;
  }
  65% {
    opacity: 0.85;
    transform: scale(2.15);
  }
  100% {
    opacity: 0;
    transform: scale(2.65);
  }
}

@keyframes goldShimmer {
  to {
    background-position: 220% center;
  }
}

@keyframes outroEntrance {
  from {
    opacity: 0;
    transform: scale(0.9) translateY(22px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

/* ==================== SPOTLIGHT PHOTO ZOOM OVERLAY ==================== */
.spotlight-backdrop {
  position: absolute;
  inset: 0;
  z-index: 25;
  background: rgba(4, 13, 18, 0.78);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
}

.spotlight-card {
  position: relative;
  width: 100%;
  max-width: 620px;
  padding: 1.15rem;
  background: rgba(11, 31, 38, 0.96);
  border: 2px solid var(--gold);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65), 0 0 36px rgba(246, 196, 83, 0.25);
}

.spotlight-close {
  position: absolute;
  top: -13px;
  right: -13px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 2px solid var(--gold-light);
  background: var(--crimson);
  color: #fff;
  font-weight: 700;
  cursor: pointer;
  z-index: 3;
}

.spotlight-img-wrap {
  width: 100%;
  height: min(440px, 60vh);
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  overflow: hidden;
  background: rgba(5, 16, 22, 0.65);
}

.spotlight-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 12px;
  display: block;
}

.spotlight-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.85rem;
  margin-top: 0.85rem;
}

.spot-btn {
  background: rgba(246, 196, 83, 0.18);
  border: 1px solid var(--border-gold);
  color: var(--gold-light);
  border-radius: 999px;
  padding: 0.35rem 0.9rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.spot-counter {
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--snow);
}

/* ==================== TRANSITIONS & KEYFRAMES ==================== */
.scene-fade-enter-active,
.scene-fade-leave-active {
  transition: opacity 0.45s ease, transform 0.45s ease;
}

.scene-fade-enter-from {
  opacity: 0;
  transform: translateY(12px) scale(0.98);
}

.scene-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.98);
}

.bubble-pop-enter-active,
.bubble-pop-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.bubble-pop-enter-from,
.bubble-pop-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.94);
}

.spotlight-zoom-enter-active,
.spotlight-zoom-leave-active {
  transition: opacity 0.35s ease, transform 0.35s ease;
}

.spotlight-zoom-enter-from,
.spotlight-zoom-leave-to {
  opacity: 0;
  transform: scale(0.82);
}

.photo-swap-enter-active,
.photo-swap-leave-active {
  transition: opacity 0.28s ease, transform 0.28s ease;
}

.photo-swap-enter-from {
  opacity: 0;
  transform: scale(0.88);
}

.photo-swap-leave-to {
  opacity: 0;
  transform: scale(1.06);
}

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes openingReveal {
  from { opacity: 0; transform: scale(0.9) translateY(18px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

@keyframes letterUnfold {
  from { opacity: 0; transform: perspective(900px) rotateX(-16deg) translateY(24px) scale(0.94); }
  to { opacity: 1; transform: perspective(900px) rotateX(0deg) translateY(0) scale(1); }
}

@keyframes cornerFlyIn {
  from { opacity: 0; transform: translate3d(120px, -90px, 0) scale(0.55) rotate(18deg); }
  to { opacity: 1; transform: translate3d(0, 0, 0) scale(1) rotate(0deg); }
}

@keyframes ornamentSway {
  0%, 100% { transform: translate(-50%, -50%) rotate(-4deg); }
  50% { transform: translate(-50%, -50%) rotate(4deg); }
}

@keyframes pulseHalo {
  0%, 100% { opacity: 0.65; }
  50% { opacity: 1; }
}

@keyframes gentleTilt {
  0%, 100% { transform: rotate(-5deg) scale(0.98); }
  50% { transform: rotate(5deg) scale(1.08); }
}

@keyframes ornamentGlow {
  0%, 100% { opacity: 0.65; filter: brightness(1); }
  50% { opacity: 1; filter: brightness(1.6) drop-shadow(0 0 8px currentColor); }
}

@keyframes dashFlow {
  to { stroke-dashoffset: -22; }
}

/* ==================== MOBILE RESPONSIVE OPTIMIZATION ==================== */
@media (max-width: 640px) {
  .cinema-stage.is-fullscreen {
    padding: max(3.6rem, env(safe-area-inset-top)) 0.75rem max(1rem, env(safe-area-inset-bottom));
  }

  .flying-character-group {
    max-width: 94vw;
    gap: 0.65rem;
  }

  .speech-bubble {
    padding: 1.05rem 1.2rem 1rem;
    border-radius: 20px;
  }

  .bubble-crest {
    font-size: 1.12rem;
    margin-bottom: 0.25rem;
  }

  .bubble-text {
    font-size: 0.98rem;
    line-height: 1.55;
  }

  .tap-hint {
    margin-top: 1.1rem;
    font-size: 0.78rem;
    max-width: 90vw;
  }

  .opening-showcase {
    padding: 1.35rem 0.85rem;
  }

  .opening-ornament {
    font-size: 1.25rem;
    letter-spacing: 0.3rem;
    margin-bottom: 0.65rem;
  }

  .opening-headline {
    font-size: clamp(1.55rem, 6.8vw, 2.3rem);
    line-height: 1.35;
  }

  .recipient-meta {
    margin-bottom: 1rem;
    gap: 0.4rem;
  }

  .meta-pill {
    font-size: 0.75rem;
    padding: 0.26rem 0.7rem;
  }

  .envelope-corner-char {
    margin-bottom: 1rem;
    flex-direction: column-reverse;
    gap: 0.35rem;
  }

  .envelope-3d {
    width: min(320px, 86vw);
    height: min(210px, 56vw);
  }

  .parchment-paper {
    width: 94vw;
    padding: 0.65rem;
    margin-top: 1.4rem;
  }

  .paper-inner-border {
    padding: 1.35rem 1rem 1.15rem;
    max-height: 68dvh;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }

  .corner-character {
    top: -64px;
    right: 4px;
    gap: 0.2rem;
  }

  .corner-bubble {
    max-width: 210px;
    padding: 0.5rem 0.75rem;
    font-size: 0.78rem;
    line-height: 1.4;
  }

  .corner-crest {
    font-size: 0.9rem;
  }

  .paper-seal {
    width: 40px;
    height: 40px;
    font-size: 1.2rem;
    flex-shrink: 0;
  }

  .paper-header {
    gap: 0.65rem;
    margin-bottom: 0.95rem;
    padding-bottom: 0.75rem;
  }

  .paper-header h3 {
    font-size: clamp(1.55rem, 6.5vw, 2.05rem);
  }

  .paper-opening-echo {
    font-size: 1.12rem;
    margin-bottom: 0.75rem;
  }

  .paper-handwriting {
    font-size: 1.22rem;
    line-height: 1.78;
    min-height: 85px;
    margin-bottom: 1.1rem;
  }

  .paper-footer {
    font-size: 0.96rem;
    padding-top: 0.75rem;
  }

  .paper-sign strong {
    font-size: 1.48rem;
  }

  .tree-finale-caption.viewport-bottom {
    bottom: max(0.65rem, env(safe-area-inset-bottom));
    width: 95vw;
    gap: 0.35rem;
  }

  .finale-status {
    font-size: 0.84rem;
    line-height: 1.35;
  }

  .tree-click-tip {
    font-size: 0.72rem;
    line-height: 1.35;
  }

  .hand-control-row {
    gap: 0.4rem;
  }

  .hand-magic-btn,
  .hand-test-btn {
    padding: 0.38rem 0.82rem;
    font-size: 0.74rem;
  }

  .hand-guide-line {
    font-size: 0.71rem;
    border-radius: 12px;
    padding: 0.32rem 0.65rem;
  }

  .finale-thumb {
    width: 42px;
    height: 42px;
    border-radius: 10px;
  }

  .spotlight-card {
    width: 94vw;
    padding: 0.9rem;
  }

  .outro-card {
    width: 93vw;
    padding: 1.45rem 1.1rem;
  }

  .outro-title {
    font-size: clamp(1.5rem, 6.5vw, 2.2rem);
  }

  .outro-message {
    font-size: 0.9rem;
    line-height: 1.6;
  }
}
</style>
