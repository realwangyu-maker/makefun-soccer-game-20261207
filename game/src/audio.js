// WebAudio bleeps, synthesised at run time: no audio files, no network.
// Each sound is a short oscillator blip shaped by a gain envelope.
let context = null;

function audioContext() {
  if (context === null) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

/** Call once from a user gesture so later bleeps are allowed to play. */
export function unlockAudio() {
  audioContext();
}

function blip(frequency, duration, type, volume, slideTo) {
  const ctx = audioContext();
  if (ctx === null) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start();
  oscillator.stop(ctx.currentTime + duration);
}

export function playKick() {
  blip(160, 0.09, 'square', 0.12, 90);
}

export function playPass() {
  blip(420, 0.07, 'sine', 0.1, 300);
}

export function playGoal() {
  blip(523, 0.16, 'triangle', 0.16);
  window.setTimeout(() => blip(659, 0.16, 'triangle', 0.16), 140);
  window.setTimeout(() => blip(784, 0.3, 'triangle', 0.18), 280);
}

export function playWhistle() {
  blip(2200, 0.18, 'square', 0.07, 1900);
  window.setTimeout(() => blip(2200, 0.35, 'square', 0.07, 1900), 220);
}
