// audio.js — procedural WebAudio: soft footsteps whose volume tells
// you how loud you are, a rising suspicion tick, an alert sting,
// pebble clinks and a warm chime when a relic leaves its case.
// No audio files, no network. M mutes.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.stepTimer = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, gain = 0.05, freq = 900) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t0);
  }

  // Called every frame while moving; sneaking steps are near-silent.
  footstep(dt, sneaking, running) {
    this.stepTimer -= dt;
    if (this.stepTimer > 0) return;
    this.stepTimer = sneaking ? 0.42 : running ? 0.26 : 0.34;
    this.noise(0.07, sneaking ? 0.008 : running ? 0.06 : 0.03, sneaking ? 500 : 750);
  }

  suspicionTick(level) { this.tone(520 + level * 520, 0.07, 'triangle', 0.035); }
  alertSting() {
    this.tone(880, 0.28, 'sawtooth', 0.07, 620);
    this.tone(1174, 0.34, 'sawtooth', 0.05, 830, 0.09);
  }
  pebbleThrow() { this.noise(0.16, 0.02, 1800); }
  pebbleLand() { this.tone(1900, 0.09, 'sine', 0.06, 1300); this.noise(0.05, 0.04, 2600); }
  relicChime() {
    this.tone(1046, 0.22, 'sine', 0.07);
    this.tone(1568, 0.3, 'sine', 0.06, null, 0.09);
    this.tone(2093, 0.38, 'sine', 0.045, null, 0.18);
  }
  exitUnlocked() { this.tone(659, 0.18, 'triangle', 0.07); this.tone(988, 0.3, 'triangle', 0.07, null, 0.12); }
  caught() { this.tone(392, 0.5, 'sawtooth', 0.08, 147); }
  levelComplete() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.07, null, i * 0.13));
  }
  uiClick() { this.tone(740, 0.06, 'triangle', 0.04); }
}
