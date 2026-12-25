/* Everything that is worked out from the picture once: who is the figure, what is behind it, which colours lead.
   Masks are canvases where the alpha of a pixel says how much it belongs to the figure. */
(function () {
  'use strict';
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ctx = c => c.getContext('2d', { willReadFrequently: true });
  const script = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = u; e.onload = ok; e.onerror = () => { e.remove(); no(Error('lib')); }; document.head.append(e); });
  /* the libraries are stored packed inside .js files, so the page also works when opened straight from a folder */
  const unpack = async s => { const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); };
  let net;
  const model = () => net ??= (async () => {
    await Promise.all(['lib/ort.js', 'lib/ort-wasm.js', 'lib/u2netp.js'].map(script));
    const O = window.ort; O.env.wasm.numThreads = 1; O.env.wasm.proxy = false; O.env.wasm.wasmBinary = (await unpack(window.PACK_ORT)).buffer; window.PACK_ORT = null;
    const s = await O.InferenceSession.create(await unpack(window.PACK_U2NETP), { executionProviders: ['wasm'] }); window.PACK_U2NETP = null; return s;
  })().catch(e => { net = null; throw e; });

  /* looks for the figure by itself. sure: false means the network hesitated and the person should outline it */
  async function findFigure(pic) {
    const s = await model(), n = 320, c = mk(n, n), g = ctx(c); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data, x = new Float32Array(3 * n * n), M = [.485, .456, .406], D = [.229, .224, .225]; let top = 1;
    for (let i = 0; i < d.length; i++) if (i % 4 < 3 && d[i] > top) top = d[i];
    for (let i = 0; i < n * n; i++) for (let k = 0; k < 3; k++) x[k * n * n + i] = (d[i * 4 + k] / top - M[k]) / D[k];
    const r = await s.run({ [s.inputNames[0]]: new window.ort.Tensor('float32', x, [1, 3, n, n]) }), y = r[s.outputNames[0]].data;
    let on = 0, vague = 0; const im = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const v = y[i]; if (v > .5) on++; if (v > .15 && v < .85) vague++; const a = Math.max(0, Math.min(1, (v - .25) / .5)); im.data[i * 4 + 3] = a * 255; }
    g.putImageData(im, 0, 0);
    const area = on / n / n, sure = area > .03 && area < .92 && vague < on * .6, k = 1024 / Math.max(pic.width, pic.height), m = mk(Math.round(pic.width * k), Math.round(pic.height * k)), mg = ctx(m);
    mg.imageSmoothingQuality = 'high'; mg.drawImage(c, 0, 0, m.width, m.height); if (sure) sharpen(pic, m);
    return { mask: m, sure };
  }

  function box(a, w, h, r) {   // box blur of a Float32Array, in place
    const t = new Float32Array(Math.max(w, h)), run = (o, n, st) => { let s = 0; for (let i = -r; i <= r; i++) s += a[o + Math.max(0, Math.min(n - 1, i)) * st]; for (let i = 0; i < n; i++) { t[i] = s / (2 * r + 1); s += a[o + Math.min(n - 1, i + r + 1) * st] - a[o + Math.max(0, i - r) * st]; } for (let i = 0; i < n; i++) a[o + i * st] = t[i]; };
    for (let y = 0; y < h; y++) run(y * w, w, 1); for (let x = 0; x < w; x++) run(x, h, w); return a;
  }
  /* guided filter: pulls the network's coarse edge onto the real edge in the picture */
  function sharpen(pic, m) {
    const w = m.width, h = m.height, c = mk(w, h), g = ctx(c); g.drawImage(pic, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, mg = ctx(m), im = mg.getImageData(0, 0, w, h), n = w * h, I = new Float32Array(n), p = new Float32Array(n), Ip = new Float32Array(n), II = new Float32Array(n), r = 7;
    for (let i = 0; i < n; i++) { I[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; p[i] = im.data[i * 4 + 3] / 255; Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
    const mI = box(Float32Array.from(I), w, h, r), mp = box(p, w, h, r); box(Ip, w, h, r); box(II, w, h, r);
    for (let i = 0; i < n; i++) { const a = (Ip[i] - mI[i] * mp[i]) / (II[i] - mI[i] * mI[i] + .0015); Ip[i] = a; II[i] = mp[i] - a * mI[i]; }
    box(Ip, w, h, r); box(II, w, h, r);
    for (let i = 0; i < n; i++) im.data[i * 4 + 3] = Math.max(0, Math.min(1, (Ip[i] * I[i] + II[i] - .5) * 1.6 + .5)) * 255;
    mg.putImageData(im, 0, 0);
  }

  /* a hand-drawn loop, points 0..1: every point slides a little across the line to the strongest edge nearby,
     while neighbours must stay together, so a shaky finger still follows the shoulder */
  function snap(pic, pts) {
    const k = 700 / Math.max(pic.width, pic.height), w = Math.round(pic.width * k), h = Math.round(pic.height * k), c = mk(w, h), g = ctx(c); g.drawImage(pic, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data, L = [0, 1, 2].map(q => { const a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + q] / 255; return box(a, w, h, 1); });
    const at = (a, x, y) => a[Math.max(0, Math.min(h - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(x)))];
    const src = pts.map(p => [p[0] * w, p[1] * h]), len = [0]; for (let i = 0; i < src.length; i++) { const a = src[i], b = src[(i + 1) % src.length]; len.push(len[i] + Math.hypot(a[0] - b[0], a[1] - b[1])); }
    const total = len[src.length], n = Math.max(24, Math.min(360, Math.round(total / 6))), P = []; let j = 0;
    for (let i = 0; i < n; i++) { const s = total * i / n; while (len[j + 1] < s) j++; const a = src[j], b = src[(j + 1) % src.length], f = (s - len[j]) / Math.max(1e-6, len[j + 1] - len[j]); P.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
    const R = 11, K = 2 * R + 1, N = P.map((_, i) => { const a = P[(i + n - 2) % n], b = P[(i + 2) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const cost = P.map((p, i) => Float32Array.from({ length: K }, (_, q) => { const o = q - R, x = p[0] + N[i][0] * o, y = p[1] + N[i][1] * o; let e = 0; for (const a of L) e = Math.max(e, Math.abs(at(a, x + N[i][0] * 2, y + N[i][1] * 2) - at(a, x - N[i][0] * 2, y - N[i][1] * 2)));
      return (x < 3 || y < 3 || x > w - 4 || y > h - 4 ? 0 : -Math.min(e, .6)) + .0016 * o * o; }));
    let best = cost[0].slice(); const from = [];
    for (let i = 1; i < n; i++) { const next = new Float32Array(K), f = new Int8Array(K); for (let q = 0; q < K; q++) { let m = 1e9; for (let e = Math.max(0, q - 3); e <= Math.min(K - 1, q + 3); e++) { const v = best[e] + .035 * (q - e) * (q - e); if (v < m) { m = v; f[q] = e; } } next[q] = m + cost[i][q]; } best = next; from.push(f); }
    let q = best.indexOf(Math.min(...best)); const off = new Array(n); for (let i = n - 1; i >= 0; i--) { off[i] = q - R; if (i) q = from[i - 1][q]; }
    return P.map((p, i) => { const o = (off[(i + n - 1) % n] + 2 * off[i] + off[(i + 1) % n]) / 4; return [(p[0] + N[i][0] * o) / w, (p[1] + N[i][1] * o) / h]; });
  }
  function fromLoop(pic, pts) {
    const k = 1024 / Math.max(pic.width, pic.height), m = mk(Math.round(pic.width * k), Math.round(pic.height * k)), g = ctx(m), n = pts.length, X = i => pts[(i + n) % n][0] * m.width, Y = i => pts[(i + n) % n][1] * m.height;
    g.beginPath(); g.moveTo((X(-1) + X(0)) / 2, (Y(-1) + Y(0)) / 2); for (let i = 0; i < n; i++) g.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2); g.fill(); return m;
  }

  /* what the renderer needs: the mask with a wide halo, the picture without the figure, the figure's box */
  function layers(pic, mask) {
    const w = 512, h = Math.max(8, Math.round(512 * pic.height / pic.width)), n = w * h, empty = { mask: mk(2, 2), plate: pic, box: null };
    if (!mask) return empty;
    const c = mk(w, h), g = ctx(c); g.drawImage(mask, 0, 0, w, h); const md = g.getImageData(0, 0, w, h).data, a = new Float32Array(n);
    let x0 = w, y0 = h, x1 = -1, y1 = -1, on = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = a[y * w + x] = md[(y * w + x) * 4 + 3] / 255; if (v > .5) { on++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
    if (on < n * .002) return empty;
    // halo
    const halo = Float32Array.from(a); for (let i = 0; i < 3; i++) box(halo, w, h, 14);
    const W = mask.width, H = mask.height, fine = mk(W, H), fg = ctx(fine), hc = mk(w, h), hg = ctx(hc), hi = hg.createImageData(w, h);
    for (let i = 0; i < n; i++) { hi.data[i * 4 + 1] = halo[i] * 255; hi.data[i * 4 + 3] = 255; } hg.putImageData(hi, 0, 0); fg.drawImage(hc, 0, 0, W, H);
    const fi = fg.getImageData(0, 0, W, H), mm = ctx(mask).getImageData(0, 0, W, H).data, soft = new Float32Array(W * H); for (let i = 0; i < soft.length; i++) soft[i] = mm[i * 4 + 3]; box(soft, W, H, 1);
    for (let i = 0; i < soft.length; i++) { fi.data[i * 4] = soft[i]; fi.data[i * 4 + 3] = 255; } fg.putImageData(fi, 0, 0);
    // behind the figure: colours flow in from around it. Only a narrow rim of this is ever seen
    const grown = Float32Array.from(a, v => v > .08 ? 1 : 0); box(grown, w, h, 5);
    const pc = mk(w, h), pg = ctx(pc); pg.drawImage(pic, 0, 0, w, h); const pi = pg.getImageData(0, 0, w, h);
    const fill = (d, m, w, h) => {           // d: rgb floats weighted by m
      if (w < 2 && h < 2 || w < 2 || h < 2) { const o = new Float32Array(w * h * 3); for (let i = 0; i < w * h; i++) for (let k = 0; k < 3; k++) o[i * 3 + k] = m[i] ? d[i * 3 + k] / m[i] : 40; return o; }
      const W = Math.ceil(w / 2), H = Math.ceil(h / 2), D = new Float32Array(W * H * 3), M = new Float32Array(W * H);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, j = (y >> 1) * W + (x >> 1); M[j] += m[i]; for (let k = 0; k < 3; k++) D[j * 3 + k] += d[i * 3 + k]; }
      for (let j = 0; j < M.length; j++) if (M[j] > 1) { for (let k = 0; k < 3; k++) D[j * 3 + k] /= M[j]; M[j] = 1; }
      const lo = fill(D, M, W, H), o = new Float32Array(w * h * 3);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, u = Math.max(0, Math.min(W - 1, (x - .5) / 2)), v = Math.max(0, Math.min(H - 1, (y - .5) / 2)), a = Math.floor(u), b = Math.floor(v), A = Math.min(W - 1, a + 1), B = Math.min(H - 1, b + 1), p = u - a, q = v - b;
        for (let k = 0; k < 3; k++) { const z = (lo[(b * W + a) * 3 + k] * (1 - p) + lo[(b * W + A) * 3 + k] * p) * (1 - q) + (lo[(B * W + a) * 3 + k] * (1 - p) + lo[(B * W + A) * 3 + k] * p) * q; o[i * 3 + k] = d[i * 3 + k] + z * (1 - Math.min(1, m[i])); } }
      return o;
    };
    const m0 = grown.map(v => v > .02 ? 0 : 1), d0 = new Float32Array(n * 3); for (let i = 0; i < n; i++) if (m0[i]) for (let k = 0; k < 3; k++) d0[i * 3 + k] = pi.data[i * 4 + k];
    const o = fill(d0, m0, w, h); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) pi.data[i * 4 + k] = o[i * 3 + k]; pi.data[i * 4 + 3] = Math.min(1, grown[i] * 1.6) * 255; }
    pg.putImageData(pi, 0, 0); const plate = mk(pic.width, pic.height), q = ctx(plate); q.drawImage(pic, 0, 0); q.imageSmoothingQuality = 'high'; q.drawImage(pc, 0, 0, plate.width, plate.height);
    return { mask: fine, plate, box: [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h] };
  }

  const hsv = (r, g, b) => { const M = Math.max(r, g, b), d = M - Math.min(r, g, b), h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, M ? d / M : 0, M]; };
  const rgb = (h, s, v) => [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); });
  /* the two colours that lead in the picture, bright enough to glow */
  function palette(pic) {
    const c = mk(72, 72), g = ctx(c); g.drawImage(pic, 0, 0, 72, 72); const d = g.getImageData(0, 0, 72, 72).data, H = new Float32Array(36); let sum = 0;
    for (let i = 0; i < d.length; i += 4) { const [h, s, v] = hsv(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255), w = s * s * v; H[Math.floor(h / 10) % 36] += w; sum += w; }
    if (sum < 72 * 72 * .012) return [[.82, .84, .9], [.62, .68, .8]];       // a black and white cover stays black and white
    const S = H.map((_, i) => H[(i + 35) % 36] * .6 + H[i] + H[(i + 1) % 36] * .6), top = S.indexOf(Math.max(...S)); let two = -1;
    for (let i = 0; i < 36; i++) { const far = Math.min((i - top + 36) % 36, (top - i + 36) % 36); if (far >= 5 && S[i] > S[top] * .07 && (two < 0 || S[i] > S[two])) two = i; }
    const mean = i => { let x = 0, y = 0; for (let k = -1; k < 2; k++) { const j = (i + k + 36) % 36, a = (j * 10 + 5) * Math.PI / 180; x += Math.cos(a) * H[j]; y += Math.sin(a) * H[j]; } return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; }, h1 = mean(top);
    const warm = h1 < 70 || h1 > 330;
    return [rgb(h1, .97, 1), two < 0 ? rgb((h1 + (warm ? 12 : 340)) % 360, .85, 1) : rgb(mean(two), .85, 1)];
  }
  window.Cut = { findFigure, snap, fromLoop, layers, palette, mk, ctx };
})();
