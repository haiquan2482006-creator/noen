import express from 'express';
import cors from 'cors';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import { connectDatabase } from './db.js';
import { User } from './models/User.js';
import { Session } from './models/Session.js';
import { Card } from './models/Card.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const LEGACY_USERS_FILE = path.join(DATA_DIR, 'users.json');
const LEGACY_CARDS_FILE = path.join(DATA_DIR, 'cards.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use(cors({ origin: true }));
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

const CHRISTMAS_GIFTS = [
  {
    title: 'Ngôi Sao May Mắn',
    emoji: '🌟',
    description: 'Bạn nhận được ánh sáng dẫn lối cho năm mới — mọi dự án và ước mơ trong năm 2027 sẽ tỏa sáng rực rỡ!',
  },
  {
    title: 'Ly Ca Cao Nóng Ấm',
    emoji: '☕',
    description: 'Một cái ôm thật ấm cho những ngày đông se lạnh. Hãy dành tối nay thư giãn và tận hưởng khoảnh khắc bình yên nhé!',
  },
  {
    title: 'Chiếc Tất Đầy Ắp Niềm Vui',
    emoji: '🧦',
    description: 'Bất ngờ nho nhỏ đang trên đường tìm đến bạn trong tuần lễ Giáng Sinh này. Hãy mỉm cười thật tươi!',
  },
  {
    title: 'Bản Nhạc An Lành',
    emoji: '🔔',
    description: 'Tiếng chuông Giáng Sinh vang lên mang theo bình an, sức khỏe và thật nhiều niềm vui cho bạn cùng gia đình.',
  },
  {
    title: 'Cây Thông Hạnh Phúc',
    emoji: '🎄',
    description: 'Chúc bạn luôn vững vàng, xanh tươi năng lượng tích cực và gặt hái thật nhiều thành công trong năm mới!',
  },
  {
    title: 'Chiếc Bánh Quy Gừng Ngọt Ngào',
    emoji: '🍪',
    description: 'Thêm một chút ngọt ngào cho mùa lễ hội! Đừng quên gửi một lời chúc yêu thương tới người bạn quý mến hôm nay.',
  },
];

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(hash, 'hex'));
}

async function getAuthenticatedUser(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;

  const session = await Session.findOne({ token }).lean();
  if (!session) return null;

  const user = await User.findOne({ id: session.userId }).lean();
  if (!user) return null;

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatar: user.avatar || '',
  };
}

function persistPhotosToUploads(rawPhotos, cardId) {
  if (!Array.isArray(rawPhotos)) return [];
  const savedUrls = [];

  for (let i = 0; i < Math.min(rawPhotos.length, 10); i += 1) {
    const raw = typeof rawPhotos[i] === 'string' ? rawPhotos[i].trim() : '';
    if (!raw) continue;

    // Keep existing relative /uploads/... or public HTTPS URLs (e.g. Cloudinary)
    if (raw.startsWith('/uploads/') || raw.startsWith('https://')) {
      savedUrls.push(raw);
      continue;
    }

    // Convert base64 data URI into a static file served at /uploads/<filename>
    const match = raw.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
    if (match) {
      const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
      const buffer = Buffer.from(match[2], 'base64');
      const fileName = `${cardId}-${i + 1}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buffer);
      savedUrls.push(`/uploads/${fileName}`);
    }
  }

  return savedUrls;
}

function serializeCard(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: obj.id,
    userId: obj.userId || null,
    recipient: obj.recipient || '',
    sender: obj.sender || '',
    gender: obj.gender || 'female',
    relationship: obj.relationship || 'family',
    dob: obj.dob || '',
    opening: obj.opening || '',
    message: obj.message || '',
    photos: Array.isArray(obj.photos) ? obj.photos : [],
    character: obj.character || 'santa',
    theme: obj.theme || 'classic',
    effect: obj.effect || 'twinkle',
    speed: obj.speed || 'normal',
    music: obj.music || 'jingle-bells',
    createdAt: obj.createdAt,
  };
}

function buildCardPayload(body, user) {
  const recipient = String(body?.recipient || '').trim().slice(0, 60);
  const sender = String(body?.sender || user?.displayName || '').trim().slice(0, 60);
  const gender = ['male', 'female'].includes(body?.gender) ? body.gender : 'female';
  const relationship = ['family', 'friend', 'friends', 'lover'].includes(body?.relationship)
    ? body.relationship
    : 'family';
  const dob = String(body?.dob || '').trim().slice(0, 20);
  const opening = String(body?.opening || '').trim().slice(0, 180);
  const message = String(body?.message || '').trim().slice(0, 500);
  const character = ['santa', 'reindeer', 'snowman', 'elf', 'angel', 'bear'].includes(body?.character)
    ? body.character
    : 'santa';
  const theme = ['classic', 'snow', 'royal', 'rose'].includes(body?.theme)
    ? body.theme
    : 'classic';
  const effect = ['twinkle', 'sparkle', 'snowfall', 'fireworks'].includes(body?.effect)
    ? body.effect
    : 'twinkle';
  const speed = ['slow', 'normal', 'fast'].includes(body?.speed)
    ? body.speed
    : 'normal';
  const music = ['jingle-bells', 'silent-night', 'we-wish', 'deck-the-halls', 'none'].includes(body?.music)
    ? body.music
    : 'jingle-bells';

  if (!recipient || !message) {
    return { error: 'Vui lòng nhập tên người nhận và nội dung lời chúc.' };
  }

  const cardId = `card-${Date.now()}`;
  const photos = persistPhotosToUploads(body?.photos, cardId);

  return {
    card: {
      id: cardId,
      userId: user ? user.id : null,
      recipient,
      sender: sender || 'Người gửi bí mật',
      gender,
      relationship,
      dob,
      opening,
      message,
      photos,
      character,
      theme,
      effect,
      speed,
      music,
    },
  };
}

// One-time sync of any existing local JSON data into MongoDB "noen"
async function migrateLegacyJsonData() {
  try {
    if (fs.existsSync(LEGACY_USERS_FILE)) {
      const legacyUsers = JSON.parse(fs.readFileSync(LEGACY_USERS_FILE, 'utf-8'));
      if (Array.isArray(legacyUsers)) {
        for (const u of legacyUsers) {
          if (!u?.id || !u?.username || !u?.passwordHash) continue;
          const exists = await User.exists({ $or: [{ id: u.id }, { username: u.username.toLowerCase() }] });
          if (!exists) {
            await User.create({
              id: u.id,
              username: u.username.toLowerCase(),
              displayName: u.displayName || u.username,
              passwordHash: u.passwordHash,
            });
          }
        }
      }
    }

    if (fs.existsSync(LEGACY_CARDS_FILE)) {
      const legacyCards = JSON.parse(fs.readFileSync(LEGACY_CARDS_FILE, 'utf-8'));
      if (Array.isArray(legacyCards)) {
        for (const c of legacyCards) {
          if (!c?.id || !c?.recipient || !c?.message) continue;
          const exists = await Card.exists({ id: c.id });
          if (!exists) {
            const rawPhotos = Array.isArray(c.photos)
              ? c.photos
              : c.customImage
                ? [c.customImage]
                : [];
            const photos = persistPhotosToUploads(rawPhotos, c.id);
            await Card.create({
              id: c.id,
              userId: c.userId || null,
              recipient: c.recipient,
              sender: c.sender || 'Người gửi bí mật',
              gender: ['male', 'female'].includes(c.gender) ? c.gender : 'female',
              relationship: ['family', 'friend', 'friends', 'lover'].includes(c.relationship) ? c.relationship : 'family',
              dob: c.dob || '',
              opening: c.opening || '',
              message: c.message,
              photos,
              character: c.character || 'santa',
              theme: c.theme || 'classic',
              effect: c.effect || 'twinkle',
              speed: c.speed || 'normal',
              music: c.music || 'jingle-bells',
            });
          }
        }
      }
    }
  } catch (err) {
    console.warn('Legacy JSON migration warning:', err.message);
  }
}

// Health & Gift endpoints
app.get('/api/health', (req, res) => {
  const readyStateMap = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  res.json({
    status: 'ok',
    database: {
      name: mongoose.connection.name || 'noen',
      state: readyStateMap[mongoose.connection.readyState] || 'unknown',
    },
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/gift', (req, res) => {
  const gift = CHRISTMAS_GIFTS[Math.floor(Math.random() * CHRISTMAS_GIFTS.length)];
  res.json({ gift });
});

// Auth endpoints
app.post('/api/auth/register', async (req, res) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase().slice(0, 30);
    const displayName = String(req.body?.displayName || '').trim().slice(0, 40) || username;
    const password = String(req.body?.password || '');

    if (username.length < 3 || password.length < 4) {
      return res.status(400).json({
        error: 'Tên đăng nhập tối thiểu 3 ký tự và mật khẩu tối thiểu 4 ký tự.',
      });
    }

    const existing = await User.exists({ username });
    if (existing) {
      return res.status(409).json({ error: 'Tên đăng nhập đã tồn tại. Vui lòng chọn tên khác.' });
    }

    const newUser = await User.create({
      id: `user-${Date.now()}`,
      username,
      displayName,
      passwordHash: hashPassword(password),
    });

    const token = crypto.randomBytes(24).toString('hex');
    await Session.create({ token, userId: newUser.id });

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        displayName: newUser.displayName,
        avatar: newUser.avatar || '',
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Lỗi máy chủ khi đăng ký tài khoản.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const user = await User.findOne({ username }).lean();
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu.' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    await Session.create({ token, userId: user.id });

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatar: user.avatar || '',
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Lỗi máy chủ khi đăng nhập.' });
  }
});

app.get('/api/auth/me', async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Chưa đăng nhập.' });
    }
    res.json({ user });
  } catch (err) {
    console.error('Auth me error:', err);
    res.status(500).json({ error: 'Lỗi xác thực tài khoản.' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) {
      await Session.deleteOne({ token });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Logout error:', err);
    res.status(500).json({ error: 'Lỗi đăng xuất.' });
  }
});

app.put('/api/auth/avatar', async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để đổi ảnh đại diện.' });
    }

    const raw = typeof req.body?.avatar === 'string' ? req.body.avatar.trim() : '';
    const match = raw.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
    if (!match) {
      return res.status(400).json({ error: 'Định dạng ảnh đại diện không hợp lệ.' });
    }

    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');
    const fileName = `avatar-${user.id}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buffer);
    const avatarUrl = `/uploads/${fileName}`;

    await User.updateOne({ id: user.id }, { $set: { avatar: avatarUrl } });
    res.json({ user: { ...user, avatar: avatarUrl } });
  } catch (err) {
    console.error('Update avatar error:', err);
    res.status(500).json({ error: 'Không thể cập nhật ảnh đại diện.' });
  }
});

// Animated Christmas Tree Greeting Cards endpoints
app.get('/api/cards', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return res.json({ cards: [] });
    }
    const docs = await Card.find({ userId: user.id }).sort({ createdAt: -1 }).lean();
    res.json({ cards: docs.map(serializeCard) });
  } catch (err) {
    console.error('Fetch cards error:', err);
    res.status(500).json({ error: 'Không thể tải danh sách thiệp.' });
  }
});

// Fetch multiple cards by IDs (supports reviewing locally created cards even before login)
app.post('/api/cards/by-ids', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const ids = rawIds
      .filter((id) => typeof id === 'string' && id.trim().length > 0)
      .map((id) => id.trim())
      .slice(0, 50);

    if (!ids.length) {
      return res.json({ cards: [] });
    }

    const docs = await Card.find({ id: { $in: ids } }).sort({ createdAt: -1 }).lean();
    res.json({ cards: docs.map(serializeCard) });
  } catch (err) {
    console.error('Fetch cards by ids error:', err);
    res.status(500).json({ error: 'Không thể tải danh sách thiệp.' });
  }
});

app.post('/api/cards/publish', async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);
    const { card, error } = buildCardPayload(req.body, user);
    if (error) {
      return res.status(400).json({ error });
    }

    const created = await Card.create(card);
    res.status(201).json({ card: serializeCard(created) });
  } catch (err) {
    console.error('Publish card error:', err);
    res.status(500).json({ error: 'Không thể xuất mã QR cho thiệp.' });
  }
});

app.post('/api/cards', async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để lưu thiệp hoạt ảnh.' });
    }

    const { card, error } = buildCardPayload(req.body, user);
    if (error) {
      return res.status(400).json({ error });
    }

    const created = await Card.create(card);
    res.status(201).json({ card: serializeCard(created) });
  } catch (err) {
    console.error('Create card error:', err);
    res.status(500).json({ error: 'Không thể lưu thiệp hoạt ảnh.' });
  }
});

app.get('/api/cards/:id', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const found = await Card.findOne({ id: req.params.id }).lean();
    if (!found) {
      return res.status(404).json({ error: 'Không tìm thấy thiệp Giáng Sinh này hoặc thiệp đã bị xóa.' });
    }
    res.json({ card: serializeCard(found) });
  } catch (err) {
    console.error('Get card error:', err);
    res.status(500).json({ error: 'Không thể tải thiệp Giáng Sinh.' });
  }
});

app.delete('/api/cards/:id', async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Chưa đăng nhập.' });
    }
    await Card.deleteOne({ id: req.params.id, userId: user.id });
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete card error:', err);
    res.status(500).json({ error: 'Không thể xóa thiệp.' });
  }
});

async function startServer() {
  try {
    await connectDatabase();
    await migrateLegacyJsonData();
    app.listen(PORT, () => {
      console.log(`Christmas API server is running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server / connect MongoDB:', err.message);
    process.exit(1);
  }
}

startServer();
