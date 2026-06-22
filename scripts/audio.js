class GameAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  ensure() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  tone(freq = 440, duration = 0.08, type = "sine", gain = 0.04) {
    if (!this.enabled) return;
    this.ensure();
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    amp.gain.setValueAtTime(gain, this.ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  hitIce() { this.tone(760, 0.08, "triangle", 0.045); }
  hitFire() { this.tone(240, 0.10, "sawtooth", 0.035); }
  wall() { this.tone(520, 0.05, "square", 0.025); }
  score() { this.tone(160, 0.12, "sawtooth", 0.045); setTimeout(() => this.tone(430, 0.12, "triangle", 0.04), 80); }
  win() { [220, 330, 440, 660, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.13, "triangle", 0.04), i * 90)); }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }
}

window.gameAudio = new GameAudio();
