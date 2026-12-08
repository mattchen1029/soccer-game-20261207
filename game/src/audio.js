// Street Strikers — audio.js
// One job: every sound the game makes, synthesised with WebAudio — no audio
// files, no network. A whistle, a kick thump, a goal cheer and a low crowd
// murmur. Audio starts only after the player's first gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let muted = false;
  let crowdStarted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  // Call from any user gesture so the browser allows sound.
  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    startCrowd();
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noise(dur, vol, filterFreq, when = 0) {
    if (!ctx || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
      src.stop(t0 + dur);
    } catch { /* sound is decoration */ }
  }

  // A low crowd murmur that loops quietly under play.
  function startCrowd() {
    if (!ctx || crowdStarted) return;
    crowdStarted = true;
    try {
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = muted ? 0 : 0.05;
      src.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(master);
      src.start();
    } catch { /* sound is decoration */ }
  }

  return {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (crowdGain) crowdGain.gain.value = muted ? 0 : 0.05;
      return muted;
    },
    // Two short blasts: kick-off. Three long blasts: full time.
    whistle(long = false) {
      if (!ensure()) return;
      if (long) {
        tone(2350, 0.55, 'square', 0.16, 0);
        tone(2350, 0.55, 'square', 0.16, 0.65);
        tone(2350, 0.9, 'square', 0.16, 1.3);
      } else {
        tone(2350, 0.32, 'square', 0.16, 0);
        tone(2350, 0.32, 'square', 0.16, 0.4);
      }
    },
    // A soft thump that grows with the power of the kick.
    kick(power = 0.5) {
      if (!ensure()) return;
      tone(140 + power * 60, 0.09, 'sine', 0.25 + power * 0.3);
      noise(0.06, 0.08 + power * 0.12, 900);
    },
    // The crowd erupts: a swell of noise plus a rising cheer tone.
    cheer() {
      if (!ensure()) return;
      noise(1.6, 0.5, 1100);
      noise(1.2, 0.35, 1800, 0.15);
      tone(520, 0.7, 'sine', 0.05, 0.05);
      tone(660, 0.7, 'sine', 0.05, 0.15);
      tone(780, 0.8, 'sine', 0.05, 0.25);
    },
    // A dull bounce when the ball hits a post or the frame.
    post() {
      if (!ensure()) return;
      tone(320, 0.12, 'triangle', 0.25);
      tone(210, 0.15, 'triangle', 0.18, 0.02);
    },
    click() {
      if (!ensure()) return;
      tone(880, 0.06, 'sine', 0.12);
    },
  };
}
