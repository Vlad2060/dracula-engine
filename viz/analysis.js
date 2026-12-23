/* Reads a whole track before playback: spectrum bands, beat hits, tempo and the drop.
   analyseTrack(mono Float32Array, sampleRate, onProgress) -> {fps, frames, N, bands, hits:[{t,s}], bpm, drop} */
async function analyseTrack(pcm, sr, onProgress) {
  const W = 2048, FPS = 100, N = 48, frames = Math.max(1, Math.floor(pcm.length / sr * FPS));
  const cos = new Float32Array(W / 2), sin = new Float32Array(W / 2), win = new Float32Array(W), rev = new Uint16Array(W);
  for (let i = 0; i < W; i++) {
    win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / W);
    if (i < W / 2) { cos[i] = Math.cos(2 * Math.PI * i / W); sin[i] = Math.sin(2 * Math.PI * i / W) }
    let r = 0; for (let k = 0; k < 11; k++) r = r << 1 | (i >> k & 1); rev[i] = r;
  }
  const re = new Float32Array(W), im = new Float32Array(W), mag = new Float32Array(W / 2);
  const hz = sr / W, bin = f => Math.min(W / 2 - 1, f / hz);
  const edges = Array.from({ length: N + 1 }, (_, i) => bin(38 * Math.pow(14000 / 38, i / N)));
  const db = new Float32Array(frames * N), flux = [0, 1, 2].map(() => new Float32Array(frames)), low = new Float32Array(frames);
  const zones = [[30, 140], [180, 1800], [2000, 9000]].map(([a, b]) => [Math.max(1, Math.round(bin(a))), Math.round(bin(b))]);
  const hist = [0, 1, 2].map(() => new Float32Array(W / 2));
  for (let f = 0; f < frames; f++) {
    const o = Math.round(f / FPS * sr) - W / 2;
    for (let i = 0; i < W; i++) { re[rev[i]] = (pcm[o + i] || 0) * win[i]; im[i] = 0 }
    for (let s = 2; s <= W; s *= 2) { const h = s / 2, q = W / s;
      for (let i = 0; i < W; i += s) for (let k = 0; k < h; k++) {
        const a = i + k, b = a + h, c = cos[k * q], d = sin[k * q], x = re[b] * c + im[b] * d, y = im[b] * c - re[b] * d;
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y } }
    for (let i = 0; i < W / 2; i++) mag[i] = Math.hypot(re[i], im[i]) / (W / 4);
    for (let b = 0; b < N; b++) { const a = edges[b], z = edges[b + 1]; let m = 0;
      if (z - a < 1.5) { const c = (a + z) / 2, i = Math.floor(c); m = mag[i] + (mag[i + 1] - mag[i]) * (c - i) }
      else for (let i = Math.floor(a); i < z; i++) m = Math.max(m, mag[i]);
      db[f * N + b] = 20 * Math.log10(m + 1e-6) }
    /* flux: how much louder each zone got within the last 30 ms, on a log scale */
    const old = hist[f % 3];
    zones.forEach(([a, z], k) => { let s = 0; for (let i = a; i <= z; i++) s += Math.max(0, Math.log1p(60 * mag[i]) - old[i]); flux[k][f] = s / (z - a + 1) });
    let e = 0; for (let i = zones[0][0]; i <= zones[0][1]; i++) e += mag[i] * mag[i]; low[f] = Math.sqrt(e);
    for (let i = 0; i < W / 2; i++) old[i] = Math.log1p(60 * mag[i]);
    if (f % 400 === 399) { onProgress?.(f / frames); await new Promise(r => setTimeout(r)) }
  }
  const pct = (a, p) => { const s = Float32Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(p * s.length))] || 0 };

  /* onset curve: bass leads, claps support, hats alone stay below the threshold */
  /* each zone is measured against the seconds around it, so hits in quieter parts count too */
  const O = new Float32Array(frames), STEP = 100, scale = flux.map(x => { const all = pct(x, .985) || 1, n = Math.ceil(frames / STEP) + 1, at = [];
    for (let i = 0; i < n; i++) at.push(Math.max(.3 * all, pct(x.subarray(Math.max(0, i * STEP - 300), Math.min(frames, i * STEP + 300)), .97)));
    return f => { const q = Math.min(n - 1.001, f / STEP), i = q | 0; return at[i] + (at[i + 1] - at[i]) * (q - i) } });
  for (let f = 0; f < frames; f++) O[f] = .62 * Math.min(1.3, flux[0][f] / scale[0](f)) + .14 * Math.min(1.3, flux[1][f] / scale[1](f)) + .24 * Math.min(1.3, flux[2][f] / scale[2](f));
  const pre = new Float64Array(frames + 1); for (let f = 0; f < frames; f++) pre[f + 1] = pre[f] + O[f];
  const mean = (a, b) => { a = Math.max(0, a); b = Math.min(frames, b); return (pre[b] - pre[a]) / Math.max(1, b - a) };
  let hits = [];
  for (let f = 1; f < frames - 1; f++) {
    if (O[f] < .24 || O[f] < mean(f - 50, f + 50) * 1.15) continue;
    let top = true; for (let k = -6; k <= 6 && top; k++) if (k && (O[f + k] || 0) > O[f] || k < 0 && O[f + k] === O[f]) top = false;
    if (!top) continue;
    /* a hit with neither bass nor a clap behind it is melody: keep it small */
    const near = k => Math.max(flux[k][f - 1] || 0, flux[k][f], flux[k][f + 1] || 0) / scale[k](f), w = near(0) > .35 ? 1 : near(2) > .6 ? .8 : .4;
    hits.push({ t: Math.max(0, f / FPS - .008), s: Math.min(1, O[f]) * w });
  }

  /* tempo: autocorrelation of the onset curve, then a fine search over the whole track */
  let bpm = 0, phase = 0, best = 0;
  if (hits.length > 7) {
    for (let lag = 33; lag <= 86; lag++) { let s = 0; for (let f = 0; f + 2 * lag < frames; f++) s += O[f] * (O[f + lag] + .5 * O[f + 2 * lag]);
      s *= Math.exp(-.5 * Math.pow(Math.log2(6000 / lag / 128) / .9, 2)); if (s > best) { best = s; bpm = 6000 / lag } }
    const fit = b => { const q = 15 / b; let x = 0, y = 0; for (const h of hits) { const a = 2 * Math.PI * h.t / q; x += h.s * Math.cos(a); y += h.s * Math.sin(a) } return [Math.hypot(x, y), Math.atan2(y, x) / (2 * Math.PI) * q] };
    /* swung patterns fool autocorrelation by 2:3 or 3:4, so test the relatives against the sixteenth grid */
    let top = 0, score = 0; const b0 = bpm;
    for (const m of [1, 2 / 3, 3 / 2, 3 / 4, 4 / 3, 2, .5]) { const c = b0 * m; if (c < 78 || c > 182) continue;
      for (let b = c * .985; b <= c * 1.015; b += .01) { const [v, p] = fit(b), w = v * Math.exp(-.5 * Math.pow(Math.log2(b / 130) / 1.1, 2)); if (w > score) { score = w; top = v; bpm = b; phase = p } } }
    const total = hits.reduce((s, h) => s + h.s, 0), q = 15 / bpm;
    /* hits off the sixteenth grid are usually noise, so they count for less */
    if (top / total > .5) for (const h of hits) { const d = Math.abs((h.t - phase) / q - Math.round((h.t - phase) / q)) * q; if (d > .03) h.s *= .55 }
  }
  /* two hits closer than 110 ms read as jitter: keep the stronger */
  hits = hits.filter((h, i) => !hits.some((k, j) => j !== i && Math.abs(k.t - h.t) < .11 && (k.s > h.s || k.s === h.s && j < i)));
  const ref = pct(hits.map(h => h.s), .8) || 1, raw = hits.map(h => h.s);
  hits.forEach((h, i) => { const near = raw.filter((_, j) => Math.abs(hits[j].t - h.t) < 3); h.s = Math.min(1, raw[i] / Math.max(.6 * ref, pct(near, .8))) });

  /* bars: each band is scaled to its own range in this track, so loud masters still move */
  const bands = new Uint8Array(frames * N), col = new Float32Array(frames), lvl = new Float32Array(frames * N), tops = [];
  for (let b = 0; b < N; b++) { for (let f = 0; f < frames; f++) col[f] = db[f * N + b]; tops.push([pct(col, .3), pct(col, .985)]) }
  const loud = Math.max(...tops.map(x => x[1]));
  tops.forEach(([lo, hi], b) => { hi = Math.max(hi, loud - 50); lo = Math.max(Math.min(lo, hi - 14), hi - 34); for (let f = 0; f < frames; f++) lvl[f * N + b] = Math.pow(Math.max(0, Math.min(1, (db[f * N + b] - lo) / (hi - lo))), 1.7) });
  const held = new Float32Array(N);
  for (let f = 0; f < frames; f++) for (let b = 0; b < N; b++) { const i = f * N + b, v = .5 * lvl[i] + .25 * lvl[f * N + Math.max(0, b - 1)] + .25 * lvl[f * N + Math.min(N - 1, b + 1)];
    held[b] = Math.max(v, held[b] * .905); bands[i] = held[b] * 255 }

  /* the drop: where bass and hits rise most against the seconds before */
  const act = new Float64Array(frames + 1), lm = pct(low, .95) || 1; for (let f = 0; f < frames; f++) act[f + 1] = act[f] + Math.min(1, low[f] / lm) + 2 * O[f];
  const avg = (a, b) => { a = Math.max(0, a); b = Math.min(frames, b); return b > a ? (act[b] - act[a]) / (b - a) : 0 };
  let drop = 0, dv = -1; for (const h of hits) { const f = Math.round(h.t * FPS); if (f > frames - 800) break; const v = avg(f, f + 400) - .8 * avg(f - 300, f) + .25 * h.s; if (v > dv) { dv = v; drop = h.t } }
  return { fps: FPS, frames, N, bands, hits, bpm: Math.round(bpm * 10) / 10, drop };
}
if (typeof module !== 'undefined') module.exports = analyseTrack;
