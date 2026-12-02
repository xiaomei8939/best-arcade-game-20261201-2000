// Synthesised sound effects: every sound is an oscillator or a burst of
// filtered noise made by the Web Audio API. No audio files, no network.
export function createAudio() {
  let context = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem('ringwarden.muted') === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (context) return context;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, cutoff) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem('ringwarden.muted', muted ? '1' : '0');
      } catch {
        // Storage off: the mute lasts this visit only.
      }
      return muted;
    },
    unlock() {
      ensure();
    },
    shoot() {
      tone(880, 0.09, 'square', 0.055, 220);
    },
    kill(combo) {
      tone(300 + combo * 45, 0.14, 'triangle', 0.12, 90);
      noise(0.12, 0.1, 2400);
    },
    shard(combo) {
      tone(660 + combo * 55, 0.1, 'sine', 0.09, 990 + combo * 55);
    },
    dash() {
      noise(0.18, 0.12, 3200);
    },
    breach() {
      tone(140, 0.5, 'sawtooth', 0.16, 55);
      noise(0.4, 0.2, 900);
    },
    shipDown() {
      tone(220, 0.35, 'sawtooth', 0.14, 60);
      noise(0.3, 0.16, 1400);
    },
    waveClear() {
      tone(523, 0.12, 'triangle', 0.12);
      setTimeout(() => tone(784, 0.18, 'triangle', 0.12), 110);
    },
    waveStart() {
      tone(392, 0.14, 'triangle', 0.1);
      setTimeout(() => tone(523, 0.2, 'triangle', 0.1), 120);
    },
    gameOver() {
      [392, 311, 233, 175].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.13), i * 170));
    },
    start() {
      tone(523, 0.1, 'triangle', 0.1);
      setTimeout(() => tone(784, 0.16, 'triangle', 0.1), 90);
    },
  };
}
