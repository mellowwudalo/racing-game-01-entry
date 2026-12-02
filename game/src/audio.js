// Synthesised sound: no audio files, everything is WebAudio oscillators and
// filtered noise, so the game stays a pile of plain files with no assets.

export function createAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    enabled: false,
  };

  function ensure() {
    if (audio.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audio.ctx = new Ctx();
    // Engine: two detuned saws through a low-pass, pitch follows speed.
    audio.engineOsc = audio.ctx.createOscillator();
    audio.engineOsc.type = 'sawtooth';
    audio.engineOsc.frequency.value = 55;
    const sub = audio.ctx.createOscillator();
    sub.type = 'square';
    sub.frequency.value = 28;
    audio.engineGain = audio.ctx.createGain();
    audio.engineGain.gain.value = 0;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(audio.engineGain);
    audio.engineGain.connect(audio.ctx.destination);
    audio.engineOsc.start();
    sub.start();
    // Skid: looped white noise through a band-pass.
    const len = audio.ctx.sampleRate;
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    audio.skidSrc = audio.ctx.createBufferSource();
    audio.skidSrc.buffer = buf;
    audio.skidSrc.loop = true;
    const band = audio.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1100;
    audio.skidGain = audio.ctx.createGain();
    audio.skidGain.gain.value = 0;
    audio.skidSrc.connect(band);
    band.connect(audio.skidGain);
    audio.skidGain.connect(audio.ctx.destination);
    audio.skidSrc.start();
    audio.enabled = true;
  }

  // Call from the first user gesture; browsers block audio before that.
  audio.unlock = () => {
    ensure();
    if (audio.ctx && audio.ctx.state === 'suspended') audio.ctx.resume();
  };

  audio.engine = (speedNorm, muted) => {
    if (!audio.ctx || !audio.enabled) return;
    const t = audio.ctx.currentTime;
    const target = muted ? 0 : 0.05 + speedNorm * 0.06;
    audio.engineGain.gain.setTargetAtTime(target, t, 0.08);
    audio.engineOsc.frequency.setTargetAtTime(55 + speedNorm * 165, t, 0.08);
  };

  audio.skid = (amount, muted) => {
    if (!audio.ctx || !audio.enabled) return;
    audio.skidGain.gain.setTargetAtTime(muted ? 0 : amount * 0.09, audio.ctx.currentTime, 0.05);
  };

  audio.beep = (freq, dur = 0.12, vol = 0.15) => {
    if (!audio.ctx || !audio.enabled) return;
    const o = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audio.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.ctx.currentTime + dur);
    o.connect(g);
    g.connect(audio.ctx.destination);
    o.start();
    o.stop(audio.ctx.currentTime + dur);
  };

  audio.fanfare = () => {
    if (!audio.ctx || !audio.enabled) return;
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => audio.beep(f, 0.22, 0.18), i * 130);
    });
  };

  return audio;
}
