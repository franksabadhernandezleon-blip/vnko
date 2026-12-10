const AudioEngine = (() => {
  let ctx = null;
  let masterGain = null;
  let waterfallGain = null;
  let musicTimer = null;
  let stepIndex = 0;
  let currentMode = "title";
  let muted = false;
  let volume = 0.7;

  const patterns = {
    casa: [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23],
    calle: [329.63, 392.0, 440.0, 493.88, 523.25, 493.88, 440.0, 392.0],
    ciber: [220.0, 277.18, 329.63, 440.0, 329.63, 277.18, 246.94, 369.99],
    monte: [196.0, 246.94, 293.66, 349.23, 293.66, 246.94, 220.0, 261.63],
    tension: [146.83, 155.56, 146.83, 130.81, 146.83, 164.81, 155.56, 130.81],
    panic: [440.0, 587.33, 440.0, 622.25, 440.0, 587.33, 659.25, 587.33],
    battle: [196.0, 196.0, 233.08, 261.63, 293.66, 261.63, 233.08, 174.61],
    title: [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0]
  };

  function ensureContext() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = muted ? 0 : volume;
    masterGain.connect(ctx.destination);

    // Ruido rosa/blanco filtrado para simular la catarata del Salto Ángel
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 1.8;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 650;
    filter.Q.value = 0.6;

    waterfallGain = ctx.createGain();
    waterfallGain.gain.value = 0.14;

    noiseSource.connect(filter);
    filter.connect(waterfallGain);
    waterfallGain.connect(masterGain);
    noiseSource.start();
  }

  function unlock() {
    ensureContext();
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    startLoop();
  }

  function playNote(freq, duration = 0.16, type = "square", gainPeak = 0.08) {
    if (!ctx || muted || volume <= 0 || !freq) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function startLoop() {
    if (musicTimer) clearInterval(musicTimer);
    const tempo = currentMode === "panic" || currentMode === "battle" ? 150 : 240;
    musicTimer = setInterval(() => {
      const notes = patterns[currentMode] || patterns.casa;
      const freq = notes[stepIndex % notes.length];
      const wave = currentMode === "tension" || currentMode === "battle" ? "sawtooth" : "triangle";
      playNote(freq, tempo / 1000 * 0.85, wave, 0.055);
      stepIndex++;
    }, tempo);
  }

  function setMode(mode) {
    if (currentMode === mode) return;
    currentMode = mode;
    stepIndex = 0;
    if (waterfallGain && ctx) {
      const target = mode === "title" ? 0.18 : mode === "monte" ? 0.09 : 0.02;
      waterfallGain.gain.setTargetAtTime(target, ctx.currentTime, 0.15);
    }
    if (ctx) startLoop();
  }

  function sfx(kind) {
    unlock();
    if (kind === "step") playNote(140, 0.05, "triangle", 0.04);
    else if (kind === "talk") playNote(420, 0.08, "square", 0.06);
    else if (kind === "pickup") {
      playNote(523.25, 0.09, "square", 0.07);
      setTimeout(() => playNote(659.25, 0.12, "square", 0.07), 80);
    } else if (kind === "hit") {
      playNote(110, 0.14, "sawtooth", 0.12);
    } else if (kind === "heal") {
      playNote(440, 0.1, "sine", 0.08);
      setTimeout(() => playNote(587.33, 0.14, "sine", 0.08), 90);
    } else if (kind === "boom") {
      playNote(75, 0.35, "sawtooth", 0.16);
      setTimeout(() => playNote(52, 0.4, "square", 0.14), 90);
    }
  }

  function setVolume(val) {
    volume = Math.max(0, Math.min(1, val));
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
    }
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
    }
    return muted;
  }

  return {
    unlock,
    setMode,
    sfx,
    setVolume,
    toggleMute,
    isMuted: () => muted,
    getVolume: () => volume
  };
})();
