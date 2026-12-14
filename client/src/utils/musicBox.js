// Web Audio API Christmas Music Box with multiple selectable melodies (zero external files needed)
const NOTES = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
};

export const MUSIC_TRACKS = [
  { id: 'jingle-bells', name: 'Jingle Bells', mood: 'Rộn ràng, vui tươi', icon: '🔔' },
  { id: 'silent-night', name: 'Silent Night', mood: 'Êm dịu, sâu lắng', icon: '🌙' },
  { id: 'we-wish', name: 'We Wish You a Merry Christmas', mood: 'Ấm áp, tưng bừng', icon: '🎄' },
  { id: 'deck-the-halls', name: 'Deck the Halls', mood: 'Nhộn nhịp lễ hội', icon: '🎶' },
  { id: 'none', name: 'Không phát nhạc', mood: 'Yên tĩnh', icon: '🔇' },
];

const MELODIES = {
  'jingle-bells': {
    tempo: 0.85,
    wave: 'triangle',
    notes: [
      ['E5', 0.25], ['E5', 0.25], ['E5', 0.5],
      ['E5', 0.25], ['E5', 0.25], ['E5', 0.5],
      ['E5', 0.25], ['G5', 0.25], ['C5', 0.35], ['D5', 0.15], ['E5', 0.8],
      ['F5', 0.25], ['F5', 0.25], ['F5', 0.35], ['F5', 0.15],
      ['F5', 0.25], ['E5', 0.25], ['E5', 0.25], ['E5', 0.25],
      ['E5', 0.25], ['D5', 0.25], ['D5', 0.25], ['E5', 0.25], ['D5', 0.5], ['G5', 0.5],
    ],
  },
  'silent-night': {
    tempo: 1.15,
    wave: 'sine',
    notes: [
      ['G4', 0.45], ['A4', 0.2], ['G4', 0.35], ['E4', 0.9],
      ['G4', 0.45], ['A4', 0.2], ['G4', 0.35], ['E4', 0.9],
      ['D5', 0.6], ['D5', 0.3], ['B4', 0.9],
      ['C5', 0.6], ['C5', 0.3], ['G4', 0.9],
      ['A4', 0.6], ['A4', 0.3], ['C5', 0.45], ['B4', 0.2], ['A4', 0.35],
      ['G4', 0.45], ['A4', 0.2], ['G4', 0.35], ['E4', 0.9],
    ],
  },
  'we-wish': {
    tempo: 0.88,
    wave: 'triangle',
    notes: [
      ['D4', 0.3], ['G4', 0.3], ['G4', 0.2], ['A4', 0.2], ['G4', 0.2], ['F4', 0.2],
      ['E4', 0.35], ['E4', 0.35], ['E4', 0.3],
      ['A4', 0.3], ['A4', 0.2], ['B4', 0.2], ['A4', 0.2], ['G4', 0.2],
      ['F4', 0.35], ['D4', 0.35], ['D4', 0.3],
      ['B4', 0.3], ['B4', 0.2], ['C5', 0.2], ['B4', 0.2], ['A4', 0.2],
      ['G4', 0.35], ['E4', 0.35], ['D4', 0.25], ['D4', 0.25],
      ['E4', 0.35], ['A4', 0.35], ['F4', 0.35], ['G4', 0.75],
    ],
  },
  'deck-the-halls': {
    tempo: 0.82,
    wave: 'triangle',
    notes: [
      ['G5', 0.38], ['F5', 0.18], ['E5', 0.28], ['D5', 0.28],
      ['C5', 0.28], ['D5', 0.28], ['E5', 0.28], ['C5', 0.28],
      ['D5', 0.18], ['E5', 0.18], ['F5', 0.18], ['D5', 0.18], ['E5', 0.38], ['D5', 0.18],
      ['C5', 0.28], ['B4', 0.28], ['C5', 0.65],
    ],
  },
};

let audioCtx = null;
let timerId = null;
let playing = false;
let stepIndex = 0;
let activeTrackId = 'jingle-bells';

function playTone(freq, duration, wave = 'triangle') {
  if (!audioCtx || !freq) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.11, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function scheduleNext() {
  if (!playing) return;
  const track = MELODIES[activeTrackId] || MELODIES['jingle-bells'];
  const [note, beats] = track.notes[stepIndex % track.notes.length];
  const durationSec = beats * track.tempo;
  playTone(NOTES[note], durationSec, track.wave);

  stepIndex = (stepIndex + 1) % track.notes.length;
  timerId = setTimeout(scheduleNext, durationSec * 1000 + 40);
}

export function startMusicBox(trackId = 'jingle-bells') {
  if (trackId === 'none') {
    stopMusicBox();
    return;
  }
  stopMusicBox();
  activeTrackId = MELODIES[trackId] ? trackId : 'jingle-bells';
  stepIndex = 0;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  playing = true;
  scheduleNext();
}

export function stopMusicBox() {
  playing = false;
  if (timerId) {
    clearTimeout(timerId);
    timerId = null;
  }
}

export function isMusicPlaying() {
  return playing;
}
