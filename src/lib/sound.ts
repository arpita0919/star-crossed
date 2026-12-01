"use client";

/**
 * Dependency-free Web Audio synth for Star Crossed.
 * Nothing makes a sound until the first user gesture unlocks the AudioContext,
 * which keeps every browser's autoplay policy happy.
 */

type Prefs = { effects: boolean; ambience: boolean };

const STORAGE_KEY = "sc-sound";
// Major pentatonic on D, two octaves: always consonant, whatever order stars connect in.
const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51];

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let ambience: { stop: () => void } | null = null;
let prefs: Prefs = { effects: true, ambience: true };
let loaded = false;
const listeners = new Set<() => void>();

function loadPrefs() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) prefs = { ...prefs, ...(JSON.parse(raw) as Partial<Prefs>) };
  } catch {
    /* storage blocked: keep defaults */
  }
}

function savePrefs() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* storage blocked */
  }
}

/* ---------- Preference store (for useSyncExternalStore) ---------- */

export function subscribeSound(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function getSoundPrefs(): Prefs {
  loadPrefs();
  return prefs;
}

const SERVER_PREFS: Prefs = { effects: true, ambience: true };
export function getServerSoundPrefs(): Prefs {
  return SERVER_PREFS;
}

function setPrefs(next: Partial<Prefs>) {
  loadPrefs();
  prefs = { ...prefs, ...next };
  savePrefs();
  listeners.forEach((l) => l());
  syncAmbience();
}

export function setEffectsEnabled(on: boolean) {
  setPrefs({ effects: on });
}

export function setAmbienceEnabled(on: boolean) {
  setPrefs({ ambience: on });
}

/* ---------- Context ---------- */

/** Call from a user gesture. Creates or resumes the AudioContext. */
export function unlockAudio() {
  loadPrefs();
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") {
    ctx.resume().then(syncAmbience, () => {});
  } else {
    syncAmbience();
  }
}

function ready(): AudioContext | null {
  if (!ctx || !master || ctx.state !== "running") return null;
  return ctx;
}

/* ---------- Voices ---------- */

function bell(freq: number, at: number, opts: { gain?: number; decay?: number } = {}) {
  const c = ready();
  if (!c || !master) return;
  const gain = opts.gain ?? 0.16;
  const decay = opts.decay ?? 1.4;
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, at);
  out.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  out.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  out.connect(master);

  // Fundamental plus two soft, slightly inharmonic partials: a small glass bell.
  const partials: [number, number][] = [
    [1, 1],
    [2.01, 0.32],
    [3.98, 0.1],
  ];
  for (const [ratio, level] of partials) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * ratio;
    g.gain.value = level;
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + decay + 0.05);
  }
}

/** Gentle bell pluck. `step` walks up the pentatonic scale. */
export function playPluck(step = 0) {
  if (!getSoundPrefs().effects) return;
  const c = ready();
  if (!c) return;
  bell(SCALE[((step % SCALE.length) + SCALE.length) % SCALE.length], c.currentTime);
}

/** A quieter, higher pluck for a star tapped by your partner. */
export function playPing() {
  if (!getSoundPrefs().effects) return;
  const c = ready();
  if (!c) return;
  bell(SCALE[9], c.currentTime, { gain: 0.07, decay: 0.9 });
}

/** Soft muted thud for a wrong guess. */
export function playThud() {
  if (!getSoundPrefs().effects) return;
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(58, t + 0.2);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.32, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 420;
  osc.connect(g).connect(lp).connect(master);
  osc.start(t);
  osc.stop(t + 0.35);
}

/** Multi-note harmonic fanfare for the finished picture. */
export function playFanfare() {
  if (!getSoundPrefs().effects) return;
  const c = ready();
  if (!c) return;
  const t = c.currentTime + 0.05;
  // Rising arpeggio, then a held chord.
  const run = [SCALE[0], SCALE[2], SCALE[3], SCALE[5], SCALE[7], SCALE[8]];
  run.forEach((f, i) => bell(f, t + i * 0.11, { gain: 0.12, decay: 1.1 }));
  const chordAt = t + run.length * 0.11 + 0.05;
  [SCALE[3], SCALE[5], SCALE[7], SCALE[10]].forEach((f, i) =>
    bell(f, chordAt + i * 0.015, { gain: 0.1, decay: 2.8 }),
  );
}

/* ---------- Night ambience: warm air + distant crickets ---------- */

function startAmbience(c: AudioContext, out: GainNode) {
  const bus = c.createGain();
  bus.gain.setValueAtTime(0.0001, c.currentTime);
  bus.gain.exponentialRampToValueAtTime(1, c.currentTime + 2.5);
  bus.connect(out);

  // Warm night air: brown noise through a low-pass, very quiet.
  const len = c.sampleRate * 4;
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.2;
  }
  const air = c.createBufferSource();
  air.buffer = buffer;
  air.loop = true;
  const airLp = c.createBiquadFilter();
  airLp.type = "lowpass";
  airLp.frequency.value = 380;
  const airGain = c.createGain();
  airGain.gain.value = 0.05;
  air.connect(airLp).connect(airGain).connect(bus);
  air.start();

  // Crickets: short trills of a high sine, placed at random in the stereo field.
  let timer: ReturnType<typeof setTimeout> | null = null;
  const chirp = () => {
    const t = c.currentTime + 0.02;
    const pan = c.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(bus);
    const freq = 4300 + Math.random() * 500;
    const pulses = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < pulses; i++) {
      const at = t + i * 0.055;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.012, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
      osc.connect(g).connect(pan);
      osc.start(at);
      osc.stop(at + 0.05);
    }
    timer = setTimeout(chirp, 900 + Math.random() * 2600);
  };
  timer = setTimeout(chirp, 1200);

  return {
    stop() {
      if (timer) clearTimeout(timer);
      const now = c.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(bus.gain.value, now);
      bus.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      air.stop(now + 0.7);
    },
  };
}

function syncAmbience() {
  const c = ready();
  if (prefs.ambience && c && master && !ambience) {
    ambience = startAmbience(c, master);
  } else if ((!prefs.ambience || !c) && ambience) {
    ambience.stop();
    ambience = null;
  }
}
