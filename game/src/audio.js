// Meadow Cup Soccer — procedural WebAudio: referee whistle, ball kicks and
// a crowd swell on goals. No audio files; everything is synthesized, and
// the context only starts after the first user gesture.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (!context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      context = new AudioCtor();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function whistle(long = false) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2200, now);
    osc.frequency.setValueAtTime(2350, now + 0.05);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
    gain.gain.setValueAtTime(0.08, now + (long ? 0.5 : 0.14));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (long ? 0.62 : 0.2));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (long ? 0.65 : 0.22));
  }

  function kick(kind) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'save' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kind === 'shot' ? 160 : kind === 'save' ? 220 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(50, now + 0.12);
    gain.gain.setValueAtTime(kind === 'shot' ? 0.22 : 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function crowdCheer() {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const duration = 1.6;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.linearRampToValueAtTime(1400, now + 0.3);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(now);
  }

  return {
    setMuted(value) { muted = value; },
    unlock() { ensureContext(); },
    onEvent(event) {
      if (event.type === 'whistle') whistle(event.kind === 'fulltime');
      if (event.type === 'kick') kick(event.kind);
      if (event.type === 'goal') crowdCheer();
    },
  };
}
