// Start audio only in response to a gesture. A suspended page must not keep the wind running.
let ctx, bus, echo, enabled = false, silenceUntil = 0, rewardTimer;
const samples = new Map(), playing = new Set();

function tone(freq, volume, duration, attack, output = bus) {
  const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + attack);
  gain.gain.exponentialRampToValueAtTime(.00001, t + duration);
  osc.connect(gain).connect(output);
  osc.start(); osc.stop(t + duration);
}

function noise(seconds, decay) {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i=0; i<channel.length; i++) channel[i] = (Math.random()*2-1) * (1-i/channel.length)**decay;
  return buffer;
}

function atmosphere() {
  const wind = ctx.createBufferSource(), low = ctx.createBiquadFilter(), level = ctx.createGain();
  wind.buffer = noise(4, 0); wind.loop = true;
  low.type = 'lowpass'; low.frequency.value = 440;
  level.gain.value = .055;
  const gust = ctx.createOscillator(), sweep = ctx.createGain();
  gust.frequency.value = .073; sweep.gain.value = 180;
  gust.connect(sweep).connect(low.frequency);
  wind.connect(low).connect(level).connect(bus);
  wind.start(); gust.start();

  function distance() {
    if (enabled && ctx.state === 'running' && performance.now() > silenceUntil) {
      if (Math.random() < .24) {
        for (const f of [554, 558, 831]) tone(f, .009, 4, .9);
      } else {
        for (const f of [196, 491, 716]) tone(f, .012, 2.4, .025);
      }
    }
    setTimeout(distance, 9000 + Math.random()*11000);
  }
  setTimeout(distance, 7000);
}

function hush(ms) {
  silenceUntil = performance.now() + ms;
  clearTimeout(rewardTimer); rewardTimer = null;
  for (const sample of playing) sample.pause();
  playing.clear();
  if (!bus) return;
  const t = ctx.currentTime;
  bus.gain.cancelScheduledValues(t);
  bus.gain.setValueAtTime(0, t);
  bus.gain.setValueAtTime(0, t + ms/1000);
  bus.gain.linearRampToValueAtTime(1, t + ms/1000 + .22);
}

export function syncAudio(on, gesture = false) {
  enabled = on && !document.hidden;
  if (!enabled) {
    hush(0);
    echo?.disconnect(); echo = null;
    ctx?.suspend().catch(() => {});
    return;
  }
  if (!ctx && gesture && window.AudioContext) {
    ctx = new AudioContext();
    bus = ctx.createGain(); bus.connect(ctx.destination);
    atmosphere();
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
}

export function sfx(name, volume = .3) {
  const now = performance.now();
  if (!enabled || document.hidden || now < silenceUntil) return;
  if (!samples.has(name)) samples.set(name, { audio: new Audio(`art/sfx/${name}.wav`), t: -Infinity });
  const base = samples.get(name);
  if (now - base.t < 110) return;
  base.t = now;
  const sound = base.audio.cloneNode();
  sound.volume = volume;
  playing.add(sound);
  sound.onended = () => playing.delete(sound);
  sound.play().catch(() => playing.delete(sound));
}

export function spoils() {
  if (!enabled || rewardTimer || performance.now() < silenceUntil) return;
  rewardTimer = setTimeout(() => {
    rewardTimer = null;
    sfx('u_cashup', .14);
  }, 4200);
}

export function bossSilence() { if (enabled) hush(560); }

export function shatterSound() {
  if (!enabled || !ctx) return;
  hush(1550);
  echo?.disconnect();
  echo = ctx.createGain(); echo.connect(ctx.destination);
  const out = echo, reverb = ctx.createConvolver();
  reverb.buffer = noise(3.3, 3);
  reverb.connect(out);
  for (const f of [49, 73.4, 98, 147]) {
    tone(f, .054, 2.4, .28, reverb);
    tone(f, .034, 1.4, .4, out);
  }
  setTimeout(() => {
    if (enabled && echo === out) for (const f of [440, 660, 881]) tone(f, .02, 1.4, .05, reverb);
  }, 1050);
}
