// Sound: a tiny WebAudio synth. Every effect is generated (no assets), and a
// master mute keeps autoplay-friendly starts quiet until the first input.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function blip({ freq = 440, endFreq = null, dur = 0.1, type = 'square', vol = 0.5, attack = 0.004 }) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise({ dur = 0.2, vol = 0.4, filterFreq = 900 }) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const frames = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    shoot() { blip({ freq: 720, endFreq: 260, dur: 0.08, type: 'square', vol: 0.16 }); },
    dash() { blip({ freq: 200, endFreq: 520, dur: 0.14, type: 'sawtooth', vol: 0.2 }); },
    kill() { noise({ dur: 0.14, vol: 0.3, filterFreq: 1400 }); blip({ freq: 340, endFreq: 90, dur: 0.16, type: 'triangle', vol: 0.28 }); },
    spark(n) { blip({ freq: 480 + n * 70, endFreq: 620 + n * 90, dur: 0.09, type: 'sine', vol: 0.24 }); },
    hurt() { blip({ freq: 180, endFreq: 48, dur: 0.32, type: 'sawtooth', vol: 0.4 }); noise({ dur: 0.24, vol: 0.28, filterFreq: 500 }); },
    wave(n) { blip({ freq: 300, endFreq: 300 + n * 40, dur: 0.3, type: 'sine', vol: 0.3 }); },
    over() { blip({ freq: 300, endFreq: 60, dur: 0.8, type: 'sawtooth', vol: 0.34 }); },
    start() { blip({ freq: 240, endFreq: 620, dur: 0.4, type: 'triangle', vol: 0.3 }); },
  };
}
