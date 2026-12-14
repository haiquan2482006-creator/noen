import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

let landmarkerPromise = null;

async function getHandLandmarker() {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      try {
        return await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      } catch {
        // Fallback smoothly to CPU delegate if GPU delegate is unavailable
        return await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
      }
    })();
  }
  return landmarkerPromise;
}

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function classifyHandGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) {
    return { gesture: 'none', openness: 0, x: 0, y: 0 };
  }

  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const palmSize = Math.max(0.02, dist2D(wrist, middleMcp));

  const fingerPairs = [
    [8, 6],   // Index tip / PIP
    [12, 10], // Middle tip / PIP
    [16, 14], // Ring tip / PIP
    [20, 18], // Pinky tip / PIP
  ];

  let extendedCount = 0;
  let totalTipRatio = 0;

  for (const [tipIdx, pipIdx] of fingerPairs) {
    const tipDist = dist2D(landmarks[tipIdx], wrist);
    const pipDist = dist2D(landmarks[pipIdx], wrist);
    totalTipRatio += tipDist / palmSize;
    if (tipDist > pipDist * 1.12) {
      extendedCount += 1;
    }
  }

  // Thumb check relative to pinky base
  const thumbTip = landmarks[4];
  const thumbIp = landmarks[3];
  const pinkyMcp = landmarks[17];
  if (dist2D(thumbTip, pinkyMcp) > dist2D(thumbIp, pinkyMcp) * 1.08) {
    extendedCount += 1;
  }

  const avgTipRatio = totalTipRatio / 4;
  const openness = Math.max(0, Math.min(1, (avgTipRatio - 1.05) / 0.85));

  // Center of palm, mirrored horizontally so moving right moves particles right
  const palmX = (wrist.x + middleMcp.x) * 0.5;
  const palmY = (wrist.y + middleMcp.y) * 0.5;
  const x = (0.5 - palmX) * 2;
  const y = (0.5 - palmY) * 2;

  let gesture = 'neutral';
  if (extendedCount >= 4 || (extendedCount >= 3 && avgTipRatio > 1.48)) {
    gesture = 'open';
  } else if (extendedCount <= 1 || avgTipRatio < 1.24) {
    gesture = 'fist';
  }

  return { gesture, openness, x, y };
}

function drawHandSkeleton(ctx, landmarks, width, height, isOpen) {
  ctx.clearRect(0, 0, width, height);
  if (!landmarks || landmarks.length < 21) return;

  ctx.save();
  // Mirror horizontally to match mirrored webcam preview
  ctx.translate(width, 0);
  ctx.scale(-1, 1);

  ctx.strokeStyle = isOpen ? '#ffe380' : '#7dd3fc';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const [a, b] of HAND_CONNECTIONS) {
    const p1 = landmarks[a];
    const p2 = landmarks[b];
    ctx.beginPath();
    ctx.moveTo(p1.x * width, p1.y * height);
    ctx.lineTo(p2.x * width, p2.y * height);
    ctx.stroke();
  }

  for (let i = 0; i < landmarks.length; i += 1) {
    const p = landmarks[i];
    const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, isTip ? 3.8 : 2.3, 0, Math.PI * 2);
    ctx.fillStyle = isTip ? (isOpen ? '#ffffff' : '#38bdf8') : '#f6c453';
    ctx.fill();
  }

  ctx.restore();
}

export function createHandController({ videoEl, canvasEl, onUpdate, onError }) {
  let stream = null;
  let rafId = null;
  let running = false;
  let lastVideoTime = -1;
  let lastDetectMs = 0;
  let lastHandSeenMs = 0;
  let currentDisperse = false;

  async function start() {
    if (running) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError?.('Trình duyệt không hỗ trợ truy cập camera (cần HTTPS hoặc localhost).');
      return;
    }

    try {
      const [landmarker, mediaStream] = await Promise.all([
        getHandLandmarker(),
        navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 480 },
            height: { ideal: 360 },
          },
          audio: false,
        }),
      ]);

      stream = mediaStream;
      videoEl.srcObject = stream;
      await videoEl.play();

      running = true;
      lastVideoTime = -1;
      lastHandSeenMs = 0;
      currentDisperse = false;

      const ctx = canvasEl ? canvasEl.getContext('2d') : null;

      const loop = (now) => {
        if (!running) return;
        rafId = requestAnimationFrame(loop);

        // Throttle AI inference to ~22 FPS so Three.js WebGL stays silky 60 FPS
        if (now - lastDetectMs < 44) return;
        if (videoEl.readyState < 2 || videoEl.currentTime === lastVideoTime) return;

        lastDetectMs = now;
        lastVideoTime = videoEl.currentTime;

        const result = landmarker.detectForVideo(videoEl, performance.now());
        const landmarks = result?.landmarks?.[0] || null;

        if (ctx && canvasEl) {
          if (canvasEl.width !== videoEl.videoWidth || canvasEl.height !== videoEl.videoHeight) {
            canvasEl.width = videoEl.videoWidth || 320;
            canvasEl.height = videoEl.videoHeight || 240;
          }
        }

        if (landmarks) {
          lastHandSeenMs = now;
          const info = classifyHandGesture(landmarks);

          if (info.gesture === 'open') {
            currentDisperse = true;
          } else if (info.gesture === 'fist') {
            currentDisperse = false;
          }

          if (ctx && canvasEl) {
            drawHandSkeleton(ctx, landmarks, canvasEl.width, canvasEl.height, currentDisperse);
          }

          onUpdate?.({
            handDetected: true,
            gesture: info.gesture === 'neutral' ? (currentDisperse ? 'open' : 'fist') : info.gesture,
            disperse: currentDisperse,
            x: info.x,
            y: info.y,
          });
        } else {
          if (ctx && canvasEl) {
            ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
          }
          // When hand is removed from camera for > 420ms -> smoothly gather particles back into tree!
          if (now - lastHandSeenMs > 420) {
            currentDisperse = false;
            onUpdate?.({
              handDetected: false,
              gesture: 'none',
              disperse: false,
              x: 0,
              y: 0,
            });
          }
        }
      };

      rafId = requestAnimationFrame(loop);
    } catch (err) {
      stop();
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Bạn đã từ chối quyền camera. Hãy cấp quyền camera trên trình duyệt để dùng điều khiển bằng tay.'
          : err?.name === 'NotFoundError'
            ? 'Không tìm thấy camera trên thiết bị này.'
            : 'Không thể khởi động nhận diện bàn tay. Vui lòng thử lại.';
      onError?.(msg);
    }
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (videoEl) {
      videoEl.srcObject = null;
    }
    if (canvasEl) {
      const ctx = canvasEl.getContext('2d');
      ctx?.clearRect(0, 0, canvasEl.width, canvasEl.height);
    }
    currentDisperse = false;
  }

  return { start, stop };
}
