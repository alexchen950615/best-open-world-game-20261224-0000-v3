// audio.js — procedural WebAudio: gentle vale music + synthesized effects.
export class SoundBank {
  constructor() { this.ctx = null; this.musicOn = false; this.step = 0; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startMusic();
    } catch (e) { /* audio is optional */ }
  }
  tone(freq, dur, type = 'sine', vol = 0.16, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol = 0.12, freq = 900, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  }
  startMusic() {
    if (this.musicOn || !this.ctx) return;
    this.musicOn = true;
    // slow pentatonic plucks over a warm pad — the vale theme
    const scale = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
    const chords = [[130.8, 196, 261.6], [110, 164.8, 220], [87.3, 130.8, 174.6], [98, 146.8, 196]];
    const tick = () => {
      if (!this.ctx) return;
      const bar = Math.floor(this.step / 8) % 4;
      if (this.step % 8 === 0) for (const f of chords[bar]) this.tone(f, 3.6, 'triangle', 0.045);
      if (Math.random() < 0.72) {
        const note = scale[Math.floor(Math.random() * scale.length)];
        this.tone(note, 1.4, 'sine', 0.07);
        this.tone(note * 2, 0.7, 'sine', 0.02);
      }
      this.step++;
      this.musicTimer = setTimeout(tick, 460);
    };
    tick();
  }
  swing() { this.noise(0.14, 0.1, 1600); }
  hit() { this.noise(0.1, 0.16, 420); this.tone(150, 0.12, 'square', 0.06, -70); }
  hurt() { this.tone(210, 0.2, 'sawtooth', 0.08, -110); }
  fire() { this.noise(0.35, 0.14, 700); this.tone(320, 0.3, 'sawtooth', 0.05, 260); }
  bow() { this.noise(0.08, 0.08, 2400); }
  coin() { this.tone(1180, 0.1, 'sine', 0.09); this.tone(1560, 0.16, 'sine', 0.09, 0, 0.07); }
  pickup() { this.tone(660, 0.12, 'triangle', 0.1); this.tone(990, 0.18, 'triangle', 0.1, 0, 0.08); }
  levelup() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, 0, i * 0.12)); }
  quest() { [392, 523, 659].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.11, 0, i * 0.13)); }
  splash() { this.noise(0.3, 0.13, 600); }
  neigh() { this.tone(620, 0.35, 'sawtooth', 0.05, -260); }
  roar() { this.tone(82, 0.9, 'sawtooth', 0.2, 40); this.noise(0.8, 0.12, 240); }
  craft() { this.tone(880, 0.1, 'square', 0.05); this.tone(660, 0.14, 'square', 0.05, 0, 0.1); }
  thunder() { this.noise(1.1, 0.16, 160); }
  ui() { this.tone(740, 0.07, 'sine', 0.06); }
}
