/* How strongly the picture answers the sound at every moment, the way Avee Player does it:
   it follows the loudness of the bass (or of the whole sound) itself, not a list of found beats.
   soundLevels(mono Float32Array, sampleRate) -> loudness of the bass, the claps and everything, 100 times a second
   follow(levels, { on: 'bass' | 'beat' | 'full', smooth: 'sharp' | 'mid' | 'soft', sens: 1..5 }) -> { at(t), sum(t) }
   at(t) is 0 in silence and about 1 on a full hit; sum(t) is everything heard before t, for things that travel. */
(function (root) {
  'use strict';
  const FPS = 100, RELEASE = { sharp: 0.075, mid: 0.13, soft: 0.26 }, GATE = [0.5, 0.36, 0.22, 0.12, 0.04];
  const AHEAD = 0.03;      // a kick needs about 50 ms to reach full loudness; starting a little early puts the peak on the beat we hear

  // a second-order filter; two in a row cut four times steeper than one
  function filter(type, f, sr) {
    const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
    const b1 = (type === 'low' ? 1 - c : -(1 + c)) / a0, b0 = (type === 'low' ? b1 : -b1) / 2, a1 = -2 * c / a0, a2 = (1 - al) / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return x => { const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  }

  function soundLevels(pcm, sr) {
    const n = Math.max(1, Math.floor(pcm.length / sr * FPS)), out = { n, bass: new Float32Array(n), clap: new Float32Array(n), full: new Float32Array(n) };
    const l1 = filter('low', 190, sr), l2 = filter('low', 190, sr), h0 = filter('high', 28, sr), c1 = filter('high', 1800, sr), c2 = filter('low', 7000, sr);
    for (let f = 0; f < n; f++) {
      const a = Math.floor(f * sr / FPS), b = Math.floor((f + 1) * sr / FPS); let s = 0, k = 0, m = 0;
      for (let i = a; i < b; i++) { const x = pcm[i], y = l2(l1(h0(x))), z = c2(c1(x)); s += y * y; k += z * z; m += x * x; }
      out.bass[f] = Math.sqrt(s / (b - a)); out.clap[f] = Math.sqrt(k / (b - a)); out.full[f] = Math.sqrt(m / (b - a));
    }
    return out;
  }

  /* 0..1 inside the loudness range of the seconds around: a mastered-to-the-limit track still moves, a quiet break stays calm */
  function scaled(x) {
    const n = x.length, y = new Float32Array(n), all = Float32Array.from(x).sort(), top = all[Math.floor(n * 0.985)] || 1e-6, m = Math.ceil(n / FPS) + 1, lo = [], hi = [];
    for (let i = 0; i < m; i++) {
      const s = x.slice(Math.max(0, i * FPS - 300), Math.min(n, i * FPS + 300)).sort(), h = Math.max(0.5 * top, s[Math.floor(s.length * 0.97)] || 0);
      hi.push(h); lo.push(Math.min(0.6 * h, s[Math.floor(s.length * 0.2)] || 0));
    }
    for (let f = 0; f < n; f++) {
      const i = Math.floor(f / FPS), k = f / FPS - i, a = lo[i] * (1 - k) + lo[i + 1] * k, b = hi[i] * (1 - k) + hi[i + 1] * k;
      y[f] = Math.max(0, Math.min(1.15, (x[f] - a) / (b - a)));
    }
    return y;
  }

  function follow(L, o) {
    const get = k => L['_' + k] || (L['_' + k] = scaled(L[k])), n = L.n, env = new Float32Array(n), sum = new Float32Array(n);
    const a = get(o.on === 'full' ? 'full' : 'bass'), b = o.on === 'beat' ? get('clap') : null;
    const gate = GATE[Math.max(0, Math.min(4, Math.round(o.sens) - 1))], fall = Math.exp(-1 / FPS / (RELEASE[o.smooth] || RELEASE.mid));
    let v = 0, s = 0;
    for (let f = 0; f < n; f++) {
      let x = a[f]; if (b) x = Math.max(x, 0.8 * b[f]);
      x = Math.pow(Math.max(0, (x - gate) / (1 - gate)), 1.4);
      v = x > v ? v + (x - v) * 0.75 : Math.max(x, v * fall);       // jumps up at once, falls back softly
      env[f] = v; s += v / FPS; sum[f] = s;
    }
    const read = (y, t) => { const f = t * FPS, i = Math.floor(f), k = f - i; return i < 0 ? y[0] : i + 1 >= n ? y[n - 1] : y[i] * (1 - k) + y[i + 1] * k; };
    return { at: t => read(env, t + AHEAD), sum: t => read(sum, t + AHEAD) };
  }

  Object.assign(root, { soundLevels, follow });
  if (typeof module !== 'undefined') module.exports = { soundLevels, follow };
})(typeof window !== 'undefined' ? window : globalThis);
