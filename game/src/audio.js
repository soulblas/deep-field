// All of DEEP FIELD's sound, synthesised with WebAudio: a thruster noise loop that follows the
// burn, a survey ping that sweeps 660 to 1320 Hz, thunder when the storm takes a ring, and small
// blips for the relay's controls. The context is created on the first key or click (Chrome's
// autoplay policy); no audio file is loaded.

export function createAudio() {
  let context = null;
  let master = null;
  let noiseBuffer = null;
  let thrustGain = null;
  let thrustSource = null;
  let muted = false;

  function makeNoise(ctx) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < data.length; index += 1) {
      const white = Math.random() * 2 - 1;
      last = 0.94 * last + 0.06 * white;
      data[index] = last * 3.2;
    }
    return buffer;
  }

  function unlock() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    context = new Ctx();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(context.destination);
    noiseBuffer = makeNoise(context);

    thrustSource = context.createBufferSource();
    thrustSource.buffer = noiseBuffer;
    thrustSource.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.7;
    thrustGain = context.createGain();
    thrustGain.gain.value = 0;
    thrustSource.connect(filter).connect(thrustGain).connect(master);
    thrustSource.start();
  }

  function now() {
    return context === null ? 0 : context.currentTime;
  }

  /** The burn's loudness: 0 silent, 1 a hard boost. Eased toward the target each call. */
  function thrust(level) {
    if (context === null || thrustGain === null) return;
    const target = muted ? 0 : Math.min(1, Math.max(0, level)) * 0.5;
    thrustGain.gain.setTargetAtTime(target, now(), 0.08);
  }

  function ping() {
    if (context === null) return;
    const t = now();
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(1320, t + 0.18);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  function blip(freq) {
    if (context === null) return;
    const t = now();
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.16, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  function thunder() {
    if (context === null) return;
    const t = now();
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, t);
    filter.frequency.exponentialRampToValueAtTime(90, t + 1.1);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.5, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    source.connect(filter).connect(gain).connect(master);
    source.start(t);
    source.stop(t + 1.5);
  }

  function alarm() {
    if (context === null) return;
    blip(220);
    setTimeout(() => blip(180), 90);
  }

  function toggleMute() {
    muted = !muted;
    if (master !== null) master.gain.setTargetAtTime(muted ? 0 : 0.55, now(), 0.05);
    return muted;
  }

  return { unlock, thrust, ping, blip, thunder, alarm, toggleMute, isMuted: () => muted };
}
