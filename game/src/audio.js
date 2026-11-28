// Procedural sound, built in the browser's own WebAudio graph: no audio file ships with the game, every
// knock, plop and chime is a few oscillators and a noise buffer made here. The context is created on
// the first click or key, since browsers start audio muted until the visitor acts.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.42;
    // A pick knock, a shard chime and a rising swell can land together; the compressor keeps that
    // stack from clipping the browser's output.
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    master.connect(limiter).connect(ctx.destination);
    const length = Math.floor(ctx.sampleRate * 0.6);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function tone(freq, when, dur, type, gain, endFreq) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, when);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, when + dur);
    amp.gain.setValueAtTime(0.0001, when);
    amp.gain.exponentialRampToValueAtTime(gain, when + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(amp).connect(master);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  function noise(when, dur, freq, gain, q = 1.2) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = freq;
    band.Q.value = q;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, when);
    amp.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(band).connect(amp).connect(master);
    src.start(when);
    src.stop(when + dur + 0.02);
  }

  const VOICES = {
    mine(now) {
      noise(now, 0.13, 520, 0.5, 0.9);
      tone(128, now, 0.12, 'sine', 0.28, 74);
    },
    place(now) {
      tone(210, now, 0.07, 'square', 0.14, 150);
      noise(now, 0.05, 1600, 0.18, 2);
    },
    shard(now) {
      tone(880, now, 0.34, 'sine', 0.2);
      tone(1320, now + 0.05, 0.4, 'sine', 0.14);
      tone(1760, now + 0.12, 0.34, 'triangle', 0.1);
    },
    // Water has its own voice, used when a dig pushes the sea over a half-row step.
    sea(now) {
      tone(300, now, 0.5, 'sine', 0.16, 88);
      noise(now, 0.34, 320, 0.16, 0.7);
    },
    win(now) {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((freq, i) => {
        tone(freq, now + i * 0.13, 0.42, 'triangle', 0.2);
        tone(freq * 2, now + i * 0.13, 0.3, 'sine', 0.07);
      });
    },
    lose(now) {
      [392, 329.6, 261.6, 196].forEach((freq, i) => tone(freq, now + i * 0.19, 0.5, 'sawtooth', 0.11, freq * 0.94));
      noise(now + 0.2, 0.9, 220, 0.14, 0.6);
    },
  };

  return {
    /** Called on the first user gesture so the browser lets the graph run. */
    unlock() {
      ensure();
    },
    play(kind) {
      if (!ensure()) return;
      const voice = VOICES[kind];
      if (voice) voice(ctx.currentTime + 0.01);
    },
  };
}
