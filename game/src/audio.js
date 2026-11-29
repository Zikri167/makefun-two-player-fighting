// Synthesised sound effects with WebAudio: no audio files, no network.
// A short noise burst for a hit, a filtered thump for a block, a rising
// sweep for a special, a low boom for a KO. Mute toggles everything.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume();
    return context;
  }

  function burst(duration, filterFreq, gainValue, type) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const length = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type || 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  function tone(startFreq, endFreq, duration, gainValue, type) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), ctx.currentTime + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  return {
    hit(big) {
      burst(0.09, big ? 300 : 700, big ? 0.5 : 0.35);
      tone(big ? 180 : 260, 60, 0.1, 0.25, 'triangle');
    },
    block() {
      burst(0.06, 2400, 0.25, 'highpass');
      tone(900, 500, 0.06, 0.12, 'sine');
    },
    special() {
      tone(220, 980, 0.22, 0.2, 'sawtooth');
      burst(0.18, 1200, 0.2);
    },
    ko() {
      tone(140, 40, 0.5, 0.5, 'sine');
      burst(0.4, 160, 0.5, 'lowpass');
    },
    jump() {
      tone(300, 520, 0.1, 0.08, 'sine');
    },
    round() {
      tone(520, 780, 0.12, 0.15, 'triangle');
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    unlock() {
      ensure();
    },
  };
}
