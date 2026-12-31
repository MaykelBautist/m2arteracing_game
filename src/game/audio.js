export function createRallyAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let brakeGain = null;
  let noiseBuffer = null;
  let unlocked = false;
  let muted = false;

  function ensureContext() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);

    // Buffer de ruido reutilizable para frenadas y choques
    const len = ctx.sampleRate * 1.5;
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Motor continuo
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 260;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0001;

    engineOsc.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();

    // Canal de frenada (ruido pasa-banda)
    const brakeSrc = ctx.createBufferSource();
    brakeSrc.buffer = noiseBuffer;
    brakeSrc.loop = true;

    const brakeFilter = ctx.createBiquadFilter();
    brakeFilter.type = 'bandpass';
    brakeFilter.frequency.value = 1650;
    brakeFilter.Q.value = 7;

    brakeGain = ctx.createGain();
    brakeGain.gain.value = 0.0001;

    brakeSrc.connect(brakeFilter);
    brakeFilter.connect(brakeGain);
    brakeGain.connect(master);
    brakeSrc.start();
  }

  function unlock() {
    ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    unlocked = true;
  }

  function update({ active, speed, gas, brake }) {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;

    if (!active) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      brakeGain.gain.setTargetAtTime(0.0001, now, 0.06);
      return;
    }

    const normSpeed = Math.min(Math.max(speed / 62, 0), 1);
    const targetFreq = 52 + normSpeed * 145 + (gas ? 24 : 0);
    const targetEngineGain = 0.04 + normSpeed * 0.11 + (gas ? 0.05 : 0);

    engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.07);

    const isBraking = brake && speed > 6;
    brakeGain.gain.setTargetAtTime(isBraking ? Math.min(0.14, normSpeed * 0.2) : 0.0001, now, 0.05);
  }

  function playCrash(type = 'rock') {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;

    // Golpe grave
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = type === 'mud' ? 95 : type === 'cone' ? 160 : 125;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.26);

    oscGain.gain.setValueAtTime(type === 'mud' ? 0.22 : 0.55, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(oscGain);
    oscGain.connect(master);
    osc.start(now);
    osc.stop(now + 0.3);

    // Crujido / impacto
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = type === 'mud' ? 420 : 1200;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(type === 'mud' ? 0.12 : 0.35, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(master);
    noise.start(now);
    noise.stop(now + 0.24);
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0.0001 : 0.35, ctx.currentTime, 0.04);
    }
  }

  function dispose() {
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return { unlock, update, playCrash, setMuted, dispose };
}