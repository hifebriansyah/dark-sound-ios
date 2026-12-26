// Every sound is made here; there are no sound files.
(function (root) {
  const TAU = Math.PI * 2;

  /** Breathing: in, then out. There is always a little air, so you still hear where it is between two breaths. */
  function breath(ctx) {
    const rate = ctx.sampleRate, long = 4.4, out = ctx.createBuffer(1, Math.floor(rate * long), rate), d = out.getChannelData(0);
    const hill = (t, a, b) => t < a || t > b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)) ** 0.8;
    let low = 0, band = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, inn = hill(t, 0, 1.7), ex = hill(t, 1.9, 4.3), noise = Math.random() * 2 - 1;
      const f = 2 * Math.sin(Math.PI * (inn > 0 ? 1300 + 900 * t / 1.7 : 1100 - 500 * Math.max(0, t - 1.9) / 2.4) / rate);
      low += f * band;
      band += f * (noise - low - 0.7 * band);
      const throat = ex * 0.1 * Math.sin(TAU * 95 * t) * (0.6 + 0.4 * Math.sin(TAU * 23 * t));
      d[i] = (0.1 + 0.75 * inn + ex) * (0.45 * band + 0.13 * noise) + throat;
    }
    return out;
  }

  /** Two soft thumps, once every 1.1 seconds. */
  function heart(ctx) {
    const rate = ctx.sampleRate, out = ctx.createBuffer(1, Math.floor(rate * 1.1), rate), d = out.getChannelData(0);
    for (const [at, loud] of [[0.02, 1], [0.3, 0.7]])
      for (let i = 0; i < rate * 0.22; i++) {
        const t = i / rate;
        d[Math.floor(at * rate) + i] += loud * Math.min(1, t * 200) * Math.exp(-t * 18) * Math.sin(TAU * (62 * t + 2.2 * (1 - Math.exp(-t * 30))));
      }
    return out;
  }

  function loop(ctx, buffer) {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.start();
    return s;
  }

  /** The ghost. Its place is set with `at(side)`: 0 in front, 90 right, -90 left, 180 behind. */
  class Ghost {
    constructor(ctx, out, hints) {
      this.ctx = ctx;
      this.hints = hints;
      this.muffle = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: 0.3 });
      this.level = new GainNode(ctx, { gain: 0 });
      this.place = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0, positionZ: -1 });
      loop(ctx, breath(ctx)).connect(this.muffle).connect(this.level).connect(this.place).connect(out);
      this.heart = new GainNode(ctx, { gain: 0 });
      loop(ctx, heart(ctx)).connect(this.heart).connect(out);
    }

    at(side, now = this.ctx.currentTime) {
      const away = Math.abs(side), r = side * Math.PI / 180, go = (p, v, slow = 0.025) => p.setTargetAtTime(v, now, slow);
      go(this.place.positionX, Math.sin(r));
      go(this.place.positionZ, -Math.cos(r));
      go(this.level.gain, 0.9, 0.08);
      if (!this.hints) return;
      const behind = Math.min(1, Math.max(0, (away - 75) / 75));
      go(this.muffle.frequency, 18000 * (900 / 18000) ** behind);
      go(this.heart.gain, 0.8 * Math.min(1, Math.max(0, (45 - away) / 25)), 0.08);
    }

    quiet() { for (const g of [this.level.gain, this.heart.gain]) g.setTargetAtTime(0, this.ctx.currentTime, 0.06); }
  }

  /** Short tones: [frequency, start, length, loudness, end frequency]. pan: -1 left ear, 1 right ear. */
  function tones(ctx, out, list, pan = 0) {
    const side = new StereoPannerNode(ctx, { pan });
    side.connect(out);
    for (const [hz, at, long, loud, to = hz] of list) {
      const t = ctx.currentTime + 0.02 + at, o = new OscillatorNode(ctx, { type: 'triangle', frequency: hz }), g = new GainNode(ctx, { gain: 0 });
      o.frequency.exponentialRampToValueAtTime(to, t + long);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(loud, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, t + long);
      o.connect(g).connect(side);
      o.start(t);
      o.stop(t + long + 0.02);
    }
  }

  const SIGNS = {
    tick: [[880, 0, 0.09, 0.22]],
    loose: [[300, 0, 0.12, 0.16, 220]],
    found: [[523, 0, 0.35, 0.3], [659, 0.11, 0.35, 0.3], [784, 0.22, 0.6, 0.3]],
    missed: [[240, 0, 0.7, 0.4, 85]],
    count: [[440, 0, 0.12, 0.2]],
    done: [[784, 0, 0.4, 0.3], [659, 0.2, 0.4, 0.3], [523, 0.4, 0.4, 0.3], [1047, 0.7, 1.1, 0.3]],
    ear: [[660, 0, 0.25, 0.4], [880, 0.3, 0.45, 0.4]],
  };

  root.Sound = { Ghost, sign: (ctx, out, name, pan) => tones(ctx, out, SIGNS[name], pan) };
})(this);
