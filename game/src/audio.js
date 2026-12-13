// All sound is synthesized with WebAudio: card snaps, beam hum, storm noise, dawn chord.
let ctx = null;
let master = null;
let muted = false;
let ambientTimer = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    startAmbient();
  } catch { ctx = null; }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.5;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol = 0.15, freq = 800, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

function startAmbient() {
  // Slow storm wash plus a low lighthouse hum, re-triggered on a loose loop.
  const wash = () => {
    if (!ctx) return;
    noise(3.2, 0.035, 420);
    tone(73, 3.0, 'sine', 0.028);
    tone(110, 3.0, 'triangle', 0.016, null, 0.4);
    ambientTimer = setTimeout(wash, 3400);
  };
  wash();
}

export function sfx(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'card': noise(0.09, 0.12, 2400); tone(520, 0.08, 'triangle', 0.08, 760); break;
    case 'hit': noise(0.14, 0.22, 500); tone(160, 0.16, 'square', 0.1, 70); break;
    case 'beamHit': tone(880, 0.22, 'sawtooth', 0.07, 220); noise(0.2, 0.16, 1600); tone(1320, 0.18, 'sine', 0.1, 660, 0.03); break;
    case 'block': tone(300, 0.12, 'triangle', 0.14, 210); noise(0.06, 0.08, 900); break;
    case 'hurt': tone(220, 0.25, 'sawtooth', 0.12, 90); noise(0.18, 0.14, 350); break;
    case 'die': tone(420, 0.4, 'triangle', 0.14, 60); noise(0.35, 0.12, 300); break;
    case 'gold': tone(1180, 0.09, 'sine', 0.1); tone(1560, 0.14, 'sine', 0.1, null, 0.07); break;
    case 'heal': tone(523, 0.25, 'sine', 0.1); tone(784, 0.35, 'sine', 0.1, null, 0.12); break;
    case 'chain': tone(990, 0.12, 'square', 0.06, 1480); tone(1480, 0.16, 'square', 0.06, 1980, 0.08); break;
    case 'rotate': tone(340, 0.3, 'sine', 0.08, 680); break;
    case 'endTurn': noise(0.25, 0.1, 600); tone(196, 0.3, 'triangle', 0.1, 147); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.6, 'triangle', 0.12, null, i * 0.16)); break;
    case 'lose': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.7, 'triangle', 0.12, null, i * 0.22)); break;
    case 'click': tone(700, 0.05, 'triangle', 0.06, 900); break;
    case 'potion': tone(600, 0.15, 'sine', 0.1, 300); noise(0.12, 0.08, 1200); break;
    default: break;
  }
}
