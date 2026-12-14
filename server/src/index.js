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
import { Image } from './models/Image.js';
import { Visit } from './models/Visit.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const LEGACY_USERS_FILE = path.join(DATA_DIR, 'users.json');
const LEGACY_CARDS_FILE = path.join(DATA_DIR, 'cards.json');

if (!process.env.VERCEL && !fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use(cors({ origin: true }));
app.use(express.json({ limit: '10mb' }));
if (!process.env.VERCEL) {
  app.use('/uploads', express.static(UPLOADS_DIR));
}

let readyPromise = null;
async function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await connectDatabase();
      if (!process.env.VERCEL) {
        await migrateLegacyJsonData();
        await migrateExistingImagesToCollection();
      }
      await ensureAdminAccount();
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

app.use('/api', async (req, res, next) => {
  try {
    await ensureReady();
    next();
  } catch (err) {
    console.error('Database init error:', err.message);
    res.status(500).json({
      error: 'Không thể kết nối MongoDB. Vui lòng kiểm tra biến môi trường MONGODB_URI và quyền truy cập IP trên MongoDB Atlas.',
    });
  }
});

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
    role: user.role || 'user',
    avatar: user.avatar || '',
  };
}

async function ensureAdminAccount() {
  const adminEmail = 'admin@gmail.com';
  const existing = await User.findOne({ username: adminEmail });
  if (!existing) {
    await User.create({
      id: 'user-admin-root',
      username: adminEmail,
      displayName: 'Quản trị viên',
      role: 'admin',
      avatar: '',
      passwordHash: hashPassword('12345678'),
    });
    console.log('Seeded default admin account: admin@gmail.com');
  } else if (existing.role !== 'admin') {
    existing.role = 'admin';
    await existing.save();
  }
}

function mimeFromExt(ext) {
  const clean = String(ext || '').toLowerCase().replace(/^\./, '');
  if (clean === 'png') return 'image/png';
  if (clean === 'webp') return 'image/webp';
  if (clean === 'gif') return 'image/gif';
  return 'image/jpeg';
}

function extFromMime(mimeType) {
  const m = String(mimeType || '').toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('gif')) return 'gif';
  return 'jpg';
}

function parseImageDataUri(raw) {
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(/^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i);
  if (!match) return null;
  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  const buffer = Buffer.from(match[2], 'base64');
  return { mimeType, buffer };
}

async function saveImageToDatabase({
  buffer,
  mimeType = 'image/jpeg',
  category = 'card-photo',
  userId = null,
  cardId = null,
  filename = '',
}) {
  const id = `img-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const url = `/api/images/${id}`;
  const ext = extFromMime(mimeType);
  const finalName = filename || `${id}.${ext}`;

  await Image.create({
    id,
    userId,
    cardId,
    category,
    filename: finalName,
    mimeType,
    size: buffer.length,
    url,
    data: buffer,
  });

  return { id, url };
}

function extractImageIdsFromUrls(urls) {
  if (!Array.isArray(urls)) return [];
  const ids = [];
  for (const u of urls) {
    if (typeof u === 'string' && u.startsWith('/api/images/')) {
      const id = u.slice('/api/images/'.length).split('?')[0].trim();
      if (id) ids.push(id);
    }
  }
  return ids;
}

async function persistPhotosToDatabase(rawPhotos, cardId, userId = null) {
  if (!Array.isArray(rawPhotos)) return [];
  const savedUrls = [];

  for (let i = 0; i < Math.min(rawPhotos.length, 10); i += 1) {
    const raw = typeof rawPhotos[i] === 'string' ? rawPhotos[i].trim() : '';
    if (!raw) continue;

    // Keep existing MongoDB image URLs or public HTTPS URLs (e.g. Cloudinary)
    if (raw.startsWith('/api/images/') || raw.startsWith('https://')) {
      savedUrls.push(raw);
      continue;
    }

    // Migrate local /uploads/... file directly into MongoDB "images" collection if present
    if (raw.startsWith('/uploads/')) {
      const base = path.basename(raw);
      const fullPath = path.join(UPLOADS_DIR, base);
      if (fs.existsSync(fullPath)) {
        const buffer = fs.readFileSync(fullPath);
        const mimeType = mimeFromExt(path.extname(base));
        const saved = await saveImageToDatabase({
          buffer,
          mimeType,
          category: 'card-photo',
          userId,
          cardId,
          filename: base,
        });
        savedUrls.push(saved.url);
      } else {
        savedUrls.push(raw);
      }
      continue;
    }

    // Convert base64 data URI into a document in MongoDB "images" collection
    const parsed = parseImageDataUri(raw);
    if (parsed) {
      const ext = extFromMime(parsed.mimeType);
      const saved = await saveImageToDatabase({
        buffer: parsed.buffer,
        mimeType: parsed.mimeType,
        category: 'card-photo',
        userId,
        cardId,
        filename: `${cardId}-${i + 1}.${ext}`,
      });
      savedUrls.push(saved.url);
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

async function buildCardPayload(body, user) {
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
  const photos = await persistPhotosToDatabase(body?.photos, cardId, user ? user.id : null);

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
            const photos = await persistPhotosToDatabase(rawPhotos, c.id, c.userId || null);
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

// Migrate any existing /uploads/... or inline base64 images on Cards & Users into the dedicated "images" collection
async function migrateExistingImagesToCollection() {
  try {
    let migratedCount = 0;

    // 1. Migrate Card photos
    const cards = await Card.find({});
    for (const card of cards) {
      if (!Array.isArray(card.photos) || !card.photos.length) continue;
      let changed = false;
      const nextPhotos = [];

      for (let i = 0; i < card.photos.length; i += 1) {
        const p = typeof card.photos[i] === 'string' ? card.photos[i].trim() : '';
        if (!p) continue;

        if (p.startsWith('/uploads/')) {
          const base = path.basename(p);
          const fullPath = path.join(UPLOADS_DIR, base);
          if (fs.existsSync(fullPath)) {
            const buffer = fs.readFileSync(fullPath);
            const saved = await saveImageToDatabase({
              buffer,
              mimeType: mimeFromExt(path.extname(base)),
              category: 'card-photo',
              userId: card.userId || null,
              cardId: card.id,
              filename: base,
            });
            nextPhotos.push(saved.url);
            changed = true;
            migratedCount += 1;
            continue;
          }
        } else if (p.startsWith('data:image/')) {
          const parsed = parseImageDataUri(p);
          if (parsed) {
            const ext = extFromMime(parsed.mimeType);
            const saved = await saveImageToDatabase({
              buffer: parsed.buffer,
              mimeType: parsed.mimeType,
              category: 'card-photo',
              userId: card.userId || null,
              cardId: card.id,
              filename: `${card.id}-${i + 1}.${ext}`,
            });
            nextPhotos.push(saved.url);
            changed = true;
            migratedCount += 1;
            continue;
          }
        }

        nextPhotos.push(p);
      }

      if (changed) {
        card.photos = nextPhotos;
        await card.save();
      }
    }

    // 2. Migrate User avatars
    const users = await User.find({ avatar: { $exists: true, $ne: '' } });
    for (const u of users) {
      const av = String(u.avatar || '').trim();
      if (av.startsWith('/uploads/')) {
        const base = path.basename(av);
        const fullPath = path.join(UPLOADS_DIR, base);
        if (fs.existsSync(fullPath)) {
          const buffer = fs.readFileSync(fullPath);
          const saved = await saveImageToDatabase({
            buffer,
            mimeType: mimeFromExt(path.extname(base)),
            category: 'avatar',
            userId: u.id,
            filename: base,
          });
          u.avatar = saved.url;
          await u.save();
          migratedCount += 1;
        }
      } else if (av.startsWith('data:image/')) {
        const parsed = parseImageDataUri(av);
        if (parsed) {
          const ext = extFromMime(parsed.mimeType);
          const saved = await saveImageToDatabase({
            buffer: parsed.buffer,
            mimeType: parsed.mimeType,
            category: 'avatar',
            userId: u.id,
            filename: `avatar-${u.id}.${ext}`,
          });
          u.avatar = saved.url;
          await u.save();
          migratedCount += 1;
        }
      }
    }

    if (migratedCount > 0) {
      console.log(`Migrated ${migratedCount} existing image(s) into MongoDB collection "noen.images"`);
    }
  } catch (err) {
    console.warn('Image collection migration warning:', err.message);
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
        role: newUser.role || 'user',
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
        role: user.role || 'user',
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

    const parsed = parseImageDataUri(req.body?.avatar);
    if (!parsed) {
      return res.status(400).json({ error: 'Định dạng ảnh đại diện không hợp lệ.' });
    }

    // Remove previous avatar stored in MongoDB "images" collection
    await Image.deleteMany({ userId: user.id, category: 'avatar' });

    const ext = extFromMime(parsed.mimeType);
    const saved = await saveImageToDatabase({
      buffer: parsed.buffer,
      mimeType: parsed.mimeType,
      category: 'avatar',
      userId: user.id,
      filename: `avatar-${user.id}.${ext}`,
    });

    await User.updateOne({ id: user.id }, { $set: { avatar: saved.url } });
    res.json({ user: { ...user, avatar: saved.url } });
  } catch (err) {
    console.error('Update avatar error:', err);
    res.status(500).json({ error: 'Không thể cập nhật ảnh đại diện.' });
  }
});

// ==================== DEDICATED IMAGES COLLECTION ENDPOINTS ====================
app.get('/api/images/:id', async (req, res) => {
  try {
    const img = await Image.findOne({ id: req.params.id }).lean();
    if (!img || !img.data) {
      return res.status(404).json({ error: 'Không tìm thấy ảnh.' });
    }

    const rawData = img.data;
    const buffer = Buffer.isBuffer(rawData)
      ? rawData
      : rawData.buffer
        ? Buffer.from(rawData.buffer)
        : Buffer.from(rawData);

    res.set('Content-Type', img.mimeType || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(buffer);
  } catch (err) {
    console.error('Serve image error:', err);
    res.status(500).json({ error: 'Không thể tải ảnh.' });
  }
});

app.post('/api/images', async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để tải ảnh lên.' });
    }
    const parsed = parseImageDataUri(req.body?.dataUrl || req.body?.image);
    if (!parsed) {
      return res.status(400).json({ error: 'Vui lòng gửi dữ liệu ảnh base64 hợp lệ.' });
    }

    const category = ['card-photo', 'avatar', 'other'].includes(req.body?.category)
      ? req.body.category
      : 'other';
    const cardId = typeof req.body?.cardId === 'string' ? req.body.cardId.trim() || null : null;
    const filename = typeof req.body?.filename === 'string' ? req.body.filename.trim().slice(0, 120) : '';

    const saved = await saveImageToDatabase({
      buffer: parsed.buffer,
      mimeType: parsed.mimeType,
      category,
      userId: user ? user.id : null,
      cardId,
      filename,
    });

    res.status(201).json({
      image: {
        id: saved.id,
        url: saved.url,
        category,
        mimeType: parsed.mimeType,
        size: parsed.buffer.length,
      },
    });
  } catch (err) {
    console.error('Upload image error:', err);
    res.status(500).json({ error: 'Không thể lưu ảnh vào cơ sở dữ liệu.' });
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
    if (!user) {
      return res.status(401).json({ error: 'Vui lòng đăng nhập để tạo thiệp và xuất mã QR.' });
    }
    const { card, error } = await buildCardPayload(req.body, user);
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

    const { card, error } = await buildCardPayload(req.body, user);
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
    const target = await Card.findOne({ id: req.params.id, userId: user.id }).lean();
    if (target) {
      const imgIds = extractImageIdsFromUrls(target.photos);
      await Promise.all([
        Card.deleteOne({ id: target.id }),
        Image.deleteMany({
          $or: [
            { cardId: target.id },
            ...(imgIds.length ? [{ id: { $in: imgIds } }] : []),
          ],
        }),
      ]);
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('Delete card error:', err);
    res.status(500).json({ error: 'Không thể xóa thiệp.' });
  }
});

function getClientIp(req) {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const raw = req.socket?.remoteAddress || req.ip || '';
  if (raw === '::1') return '127.0.0.1';
  if (raw.startsWith('::ffff:')) return raw.slice(7);
  return raw || 'Không rõ';
}

function parseUserAgent(uaRaw) {
  const ua = String(uaRaw || '');
  const lower = ua.toLowerCase();

  let device = 'Desktop';
  if (/ipad|tablet|playbook|silk/.test(lower)) {
    device = 'Tablet';
  } else if (/mobi|iphone|ipod|android/.test(lower)) {
    device = 'Mobile';
  }

  let os = 'Khác';
  if (/iphone|ipad|ipod/.test(lower)) os = 'iOS';
  else if (/android/.test(lower)) os = 'Android';
  else if (/windows/.test(lower)) os = 'Windows';
  else if (/mac os x|macintosh/.test(lower)) os = 'macOS';
  else if (/linux/.test(lower)) os = 'Linux';

  let browser = 'Khác';
  if (/zalo/.test(lower)) browser = 'Zalo';
  else if (/fban|fbav/.test(lower)) browser = 'Facebook';
  else if (/edg\//.test(lower)) browser = 'Edge';
  else if (/opr\/|opera/.test(lower)) browser = 'Opera';
  else if (/coc_coc/.test(lower)) browser = 'Cốc Cốc';
  else if (/firefox|fxios/.test(lower)) browser = 'Firefox';
  else if (/chrome|crios/.test(lower)) browser = 'Chrome';
  else if (/safari/.test(lower)) browser = 'Safari';

  return { device, os, browser, userAgent: ua.slice(0, 250) };
}

// ==================== VISITOR TRACKING ENDPOINT ====================
app.post('/api/visits/track', async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);
    // Do not pollute visitor logs with admin browsing the dashboard
    if (user?.role === 'admin') {
      return res.json({ ok: true, skipped: 'admin' });
    }

    const rawPath = String(req.body?.path || '/').trim().slice(0, 200) || '/';
    if (rawPath.startsWith('/admin')) {
      return res.json({ ok: true, skipped: 'admin-route' });
    }

    const visitorId =
      String(req.body?.visitorId || '').trim().slice(0, 80) ||
      `anon-${crypto.randomBytes(6).toString('hex')}`;
    const referrer = String(req.body?.referrer || '').trim().slice(0, 250);
    const ip = getClientIp(req);
    const { device, os, browser, userAgent } = parseUserAgent(req.headers['user-agent']);

    // Deduplicate rapid duplicate events within 5 seconds for the same visitor & path
    const fiveSecondsAgo = new Date(Date.now() - 5000);
    const recent = await Visit.findOne({
      visitorId,
      path: rawPath,
      userId: user ? user.id : null,
      createdAt: { $gte: fiveSecondsAgo },
    })
      .select('id')
      .lean();

    if (recent) {
      return res.json({ ok: true, deduplicated: true });
    }

    await Visit.create({
      id: `visit-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      visitorId,
      userId: user ? user.id : null,
      username: user ? user.username : '',
      displayName: user ? user.displayName : 'Khách vãng lai',
      role: user ? user.role || 'user' : 'guest',
      path: rawPath,
      ip,
      device,
      browser,
      os,
      userAgent,
      referrer,
    });

    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('Track visit error:', err);
    res.status(500).json({ error: 'Không thể ghi nhận lượt truy cập.' });
  }
});

// ==================== ADMIN MANAGEMENT ENDPOINTS ====================
async function requireAdmin(req, res) {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Vui lòng đăng nhập.' });
    return null;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Bạn không có quyền truy cập trang quản trị.' });
    return null;
  }
  return user;
}

app.get('/api/admin/overview', async (req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const [users, cards, images, activeSessions, visits, totalVisits, uniqueVisitorIds] =
      await Promise.all([
        User.find().sort({ createdAt: -1 }).lean(),
        Card.find().sort({ createdAt: -1 }).lean(),
        Image.find().select('-data').sort({ createdAt: -1 }).lean(),
        Session.countDocuments(),
        Visit.find().sort({ createdAt: -1 }).limit(300).lean(),
        Visit.countDocuments(),
        Visit.distinct('visitorId'),
      ]);

    const cardCountByUser = new Map();
    for (const c of cards) {
      if (c.userId) {
        cardCountByUser.set(c.userId, (cardCountByUser.get(c.userId) || 0) + 1);
      }
    }

    res.json({
      stats: {
        totalUsers: users.length,
        totalCards: cards.length,
        totalPhotos: images.length,
        activeSessions,
        totalVisits,
        uniqueVisitors: uniqueVisitorIds.length,
      },
      users: users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role || 'user',
        avatar: u.avatar || '',
        cardCount: cardCountByUser.get(u.id) || 0,
        createdAt: u.createdAt,
      })),
      cards: cards.map(serializeCard),
      images: images.map((img) => ({
        id: img.id,
        url: img.url,
        category: img.category || 'card-photo',
        cardId: img.cardId || null,
        userId: img.userId || null,
        filename: img.filename || '',
        mimeType: img.mimeType || 'image/jpeg',
        size: img.size || 0,
        createdAt: img.createdAt,
      })),
      visits: visits.map((v) => ({
        id: v.id,
        visitorId: v.visitorId,
        userId: v.userId || null,
        username: v.username || '',
        displayName: v.displayName || 'Khách vãng lai',
        role: v.role || 'guest',
        path: v.path || '/',
        ip: v.ip || 'Không rõ',
        device: v.device || 'Desktop',
        browser: v.browser || 'Khác',
        os: v.os || 'Khác',
        referrer: v.referrer || '',
        createdAt: v.createdAt,
      })),
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Không thể tải dữ liệu quản trị.' });
  }
});

app.delete('/api/admin/cards/:id', async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const target = await Card.findOne({ id: req.params.id }).lean();
    if (!target) {
      return res.status(404).json({ error: 'Không tìm thấy thiệp.' });
    }

    // Clean up local uploaded photo files if any + images in MongoDB "images" collection
    if (Array.isArray(target.photos)) {
      for (const p of target.photos) {
        if (typeof p === 'string' && p.startsWith('/uploads/')) {
          const full = path.join(UPLOADS_DIR, path.basename(p));
          if (fs.existsSync(full)) {
            fs.unlinkSync(full);
          }
        }
      }
    }

    const imgIds = extractImageIdsFromUrls(target.photos);
    await Promise.all([
      Card.deleteOne({ id: req.params.id }),
      Image.deleteMany({
        $or: [
          { cardId: target.id },
          ...(imgIds.length ? [{ id: { $in: imgIds } }] : []),
        ],
      }),
    ]);
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete card error:', err);
    res.status(500).json({ error: 'Không thể xóa thiệp.' });
  }
});

app.delete('/api/admin/images/:id', async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const target = await Image.findOne({ id: req.params.id }).select('-data').lean();
    if (!target) {
      return res.status(404).json({ error: 'Không tìm thấy ảnh trong kho.' });
    }

    await Promise.all([
      Image.deleteOne({ id: target.id }),
      Card.updateMany({ photos: target.url }, { $pull: { photos: target.url } }),
      User.updateMany({ avatar: target.url }, { $set: { avatar: '' } }),
    ]);

    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete image error:', err);
    res.status(500).json({ error: 'Không thể xóa ảnh.' });
  }
});

app.delete('/api/admin/users/:id', async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const target = await User.findOne({ id: req.params.id }).lean();
    if (!target) {
      return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    }
    if (target.role === 'admin' || target.id === admin.id) {
      return res.status(400).json({ error: 'Không thể xóa tài khoản quản trị viên.' });
    }

    await Promise.all([
      User.deleteOne({ id: target.id }),
      Session.deleteMany({ userId: target.id }),
    ]);
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete user error:', err);
    res.status(500).json({ error: 'Không thể xóa tài khoản.' });
  }
});

app.delete('/api/admin/visits/:id', async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    await Visit.deleteOne({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin delete visit error:', err);
    res.status(500).json({ error: 'Không thể xóa lượt truy cập.' });
  }
});

app.delete('/api/admin/visits', async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    await Visit.deleteMany({});
    res.json({ ok: true });
  } catch (err) {
    console.error('Admin clear visits error:', err);
    res.status(500).json({ error: 'Không thể xóa lịch sử truy cập.' });
  }
});

app.put('/api/admin/password', async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 6 ký tự.' });
    }
    if (newPassword === currentPassword) {
      return res.status(400).json({ error: 'Mật khẩu mới phải khác mật khẩu hiện tại.' });
    }

    const adminDoc = await User.findOne({ id: admin.id });
    if (!adminDoc || !verifyPassword(currentPassword, adminDoc.passwordHash)) {
      return res.status(401).json({ error: 'Mật khẩu hiện tại không chính xác.' });
    }

    adminDoc.passwordHash = hashPassword(newPassword);
    await adminDoc.save();

    // Revoke other admin sessions while keeping the current session active
    const authHeader = req.headers.authorization || '';
    const currentToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    await Session.deleteMany({
      userId: admin.id,
      ...(currentToken ? { token: { $ne: currentToken } } : {}),
    });

    res.json({ ok: true, message: 'Đổi mật khẩu quản trị viên thành công.' });
  } catch (err) {
    console.error('Admin change password error:', err);
    res.status(500).json({ error: 'Không thể đổi mật khẩu lúc này.' });
  }
});

async function startServer() {
  try {
    await ensureReady();
    app.listen(PORT, () => {
      console.log(`Christmas API server is running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server / connect MongoDB:', err.message);
    process.exit(1);
  }
}

if (!process.env.VERCEL) {
  startServer();
}

export default app;
