{
  'use strict';
  const $ = id => document.getElementById(id), { mk, ctx } = Cut, phone = matchMedia('(pointer:coarse)').matches;
  const S = { ratio: '16:9', q: '1080', fps: phone ? '30' : '60', len: 'all', card: '1', fire: 1, lines: 1, stars: 1, sparks: 1, fringe: 1, shake: 1, move: 1, applemusic: 1, spotify: 1, youtube: 1, soundcloud: 1 };
  if (location.hash.startsWith('#in-')) document.documentElement.classList.add('inside');       // opened as a tab of Dracula Engine
  addEventListener('message', e => { if (e.source === parent && e.data?.dePause && src) stop(); });
  const KEEP = 'dracula-cover', FIELDS = ['power', 'sens', 'zoom', 'cardText'];
  try { const o = JSON.parse(localStorage[KEEP] || '{}'); for (const k in S) if (typeof o[k] === typeof S[k]) S[k] = o[k]; for (const k of FIELDS) if (o[k] != null) $(k).value = o[k]; } catch (e) {}
  const keep = () => { try { localStorage[KEEP] = JSON.stringify({ ...S, ...Object.fromEntries(FIELDS.map(k => [k, $(k).value])) }); } catch (e) {} };
  const say = (t, bad) => { $('msg').textContent = t; $('msg').classList.toggle('bad', !!bad); };
  const fmt = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;

  /* ---- drawing ---- */
  let fx, art = null, mask = null, glows = [], colours = [[1, .35, 0], [1, .55, 0]], dirty = true, sizeKey = '';
  const cv = $('cv');
  const dims = q => { const [a, b] = S.ratio.split(':').map(Number), k = q / Math.min(a, b); return [a, b].map(v => Math.round(v * k / 2) * 2); };
  function resize(q) { const [w, h] = dims(q); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } makeCard(w, h); dirty = true; }
  const viewSize = () => resize(phone ? 540 : 720);
  function show() { const r = Cut.layers(art, mask); fx.picture(art, r.mask, r.plate, r.box); dirty = true; return !!r.box; }
  let fonts = Promise.resolve();
  if (self.FontFace) fonts = Promise.all(CARD.fonts.map(([r, d]) => new FontFace('Card', `url(data:font/woff2;base64,${d})`, { unicodeRange: r, weight: '500' }).load().then(f => document.fonts.add(f)))).catch(() => {});
  /* the closing card: text at the top, platforms at the bottom */
  function makeCard(w = cv.width, h = cv.height) {
    if (S.card !== '1') return;
    const c = mk(w, h), g = ctx(c), k = Math.min(w, h) / 1080, x = 130 * k * (w > h ? 1 : .62), lines = $('cardText').value.split('\n').slice(0, 5); let f = 128 * k;
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; const font = () => { g.font = `500 ${f}px Card, Montserrat, sans-serif`; if ('letterSpacing' in g) g.letterSpacing = -.04 * f + 'px'; }; font();
    const wide = Math.max(1, ...lines.map(l => g.measureText(l).width)); f *= Math.min(1, (w - 2 * x) / wide); font();
    lines.forEach((l, i) => g.fillText(l, x, 118 * k + f * (.86 + i * .9)));
    const on = Object.keys(CARD.icons).filter(n => S[n]), d = Math.min(152 * k, (w - 2 * x) / (on.length * 1.37 || 1)), y = h - 92 * k - d;
    on.forEach((n, i) => { const X = x + i * d * 1.37; g.fillStyle = '#fff'; g.beginPath(); g.arc(X + d / 2, y + d / 2, d / 2, 0, 7); g.fill(); g.save(); const s = d * .55; g.translate(X + (d - s) / 2, y + (d - s) / 2); g.scale(s / 24, s / 24); g.fillStyle = '#150a08'; g.fill(new Path2D(CARD.icons[n])); g.restore(); });
    fx.card(c);
  }

  /* ---- sound ---- */
  let ac, buf = null, levels = null, E = null, peaks = [], src = null, t0 = 0, demoOn = true;
  const audio = () => ac ??= new (self.AudioContext || self.webkitAudioContext)();
  /* what the picture follows, 100 times a second: bass, claps, loudness, sudden hits, and time pushed forward by the music */
  function curves() {
    const n = levels.n, F = 100, B = new Float32Array(n), C = new Float32Array(n), L = new Float32Array(n), H = new Float32Array(n), T = new Float32Array(n), f = follow(levels, { on: 'bass', smooth: 'mid', sens: +$('sens').value });
    const pct = (a, p) => { const s = Float32Array.from(a).sort(); return s[Math.min(n - 1, Math.floor(n * p))]; }, mean = (a, r) => { const o = new Float32Array(n), c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + a[i]; for (let i = 0; i < n; i++) { const x = Math.max(0, i - r), y = Math.min(n, i + r + 1); o[i] = (c[y] - c[x]) / (y - x); } return o; };
    const env = (x, rel) => { let v = 0; const u = 1 - Math.exp(-1 / (F * .012)), d = 1 - Math.exp(-1 / (F * rel)); return x.map(q => v += (q - v) * (q > v ? u : d)); };
    const loud = mean(levels.full, 40), lo = pct(loud, .08), hi = pct(loud, .85); for (let i = 0; i < n; i++) L[i] = hi < 1e-4 ? 0 : hi - lo < hi * .08 ? 1 : Math.max(0, Math.min(1, (loud[i] - lo) / (hi - lo)));
    for (let i = 0; i < n; i++) B[i] = Math.min(1, f.at(i / F));
    const cm = mean(levels.clap, 25), cr = levels.clap.map((v, i) => Math.max(0, v - cm[i])), c96 = pct(cr, .96) || 1; C.set(env(cr.map(v => Math.pow(Math.min(1, v / c96), 1.4)), .09));
    H.set(env(B.map((v, i) => Math.min(1, Math.max(0, v - (i > 9 ? B[i - 10] : 0)) * 1.6)), .1)); for (let i = 0; i < n; i++) H[i] *= .35 + .65 * L[i];
    let s = 0; for (let i = 0; i < n; i++) { s += (.35 + .5 * L[i] + 2.2 * B[i] * (.3 + .7 * L[i])) / F; T[i] = s; }
    E = { n, B, C, L, H, T }; dirty = true;
  }
  const at = (a, t) => { const f = Math.max(0, Math.min(E.n - 1.001, t * 100)), i = Math.floor(f); return a[i] + ((a[i + 1] ?? a[i]) - a[i]) * (f - i); };
  function load(b) {
    const n = b.length, m = new Float32Array(n), N = b.numberOfChannels; for (let c = 0; c < N; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) m[i] += d[i] / N; }
    buf = b; levels = soundLevels(m, b.sampleRate); peaks = Array.from({ length: 140 }, (_, i) => { let v = 0; for (let j = Math.floor(i * levels.n / 140); j < (i + 1) * levels.n / 140; j++) v = Math.max(v, levels.full[j] || 0); return v; });
    curves(); $('start').value = 0; range();
  }
  const clip = () => { const D = buf ? buf.duration : 1, d = S.len === 'all' ? D : Math.min(D, +S.len), s = S.len === 'all' ? 0 : Math.min(+$('start').value, D - d); return { s, d }; };
  function range() {
    const D = buf ? buf.duration : 1, l = clip(), a = $('start'); a.max = Math.max(.1, D - l.d); a.disabled = S.len === 'all' || D <= l.d;
    $('sLbl').textContent = S.len === 'all' ? `Увесь трек, ${fmt(D)}` : `Від ${fmt(l.s)} до ${fmt(l.s + l.d)}`;
    const w = $('wave'), r = Math.min(2, devicePixelRatio || 1); w.width = w.clientWidth * r; w.height = 64 * r; const g = w.getContext('2d'), top = Math.max(...peaks, 1e-6), W = w.width / peaks.length;
    peaks.forEach((p, i) => { const t = (i + .5) / peaks.length * D, h = Math.max(2, p / top * w.height * .84); g.fillStyle = t >= l.s && t <= l.s + l.d ? '#ff6b7f' : '#4a4258'; g.fillRect(i * W, (w.height - h) / 2, W * .66, h); });
    dirty = true;
  }
  function stop() { if (src) { src.onended = null; try { src.stop(); } catch (e) {} src.disconnect(); src = null; } $('play').textContent = 'Грати'; $('bar').firstChild.style.width = 0; dirty = true; }
  async function start() {
    audio(); if (ac.state !== 'running') await ac.resume(); stop(); const l = clip(), n = ac.createBufferSource(), v = ac.createGain(); n.buffer = buf; n.connect(v).connect(ac.destination); t0 = ac.currentTime + .06; fades(v.gain, t0, l.d); n.start(t0, l.s, l.d); n.onended = () => { if (src === n) stop(); }; src = n; $('play').textContent = 'Стоп';
  }
  const fades = (g, t, d) => { const o = Math.min(2.5, d / 4); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + .05); g.setValueAtTime(1, t + d - o); g.linearRampToValueAtTime(0, t + d); };
  /* a short beat, so there is something to see before a track is added */
  async function demo() {
    const sr = 44100, o = new OfflineAudioContext(1, sr * 20, sr), q = 60 / 130; const hit = (t, a, b, d, v, type = 'sine') => { const s = o.createOscillator(), g = o.createGain(); s.type = type; s.frequency.setValueAtTime(a, t); s.frequency.exponentialRampToValueAtTime(b, t + d * .5); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(g).connect(o.destination); s.start(t); s.stop(t + d); };
    const nb = o.createBuffer(1, sr * .2, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    for (let i = 0; i * q / 2 < 19.4; i++) { const t = i * q / 2; if ([0, 3, 6, 10, 13].includes(i % 16)) hit(t, 150, 43, .42, .8); const s = o.createBufferSource(), a = o.createGain(), f = o.createBiquadFilter(), sn = i % 8 === 4; s.buffer = nb; f.type = 'highpass'; f.frequency.value = sn ? 1500 : 7500; a.gain.setValueAtTime(sn ? .4 : .1, t); a.gain.exponentialRampToValueAtTime(.001, t + (sn ? .18 : .05)); s.connect(f).connect(a).connect(o.destination); s.start(t);
      if (i % 2 === 0) { const n = [440, 440, 523.3, 392, 440, 329.6, 392, 349.2][(i / 2) % 8]; hit(t, n, n * .999, .3, .12, 'square'); } }
    return o.startRendering();
  }

  function paint(t, i, still) {
    const l = clip(), T = l.s + t, p = +$('power').value, B = Math.min(1.3, at(E.B, T) * p), L = at(E.L, T), len = Math.min(5, l.d * .3), end = S.card === '1' && !still ? t - (l.d - len) : 0;
    fx.draw({ t, tt: at(E.T, T) - at(E.T, l.s), frame: i, b: B * (.3 + .7 * L), l: L, c: at(E.C, T) * L * p, h: still ? 0 : Math.min(1.2, at(E.H, T) * p), c1: colours[0], c2: colours[1], fire: S.fire, lines: S.lines, stars: S.stars, sparks: S.sparks, fringe: S.fringe, shake: S.shake, move: S.move, zoom: +$('zoom').value * (S.ratio === '9:16' ? 1.15 : 1), glows, end, open: still ? 1 : t / .9, rest: still || S.card !== '1' ? 9 : l.d - t });
  }
  let job = null, editing = false;
  function loop() {
    requestAnimationFrame(loop); if (job || editing || !E || !art) return;
    if (src) { const l = clip(), t = Math.max(0, Math.min(l.d, ac.currentTime - t0)); paint(t, Math.round(t * 60)); $('bar').firstChild.style.width = t / l.d * 100 + '%'; dirty = true; }
    else if (dirty) { dirty = false; const l = clip(); let a = l.s, m = -1; for (let i = Math.floor(l.s * 100); i < Math.min(E.n, (l.s + Math.min(l.d, 30)) * 100); i++) if (E.B[i] * E.L[i] > m + .02) { m = E.B[i] * E.L[i]; a = i / 100; } const t = Math.min(l.d, Math.max(0, a - l.s + .1)); paint(t, 7, true); }
  }

  /* ---- the picture and its figure ---- */
  let turn = 0;
  const open = async f => { const u = URL.createObjectURL(f); try { const i = new Image; i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 5000); } };
  function setArt(i) { const w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, k = Math.min(1, 2048 / Math.max(w, h)), c = mk(Math.round(w * k), Math.round(h * k)), g = ctx(c); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); art = c; takeColours(); }
  const hex = c => '#' + c.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  function takeColours() { colours = Cut.palette(art); $('c1').value = hex(colours[0]); $('c2').value = hex(colours[1]); dirty = true; }
  async function findIt() {
    const me = ++turn, a = art; say('Шукаю персонажа…'); $('auto').disabled = true; await new Promise(r => setTimeout(r, 60));
    try { const r = await Cut.findFigure(a); if (me !== turn) return; mask = r.sure ? r.mask : null; show();
      say(r.sure ? 'Персонажа вирізано. Натисни «Грати», а якщо край неточний, обведи його вручну.' : 'Тут персонажа не видно чітко. Натисни «Обвести вручну» і проведи навколо нього, або залиш як є: рухатиметься вся картинка.', !r.sure); }
    catch (e) { if (me === turn) { mask = null; show(); say('Не вдалося знайти персонажа автоматично. Обведи його вручну.', 1); } console.error(e); }
    finally { $('auto').disabled = false; }
  }
  async function addPic(f) { let i; try { i = await open(f); } catch (e) { return say('Не вдалося відкрити картинку. Спробуй JPG або PNG.', 1); } stop(); setArt(i); mask = null; glows = []; show(); $('pName').textContent = cut(f.name, 34); $('pName').parentNode.classList.add('has'); await findIt(); }
  let songTurn = 0;
  async function addTrack(f) {
    const me = ++songTurn; stop(); say('Читаю трек…');
    try { audio(); const b = await ac.decodeAudioData(await f.arrayBuffer()); if (me !== songTurn) return; load(b); demoOn = false; $('tName').textContent = cut(f.name, 34); $('tName').parentNode.classList.add('has'); say(`Трек готовий, ${fmt(b.duration)}.`); }
    catch (e) { if (me === songTurn) say('Не вдалося прочитати цей трек. Спробуй MP3 або WAV.', 1); }
  }
  $('pic').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) addPic(f); };
  $('track').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) addTrack(f); };
  let over = 0;
  addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); clearTimeout(over); over = setTimeout(() => document.body.classList.remove('over'), 200); });
  addEventListener('drop', async e => { e.preventDefault(); if (job || editing) return; const fs = [...e.dataTransfer.files], p = fs.find(f => /^image\//.test(f.type)), t = fs.find(f => /^(audio|video)\//.test(f.type) || /\.(mp3|wav|m4a|aac|flac|ogg)$/i.test(f.name)); if (t) await addTrack(t); if (p) await addPic(p); if (!p && !t) say('Кинь сюди картинку або трек.', 1); });
  $('auto').onclick = findIt;
  $('none').onclick = () => { turn++; mask = null; glows = glows.map(g => [g[0], g[1], 0, g[3]]); show(); say('Рухатиметься вся картинка разом.'); };

  /* ---- outlining by hand ---- */
  const ed = $('ed'), TOOLS = [['loop', 'Обвести'], ['add', 'Домалювати'], ['del', 'Стерти'], ['glow', 'Блиск']], HELP = { loop: 'Проведи навколо персонажа одним рухом. Лінія сама притягнеться до краю.', add: 'Замалюй те, що має належати персонажу.', del: 'Зітри зайве.', glow: 'Торкнись очей чи прикраси, і вони спалахуватимуть під бас. Торкнись ще раз, щоб прибрати.' };
  let tool = 'loop', M, G, line = [], past = [], down = false;
  const pickTool = t => { tool = t; $('tools').replaceChildren(...TOOLS.map(([k, n]) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', k === t); b.onclick = () => pickTool(k); return b; })); $('brushL').hidden = t !== 'add' && t !== 'del'; say(HELP[t]); };
  function edDraw() {
    const g = ed.getContext('2d'), w = ed.width, h = ed.height, k = w / 100; g.globalAlpha = 1; g.drawImage(art, 0, 0, w, h);
    const c = mk(w, h), q = ctx(c); q.fillStyle = 'rgba(8,4,14,.68)'; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'destination-out'; q.drawImage(M, 0, 0, w, h); g.drawImage(c, 0, 0);
    if (line.length > 1) { for (const [s, l] of [['#000', 6], ['#ff6b7f', 3]]) { g.strokeStyle = s; g.lineWidth = l * k / 8; g.lineJoin = 'round'; g.beginPath(); line.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * w, p[1] * h)); g.stroke(); } }
    for (const [x, y] of G) { g.strokeStyle = '#fff'; g.lineWidth = k * .5; g.beginPath(); g.arc(x * w, y * h, k * 2, 0, 7); g.moveTo(x * w - k * 4, y * h); g.lineTo(x * w + k * 4, y * h); g.stroke(); }
  }
  const copy = c => { const n = mk(c.width, c.height); ctx(n).drawImage(c, 0, 0); return n; };
  const pos = e => { const r = ed.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(v => Math.max(0, Math.min(1, v))); };
  function dab(a, b) { const g = ctx(M); g.globalCompositeOperation = tool === 'del' ? 'destination-out' : 'source-over'; g.lineCap = 'round'; g.lineWidth = $('brush').value / 100 * M.width * 1.4; g.strokeStyle = '#000'; g.beginPath(); g.moveTo(a[0] * M.width, a[1] * M.height); g.lineTo(b[0] * M.width + .01, b[1] * M.height); g.stroke(); }
  function edOpen(on) { editing = on; for (const [id, h] of [['ed', !on], ['edBar', !on], ['cv', on], ['main', on]]) $(id).hidden = h; document.querySelectorAll('.ctl button,.ctl input,.ctl textarea').forEach(e => e.disabled = on); if (!on) { range(); dirty = true; } }
  $('edit').onclick = () => {
    turn++; stop(); const k = 1024 / Math.max(art.width, art.height); ed.width = Math.round(art.width * k); ed.height = Math.round(art.height * k); M = mask ? copy(mask) : mk(ed.width, ed.height); G = glows.map(g => [...g]); past = []; line = []; edOpen(true); pickTool('loop'); edDraw(); $('ed').scrollIntoView({ block: 'nearest' });
  };
  ed.onpointerdown = e => { if (down) return; e.preventDefault(); try { ed.setPointerCapture(e.pointerId); } catch (x) {} const p = pos(e); past.push([copy(M), G.map(g => [...g])]); if (past.length > 12) past.shift();
    if (tool === 'glow') { const i = G.findIndex(g => Math.hypot(g[0] - p[0], (g[1] - p[1]) * ed.height / ed.width) < .035); if (i >= 0) G.splice(i, 1); else if (G.length < 6) G.push([...p, 1, 1]); else say('Вистачить шести точок. Торкнись зайвої, щоб прибрати.', 1); return edDraw(); }
    down = true; line = [p]; if (tool !== 'loop') { dab(p, p); line = [p]; edDraw(); } };
  ed.onpointermove = e => { if (!down) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const p = pos(q), l = line.at(-1); if (Math.hypot(p[0] - l[0], p[1] - l[1]) < .003) continue; if (tool !== 'loop') { dab(l, p); line = [p]; } else line.push(p); } edDraw(); };
  ed.onpointerup = ed.onpointercancel = () => { if (!down) return; down = false; if (tool === 'loop') { const xs = line.map(p => p[0]), ys = line.map(p => p[1]); if (line.length > 8 && (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) > .004) M = Cut.fromLoop(art, Cut.snap(art, line)); else past.pop(); } line = []; edDraw(); };
  $('undo').onclick = () => { const p = past.pop(); if (p) { [M, G] = p; edDraw(); } };
  $('edNo').onclick = () => { edOpen(false); say('Залишено, як було.'); };
  $('edOk').onclick = () => { mask = M; const has = show(), a = ctx(M).getImageData(0, 0, M.width, M.height).data; if (!has) mask = null; glows = G.map(g => [g[0], g[1], has && a[(Math.min(M.height - 1, Math.floor(g[1] * M.height)) * M.width + Math.min(M.width - 1, Math.floor(g[0] * M.width))) * 4 + 3] > 100 ? 1 : 0, g[3]]); edOpen(false); say(has ? 'Персонаж готовий. Натисни «Грати».' : 'Персонажа не виділено, рухатиметься вся картинка.'); };

  /* ---- controls ---- */
  const choice = (id, opts, key, done) => { const draw = () => $(id).replaceChildren(...opts.map(([v, n]) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', S[key] === v); b.onclick = () => { S[key] = v; keep(); draw(); done?.(); $(id).children[opts.findIndex(o => o[0] === v)].focus(); }; return b; })); draw(); };
  const flags = (id, opts, done) => $(id).replaceChildren(...opts.map(([k, n]) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', !!S[k]); b.onclick = () => { S[k] = S[k] ? 0 : 1; b.setAttribute('aria-pressed', !!S[k]); keep(); done?.(); dirty = true; }; return b; }));
  choice('ratio', [['16:9', '16:9 YouTube'], ['9:16', '9:16 Reels'], ['1:1', '1:1']], 'ratio', viewSize); choice('q', [['720', '720p'], ['1080', '1080p']], 'q'); choice('fps', [['30', '30 кадрів/с'], ['60', '60 кадрів/с']], 'fps');
  choice('len', [['15', '15 с'], ['30', '30 с'], ['60', '1 хв'], ['all', 'Увесь трек']], 'len', () => { stop(); range(); }); choice('cardOn', [['1', 'Показати в кінці'], ['0', 'Без напису']], 'card', () => makeCard());
  flags('fx', [['fire', 'Вогонь'], ['lines', 'Лінії'], ['stars', 'Зірки'], ['sparks', 'Іскри'], ['move', 'Рух персонажа'], ['shake', 'Трясіння'], ['fringe', 'Розшарування кольору']]); flags('icons', [['applemusic', 'Apple Music'], ['spotify', 'Spotify'], ['youtube', 'YouTube'], ['soundcloud', 'SoundCloud']], () => makeCard());
  for (const k of ['power', 'zoom']) $(k).oninput = () => { dirty = true; keep(); }; $('sens').oninput = () => { curves(); keep(); }; $('cardText').oninput = () => { makeCard(); keep(); }; $('start').oninput = () => { stop(); range(); };
  for (const [i, k] of ['c1', 'c2'].entries()) $(k).oninput = e => { colours[i] = [1, 3, 5].map(j => parseInt(e.target.value.slice(j, j + 2), 16) / 255); dirty = true; }; $('cAuto').onclick = takeColours;
  $('wave').onclick = e => { if ($('start').disabled || job) return; const r = e.target.getBoundingClientRect(); $('start').value = (e.clientX - r.left) / r.width * buf.duration - clip().d / 2; stop(); range(); };
  $('play').onclick = () => src ? stop() : start().catch(e => say('Звук не запустився: ' + e.message, 1)); addEventListener('resize', () => buf && range());

  /* ---- making the file, frame by frame: a slow phone takes longer, but no frame is ever lost ---- */
  const script = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = u; e.onload = ok; e.onerror = () => { e.remove(); no(Error('бібліотека не завантажилася')); }; document.head.append(e); });
  let kit, blob; const breathe = () => new Promise(r => { const c = new MessageChannel; c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  async function build() {
    if (!self.VideoEncoder) throw Object.assign(Error(), { say: 'Цей браузер не вміє робити відео. Відкрий програму в новому Chrome або Safari.' });
    await (kit ??= script('lib/mediabunny.min.js').catch(e => { kit = null; throw e; })); const M = self.Mediabunny, fps = +S.fps; resize(+S.q); const W = cv.width, H = cv.height, bitrate = (S.q === '1080' ? 12e6 : 6.5e6) * (fps === 60 ? 1.4 : 1);
    const codec = await M.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9'], { width: W, height: H, bitrate, frameRate: fps }); if (!codec) throw Object.assign(Error(), { say: 'Пристрій не може кодувати таке відео. Спробуй 720p або 30 кадрів.' });
    if (!await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 256e3 })) { await script('lib/mediabunny-aac-encoder.min.js'); self.MediabunnyAacEncoder.registerAacEncoder(); }
    const l = clip(), o = new OfflineAudioContext(2, Math.ceil(l.d * 48000), 48000), n = o.createBufferSource(), v = o.createGain(); n.buffer = buf; n.connect(v).connect(o.destination); fades(v.gain, 0, l.d); n.start(0, l.s, l.d); const pcm = await o.startRendering();
    const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() }), video = new M.CanvasSource(cv, { codec, bitrate, keyFrameInterval: 1, latencyMode: 'quality' }), track = new M.AudioBufferSource({ codec: 'aac', bitrate: 256e3 });
    out.addVideoTrack(video, { frameRate: fps }); out.addAudioTrack(track); const N = Math.max(1, Math.round(l.d * fps)); let ok = false, seen = 0; const began = performance.now();
    try {
      await out.start(); await track.add(pcm); track.close();
      for (let i = 0; i < N && !job.stop; i++) { paint(i / fps, Math.round(i * 60 / fps)); if (fx.gl.isContextLost()) throw Error('відеокарта скинула роботу'); await video.add(i / fps, 1 / fps); const now = performance.now();
        if (now - seen > 300) { seen = now; const q = (i + 1) / N; $('bar').firstChild.style.width = q * 100 + '%'; say(`Роблю відео: ${Math.round(q * 100)}%` + (now - began > 2500 ? `, ще приблизно ${fmt((now - began) / 1000 * (1 - q) / q)}` : '') + '. Не згортай сторінку.'); } await breathe(); }
      if (job.stop) return; say('Складаю файл…'); video.close(); await out.finalize(); ok = true; blob = new Blob([out.target.buffer], { type: 'video/mp4' });
      if ($('vid').src) URL.revokeObjectURL($('vid').src); $('vid').src = URL.createObjectURL(blob); $('out').hidden = false; $('info').textContent = `MP4, ${W}×${H}, ${fps} кадрів/с, ${fmt(l.d)}, ${(blob.size / 1048576).toFixed(0)} МБ`;
    } finally { if (!ok) await out.cancel().catch(() => {}); }
  }
  const lockUI = v => { document.querySelectorAll('.ctl button,.ctl input,.ctl textarea').forEach(e => e.disabled = v); $('play').disabled = v; $('rec').textContent = v ? 'Скасувати' : 'Зробити відео'; if (!v) range(); };
  $('rec').onclick = async () => {
    if (job) { job.stop = true; return; }
    if (!E) return; stop(); job = {}; lockUI(true); say('Готую відео…'); let lock;
    try { try { lock = await navigator.wakeLock?.request('screen'); } catch (e) {} await fonts; await build(); if (job.stop) say('Відео скасовано.'); else { say('Готово. Переглянь відео і збережи його.'); $('out').scrollIntoView({ block: 'nearest' }); } }
    catch (e) { console.error(e); say(e.say || (/memory|allocation/i.test(e.message) ? 'Не вистачило пам’яті. Вибери 720p або коротшу частину.' : `Не вдалося зробити відео: ${e.message}. Спробуй 720p або 30 кадрів.`), 1); }
    finally { job = null; lock?.release?.().catch(() => {}); lockUI(false); viewSize(); $('bar').firstChild.style.width = 0; }
  };
  $('save').onclick = async () => { const n = $('tName').parentNode.classList.contains('has') ? $('tName').textContent.replace(/\.[^.]*$|…$/, '').replace(/[\\/:*?"<>|]/g, '') : 'cover'; try { await saveFile(`${n.trim() || 'cover'} video.mp4`, blob); say('Відео збережено.'); } catch (e) { say(e.code === 'declined' ? 'Збереження скасовано. Відео ще тут.' : 'Не вдалося зберегти. Спробуй ще раз або відкрий програму в Chrome.', e.code !== 'declined'); } };

  /* ---- start ---- */
  (async () => {
    try { fx = makeFx(cv); } catch (e) { console.error(e); return say('Тут не працює графіка WebGL 2. Відкрий програму в новому Chrome або Safari.', 1); }
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); editing = true; if (job) job.stop = true; say('Відеокарта перезапустилася. Онови сторінку.', 1); });
    const i = new Image; i.src = SAMPLE.pic; await i.decode(); if (!art) { setArt(i); mask = Cut.fromLoop(art, SAMPLE.loop); glows = SAMPLE.glows; show(); }
    await fonts; viewSize(); const d = await demo(); if (!buf) { load(d); say('Це приклад із демо-бітом. Додай свою картинку і трек.'); } loop();
  })();
}
