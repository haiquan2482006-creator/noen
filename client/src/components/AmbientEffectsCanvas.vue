<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue';

const props = defineProps({
  effect: {
    type: String,
    default: 'twinkle', // 'twinkle' | 'sparkle' | 'snowfall' | 'fireworks'
  },
  speed: {
    type: String,
    default: 'normal', // 'slow' | 'normal' | 'fast'
  },
  theme: {
    type: String,
    default: 'classic',
  },
  compact: {
    type: Boolean,
    default: false,
  },
});

const canvasRef = ref(null);
let ctx = null;
let rafId = null;
let resizeObserver = null;
let width = 0;
let height = 0;
let dpr = 1;

// Active simulation pools
let bokehOrbs = [];
let fireflies = [];
let diamondStars = [];
let shootingStars = [];
let snowFlakes = [];
let rockets = [];
let fwSparks = [];
let fwFlashes = [];
let nextRocketTimer = 0;
let nextMeteorTimer = 0;

function speedFactor() {
  if (props.speed === 'slow') return 0.58;
  if (props.speed === 'fast') return 1.65;
  return 1.0;
}

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function getThemeColors() {
  if (props.theme === 'snow') {
    return [
      [224, 242, 254],
      [125, 211, 252],
      [255, 248, 220],
      [196, 181, 253],
      [255, 255, 255],
    ];
  }
  if (props.theme === 'royal') {
    return [
      [255, 227, 128],
      [246, 196, 83],
      [255, 169, 77],
      [255, 107, 107],
      [255, 250, 224],
    ];
  }
  if (props.theme === 'rose') {
    return [
      [255, 198, 222],
      [244, 143, 177],
      [255, 227, 148],
      [233, 213, 255],
      [255, 255, 255],
    ];
  }
  return [
    [255, 216, 102],
    [255, 159, 67],
    [255, 94, 108],
    [102, 217, 232],
    [138, 230, 155],
    [255, 246, 214],
  ];
}

// ==================== INITIALIZE POOLS PER EFFECT ====================
function initEffectState() {
  bokehOrbs = [];
  fireflies = [];
  diamondStars = [];
  shootingStars = [];
  snowFlakes = [];
  rockets = [];
  fwSparks = [];
  fwFlashes = [];
  nextRocketTimer = 0.15;
  nextMeteorTimer = 0.8;

  const scale = props.compact ? 0.55 : 1;
  const palette = getThemeColors();

  if (props.effect === 'twinkle') {
    // Soft cinematic out-of-focus bokeh orbs across 3 depth layers
    const orbCount = Math.round(38 * scale);
    for (let i = 0; i < orbCount; i += 1) {
      const layer = i % 3; // 0 far, 1 mid, 2 foreground soft bokeh
      const col = palette[i % palette.length];
      bokehOrbs.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r:
          layer === 2
            ? rand(22, 46) * (props.compact ? 0.65 : 1)
            : layer === 1
              ? rand(9, 20)
              : rand(3.5, 8.5),
        vx: rand(-10, 10) * (layer * 0.4 + 0.4),
        vy: rand(-14, -4) * (layer * 0.35 + 0.4),
        phase: Math.random() * Math.PI * 2,
        freq: rand(1.1, 2.8),
        baseAlpha: layer === 2 ? rand(0.14, 0.28) : layer === 1 ? rand(0.32, 0.58) : rand(0.45, 0.78),
        col,
        ring: layer === 2 && Math.random() < 0.65,
      });
    }

    // Warm glowing fairy fireflies drifting upward
    const flyCount = Math.round(52 * scale);
    for (let i = 0; i < flyCount; i += 1) {
      const col = palette[i % palette.length];
      fireflies.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: rand(1.4, 3.4),
        vy: rand(-26, -9),
        swayAmp: rand(14, 42),
        swayFreq: rand(0.6, 1.8),
        phase: Math.random() * Math.PI * 2,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleFreq: rand(2.5, 5.5),
        col,
      });
    }
  } else if (props.effect === 'sparkle') {
    // Crisp 4-point & 8-point optical diamond lens-flare stars
    const starCount = Math.round(72 * scale);
    for (let i = 0; i < starCount; i += 1) {
      const isHero = i < Math.round(18 * scale);
      const col = palette[i % palette.length];
      diamondStars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: isHero ? rand(14, 28) * (props.compact ? 0.72 : 1) : rand(4, 12),
        rays: isHero && Math.random() < 0.45 ? 8 : 4,
        phase: Math.random() * Math.PI * 2,
        freq: rand(1.2, 3.2),
        rot: rand(0, Math.PI / 4),
        rotSpeed: rand(-0.22, 0.22),
        vx: rand(-8, 8),
        vy: rand(-12, -2),
        col,
      });
    }

    // Fine shimmering stardust
    const dustCount = Math.round(56 * scale);
    for (let i = 0; i < dustCount; i += 1) {
      fireflies.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: rand(0.9, 2.3),
        vy: rand(-16, -4),
        swayAmp: rand(10, 30),
        swayFreq: rand(0.5, 1.4),
        phase: Math.random() * Math.PI * 2,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleFreq: rand(3, 6.5),
        col: palette[i % palette.length],
      });
    }

    // Immediate graceful shooting star
    spawnShootingStar();
  } else if (props.effect === 'snowfall') {
    // 3 realistic parallax depth layers of snowfall
    const total = Math.round(148 * scale);
    for (let i = 0; i < total; i += 1) {
      const layer = i < total * 0.45 ? 0 : i < total * 0.83 ? 1 : 2;
      snowFlakes.push({
        layer,
        x: Math.random() * width,
        y: Math.random() * height,
        r:
          layer === 0
            ? rand(1.0, 2.2)
            : layer === 1
              ? rand(2.4, 4.6)
              : rand(6.0, 12.5) * (props.compact ? 0.7 : 1),
        vy: layer === 0 ? rand(20, 38) : layer === 1 ? rand(42, 74) : rand(68, 112),
        driftAmp: layer === 0 ? rand(8, 18) : layer === 1 ? rand(18, 36) : rand(28, 52),
        driftFreq: rand(0.45, 1.35),
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: rand(-0.75, 0.75),
        alpha: layer === 0 ? rand(0.32, 0.58) : layer === 1 ? rand(0.62, 0.88) : rand(0.32, 0.56),
        crystal: layer === 2 && Math.random() < 0.55,
      });
    }
  } else if (props.effect === 'fireworks') {
    // Soft ambient night stars behind fireworks
    const bgStars = Math.round(32 * scale);
    for (let i = 0; i < bgStars; i += 1) {
      fireflies.push({
        x: Math.random() * width,
        y: Math.random() * height * 0.82,
        r: rand(0.9, 2.0),
        vy: 0,
        swayAmp: 0,
        swayFreq: 0,
        phase: 0,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleFreq: rand(1.5, 4),
        col: [255, 245, 214],
      });
    }

    // Launch two instant opening fireworks so user sees dazzling bursts immediately
    spawnRocket(width * 0.28);
    spawnRocket(width * 0.72);
    nextRocketTimer = 0.65;
  }
}

// ==================== SHOOTING STARS ====================
function spawnShootingStar() {
  const fromLeft = Math.random() < 0.75;
  const startX = fromLeft ? rand(width * 0.05, width * 0.62) : rand(width * 0.38, width * 0.95);
  const startY = rand(height * 0.04, height * 0.36);
  const angle = fromLeft ? rand(0.32, 0.62) : Math.PI - rand(0.32, 0.62);
  const spd = rand(460, 720) * (props.compact ? 0.65 : 1);

  shootingStars.push({
    x: startX,
    y: startY,
    vx: Math.cos(angle) * spd,
    vy: Math.sin(angle) * spd,
    len: rand(75, 145) * (props.compact ? 0.6 : 1),
    life: 0,
    maxLife: rand(0.65, 1.1),
  });
}

// ==================== REAL PHYSICS FIREWORKS ====================
const FW_PALETTES = [
  [
    [255, 214, 102],
    [255, 89, 94],
    [255, 245, 214],
  ], // Christmas Gold & Ruby
  [
    [110, 231, 183],
    [255, 227, 128],
    [255, 255, 255],
  ], // Emerald & Champagne
  [
    [125, 211, 252],
    [196, 181, 253],
    [255, 255, 255],
  ], // Winter Sapphire & Silver
  [
    [251, 146, 188],
    [255, 224, 130],
    [244, 114, 182],
  ], // Rose Gold
  [
    [255, 223, 128],
    [255, 184, 77],
    [255, 250, 225],
  ], // Golden Willow
];

function spawnRocket(customX = null) {
  if (!width || !height) return;
  const pal = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
  const startX = customX ?? rand(width * 0.12, width * 0.88);
  const targetY = rand(height * 0.14, height * 0.48);
  const travel = Math.max(80, height - targetY);
  const vy = -Math.sqrt(2 * 380 * travel) * rand(0.95, 1.05);

  rockets.push({
    x: startX,
    y: height + 10,
    prevX: startX,
    prevY: height + 10,
    vx: rand(-55, 55),
    vy,
    targetY,
    pal,
    style: Math.floor(Math.random() * 3), // 0 chrysanthemum, 1 double-ring, 2 weeping willow
  });
}

function detonateRocket(r) {
  const scale = props.compact ? 0.58 : 1;
  const primary = r.pal[0];
  const secondary = r.pal[1];
  const coreWhite = r.pal[2];

  fwFlashes.push({
    x: r.x,
    y: r.y,
    r: rand(95, 165) * scale,
    alpha: 0.45,
    col: primary,
  });

  if (r.style === 1) {
    // Double Ring festive burst
    const outerN = Math.round(44 * scale);
    const innerN = Math.round(28 * scale);
    const outerSpd = rand(185, 265) * scale;
    const innerSpd = outerSpd * 0.56;

    for (let i = 0; i < outerN; i += 1) {
      const a = (i / outerN) * Math.PI * 2 + rand(-0.04, 0.04);
      const s = outerSpd * rand(0.92, 1.08);
      fwSparks.push({
        x: r.x,
        y: r.y,
        prevX: r.x,
        prevY: r.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        drag: 0.962,
        gravity: 118,
        life: 0,
        maxLife: rand(1.15, 1.65),
        size: rand(1.8, 3.1),
        col: i % 3 === 0 ? coreWhite : primary,
        crackle: Math.random() < 0.45,
      });
    }
    for (let i = 0; i < innerN; i += 1) {
      const a = (i / innerN) * Math.PI * 2 + rand(-0.05, 0.05);
      const s = innerSpd * rand(0.9, 1.1);
      fwSparks.push({
        x: r.x,
        y: r.y,
        prevX: r.x,
        prevY: r.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        drag: 0.96,
        gravity: 110,
        life: 0,
        maxLife: rand(0.95, 1.35),
        size: rand(1.6, 2.6),
        col: secondary,
        crackle: Math.random() < 0.3,
      });
    }
  } else if (r.style === 2) {
    // Golden Weeping Willow
    const n = Math.round(78 * scale);
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(60, 235) * scale;
      fwSparks.push({
        x: r.x,
        y: r.y,
        prevX: r.x,
        prevY: r.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        drag: 0.952,
        gravity: 145,
        life: 0,
        maxLife: rand(1.45, 2.2),
        size: rand(1.5, 2.8),
        col: i % 4 === 0 ? coreWhite : primary,
        crackle: Math.random() < 0.6,
      });
    }
  } else {
    // Classic spherical Chrysanthemum burst
    const n = Math.round(76 * scale);
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.35 + Math.pow(Math.random(), 0.5) * 0.65) * rand(180, 275) * scale;
      fwSparks.push({
        x: r.x,
        y: r.y,
        prevX: r.x,
        prevY: r.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        drag: 0.966,
        gravity: 122,
        life: 0,
        maxLife: rand(1.1, 1.7),
        size: rand(1.7, 3.2),
        col: i % 5 === 0 ? coreWhite : i % 2 === 0 ? primary : secondary,
        crackle: Math.random() < 0.4,
      });
    }
  }
}

// ==================== DRAWING PRIMITIVES ====================
function drawSoftOrb(x, y, r, col, alpha, hasRing = false) {
  if (alpha <= 0.005 || r <= 0.2) return;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  if (hasRing) {
    grad.addColorStop(0, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${(alpha * 0.35).toFixed(3)})`);
    grad.addColorStop(0.68, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${(alpha * 0.65).toFixed(3)})`);
    grad.addColorStop(0.86, `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
  } else {
    grad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`);
    grad.addColorStop(0.28, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${(alpha * 0.78).toFixed(3)})`);
    grad.addColorStop(0.68, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${(alpha * 0.18).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawDiamondStar(x, y, size, rays, rot, col, alpha) {
  if (alpha <= 0.01 || size <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Soft colored corona behind star
  const corona = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.72);
  corona.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.92).toFixed(3)})`);
  corona.addColorStop(0.32, `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${(alpha * 0.52).toFixed(3)})`);
  corona.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Razor-sharp tapered optical flare beams
  const drawCross = (len, thickness, beamAlpha) => {
    const gH = ctx.createLinearGradient(-len, 0, len, 0);
    gH.addColorStop(0, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
    gH.addColorStop(0.5, `rgba(255, 255, 255, ${beamAlpha.toFixed(3)})`);
    gH.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
    ctx.fillStyle = gH;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -thickness, len, 0);
    ctx.quadraticCurveTo(0, thickness, -len, 0);
    ctx.fill();

    const gV = ctx.createLinearGradient(0, -len, 0, len);
    gV.addColorStop(0, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
    gV.addColorStop(0.5, `rgba(255, 255, 255, ${beamAlpha.toFixed(3)})`);
    gV.addColorStop(1, `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0)`);
    ctx.fillStyle = gV;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.quadraticCurveTo(thickness, 0, 0, len);
    ctx.quadraticCurveTo(-thickness, 0, 0, -len);
    ctx.fill();
  };

  drawCross(size, Math.max(0.9, size * 0.085), alpha);
  if (rays === 8) {
    ctx.rotate(Math.PI / 4);
    drawCross(size * 0.62, Math.max(0.65, size * 0.055), alpha * 0.75);
  }
  ctx.restore();
}

function drawCrystalFlake(x, y, r, rot, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);

  // Soft snow bokeh aura
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.3);
  g.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.75).toFixed(3)})`);
  g.addColorStop(0.5, `rgba(214, 238, 255, ${(alpha * 0.35).toFixed(3)})`);
  g.addColorStop(1, 'rgba(214, 238, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Delicate 6-arm ice crystal veins
  ctx.strokeStyle = `rgba(240, 249, 255, ${(alpha * 0.72).toFixed(3)})`;
  ctx.lineWidth = Math.max(0.7, r * 0.11);
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 6; arm += 1) {
    const a = (arm * Math.PI) / 3;
    const ex = Math.cos(a) * r * 0.85;
    const ey = Math.sin(a) * r * 0.85;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Small crystal side branches
    const bx = Math.cos(a) * r * 0.48;
    const by = Math.sin(a) * r * 0.48;
    const branchLen = r * 0.28;
    for (const dir of [-0.6, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + dir) * branchLen, by + Math.sin(a + dir) * branchLen);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ==================== MAIN RENDER LOOP ====================
function startLoop() {
  let prevTime = performance.now();

  const frame = (now) => {
    rafId = requestAnimationFrame(frame);
    if (!ctx || !width || !height) return;
    if (document.hidden) {
      prevTime = now;
      return;
    }

    const rawDt = Math.min((now - prevTime) / 1000, 0.05);
    prevTime = now;
    const spd = speedFactor();
    const dt = rawDt * spd;
    const t = now * 0.001;

    ctx.clearRect(0, 0, width, height);

    if (props.effect === 'twinkle') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (const orb of bokehOrbs) {
        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        if (orb.y < -orb.r * 2) {
          orb.y = height + orb.r * 2;
          orb.x = Math.random() * width;
        }
        if (orb.x < -orb.r * 2) orb.x = width + orb.r * 2;
        if (orb.x > width + orb.r * 2) orb.x = -orb.r * 2;

        const breath = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * orb.freq * spd + orb.phase));
        drawSoftOrb(orb.x, orb.y, orb.r * (0.92 + breath * 0.16), orb.col, orb.baseAlpha * breath, orb.ring);
      }

      for (const f of fireflies) {
        f.y += f.vy * dt;
        if (f.y < -20) {
          f.y = height + 20;
          f.x = Math.random() * width;
        }
        const drawX = f.x + Math.sin(t * f.swayFreq * spd + f.phase) * f.swayAmp;
        const glow = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * f.twinkleFreq * spd + f.twinklePhase), 2);
        drawSoftOrb(drawX, f.y, f.r * (2.6 + glow * 1.4), f.col, 0.72 * glow, false);
      }

      ctx.restore();
    } else if (props.effect === 'sparkle') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Ambient drifting stardust
      for (const f of fireflies) {
        f.y += f.vy * dt;
        if (f.y < -15) {
          f.y = height + 15;
          f.x = Math.random() * width;
        }
        const drawX = f.x + Math.sin(t * f.swayFreq * spd + f.phase) * f.swayAmp;
        const tw = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * f.twinkleFreq * spd + f.twinklePhase), 2);
        drawSoftOrb(drawX, f.y, f.r * 2.2, f.col, 0.55 * tw, false);
      }

      // Crisp 4 & 8 point diamond optical stars
      for (const s of diamondStars) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.rotSpeed * dt;
        if (s.y < -35) {
          s.y = height + 35;
          s.x = Math.random() * width;
        }
        if (s.x < -35) s.x = width + 35;
        if (s.x > width + 35) s.x = -35;

        const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * s.freq * spd + s.phase), 2.2);
        const alpha = 0.14 + pulse * 0.86;
        drawDiamondStar(s.x, s.y, s.size * (0.55 + pulse * 0.65), s.rays, s.rot, s.col, alpha);
      }

      // Shooting stars / meteors
      nextMeteorTimer -= rawDt * spd;
      if (nextMeteorTimer <= 0) {
        spawnShootingStar();
        nextMeteorTimer = rand(1.8, 3.6);
      }

      for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
        const m = shootingStars[i];
        m.life += rawDt * spd;
        m.x += m.vx * rawDt * spd;
        m.y += m.vy * rawDt * spd;

        const progress = m.life / m.maxLife;
        if (progress >= 1) {
          shootingStars.splice(i, 1);
          continue;
        }

        const alpha = Math.sin(progress * Math.PI);
        const speedMag = Math.hypot(m.vx, m.vy) || 1;
        const tailX = m.x - (m.vx / speedMag) * m.len;
        const tailY = m.y - (m.vy / speedMag) * m.len;

        const grad = ctx.createLinearGradient(tailX, tailY, m.x, m.y);
        grad.addColorStop(0, 'rgba(255, 227, 148, 0)');
        grad.addColorStop(0.65, `rgba(255, 227, 148, ${(alpha * 0.55).toFixed(3)})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${(alpha * 0.98).toFixed(3)})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(m.x, m.y);
        ctx.stroke();

        drawDiamondStar(m.x, m.y, 11, 4, t * 2, [255, 232, 160], alpha * 0.95);
      }

      ctx.restore();
    } else if (props.effect === 'snowfall') {
      // Organic global winter wind breeze
      const wind = Math.sin(t * 0.42 * spd) * 24 + Math.sin(t * 0.95 * spd) * 10;

      for (const fl of snowFlakes) {
        fl.y += fl.vy * dt;
        const gust = (wind + Math.sin(t * fl.driftFreq * spd + fl.phase) * fl.driftAmp) * (fl.layer * 0.45 + 0.45);
        fl.x += gust * dt;
        fl.rot += fl.rotSpeed * dt;

        if (fl.y > height + fl.r * 2) {
          fl.y = -fl.r * 2;
          fl.x = Math.random() * width;
        }
        if (fl.x > width + fl.r * 2) fl.x = -fl.r * 2;
        if (fl.x < -fl.r * 2) fl.x = width + fl.r * 2;

        if (fl.crystal) {
          drawCrystalFlake(fl.x, fl.y, fl.r, fl.rot, fl.alpha);
        } else {
          const g = ctx.createRadialGradient(fl.x, fl.y, 0, fl.x, fl.y, fl.r);
          g.addColorStop(0, `rgba(255, 255, 255, ${fl.alpha.toFixed(3)})`);
          g.addColorStop(0.52, `rgba(220, 240, 255, ${(fl.alpha * 0.62).toFixed(3)})`);
          g.addColorStop(1, 'rgba(220, 240, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (props.effect === 'fireworks') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Subtle starry night background
      for (const f of fireflies) {
        const tw = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * f.twinkleFreq + f.twinklePhase), 2);
        drawSoftOrb(f.x, f.y, f.r * 2, f.col, 0.35 * tw, false);
      }

      // Launch rockets periodically
      nextRocketTimer -= rawDt * spd;
      if (nextRocketTimer <= 0) {
        spawnRocket();
        if (!props.compact && Math.random() < 0.32) {
          spawnRocket();
        }
        nextRocketTimer = rand(0.85, 1.65);
      }

      // Update & draw rising rockets
      for (let i = rockets.length - 1; i >= 0; i -= 1) {
        const r = rockets[i];
        r.prevX = r.x;
        r.prevY = r.y;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 380 * dt;

        // Glowing rocket tail streak
        const grad = ctx.createLinearGradient(r.prevX, r.prevY + 14, r.x, r.y);
        grad.addColorStop(0, 'rgba(255, 190, 90, 0)');
        grad.addColorStop(1, 'rgba(255, 248, 224, 0.95)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(r.prevX, r.prevY + 14);
        ctx.lineTo(r.x, r.y);
        ctx.stroke();

        drawSoftOrb(r.x, r.y, 7, [255, 224, 140], 0.9, false);

        if (r.vy >= -35 || r.y <= r.targetY) {
          detonateRocket(r);
          rockets.splice(i, 1);
        }
      }

      // Soft sky illumination flash at detonation point
      for (let i = fwFlashes.length - 1; i >= 0; i -= 1) {
        const fl = fwFlashes[i];
        fl.alpha -= dt * 1.4;
        if (fl.alpha <= 0) {
          fwFlashes.splice(i, 1);
          continue;
        }
        drawSoftOrb(fl.x, fl.y, fl.r, fl.col, fl.alpha, false);
      }

      // Update & draw physics sparks with motion trails & glitter strobes
      const dragPow = Math.pow(0.96, dt * 60);
      for (let i = fwSparks.length - 1; i >= 0; i -= 1) {
        const p = fwSparks[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          fwSparks.splice(i, 1);
          continue;
        }

        p.prevX = p.x;
        p.prevY = p.y;
        const localDrag = Math.pow(p.drag, dt * 60);
        p.vx *= localDrag || dragPow;
        p.vy = p.vy * (localDrag || dragPow) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const progress = p.life / p.maxLife;
        let alpha = Math.pow(1 - progress, 1.35);

        // End-of-life glitter crackle twinkle
        if (p.crackle && progress > 0.52) {
          alpha *= Math.sin(p.life * 44 + i) > 0 ? 1.25 : 0.22;
        }
        alpha = Math.max(0, Math.min(1, alpha));

        const col = p.col;
        ctx.strokeStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${(alpha * 0.88).toFixed(3)})`;
        ctx.lineWidth = p.size * (1 - progress * 0.45);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.prevX, p.prevY);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        // Hot luminous spark tip
        if (alpha > 0.18) {
          drawSoftOrb(p.x, p.y, p.size * 2.4, col, alpha * 0.72, false);
        }
      }

      ctx.restore();
    }
  };

  rafId = requestAnimationFrame(frame);
}

function resizeCanvas() {
  const el = canvasRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  width = Math.max(1, Math.round(rect.width));
  height = Math.max(1, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  el.width = Math.round(width * dpr);
  el.height = Math.round(height * dpr);
  ctx = el.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

watch(
  () => [props.effect, props.theme],
  () => {
    initEffectState();
  }
);

onMounted(() => {
  resizeCanvas();
  initEffectState();
  startLoop();

  if (canvasRef.value && canvasRef.value.parentElement) {
    resizeObserver = new ResizeObserver(() => {
      const prevW = width;
      const prevH = height;
      resizeCanvas();
      if (Math.abs(width - prevW) > 60 || Math.abs(height - prevH) > 60) {
        initEffectState();
      }
    });
    resizeObserver.observe(canvasRef.value.parentElement);
  }
});

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId);
  if (resizeObserver) resizeObserver.disconnect();
});
</script>

<template>
  <canvas ref="canvasRef" class="ambient-fx-canvas" aria-hidden="true"></canvas>
</template>

<style scoped>
.ambient-fx-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  display: block;
}
</style>
