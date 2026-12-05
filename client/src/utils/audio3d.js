/**
 * Web Audio Procedural Sound & Spatial SFX Engine for AI Arena 3D
 * Supports independent Master, Music, and Effects volume scaling, plus
 * gunshot, footstep, reload, crate unlock, hitmarker, victory, and ambient wind.
 */

let ctx = null;
let musicOsc = null;
let musicGainNode = null;

const audioState = {
  master: 0.8,
  music: 0.35,
  sfx: 0.8,
  musicEnabled: true,
};

export function configureAudioSettings(settings = {}) {
  if (typeof settings.masterVolume === "number") audioState.master = settings.masterVolume;
  if (typeof settings.musicVolume === "number") audioState.music = settings.musicVolume;
  if (typeof settings.sfxVolume === "number") audioState.sfx = settings.sfxVolume;
  if (typeof settings.musicEnabled === "boolean") audioState.musicEnabled = settings.musicEnabled;

  if (musicGainNode && ctx) {
    const target = audioState.musicEnabled ? audioState.master * audioState.music * 0.08 : 0;
    musicGainNode.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
  }
}

function getCtx() {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function sfxGain(level = 0.2) {
  return Math.max(0, Math.min(1, audioState.master * audioState.sfx * level));
}

function tone(freq, duration = 0.08, type = "sine", level = 0.15, endFreq = null) {
  const c = getCtx();
  const vol = sfxGain(level);
  if (!c || vol <= 0.002) return;

  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, c.currentTime + duration);

  gain.gain.setValueAtTime(vol, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);

  osc.connect(gain);
  gain.connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + duration + 0.02);
}

export function playClick() {
  tone(540, 0.04, "triangle", 0.12, 420);
}

export function playFootstep(isSprint = false) {
  tone(isSprint ? 115 : 85, 0.055, "triangle", 0.08, 45);
}

export function playGunshot(heavy = false) {
  const c = getCtx();
  const vol = sfxGain(heavy ? 0.34 : 0.25);
  if (!c || vol <= 0.002) return;

  const len = Math.floor(c.sampleRate * (heavy ? 0.14 : 0.09));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
  }
  const src = c.createBufferSource();
  src.buffer = buf;

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = heavy ? 1150 : 1850;

  const g = c.createGain();
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + (heavy ? 0.14 : 0.09));

  src.connect(filter);
  filter.connect(g);
  g.connect(c.destination);
  src.start();
}

export function playHitmarker() {
  tone(1450, 0.045, "square", 0.12, 920);
}

export function playPunch() {
  tone(210, 0.08, "triangle", 0.18, 75);
  setTimeout(() => tone(135, 0.06, "sine", 0.14, 60), 25);
}

export function playKick() {
  tone(160, 0.12, "sawtooth", 0.19, 52);
  setTimeout(() => tone(95, 0.1, "triangle", 0.18, 42), 35);
}

export function playReload() {
  tone(320, 0.06, "sawtooth", 0.09, 440);
  setTimeout(() => tone(520, 0.07, "triangle", 0.11, 680), 220);
}

export function playChallengeResult(ok) {
  if (ok) {
    tone(523, 0.09, "triangle", 0.16);
    setTimeout(() => tone(784, 0.16, "triangle", 0.18), 90);
  } else {
    tone(220, 0.14, "sawtooth", 0.14, 150);
  }
}

export function playRewardSound() {
  tone(660, 0.08, "triangle", 0.14);
  setTimeout(() => tone(990, 0.14, "triangle", 0.15), 85);
}

export function playMatchOutcome(won) {
  if (won) {
    [440, 554, 659, 880].forEach((f, idx) => setTimeout(() => tone(f, 0.18, "triangle", 0.16), idx * 100));
  } else {
    [311, 277, 233].forEach((f, idx) => setTimeout(() => tone(f, 0.22, "sawtooth", 0.13), idx * 130));
  }
}

export function startAmbientMusic() {
  const c = getCtx();
  if (!c || musicOsc || !audioState.musicEnabled) return;
  try {
    musicOsc = c.createOscillator();
    musicGainNode = c.createGain();
    musicOsc.type = "sine";
    musicOsc.frequency.value = 65.41;
    musicGainNode.gain.value = audioState.master * audioState.music * 0.06;
    musicOsc.connect(musicGainNode);
    musicGainNode.connect(c.destination);
    musicOsc.start();
  } catch {
    musicOsc = null;
  }
}

export function stopAmbientMusic() {
  if (musicOsc) {
    try {
      musicOsc.stop();
      musicOsc.disconnect();
    } catch {
      // Ignore cleanup failures
    }
    musicOsc = null;
    musicGainNode = null;
  }
}
