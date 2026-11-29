// EMBER CLASH — every sound is synthesised with WebAudio. No audio files,
// nothing loads over the network, and M mutes everything.

let context = null;
let master = null;
let muted = false;

/** The audio context starts only after a user gesture (browser rule). */
export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    context = new AC();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
  } catch {
    context = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function noiseBuffer(seconds) {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A short burst of filtered noise, the body of every hit. */
function thump(duration, filterFreq, gainValue, type = 'lowpass') {
  if (!context || muted) return;
  const now = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(duration + 0.05);
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const gain = context.createGain();
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  source.connect(filter).connect(gain).connect(master);
  source.start(now);
  source.stop(now + duration + 0.05);
}

/** A single oscillator tone with a pitch slide, for bells and stings. */
function tone(freqFrom, freqTo, duration, gainValue, type = 'sine') {
  if (!context || muted) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), now + duration);
  const gain = context.createGain();
  gain.gain.setValueAtTime(gainValue, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain).connect(master);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** A light jab landing: quick thwack. */
export function playLightHit() {
  thump(0.09, 900, 0.55);
  tone(220, 90, 0.08, 0.25, 'triangle');
}

/** A heavy blow landing: deep thud with a low boom under it. */
export function playHeavyHit() {
  thump(0.16, 500, 0.8);
  tone(140, 45, 0.18, 0.5, 'sine');
}

/** A special move landing: crack plus a rising zap. */
export function playSpecialHit() {
  thump(0.2, 1400, 0.7, 'bandpass');
  tone(180, 60, 0.22, 0.5, 'sine');
  tone(900, 2400, 0.12, 0.12, 'sawtooth');
}

/** A blocked hit: a bright metallic clink. */
export function playBlock() {
  tone(2400, 1800, 0.06, 0.18, 'square');
  tone(3200, 2600, 0.05, 0.1, 'square');
}

/** A jump: a soft rising whoosh. */
export function playJump() {
  thump(0.14, 700, 0.18, 'bandpass');
}

/** A swing cutting the air: the whoosh every attack starts with. */
export function playSwing() {
  thump(0.07, 1200, 0.12, 'bandpass');
}

/** The round bell: two clear strikes. */
export function playBell() {
  tone(880, 870, 0.5, 0.3, 'sine');
  tone(1320, 1310, 0.4, 0.15, 'sine');
  setTimeout(() => tone(880, 870, 0.5, 0.3, 'sine'), 260);
}

/** The KO sting: a falling brass-ish slide. */
export function playKo() {
  tone(392, 98, 0.7, 0.4, 'sawtooth');
  tone(523, 131, 0.7, 0.25, 'triangle');
  thump(0.4, 300, 0.5);
}

/** A menu click. */
export function playClick() {
  tone(660, 660, 0.05, 0.15, 'square');
}

/** The FIGHT! sting: a rising slash under the round bell. */
export function playFightSting() {
  tone(220, 880, 0.25, 0.25, 'sawtooth');
  thump(0.22, 900, 0.35, 'bandpass');
}

/** A taunt: a cheeky two-note chirp, nothing more. */
export function playTaunt() {
  tone(660, 880, 0.09, 0.18, 'square');
  setTimeout(() => tone(880, 660, 0.09, 0.15, 'square'), 90);
}

// ---- Music: a small driving loop, bass plus hats, kept quiet. ----

let musicGain = null;
let musicTimer = null;
let musicStep = 0;
let musicNextTime = 0;

/** 16 eighth-notes at 132 BPM: a moody A-minor bass line. */
const BASS_LINE = [55, 0, 55, 0, 65.41, 0, 55, 0, 49, 0, 49, 0, 82.41, 0, 73.42, 65.41];
const STEP_SECONDS = 60 / 132 / 2;

function scheduleMusicStep(step, when) {
  const bass = BASS_LINE[step % BASS_LINE.length];
  if (bass > 0) {
    const osc = context.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = bass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.5, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + STEP_SECONDS * 0.95);
    osc.connect(gain).connect(musicGain);
    osc.start(when);
    osc.stop(when + STEP_SECONDS);
  }
  // Hat on the off-beats: a short burst of high noise.
  if (step % 2 === 1) {
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(0.05);
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6000;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.16, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.04);
    source.connect(filter).connect(gain).connect(musicGain);
    source.start(when);
    source.stop(when + 0.05);
  }
}

/** Start the loop (called on the first user gesture, with the SFX). */
export function startMusic() {
  if (!context || musicTimer) return;
  musicGain = context.createGain();
  musicGain.gain.value = 0.14;
  musicGain.connect(master);
  musicStep = 0;
  musicNextTime = context.currentTime + 0.05;
  musicTimer = setInterval(() => {
    if (!context) return;
    while (musicNextTime < context.currentTime + 0.35) {
      scheduleMusicStep(musicStep, musicNextTime);
      musicNextTime += STEP_SECONDS;
      musicStep += 1;
    }
  }, 100);
}
