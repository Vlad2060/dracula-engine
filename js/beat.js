/* Finds the beat of a whole song: where people would tap a foot, and which taps start a bar.
   findBeats(mono Float32Array, sampleRate, onProgress) -> { bpm, steady, beats:[s], bar, hits:[{t,s}] }
   beats[i] starts a bar when i % 4 === bar. hits are the loud drum attacks, on the beat or not. */
(function (root) {
  'use strict';
  const FPS = 100, W = 2048;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const median = a => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
  const quantile = (a, p) => { const s = Float32Array.from(a).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };

  /* Loudness growth in frequency bands, 100 times a second. Index 0 is the kick range, 1-2 hold the snare body, 4-5 its noise and the hats */
  const EDGES = [30, 120, 300, 800, 2200, 6000, 14000], B = EDGES.length - 1;
  async function growth(pcm, sr, onProgress) {
    const n = Math.max(1, Math.floor(pcm.length / sr * FPS)), H = W / 2, bits = Math.log2(W);
    const cos = new Float32Array(H), sin = new Float32Array(H), win = new Float32Array(W), rev = new Uint16Array(W);
    for (let i = 0; i < W; i++) {
      win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / W);
      if (i < H) { cos[i] = Math.cos(2 * Math.PI * i / W); sin[i] = Math.sin(2 * Math.PI * i / W); }
      let r = 0; for (let k = 0; k < bits; k++) r = r << 1 | (i >> k & 1); rev[i] = r;
    }
    const at = EDGES.map(f => clamp(Math.round(f * W / sr), 1, H - 1));
    const re = new Float32Array(W), im = new Float32Array(W);
    const flux = Array.from({ length: B }, () => new Float32Array(n)), old = [0, 1, 2].map(() => [new Float32Array(H), new Float32Array(H)]);
    const tone = new Float32Array(n * 12), pitch = new Int8Array(H).fill(-1);
    for (let i = 1; i < H; i++) { const f = i * sr / W; if (f > 100 && f < 2000) pitch[i] = ((Math.round(12 * Math.log2(f / 440)) % 12) + 12) % 12; }
    /* one FFT carries two moments at once: the first in the real part, the second in the imaginary part */
    for (let f = 0; f < n; f += 2) {
      const o0 = Math.round(f / FPS * sr) - H, o1 = Math.round((f + 1) / FPS * sr) - H;
      for (let i = 0; i < W; i++) { const j = rev[i]; re[j] = (pcm[o0 + i] || 0) * win[i]; im[j] = (pcm[o1 + i] || 0) * win[i]; }
      for (let s = 2; s <= W; s *= 2) {
        const h = s / 2, q = W / s;
        for (let i = 0; i < W; i += s) for (let k = 0; k < h; k++) {
          const a = i + k, b = a + h, c = cos[k * q], d = sin[k * q], x = re[b] * c + im[b] * d, y = im[b] * c - re[b] * d;
          re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
        }
      }
      for (let two = 0; two < 2 && f + two < n; two++) {
        const g = f + two, was = old[g % 3][0];
        for (let b = 0; b < B; b++) {
          let s = 0;
          for (let i = at[b]; i < at[b + 1] || i === at[b]; i++) {
            const j = W - i, x = two ? im[i] + im[j] : re[i] + re[j], y = two ? re[j] - re[i] : im[i] - im[j];
            const m = Math.sqrt(x * x + y * y) / W, l = Math.log1p(200 * m), d = l - was[i];
            if (d > 0) s += d;
            was[i] = l;
            if (pitch[i] >= 0) tone[g * 12 + pitch[i]] += m;
          }
          flux[b][g] = g < 3 ? 0 : s / Math.max(1, at[b + 1] - at[b]);
        }
      }
      if (f % 400 === 0) { if (onProgress) onProgress(f / n); await new Promise(r => setTimeout(r)); }
    }
    return { n, flux, tone };
  }

  /* Each band is judged against the seconds around it, so a quiet verse counts as much as a loud drop */
  function level(x) {
    const n = x.length, all = quantile(x, 0.98) || 1e-6, m = Math.ceil(n / FPS) + 1, ref = [];
    for (let i = 0; i < m; i++) ref.push(Math.max(0.25 * all, quantile(x.subarray(Math.max(0, i * FPS - 400), Math.min(n, i * FPS + 400)), 0.97)));
    const y = new Float32Array(n);
    for (let f = 0; f < n; f++) { const i = Math.floor(f / FPS), k = f / FPS - i; y[f] = Math.min(1.5, x[f] / (ref[i] * (1 - k) + ref[Math.min(m - 1, i + 1)] * k)); }
    return y;
  }

  /* take away the local average, keep what sticks out */
  function sharpen(x, r) {
    const n = x.length, sum = new Float64Array(n + 1), y = new Float32Array(n);
    for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + x[i];
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n, i + r + 1); y[i] = Math.max(0, x[i] - (sum[b] - sum[a]) / (b - a)); }
    return y;
  }

  const read = (x, t) => { const f = t * FPS, i = Math.floor(f), k = f - i; return i < 0 || i + 1 >= x.length ? 0 : x[i] * (1 - k) + x[i + 1] * k; };

  /* Dynamic programming: the chain of beats that collects the most drum energy while keeping an even step */
  function chain(O, period, tight) {
    const n = O.length, score = new Float32Array(n), from = new Int32Array(n).fill(-1), lo = Math.round(period * 0.6), hi = Math.round(period * 1.6);
    const cost = new Float32Array(hi + 1);
    for (let d = lo; d <= hi; d++) cost[d] = -tight * Math.pow(Math.log(d / period), 2);
    for (let i = 0; i < n; i++) {
      let best = 0, arg = -1;
      for (let d = lo; d <= hi && d <= i; d++) { const v = score[i - d] + cost[d]; if (v > best) { best = v; arg = i - d; } }
      score[i] = O[i] + best; from[i] = arg;
    }
    let end = n - 1; for (let i = Math.max(0, n - Math.round(period * 1.2)); i < n; i++) if (score[i] > score[end]) end = i;
    const out = []; for (let i = end; i >= 0; i = from[i]) out.push(i / FPS);
    return { beats: out.reverse(), score: score[end] };
  }

  function tempos(O) {
    const n = O.length, max = 220, ac = new Float32Array(max * 4 + 2);
    for (let lag = 20; lag < ac.length; lag++) { let s = 0; for (let i = 0; i + lag < n; i++) s += O[i] * O[i + lag]; ac[lag] = s / Math.max(1, n - lag); }
    const A = l => { const i = Math.floor(l), k = l - i; return i + 1 < ac.length ? ac[i] * (1 - k) + ac[i + 1] * k : 0; };
    const list = [];
    for (let bpm = 60; bpm <= 200; bpm += 0.5) {
      const l = 6000 / bpm; let s = 0;
      for (let k = 1; k <= 4; k++) s += Math.max(A(k * l), A(k * l - 1), A(k * l + 1)) / 4;
      list.push({ bpm, s: s * Math.exp(-0.5 * Math.pow(Math.log2(bpm / 125) / 0.75, 2)) });
    }
    const peaks = list.filter((x, i) => (!list[i - 1] || x.s >= list[i - 1].s) && (!list[i + 1] || x.s > list[i + 1].s)).sort((a, b) => b.s - a.s);
    return peaks.slice(0, 6);
  }

  /* the exact speed: how well one steady pulse fits a long stretch of the song */
  function pulseFit(O, bpm, a, b) {
    const w = 2 * Math.PI * bpm / 6000; let x = 0, y = 0;
    for (let i = a; i < b; i++) if (O[i]) { x += O[i] * Math.cos(w * i); y += O[i] * Math.sin(w * i); }
    return [Math.hypot(x, y), Math.atan2(y, x) / w];
  }

  /* moment of the attack near t, to a millisecond: the steepest rise of the loudness */
  function attack(pcm, sr, t, reach) {
    const st = Math.round(sr / 1000), k = Math.round(reach * 1000), a = Math.round(t * sr) - (k + 6) * st, e = [];
    let y = 0;
    for (let i = 0; i < 2 * k + 12; i++) { let s = 0; for (let j = 0; j < st; j++) { const v = pcm[a + i * st + j] || 0; s += v * v; } e.push(Math.sqrt(s / st)); y = Math.max(y, e[i]); }
    if (y < 0.004) return null;
    let best = 0, arg = -1;
    for (let i = 5; i < e.length - 5; i++) {
      const before = (e[i - 1] + e[i - 2] + e[i - 3] + e[i - 4] + e[i - 5]) / 5, after = (e[i] + e[i + 1] + e[i + 2] + e[i + 3] + e[i + 4]) / 5, d = after - before;
      if (d > best) { best = d; arg = i; }
    }
    return best > 0.12 * y ? { t: (a + arg * st) / sr, v: best } : null;
  }

  /* how much a pulse feels like the beat */
  const judge = f => (f.on + 0.4 * f.k + 0.4 * f.c + 1.2 * f.alt + 0.5 * f.altk - 0.5 * f.offc - 0.3 * f.offk) * Math.exp(-0.5 * Math.pow(Math.log2(f.bpm / 130) / 0.9, 2));

  async function findBeats(pcm, sr, onProgress) {
    const none = { bpm: 0, steady: false, beats: [], bar: 0, hits: [] };
    if (pcm.length < sr) return none;
    const { n, flux, tone } = await growth(pcm, sr, onProgress);
    const L = flux.map(level), O = new Float32Array(n), WEIGHT = [0.34, 0.12, 0.12, 0.12, 0.16, 0.14];
    for (let b = 0; b < B; b++) for (let f = 0; f < n; f++) O[f] += WEIGHT[b] * L[b][f];
    if (quantile(O, 0.99) < 1e-3) return none;
    const P = sharpen(O, 20), drums = sharpen(L[0], 20), clap = sharpen(L[3].map((v, i) => Math.min(v, L[4][i])), 20);

    /* several speeds are tried, each with both ways to place it: on the pulse and halfway between */
    const spread = quantile(P, 0.95) || 1, X = P.map(v => Math.min(2, v / spread)), D = n / FPS;
    const top3 = (x, t) => Math.max(read(x, t - 0.01), read(x, t), read(x, t + 0.01), read(x, t + 0.02), read(x, t - 0.02));
    const exact = bpm => { let top = 0, out = bpm; for (const [span, step] of [[bpm * 0.012, 0.04], [0.04, 0.004]]) { const c = out; for (let b = c - span; b <= c + span; b += step) { const v = pulseFit(P, b, 0, n)[0] + pulseFit(P, 2 * b, 0, n)[0]; if (v > top) { top = v; out = b; } } } return out; };
    const speeds = [];
    for (const c of tempos(P).slice(0, 4)) for (const k of [1, 2, 0.5, 1.5, 2 / 3]) { const b = c.bpm * k; if (b >= 68 && b <= 200 && !speeds.some(s => Math.abs(s / b - 1) < 0.02)) speeds.push(b); }
    const tries = [];
    for (const s of speeds) {
      await new Promise(r => setTimeout(r));
      const bpm = exact(s), gap = 60 / bpm, p = ((pulseFit(P, bpm, 0, n)[1] / FPS) % gap + gap) % gap;
      for (const q of [0, 0.5]) {
        let best = null;
        for (let e = -0.12; e <= 0.121; e += 0.02) {
          const start = (((p + (q + e) * gap) % gap) + gap) % gap, k = [0, 0], c = [0, 0], cnt = [0, 0]; let on = 0, offc = 0, offk = 0, m = 0;
          for (let t = start, i = 0; t < D; t += gap, i++) { on += top3(X, t); k[i & 1] += Math.min(1, top3(drums, t)); c[i & 1] += Math.min(1, top3(clap, t)); cnt[i & 1]++; m++; offc += Math.min(1, top3(clap, t + gap / 2)); offk += Math.min(1, top3(drums, t + gap / 2)); }
          if (m < 4) continue;
          const f = { bpm, start, on: on / m, k: (k[0] + k[1]) / m, c: (c[0] + c[1]) / m, alt: Math.abs(c[0] / cnt[0] - c[1] / cnt[1]), altk: Math.abs(k[0] / cnt[0] - k[1] / cnt[1]), offc: offc / m, offk: offk / m };
          if (!best || f.on > best.on) best = f;
        }
        if (best) tries.push(best);
      }
    }
    if (!tries.length) return none;
    tries.forEach(f => { f.v = judge(f); });
    tries.sort((a, b) => b.v - a.v);
    const win = tries[0], bpm = win.bpm, gap = 60 / bpm;

    /* most produced music keeps one exact speed: then a ruler beats any guess, also where the drums are silent */
    let beats = chain(X, 6000 / bpm, 220).beats;
    const got = beats.reduce((s, t) => s + top3(X, t), 0) / Math.max(1, beats.length), steady = win.on > 0.68 * got;
    if (steady) { beats = []; for (let t = win.start; t < D; t += gap) beats.push(t); }

    /* put the beats on the attacks themselves */
    const shift = beats.map(t => { const a = read(P, t) > 0.3 * spread || read(P, t + 0.01) > 0.3 * spread ? attack(pcm, sr, t, 0.035) : null; return a ? a.t - t : null; });
    if (steady) {
      const d = shift.filter(v => v != null), m = d.length > 3 ? median(d) : 0;
      beats = beats.map(t => t + m).filter(t => t >= 0);
    } else beats = beats.map((t, i) => { const d = shift.slice(Math.max(0, i - 2), i + 3).filter(v => v != null); return Math.max(0, t + (d.length ? median(d) : 0)); });

    /* which beat starts the bar: kicks sit on 1 and 3, claps on 2 and 4, chords and sections change on 1 */
    const bar = [0, 0, 0, 0], m = beats.length, chord = beats.map((t, i) => {
      const v = new Float32Array(12), a = Math.floor(t * FPS), b = Math.min(n, Math.floor((beats[i + 1] || t + gap) * FPS)); let s = 1e-9;
      for (let f = a; f < b; f++) for (let k = 0; k < 12; k++) v[k] += tone[f * 12 + k];
      for (const x of v) s += x * x; s = Math.sqrt(s); return v.map(x => x / s);
    });
    const pk = (x, t) => Math.max(read(x, t - 0.01), read(x, t), read(x, t + 0.01), read(x, t + 0.02));
    const power = beats.map((t, i) => { let s = 0, c = 0; for (let f = Math.floor(t * FPS); f < Math.min(n, (beats[i + 1] || t + gap) * FPS); f++) { s += O[f]; c++; } return s / Math.max(1, c); });
    const mean = (x, a, b) => { let s = 0, c = 0; for (let i = Math.max(0, a); i < Math.min(m, b); i++) { s += x[i]; c++; } return c ? s / c : 0; }, all = mean(power, 0, m) || 1;
    for (let i = 1; i < m; i++) {
      let turn = 0; for (let k = 0; k < 12; k++) turn += chord[i][k] * chord[i - 1][k];
      const t = beats[i], k = Math.min(1, pk(drums, t)), c = Math.min(1, pk(clap, t));
      bar[i % 4] += 1.5 * (1 - turn) + 0.5 * k - 0.6 * c + 0.8 * Math.abs(mean(power, i, i + 8) - mean(power, i - 8, i)) / all;
      bar[(i + 2) % 4] += 0.2 * k - 0.6 * c;
    }

    /* loud drum attacks, for people who want cuts on the sounds and not on the count */
    let hits = [];
    for (let f = 2; f < n - 2; f++) {
      if (P[f] < 0.45 * spread) continue;
      let peak = true; for (let k = -7; k <= 7 && peak; k++) if (k && (P[f + k] > P[f] || (k < 0 && P[f + k] === P[f]))) peak = false;
      if (!peak) continue;
      const body = Math.max(pk(drums, f / FPS), pk(clap, f / FPS)), a = attack(pcm, sr, f / FPS, 0.03);
      hits.push({ t: a ? a.t : f / FPS, s: P[f] / spread * (0.35 + 0.65 * Math.min(1, body)) });
    }
    const ref = quantile(hits.map(h => h.s), 0.85) || 1;
    hits.forEach(h => { h.s = Math.min(1, h.s / ref); });
    return { bpm: Math.round(bpm * 100) / 100, steady, beats, bar: bar.indexOf(Math.max(...bar)), hits };
  }

  root.findBeats = findBeats;
  if (typeof module !== 'undefined') module.exports = findBeats;
})(typeof window !== 'undefined' ? window : globalThis);
