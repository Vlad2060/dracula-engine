(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const TR = s => (window.I18N ? window.I18N.tr(s) : s);
  // File names are shown as they are; only the names of the built-in demo are translated
  const DEMO_NAME = /^Демо(-трек 128 BPM| \d+\.png)$/;
  const showName = s => (window.I18N && !DEMO_NAME.test(s) ? window.I18N.keep(s) : s);
  const cv = $('pv'), g = cv.getContext('2d');
  const wv = $('wave'), wg = wv.getContext('2d');

  let AC = null, gain = null, dest = null;

  const S = {
    audio: null, name: '', peaks: null, flux: null, bpm: 0,
    onsets: [], grid: [], beats: [], cuts: [], assign: [],
    media: [], nid: 1,
    playing: false, t0: 0, offset: 0, src: null,
    exporting: false, cancel: false, recorder: null, chunks: [], mime: '',
    curVideo: null, lastSeg: -1, forceSync: true, drag: null, offs: [],
    full: null, fullPeaks: null, clipStart: 0, clipLen: 20, pin: new Set(), sel: null
  };
  const opt = {
    every: 2, sens: 5, mode: 'onset', aspect: '9:16', caption: '', slice: 'seq', q: 1080, fps: 60,
    fx: { zoom: true, flash: true, shake: false, red: false, glitch: false, flip: false }
  };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fmt = t => { t = Math.max(0, t || 0); const m = Math.floor(t / 60); return m + ':' + (t - m * 60).toFixed(1).padStart(4, '0'); };

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 3600);
  }

  function ac() {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      gain = AC.createGain();
      dest = AC.createMediaStreamDestination();
      gain.connect(AC.destination);
      gain.connect(dest);
    }
    return AC;
  }

  // =====================================================================
  //  AUDIO ANALYSIS
  // =====================================================================
  function computePeaks(buf, cols) {
    const d = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(d.length / cols));
    const skip = Math.max(1, Math.floor(step / 64));
    const p = new Float32Array(cols);
    let mx = 1e-4;
    for (let x = 0; x < cols; x++) {
      let m = 0; const s = x * step;
      for (let i = 0; i < step; i += skip) { const v = Math.abs(d[s + i] || 0); if (v > m) m = v; }
      p[x] = m; if (m > mx) mx = m;
    }
    for (let x = 0; x < cols; x++) p[x] /= mx;
    return p;
  }

  // Low-pass energy envelope -> positive flux (100 frames per second)
  function analyze(buf) {
    const sr = buf.sampleRate, n = buf.length;
    const hop = Math.round(sr / 100);
    const d0 = buf.getChannelData(0), d1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : d0;
    const a = 1 - Math.exp(-2 * Math.PI * 180 / sr);
    const nb = Math.floor(n / hop);
    const le = new Float32Array(nb);
    let y = 0;
    for (let b = 0; b < nb; b++) {
      let acc = 0; const s = b * hop;
      for (let i = 0; i < hop; i++) { const x = (d0[s + i] + d1[s + i]) * 0.5; y += a * (x - y); acc += y * y; }
      le[b] = Math.log(1 + 60 * Math.sqrt(acc / hop));
    }
    const flux = new Float32Array(nb);
    for (let i = 1; i < nb; i++) {
      let m = 0, c = 0;
      for (let k = 1; k <= 4 && i - k >= 0; k++) { m += le[i - k]; c++; }
      flux[i] = Math.max(0, le[i] - m / c);
    }
    S.flux = flux;
    estimateTempo(buf.duration);
  }

  function estimateTempo(dur) {
    const f = S.flux, n = f.length;
    let best = -1, bestB = 120;
    for (let bpm = 70; bpm <= 180; bpm += 0.25) {
      const lag = 6000 / bpm, l0 = Math.floor(lag), fr = lag - l0;
      let sum = 0;
      for (let i = 0; i + l0 + 1 < n; i++) { const v = f[i]; if (v > 0) sum += v * (f[i + l0] * (1 - fr) + f[i + l0 + 1] * fr); }
      const w = Math.exp(-Math.pow(Math.log2(bpm / 120), 2) / (2 * 0.55 * 0.55));
      if (sum * w > best) { best = sum * w; bestB = bpm; }
    }
    S.bpm = bestB;

    // phase of the grid: where the grid hits the strongest flux
    const per = 60 / bestB;
    let bestPh = 0, bestSc = -1;
    for (let ph = 0; ph < per; ph += 0.01) {
      let sc = 0;
      for (let t = ph; t < dur; t += per) {
        const c = Math.round(t * 100);
        sc += (f[c - 1] || 0) + 2 * (f[c] || 0) + (f[c + 1] || 0);
      }
      if (sc > bestSc) { bestSc = sc; bestPh = ph; }
    }
    S.grid = [];
    for (let t = bestPh; t < dur; t += per) S.grid.push(t);
  }

  function pickOnsets() {
    const f = S.flux; if (!f) return [];
    const n = f.length, W = 50, mult = 3.4 - opt.sens * 0.3;
    const ps = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) ps[i + 1] = ps[i] + f[i];
    const cand = [];
    for (let i = 2; i < n - 2; i++) {
      const v = f[i]; if (v < 0.02) continue;
      const a = Math.max(0, i - W), b = Math.min(n, i + W + 1);
      if (v <= (ps[b] - ps[a]) / (b - a) * mult) continue;
      let isMax = true;
      for (let k = -8; k <= 8; k++) { const j = i + k; if (j >= 0 && j < n && f[j] > v) { isMax = false; break; } }
      if (!isMax) continue;
      const t = i / 100, last = cand[cand.length - 1];
      if (last && t - last.t < 0.22) { if (v > last.v) cand[cand.length - 1] = { t, v }; continue; }   // keep the stronger of two close peaks
      cand.push({ t, v });
    }
    if (!cand.length) return [];
    // drop weak peaks (hi-hats etc.) relative to the strong ones; higher sensitivity keeps more
    const sorted = cand.map(c => c.v).sort((x, y) => x - y);
    const ref = sorted[Math.floor(sorted.length * 0.9)];
    const ratio = 0.5 - opt.sens * 0.045;
    return cand.filter(c => c.v >= ref * ratio).map(c => c.t);
  }

  // =====================================================================
  //  TIMELINE MODEL
  // =====================================================================
  function buildCuts() {
    const dur = S.audio.duration, c = [0];
    S.beats.forEach((t, i) => {
      if (i % opt.every !== 0) return;
      if (t - c[c.length - 1] >= 0.3 && dur - t >= 0.3) c.push(t);
    });
    c.push(dur);
    S.cuts = c;
  }

  function autoAssign() {
    const n = Math.max(0, S.cuts.length - 1);
    S.assign = []; S.pin = new Set();
    for (let i = 0; i < n; i++) S.assign.push(S.media.length ? S.media[i % S.media.length].id : null);
    computeOffsets();
  }

  // "Slice a video into fragments": every segment that uses the same video gets its own part of it.
  // Segments edited by hand (S.pin) keep the start the user chose.
  function computeOffsets() {
    const old = S.offs || [];
    S.offs = new Array(segCount()).fill(0);
    S.pin.forEach(i => { if (i < S.offs.length) S.offs[i] = old[i] || 0; });
    if (opt.slice === 'off') return;
    const groups = new Map();
    S.assign.forEach((id, i) => {
      if (S.pin.has(i)) return;
      const m = mediaById(id);
      if (m && m.kind === 'video' && m.dur > 0) { if (!groups.has(id)) groups.set(id, []); groups.get(id).push(i); }
    });
    groups.forEach((idxs, id) => {
      const m = mediaById(id), frag = m.dur / idxs.length;
      let order = idxs.map((_, j) => j);
      if (opt.slice === 'shuffle') {
        for (let j = order.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [order[j], order[k]] = [order[k], order[j]]; }
      }
      idxs.forEach((si, j) => {
        const segLen = S.cuts[si + 1] - S.cuts[si];
        S.offs[si] = Math.min(order[j] * frag, Math.max(0, m.dur - segLen));
      });
    });
  }

  // One small picture of a video at time t. It uses its own helper element (playback is not disturbed)
  // and a queue, so big files are read one request at a time.
  let thumbChain = Promise.resolve();
  const grabThumb = (m, t, w, h) => (thumbChain = thumbChain.then(() => grabThumbNow(m, t, w, h)));
  async function grabThumbNow(m, t, w, h) {
    try {
      if (!m.hv) {
        m.hv = document.createElement('video');
        m.hv.muted = true; m.hv.preload = 'auto'; m.hv.src = m.url;
        await once(m.hv, 'loadeddata', 30000);
      }
      if (!m.hv.videoWidth) return null;
      m.hv.currentTime = clamp(t, 0, Math.max(0, (m.dur || 1) - 0.05));
      await once(m.hv, 'seeked', 6000);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const r = coverRect(m.hv.videoWidth, m.hv.videoHeight, w, h);
      c.getContext('2d').drawImage(m.hv, r[0], r[1], r[2], r[3], 0, 0, w, h);
      return c.toDataURL('image/jpeg', 0.6);
    } catch (e) { return null; }
  }

  // previews of every fragment, made one by one in the background
  let thumbJob = 0;
  async function fragThumbs() {
    const job = ++thumbJob;
    for (let i = 0; i < segCount(); i++) {
      if (job !== thumbJob) return;
      if (opt.slice === 'off' && !S.pin.has(i)) continue;
      const m = mediaById(S.assign[i]);
      if (!m || m.kind !== 'video') continue;
      const key = Math.round(S.offs[i] * 10);
      m.fth = m.fth || {}; m.pend = m.pend || {};
      if (!m.fth[key]) {
        if (!m.pend[key]) {
          const off = S.offs[i];
          m.pend[key] = grabThumb(m, off + 0.05, 120, 68).then(u => { m.fth[key] = u || m.thumb; delete m.pend[key]; });
        }
        await m.pend[key];
        if (job !== thumbJob) return;
      }
      const el = $('segs').children[i];
      if (el) { el.style.backgroundImage = `url("${m.fth[key]}")`; el.classList.remove('loading'); }
    }
  }

  function rebuild() {
    if (S.audio) {
      S.sel = null; S.cutSel = null;
      S.onsets = pickOnsets();
      S.beats = opt.mode === 'grid' ? S.grid : S.onsets;
      buildCuts();
      autoAssign();
    } else { S.beats = []; S.cuts = []; S.assign = []; }
    renderSegs(); drawWave(); updateInfo(); renderBin();
    S.forceSync = true;
  }

  function updateInfo() {
    $('bpmLbl').textContent = S.audio ? '≈ ' + Math.round(S.bpm) + ' BPM' : '— BPM';
    $('infoLbl').textContent = S.audio
      ? `${S.beats.length} ударів · ${Math.max(0, S.cuts.length - 1)} кадрів`
      : 'Додай пісню та кліпи';
  }

  const segCount = () => Math.max(0, S.cuts.length - 1);
  function segAt(t, c = S.cuts) {
    if (c.length < 2) return -1;
    let lo = 0, hi = c.length - 2;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (c[mid] <= t) lo = mid; else hi = mid - 1; }
    return lo;
  }
  function lastBefore(arr, t) {
    let lo = 0, hi = arr.length - 1, r = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (arr[mid] <= t) { r = mid; lo = mid + 1; } else hi = mid - 1; }
    return r;
  }
  const mediaById = id => S.media.find(m => m.id === id) || null;

  // =====================================================================
  //  MEDIA
  // =====================================================================
  function once(el, ev, timeout = 4000) {
    return new Promise(res => {
      const h = () => { clearTimeout(t); el.removeEventListener(ev, h); res(); };
      const t = setTimeout(h, timeout);
      el.addEventListener(ev, h);
    });
  }

  function coverRect(sw, sh, dw, dh) {
    const sr = sw / sh, dr = dw / dh;
    if (sr > dr) { const w = sh * dr; return [(sw - w) / 2, 0, w, sh]; }
    const h = sw / dr; return [0, (sh - h) / 2, sw, h];
  }

  async function addMedia(file) {
    const id = S.nid++, url = URL.createObjectURL(file);
    try {
      if (file.type.startsWith('image/')) {
        const img = new Image(); img.src = url; await img.decode();
        S.media.push({ id, kind: 'image', name: file.name, file, url, el: img, thumb: url, dur: 0 });
      } else if (file.type.startsWith('video/')) {
        const v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
        await once(v, 'loadeddata');
        if (!v.videoWidth) throw new Error('no video');
        v.currentTime = Math.min(0.1, (v.duration || 1) / 2);
        await once(v, 'seeked', 1000);
        const c = document.createElement('canvas'); c.width = 160; c.height = 90;
        const r = coverRect(v.videoWidth, v.videoHeight, 160, 90);
        c.getContext('2d').drawImage(v, r[0], r[1], r[2], r[3], 0, 0, 160, 90);
        S.media.push({ id, kind: 'video', name: file.name, file, url, el: v, thumb: c.toDataURL('image/jpeg', 0.7), dur: isFinite(v.duration) ? v.duration : 0 });
      } else throw new Error('type');
    } catch (e) {
      console.error(e);
      toast('Не вдалося прочитати файл: ' + showName(file.name));
    }
  }

  async function addFiles(files) {
    const list = [...files];
    const aud = list.find(f => f.type.startsWith('audio/'));
    if (aud) await loadAudioFile(aud, true);
    for (const f of list) if (!f.type.startsWith('audio/')) await addMedia(f);
    rebuild();
    seek(S.offset);
  }

  async function loadAudioFile(file, skipRebuild) {
    try {
      ac(); toast('Читаю пісню…');
      const buf = await AC.decodeAudioData(await file.arrayBuffer());
      setAudio(buf, file.name, skipRebuild);
    } catch (e) {
      console.error(e);
      toast('Не вдалося прочитати аудіо. Спробуй MP3, WAV або M4A.');
    }
  }

  const CLIP_DEFAULT = 20;      // seconds, the same as in the visualizer
  function setAudio(buf, name, skipRebuild) {
    pause();
    S.full = buf; S.name = name;
    S.clipLen = Math.min(CLIP_DEFAULT, buf.duration); S.clipStart = 0;
    S.fullPeaks = computePeaks(buf, 1200);
    $('audioName').textContent = showName(name);
    applyExcerpt(skipRebuild);
  }

  // The part of the song we work with: a copy of the chosen excerpt becomes the working audio
  function applyExcerpt(skipRebuild) {
    const full = S.full; if (!full) return;
    pause();
    const len = Math.min(S.clipLen, full.duration);
    S.clipStart = clamp(S.clipStart, 0, Math.max(0, full.duration - len));
    if (len >= full.duration - 0.05) S.audio = full;
    else {
      const sr = full.sampleRate, a = Math.floor(S.clipStart * sr), n = Math.floor(len * sr);
      ac();
      const buf = AC.createBuffer(full.numberOfChannels, n, sr), fade = Math.floor(0.03 * sr);
      for (let c = 0; c < full.numberOfChannels; c++) {
        const d = buf.getChannelData(c);
        d.set(full.getChannelData(c).subarray(a, a + n));
        for (let i = 0; i < fade; i++) { const k = i / fade; d[i] *= k; d[n - 1 - i] *= k; }
      }
      S.audio = buf;
    }
    S.offset = 0;
    S.peaks = computePeaks(S.audio, 12000);
    analyze(S.audio);
    updateClipUI();
    if (!skipRebuild) { rebuild(); seek(0); }
  }

  // =====================================================================
  //  MEDIA BIN (drag to reorder) + SEGMENT STRIP (drag to swap / drop clip)
  // =====================================================================
  function renderBin() {
    const bin = $('bin');
    bin.innerHTML = '';
    bin.classList.toggle('empty', !S.media.length);
    if (!S.media.length) { bin.textContent = 'Перетягни сюди відео або фото, або натисни «Додати відео / фото»'; return; }
    S.media.forEach((m, i) => {
      const d = document.createElement('div');
      d.className = 'mitem'; d.draggable = true; d.dataset.id = m.id;
      const img = document.createElement('img'); img.src = m.thumb; img.alt = '';
      const ix = document.createElement('span'); ix.className = 'ix'; ix.textContent = i + 1;
      const kind = document.createElement('span'); kind.className = 'kind'; kind.textContent = m.kind === 'video' ? 'відео' : 'фото';
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = showName(m.name);
      const rm = document.createElement('button'); rm.className = 'rm'; rm.textContent = '×'; rm.setAttribute('aria-label', 'Прибрати ' + showName(m.name));
      rm.addEventListener('click', ev => { ev.stopPropagation(); removeMedia(m.id); });
      d.append(img, ix, kind, nm, rm);
      d.addEventListener('dragstart', ev => {
        S.drag = { type: 'media', id: m.id };
        ev.dataTransfer.effectAllowed = 'copyMove';
        ev.dataTransfer.setData('text/plain', 'media:' + m.id);
        setTimeout(() => d.classList.add('dragging'), 0);
      });
      d.addEventListener('dragend', () => { S.drag = null; d.classList.remove('dragging'); clearBinMarks(); });
      bin.appendChild(d);
    });
  }

  function clearBinMarks() {
    document.querySelectorAll('.mitem').forEach(x => x.classList.remove('ins-before', 'ins-after'));
    $('bin').classList.remove('over');
  }

  function removeMedia(id) {
    const m = mediaById(id); if (!m) return;
    if (S.curVideo === m.el) { m.el.pause(); S.curVideo = null; }
    S.media = S.media.filter(x => x.id !== id);
    autoAssign(); renderBin(); renderSegs();
  }

  function moveMedia(id, targetId, after) {
    const from = S.media.findIndex(m => m.id === id);
    if (from < 0 || id === targetId) return;
    const [m] = S.media.splice(from, 1);
    let to = targetId == null ? S.media.length : S.media.findIndex(x => x.id === targetId);
    if (targetId != null && after) to++;
    S.media.splice(to, 0, m);
    autoAssign(); renderBin(); renderSegs();
  }

  const bin = $('bin');
  bin.addEventListener('dragover', ev => {
    const isFiles = ev.dataTransfer && [...ev.dataTransfer.types].includes('Files');
    if (!S.drag && !isFiles) return;
    ev.preventDefault();
    clearBinMarks();
    if (S.drag && S.drag.type === 'media') {
      const it = ev.target.closest('.mitem');
      if (it) { const r = it.getBoundingClientRect(); it.classList.add(ev.clientX < r.left + r.width / 2 ? 'ins-before' : 'ins-after'); }
    } else bin.classList.add('over');
  });
  bin.addEventListener('dragleave', ev => { if (!bin.contains(ev.relatedTarget)) clearBinMarks(); });
  bin.addEventListener('drop', ev => {
    ev.preventDefault();
    const it = ev.target.closest('.mitem');
    const after = it ? ev.clientX >= it.getBoundingClientRect().left + it.getBoundingClientRect().width / 2 : false;
    if (S.drag && S.drag.type === 'media') moveMedia(S.drag.id, it ? parseInt(it.dataset.id, 10) : null, after);
    else if (ev.dataTransfer.files && ev.dataTransfer.files.length) addFiles(ev.dataTransfer.files);
    S.drag = null; clearBinMarks();
  });

  function renderSegs() {
    const box = $('segs');
    box.innerHTML = '';
    if (!S.audio) { renderCuts(); return; }
    const dur = S.audio.duration;
    for (let i = 0; i < segCount(); i++) {
      const a = S.cuts[i], b = S.cuts[i + 1];
      const d = document.createElement('div');
      d.className = 'seg' + (S.sel === i ? ' sel' : '') + (S.pin.has(i) ? ' pinned' : '');
      d.style.left = (a / dur * 100) + '%';
      d.style.width = ((b - a) / dur * 100) + '%';
      const m = mediaById(S.assign[i]);
      const sliced = m && m.kind === 'video' && (opt.slice !== 'off' || S.pin.has(i));
      const fkey = Math.round((S.offs[i] || 0) * 10);
      if (m) {
        if (sliced && m.fth && m.fth[fkey]) d.style.backgroundImage = `url("${m.fth[fkey]}")`;
        else if (sliced) d.classList.add('loading');            // the preview of this fragment is still being made
        else d.style.backgroundImage = `url("${m.thumb}")`;
      }
      d.title = `Кадр ${i + 1}: ${fmt(a)} – ${fmt(b)}` + (sliced ? ` · фрагмент відео з ${fmt(S.offs[i])}` : '') + ' · двічі клікни, щоб редагувати';
      const n = document.createElement('span'); n.textContent = i + 1;
      d.appendChild(n);
      if (sliced) { const st = document.createElement('span'); st.className = 'st'; st.textContent = fmt(S.offs[i]); d.appendChild(st); }
      d.draggable = true;
      d.addEventListener('click', () => {
        S.sel = i; seek(a);
        [...box.children].forEach((c, k) => c.classList.toggle('sel', k === i));
      });
      d.addEventListener('dblclick', () => openFrag(i));
      d.addEventListener('dragstart', ev => {
        S.drag = { type: 'seg', i };
        ev.dataTransfer.effectAllowed = 'move';
        ev.dataTransfer.setData('text/plain', 'seg:' + i);
        setTimeout(() => d.classList.add('dragging'), 0);
      });
      d.addEventListener('dragend', () => { S.drag = null; d.classList.remove('dragging'); });
      d.addEventListener('dragover', ev => { if (S.drag) { ev.preventDefault(); d.classList.add('over'); } });
      d.addEventListener('dragleave', () => d.classList.remove('over'));
      d.addEventListener('drop', ev => {
        ev.preventDefault(); d.classList.remove('over');
        if (!S.drag) return;
        if (S.drag.type === 'media') { S.assign[i] = S.drag.id; S.pin.delete(i); computeOffsets(); }
        else if (S.drag.type === 'seg' && S.drag.i !== i) {
          const j = S.drag.i, t = S.assign[i];
          S.assign[i] = S.assign[j]; S.assign[j] = t;
          const o = S.offs[i]; S.offs[i] = S.offs[j]; S.offs[j] = o;         // the fragment travels with its frame
          const pi = S.pin.has(i), pj = S.pin.has(j);
          S.pin.delete(i); S.pin.delete(j);
          if (pj) S.pin.add(i);
          if (pi) S.pin.add(j);
        }
        S.drag = null; renderSegs(); S.forceSync = true;
      });
      box.appendChild(d);
    }
    renderCuts();
    fragThumbs();
  }

  function shuffleClips() {
    if (!S.media.length || !segCount()) return toast('Спочатку додай пісню та кліпи');
    let prev = null;
    S.assign = S.assign.map(() => {
      let pick, guard = 0;
      do { pick = S.media[Math.floor(Math.random() * S.media.length)].id; } while (S.media.length > 1 && pick === prev && ++guard < 20);
      prev = pick; return pick;
    });
    S.pin = new Set();
    computeOffsets();
    renderSegs(); S.forceSync = true;
  }

  // =====================================================================
  //  WAVEFORM
  // =====================================================================
  function drawWave() {
    const w = wv.clientWidth, h = wv.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 30000 / Math.max(1, w));
    if (!w || !h) return;
    wv.width = Math.round(w * dpr); wv.height = Math.round(h * dpr);
    wg.setTransform(dpr, 0, 0, dpr, 0, 0);
    wg.clearRect(0, 0, w, h);
    const css = getComputedStyle(document.body);
    if (!S.audio) {
      wg.fillStyle = css.getPropertyValue('--muted').trim() || '#999';
      wg.font = '14px Segoe UI, sans-serif'; wg.textAlign = 'center';
      wg.fillText(TR('Додай пісню — тут з\'явиться звукова хвиля та удари'), w / 2, h / 2 + 5);
      return;
    }
    const dur = S.audio.duration, P = S.peaks;
    wg.fillStyle = css.getPropertyValue('--wave').trim() || '#888';
    for (let x = 0; x < w; x++) {
      const bh = Math.max(2, P[Math.min(P.length - 1, Math.floor(x / w * P.length))] * h * 0.9);
      wg.fillRect(x, (h - bh) / 2, 1, bh);
    }
    wg.fillStyle = 'rgba(255,59,92,0.28)';
    S.beats.forEach(t => wg.fillRect(Math.round(t / dur * w), 0, 1, h));
  }

  // =====================================================================
  //  PLAYBACK
  // =====================================================================
  const dur = () => (S.audio ? S.audio.duration : 0);
  function now() {
    if (!S.audio) return 0;
    return clamp(S.playing ? AC.currentTime - S.t0 : S.offset, 0, dur());
  }

  function stopSrc() {
    if (S.src) { S.src.onended = null; try { S.src.stop(); } catch (e) { } try { S.src.disconnect(); } catch (e) { } S.src = null; }
  }

  async function play(from) {
    if (!S.audio) return toast('Спочатку додай пісню (або натисни «Спробувати демо»)');
    ac(); await AC.resume();
    stopSrc();
    if (from == null) from = (S.offset >= dur() - 0.05) ? 0 : S.offset;
    const src = AC.createBufferSource();
    src.buffer = S.audio; src.connect(gain);
    S.t0 = AC.currentTime - from;
    src.start(0, from);
    src.onended = () => { if (S.src === src) onEnd(); };
    S.src = src; S.playing = true; S.forceSync = true;
    setPlayIcon();
  }

  function pause() {
    if (S.playing) S.offset = now();
    stopSrc();
    S.playing = false;
    if (S.curVideo) S.curVideo.pause();
    setPlayIcon();
  }

  function onEnd() {
    S.playing = false; S.src = null;
    S.offset = S.exporting ? Math.max(0, dur() - 0.01) : 0;       // the recording keeps the last picture, not the first one
    if (S.curVideo) S.curVideo.pause();
    setPlayIcon();
    if (S.exporting) setTimeout(() => { if (S.recorder && S.recorder.state !== 'inactive') S.recorder.stop(); }, 500);
  }

  function seek(t) {
    if (!S.audio) return;
    t = clamp(t, 0, dur() - 0.01);
    if (S.playing) play(t); else S.offset = t;
    S.forceSync = true;
  }

  function setPlayIcon() {
    $('btnPlay').innerHTML = S.playing
      ? '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="3" y="2" width="4" height="14" fill="currentColor"/><rect x="11" y="2" width="4" height="14" fill="currentColor"/></svg>'
      : '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z" fill="currentColor"/></svg>';
  }

  // =====================================================================
  //  RENDER
  // =====================================================================
  function sizeCanvas() {
    const a = opt.aspect;
    const [w, h] = a === '16:9' ? [1280, 720] : a === '1:1' ? [900, 900] : [720, 1280];
    cv.width = w; cv.height = h;
    cv.className = a === '16:9' ? 'landscape' : a === '1:1' ? 'square' : 'portrait';
    holdOK = false;
  }

  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  // Every video has two players: even and odd segments use different ones, so while one fragment is
  // playing the next one is already seeked and ready (no freeze at the cut, even on big files).
  function vidEl(m, si) {
    if (m.kind !== 'video') return m.el;
    if (!m.els) {
      const b = document.createElement('video');
      b.muted = true; b.loop = true; b.playsInline = true; b.preload = 'auto'; b.src = m.url;
      m.els = [m.el, b];
    }
    return m.els[si & 1];
  }

  function wantTime(el, si, t) {
    const d = el.duration || 0;
    return d ? (((S.offs[si] || 0) + (t - S.cuts[si])) % d) : 0;
  }

  function syncVideo(t, si) {
    const m = si >= 0 ? mediaById(S.assign[si]) : null;
    const el = m && m.kind === 'video' ? vidEl(m, si) : null;
    if (S.curVideo && S.curVideo !== el) S.curVideo.pause();
    S.curVideo = el;
    if (el) {
      const want = wantTime(el, si, t), d = el.duration || 0;
      let drift = Math.abs(el.currentTime - want);
      if (d) drift = Math.min(drift, d - drift);
      const prepared = el._prep === si;
      if (S.forceSync || (si !== S.lastSeg && !prepared) || (S.playing && drift > 0.6 && !el.seeking)) {
        try { el.currentTime = want; } catch (e) { }
      }
      if (si !== S.lastSeg) el._prep = null;
      if (S.playing && el.paused) el.play().catch(() => { });
      if (!S.playing && !el.paused) el.pause();
    }
    // get the next fragment ready in advance
    const nj = si + 1;
    if (si >= 0 && nj < segCount()) {
      const m2 = mediaById(S.assign[nj]);
      if (m2 && m2.kind === 'video') {
        const e2 = vidEl(m2, nj);
        if (e2 !== el && e2._prep !== nj) {
          e2._prep = nj;
          try { e2.pause(); e2.currentTime = (S.offs[nj] || 0) % (e2.duration || 1e9); } catch (e) { }
        }
      }
    }
  }

  const hold = document.createElement('canvas');           // last good picture, shown while a video is still seeking
  const hg = hold.getContext('2d');
  let holdOK = false;

  // A picture is anything with a size that can be drawn: a photo, a playing video or one decoded frame
  const elPic = (el, w, h) => w && h ? { w, h, draw: (c, ...a) => c.drawImage(el, ...a) } : null;
  const imgPic = el => elPic(el, el.naturalWidth, el.naturalHeight);
  function livePic(m, si) {
    const el = vidEl(m, si);
    if (m.kind !== 'video') return imgPic(el);
    return el.readyState < 2 || el.seeking ? null : elPic(el, el.videoWidth, el.videoHeight);
  }

  function render(t) {
    const W = cv.width, H = cv.height;
    if (!S.audio) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#050407'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#a49dae'; g.textAlign = 'center';
      g.font = `600 ${Math.round(W * 0.045)}px Segoe UI, sans-serif`;
      g.fillText(TR('Додай пісню та відео'), W / 2, H / 2 - 10);
      g.font = `${Math.round(W * 0.032)}px Segoe UI, sans-serif`;
      g.fillText(TR('або натисни «Спробувати демо»'), W / 2, H / 2 + W * 0.05);
      return;
    }
    const si = segAt(t), m = si >= 0 ? mediaById(S.assign[si]) : null;
    drawFrame(cv, g, t, { cuts: S.cuts, beats: S.beats, fx: opt.fx, caption: opt.caption }, si, !!m, m && livePic(m, si), true);
    syncVideo(t, si);
    S.lastSeg = si;
    S.forceSync = false;
  }

  // One picture of the montage at time t. The preview and the export both use it, so they look the same.
  // useHold: when the clip has no picture yet, show the last good one (only the live preview needs this).
  function drawFrame(cv, g, t, E, si, hasClip, pic, useHold) {
    const W = cv.width, H = cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#050407'; g.fillRect(0, 0, W, H);

    const bi = lastBefore(E.beats, t);
    const sinceBeat = bi >= 0 ? t - E.beats[bi] : 9;
    const sinceCut = si >= 0 ? t - E.cuts[si] : 9;
    const fx = E.fx, u = Math.min(W, H) / 720;                    // u: sizes in pixels grow with the video

    g.save();
    g.translate(W / 2, H / 2);
    let z = 1;
    if (fx.zoom) z += 0.12 * Math.exp(-sinceBeat * 8);
    if (fx.shake) {
      const k = Math.exp(-sinceBeat * 9) * W * 0.018, s = Math.floor(t * 40);
      g.translate((hash(s) - 0.5) * 2 * k, (hash(s + 9) - 0.5) * 2 * k);
    }
    g.scale(z * (fx.flip && si % 2 === 1 ? -1 : 1), z);
    if (pic) {
      const r = coverRect(pic.w, pic.h, W, H);
      pic.draw(g, r[0], r[1], r[2], r[3], -W / 2, -H / 2, W, H);
    } else if (!hasClip) {
      g.fillStyle = `hsl(${(si * 47) % 360},55%,22%)`; g.fillRect(-W / 2, -H / 2, W, H);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.textAlign = 'center';
      g.font = `700 ${Math.round(W * 0.3)}px Segoe UI, sans-serif`; g.fillText(String(si + 1), 0, W * 0.1);
    }
    g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0);

    if (hasClip && useHold) {
      if (pic) { if (hold.width !== W || hold.height !== H) { hold.width = W; hold.height = H; } hg.drawImage(cv, 0, 0); holdOK = true; }
      else if (holdOK && hold.width === W && hold.height === H) g.drawImage(hold, 0, 0);
    }

    if (fx.glitch) {
      const k = Math.exp(-sinceBeat * 7);
      if (k > 0.08) {
        const seed = (bi + 3) * 13;
        for (let i = 0; i < 4; i++) {
          const y = hash(seed + i) * H, h2 = 8 * u + hash(seed + i + 50) * H * 0.07, dx = (hash(seed + i + 90) - 0.5) * W * 0.14 * k;
          g.drawImage(cv, 0, y, W, h2, dx, y, W, h2);
        }
      }
    }
    if (fx.red) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = `rgba(255,${Math.round(70 - 40 * Math.exp(-sinceBeat * 6))},${Math.round(90 - 50 * Math.exp(-sinceBeat * 6))},0.55)`;
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
    if (fx.flash) {
      const a = 0.55 * Math.exp(-sinceCut * 14);
      if (a > 0.01) { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(0, 0, W, H); }
    }
    // vignette
    const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);

    if (E.caption.trim()) {
      const txt = E.caption.trim().toUpperCase();
      const pulse = 1 + 0.07 * Math.exp(-sinceBeat * 9);
      let size = Math.round(W * 0.07 * pulse);
      g.font = `800 ${size}px Segoe UI, Arial, sans-serif`;
      while (g.measureText(txt).width > W * 0.88 && size > 14) { size -= 2; g.font = `800 ${size}px Segoe UI, Arial, sans-serif`; }
      g.textAlign = 'center'; g.fillStyle = '#fff';
      g.shadowColor = 'rgba(200,30,58,0.9)'; g.shadowBlur = 24 * u;
      g.fillText(txt, W / 2, H * 0.9);
      g.shadowBlur = 0;
    }
  }

  // =====================================================================
  //  MAIN LOOP
  // =====================================================================
  function loop() {
    if (S.exporting === 'file') return requestAnimationFrame(loop);      // the export shows its own frames
    const t = now();
    $('head').style.left = S.audio ? (t / dur() * 100) + '%' : '0%';
    followHead(t);
    $('timeLbl').textContent = fmt(t) + ' / ' + fmt(dur());
    render(t);
    if (S.exporting) {
      showProgress(t / Math.max(0.1, dur()));
    }
    requestAnimationFrame(loop);
  }

  // =====================================================================
  //  EXPORT
  // =====================================================================
  const script = src => new Promise((ok, no) => {
    const e = document.createElement('script');
    e.src = src; e.onload = ok; e.onerror = () => { e.remove(); no(new Error('lib')); };
    document.head.append(e);
  });
  let kitLib = null;                                        // the MP4 library of the visualizer, loaded only for an export
  const videoLib = () => kitLib || (kitLib = script('viz/lib/mediabunny.min.js').then(() => window.Mediabunny).catch(e => { kitLib = null; throw e; }));
  // a pause that lets the page breathe and, unlike a timer, isn't slowed down in the background
  const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

  function exportSize() {
    const q = opt.q, long = Math.round(q * 16 / 9);
    return opt.aspect === '16:9' ? [long, q] : opt.aspect === '1:1' ? [q, q] : [q, long];
  }

  function showProgress(k, left) {
    $('progressBar').style.width = (k * 100) + '%';
    if (S.cancel) return;
    let txt = 'Експорт… ' + Math.round(k * 100) + '%';
    if (left != null) txt += ' · ще приблизно ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    $('progressTxt').textContent = txt;
  }

  // mode: 'file' (frame by frame), 'live' (recording) or false (finished)
  let wake = null;
  function exportMode(mode) {
    S.exporting = mode;
    document.querySelectorAll('.side, main').forEach(e => { e.inert = !!mode; });
    $('progress').classList.toggle('hidden', !mode);
    if (!mode) {
      if (wake) wake.release().catch(() => { });
      wake = null; S.forceSync = true;
      return;
    }
    $('progressBar').style.width = '0%';
    $('progressTxt').textContent = 'Готую відео…';
    $('progressNote').textContent = mode === 'live'
      ? 'Цей браузер не вміє робити відео покадрово, тому йде запис наживо зі звичайною якістю. Не згортай вікно.'
      : 'Не закривай сторінку, поки робиться відео';
    $('btnExportCancel').focus();
    if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(w => { if (S.exporting) wake = w; else w.release(); }).catch(() => { });
  }

  function cancelExport() {
    if (!S.exporting || S.cancel) return;
    S.cancel = true;
    $('progressTxt').textContent = 'Зупиняю…';
    if (S.exporting === 'live') { pause(); if (S.recorder.state !== 'inactive') S.recorder.stop(); }
  }

  function showResult(blob, ext, W, H, fps) {
    if (blob.size < 1000) return toast('Запис вийшов порожнім, спробуй ще раз');
    const v = $('resVideo');
    if (v.src) URL.revokeObjectURL(v.src);
    const url = URL.createObjectURL(blob);
    v.src = url;
    $('resDl').href = url; $('resDl')._blob = blob; $('resDl').download = 'dracula-edit.' + ext;
    $('resInfo').textContent = `${ext.toUpperCase()} · ${W}×${H} · ${fps} кадрів/с · ${(blob.size / 1048576).toFixed(1)} МБ`;
    $('modal').classList.remove('hidden');
  }

  async function exportVideo() {
    if (S.exporting) return;
    if (!S.audio) return toast('Спочатку додай пісню');
    if (!S.media.length) return toast('Додай хоча б одне відео або фото');
    if (clipTimer) { clearTimeout(clipTimer); clipTimer = null; applyExcerpt(); }       // the excerpt was moved a moment ago
    pause();
    ac(); AC.resume().catch(() => { });                     // must start from the click, the live recording may need it
    S.cancel = false; exportMode('file');
    let done = true;
    try { done = await buildFile(); }
    catch (e) {
      console.error(e);
      if (!S.cancel) toast(/memory|allocation/i.test(e && e.message) ? 'Не вистачило пам\'яті. Вибери 720p або коротший шматок.'
        : `Не вдалося зробити відео: ${(e && e.message) || e}. Спробуй 720p або 30 кадрів/с.`);
    }
    exportMode(false);
    if (S.cancel) return toast('Експорт скасовано');
    if (!done) await recordLive();
  }

  // the working audio as 48 kHz stereo
  function exportSound(buf) {
    const o = new OfflineAudioContext(2, Math.ceil(buf.duration * 48000), 48000), n = o.createBufferSource();
    n.buffer = buf; n.connect(o.destination); n.start(0);
    return o.startRendering();
  }

  // Gives the exact picture of a video clip for each asked time. It decodes the file itself;
  // a file that can't be decoded this way is read by moving a hidden player to every time.
  function clipReader(M, m) {
    let input = null, sink = null, first = 0, it = null, sample = null, vid = null, times = [], k = 0;
    const drop = () => { if (sample) sample.close(); sample = null; };
    const stop = async () => { const i = it; it = null; drop(); if (i) await i.return().catch(() => { }); };
    return {
      async open() {
        try {
          input = new M.Input({ source: new M.BlobSource(m.file), formats: M.ALL_FORMATS });
          const track = await input.getPrimaryVideoTrack();
          if (track && await track.canDecode()) { first = await track.getFirstTimestamp(); sink = new M.VideoSampleSink(track); }
        } catch (e) { sink = null; }
      },
      async begin(list) {
        await stop();
        times = list; k = 0;
        // 1 ms forward: a time that falls exactly on a frame must not round down to the frame before it
        if (sink) it = sink.samplesAtTimestamps(list.map(t => Math.max(first, t + 0.001)));
      },
      async next() {
        const t = times[k++];
        if (it) {
          try {
            const r = await it.next();
            if (r.value) { drop(); sample = r.value; return { w: sample.displayWidth, h: sample.displayHeight, draw: (c, ...a) => sample.draw(c, ...a) }; }
          } catch (e) { console.warn('decoder', m.name, e); await stop(); sink = null; }
        }
        if (!vid) {
          vid = document.createElement('video');
          vid.muted = true; vid.playsInline = true; vid.preload = 'auto'; vid.src = m.url;
          await once(vid, 'loadeddata', 30000);
        }
        const ready = once(vid, 'seeked', 8000);
        // 'seeked' can come a moment before the new picture is on the player; the same picture again gives no signal, hence the limit
        const shown = vid.requestVideoFrameCallback ? new Promise(r => { vid.requestVideoFrameCallback(r); }) : null;
        vid.currentTime = t + 0.001;
        await ready;
        if (shown) await Promise.race([shown, new Promise(r => setTimeout(r, 150))]);
        if (vid.seeking || vid.readyState < 2) throw new Error(m.name);
        return elPic(vid, vid.videoWidth, vid.videoHeight);
      },
      async close() {
        await stop();
        if (input) input.dispose();
        if (vid) { vid.removeAttribute('src'); vid.load(); }
      }
    };
  }

  // Makes the MP4 frame by frame: a slow device takes longer, but no frame is lost.
  // Returns false when this browser can't do it, and then the live recording takes over.
  async function buildFile() {
    if (!window.VideoEncoder) return false;
    const M = await videoLib().catch(() => null); if (!M) return false;
    const [W, H] = exportSize(), fps = opt.fps;
    // a copy of the montage: files that finish loading now must not change it halfway
    const E = { cuts: [...S.cuts], beats: [...S.beats], offs: [...S.offs], clips: S.assign.map(mediaById), fx: { ...opt.fx }, caption: opt.caption, audio: S.audio };
    const bitrate = (opt.q === 1080 ? 10e6 : 5.5e6) * (fps === 60 ? 1.35 : 1);
    const codec = await M.getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9'], { width: W, height: H, bitrate, frameRate: fps });
    if (!codec) return false;
    if (!await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000, bitrate: 192e3 })) {
      try { await script('viz/lib/mediabunny-aac-encoder.min.js'); window.MediabunnyAacEncoder.registerAacEncoder(); } catch (e) { return false; }
    }
    if (S.cancel) return true;

    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { alpha: false }); x.imageSmoothingQuality = 'high';
    const pcm = await exportSound(E.audio);
    const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
    const video = new M.CanvasSource(c, { codec, bitrate, keyFrameInterval: 1, latencyMode: 'quality' });
    const sound = new M.AudioBufferSource({ codec: 'aac', bitrate: 192e3 });
    out.addVideoTrack(video, { frameRate: fps }); out.addAudioTrack(sound);
    const readers = new Map();
    let ok = false;
    try {
      // if the sound encoder is refused here, the live recording still works
      try { await out.start(); await sound.add(pcm); sound.close(); } catch (e) { console.warn(e); return false; }

      const n = Math.max(1, Math.round(E.audio.duration * fps)), segOf = i => segAt(i / fps + 1e-6, E.cuts);
      const began = performance.now();
      let seen = 0, cur = -1, reader = null, still = null;
      for (let i = 0; i < n && !S.cancel; i++) {
        const si = segOf(i), m = E.clips[si];
        if (si !== cur) {
          cur = si; reader = still = null;
          if (m && m.kind === 'video') {
            reader = readers.get(m.id);
            if (!reader) { readers.set(m.id, reader = clipReader(M, m)); await reader.open(); }
            const d = m.el.duration || Infinity, times = [];
            for (let j = i; j < n && segOf(j) === si; j++) times.push(((E.offs[si] || 0) + Math.max(0, j / fps - E.cuts[si])) % d);
            await reader.begin(times);
          } else if (m) still = imgPic(m.el);
        }
        drawFrame(c, x, i / fps + 1e-6, E, si, !!m, reader ? await reader.next() : still, false);
        await video.add(i / fps, 1 / fps);
        const at = performance.now();
        if (at - seen > 250) {
          seen = at;
          g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, 0, cv.width, cv.height);
          const k = (i + 1) / n;
          showProgress(k, at - began > 2000 ? Math.ceil((at - began) / 1000 * (1 - k) / k) : null);
        }
        await breathe();
      }
      if (S.cancel) return true;
      showProgress(1); $('progressTxt').textContent = 'Складаю файл…';
      video.close(); await out.finalize(); ok = true;
      if (!S.cancel) showResult(new Blob([out.target.buffer], { type: 'video/mp4' }), 'mp4', W, H, fps);
      return true;
    } finally {
      for (const r of readers.values()) await r.close().catch(() => { });
      if (!ok) await out.cancel().catch(() => { });
    }
  }

  // Fallback for browsers without frame-by-frame encoding: records the preview while it plays
  async function recordLive() {
    if (typeof MediaRecorder === 'undefined' || !cv.captureStream) return toast('Запис відео тут недоступний');
    seek(0);
    const stream = cv.captureStream(30);
    dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
    const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
    let rec;
    try { rec = new MediaRecorder(stream, Object.assign({ videoBitsPerSecond: 8000000, audioBitsPerSecond: 192000 }, mime ? { mimeType: mime } : {})); }
    catch (e) { return toast('Не вдалося почати запис: ' + e.message); }
    S.recorder = rec; S.chunks = []; S.mime = mime || rec.mimeType || 'video/webm';
    let hidden = false;
    const onHide = () => { if (document.hidden && !S.cancel) { hidden = true; cancelExport(); } };
    document.addEventListener('visibilitychange', onHide);
    rec.ondataavailable = e => { if (e.data && e.data.size) S.chunks.push(e.data); };
    rec.onstop = () => {
      document.removeEventListener('visibilitychange', onHide);
      stream.getVideoTracks().forEach(tr => tr.stop());
      exportMode(false); pause(); seek(0);
      const blob = new Blob(S.chunks, { type: S.mime.split(';')[0] }); S.chunks = [];
      if (S.cancel) return toast(hidden ? 'Запис перервано, бо вікно згорнули. Запусти ще раз.' : 'Експорт скасовано');
      showResult(blob, S.mime.includes('mp4') ? 'mp4' : 'webm', cv.width, cv.height, 30);
    };
    exportMode('live');
    rec.start(500);
    await play(0);
  }

  // =====================================================================
  //  DEMO DATA (synthetic track + generated pictures)
  // =====================================================================
  function makeDemoBuffer() {
    ac();
    const sr = 44100, bpm = 128, len = 40, spb = 60 / bpm;
    const buf = AC.createBuffer(1, sr * len, sr), d = buf.getChannelData(0);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    for (let b = 0; b * spb < len; b++) {
      const t0 = b * spb;
      let ph = 0;
      for (let i = 0, n = Math.floor(0.35 * sr); i < n; i++) {
        const tt = i / sr, idx = Math.floor(t0 * sr) + i; if (idx >= d.length) break;
        ph += 2 * Math.PI * (45 + 110 * Math.exp(-tt * 22)) / sr;
        d[idx] += Math.sin(ph) * Math.exp(-tt * 9) * 0.9;
      }
      if (b % 2 === 1) for (let i = 0, n = Math.floor(0.15 * sr); i < n; i++) {
        const idx = Math.floor(t0 * sr) + i; if (idx >= d.length) break; d[idx] += rnd() * Math.exp(-i / sr * 24) * 0.5;
      }
      const th = t0 + spb / 2;
      for (let i = 0, n = Math.floor(0.05 * sr); i < n; i++) {
        const idx = Math.floor(th * sr) + i; if (idx >= d.length) break; d[idx] += rnd() * Math.exp(-i / sr * 90) * 0.22;
      }
      for (let i = 0, n = Math.floor(spb * 0.9 * sr); i < n; i++) {
        const idx = Math.floor(t0 * sr) + i; if (idx >= d.length) break; d[idx] += Math.sin(2 * Math.PI * 55 * i / sr) * 0.12 * Math.exp(-i / sr * 2);
      }
    }
    return buf;
  }

  function demoImage(n) {
    return new Promise(res => {
      const c = document.createElement('canvas'); c.width = 540; c.height = 960;
      const x = c.getContext('2d');
      const hues = [350, 270, 200, 30, 150];
      const h = hues[(n - 1) % hues.length];
      const gr = x.createLinearGradient(0, 0, 540, 960);
      gr.addColorStop(0, `hsl(${h},75%,48%)`); gr.addColorStop(1, `hsl(${h + 40},70%,12%)`);
      x.fillStyle = gr; x.fillRect(0, 0, 540, 960);
      x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 3;
      for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(270, 480, 60 + i * 55, 0, Math.PI * 2); x.stroke(); }
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 320px Segoe UI, Arial, sans-serif'; x.fillText(String(n), 270, 570);
      c.toBlob(b => res(new File([b], 'Демо ' + n + '.png', { type: 'image/png' })), 'image/png');
    });
  }

  async function loadDemo() {
    pause();
    S.media.forEach(m => { if (m.kind === 'video') m.el.pause(); });
    S.media = []; S.curVideo = null;
    for (let i = 1; i <= 5; i++) await addMedia(await demoImage(i));
    setAudio(makeDemoBuffer(), 'Демо-трек 128 BPM', true);
    $('caption').value = 'DRACULA ENGINE'; opt.caption = 'DRACULA ENGINE';
    rebuild(); seek(0);
    toast('Демо завантажено, натисни ▶ або «Експорт»');
  }

  // =====================================================================
  //  TIMELINE: ZOOM + EDITABLE CUT LINES (red lines)
  // =====================================================================
  const tlScroll = $('tlScroll'), tlEl = $('tl'), cutsEl = $('cuts');
  S.zoom = 1; S.cutSel = null;
  const MINGAP = 0.15, MAXZOOM = 12;

  function infoText() {
    $('infoLbl').textContent = S.audio ? `${S.beats.length} ударів · ${Math.max(0, S.cuts.length - 1)} кадрів` : 'Додай пісню та кліпи';
  }

  function setZoom(z, px) {
    z = clamp(z, 1, MAXZOOM);
    const w0 = tlEl.clientWidth || 1;
    if (px == null) {
      const hx = S.audio ? now() / dur() * w0 - tlScroll.scrollLeft : tlScroll.clientWidth / 2;
      px = clamp(hx, 0, tlScroll.clientWidth);
    }
    const frac = (tlScroll.scrollLeft + px) / w0;
    S.zoom = z; tlEl.style.width = (z * 100) + '%';
    $('tlZoom').value = z; $('zoomLbl').textContent = (Math.round(z * 10) / 10) + '×';
    tlScroll.scrollLeft = frac * tlEl.clientWidth - px;
    drawWave();
  }
  $('tlZoom').addEventListener('input', e => setZoom(parseFloat(e.target.value)));
  $('tlIn').addEventListener('click', () => setZoom(S.zoom * 1.6));
  $('tlOut').addEventListener('click', () => setZoom(S.zoom / 1.6));
  $('tlFit').addEventListener('click', () => setZoom(1));
  tlScroll.addEventListener('wheel', ev => {
    if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); setZoom(S.zoom * (ev.deltaY < 0 ? 1.25 : 0.8), ev.clientX - tlScroll.getBoundingClientRect().left); }
    else if (S.zoom > 1 && Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { ev.preventDefault(); tlScroll.scrollLeft += ev.deltaY; }
  }, { passive: false });
  // while playing, the zoomed timeline follows the playhead
  function followHead(t) {
    if (S.zoom <= 1 || !S.playing || !S.audio) return;
    const x = t / dur() * tlEl.clientWidth, v0 = tlScroll.scrollLeft, w = tlScroll.clientWidth;
    if (x > v0 + w * 0.88 || x < v0) tlScroll.scrollLeft = Math.max(0, x - w * 0.12);
  }

  function reindexAfter(fn) { S.pin = new Set([...S.pin].map(fn).filter(p => p >= 0)); }

  function afterCutEdit() {
    computeOffsets(); renderSegs(); drawWave(); infoText(); S.forceSync = true;
  }

  function removeCut(k) {
    if (!S.audio || k < 1 || k >= S.cuts.length - 1) return;
    S.cuts.splice(k, 1); S.assign.splice(k, 1); S.offs.splice(k, 1);
    reindexAfter(p => p < k ? p : p === k ? -1 : p - 1);
    S.cutSel = null; S.sel = null;
    afterCutEdit();
  }

  function addCut(t) {
    if (!S.audio) return;
    const i = segAt(t);
    if (i < 0 || t - S.cuts[i] < MINGAP || S.cuts[i + 1] - t < MINGAP) return toast('Тут замало місця для нової лінії');
    const mi = S.media.findIndex(m => m.id === S.assign[i]);
    S.cuts.splice(i + 1, 0, t);
    S.assign.splice(i + 1, 0, S.media.length ? S.media[(mi + 1) % S.media.length].id : null);
    S.offs.splice(i + 1, 0, 0);
    reindexAfter(p => p <= i ? p : p + 1);
    S.cutSel = i + 1; S.sel = null;
    afterCutEdit();
  }

  function renderCuts() {
    cutsEl.innerHTML = '';
    if (!S.audio) return;
    const d = S.audio.duration;
    for (let k = 1; k < S.cuts.length - 1; k++) {
      const c = document.createElement('div');
      c.className = 'cut' + (S.cutSel === k ? ' sel' : '');
      c.dataset.k = k; c.style.left = (S.cuts[k] / d * 100) + '%';
      c.title = 'Червона лінія: тягни, щоб перемістити · Delete — видалити';
      const x = document.createElement('button');
      x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Видалити лінію');
      x.addEventListener('pointerdown', e => e.stopPropagation());
      x.addEventListener('click', e => { e.stopPropagation(); removeCut(k); });
      c.appendChild(x);
      c.addEventListener('pointerdown', ev => startCutDrag(ev, k, c));
      cutsEl.appendChild(c);
    }
  }

  function selectCut(k) {
    S.cutSel = k;
    [...cutsEl.children].forEach(c => c.classList.toggle('sel', parseInt(c.dataset.k, 10) === k));
  }

  function startCutDrag(ev, k, el) {
    ev.preventDefault(); ev.stopPropagation();
    selectCut(k);
    el.setPointerCapture(ev.pointerId);
    const d = S.audio.duration, segEls = $('segs').children;
    let moved = false;
    const mv = e => {
      const r = wv.getBoundingClientRect();
      let t = clamp((e.clientX - r.left) / r.width, 0, 1) * d;
      if (!e.altKey) {                                          // magnet to the nearest beat
        let best = null, bd = 0.05;
        S.beats.forEach(b => { const q = Math.abs(b - t); if (q < bd) { bd = q; best = b; } });
        if (best != null) t = best;
      }
      t = clamp(t, S.cuts[k - 1] + MINGAP, S.cuts[k + 1] - MINGAP);
      if (t === S.cuts[k]) return;
      moved = true; S.cuts[k] = t;
      el.style.left = (t / d * 100) + '%';
      const a = segEls[k - 1], b = segEls[k];
      if (a) a.style.width = ((t - S.cuts[k - 1]) / d * 100) + '%';
      if (b) { b.style.left = (t / d * 100) + '%'; b.style.width = ((S.cuts[k + 1] - t) / d * 100) + '%'; }
    };
    const up = () => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      if (moved) { computeOffsets(); renderSegs(); S.forceSync = true; }
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }

  wv.addEventListener('dblclick', ev => {
    if (!S.audio) return;
    const r = wv.getBoundingClientRect();
    addCut(clamp((ev.clientX - r.left) / r.width, 0, 1) * dur());
  });
  $('btnCutAdd').addEventListener('click', () => addCut(now()));
  $('btnCutDel').addEventListener('click', () => {
    if (S.cutSel != null) return removeCut(S.cutSel);
    // no line chosen: remove the nearest one to the playhead
    let k = -1, bd = 1e9; const t = now();
    for (let q = 1; q < S.cuts.length - 1; q++) { const dd = Math.abs(S.cuts[q] - t); if (dd < bd) { bd = dd; k = q; } }
    if (k > 0) removeCut(k); else toast('Немає ліній для видалення');
  });
  document.addEventListener('keydown', ev => {
    if (S.exporting || !$('view-edit').classList.contains('on') || !$('fragModal').classList.contains('hidden')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((ev.target.tagName || ''))) return;
    if ((ev.key === 'Delete' || ev.key === 'Backspace') && S.cutSel != null) { ev.preventDefault(); removeCut(S.cutSel); }
  });

  // =====================================================================
  //  SONG EXCERPT (choose the part of the track, like in the visualizer)
  // =====================================================================
  const sw = $('songWave'), sg = sw.getContext('2d');

  function clipLabel() {
    const full = S.full; if (!full) return;
    const end = Math.min(full.duration, S.clipStart + S.clipLen);
    $('clipLbl').textContent = `${fmt(S.clipStart)} – ${fmt(end)} (з ${fmt(full.duration)})`;
  }

  function drawSongWave() {
    const full = S.full; if (!full || !S.fullPeaks) return;
    const dpr = window.devicePixelRatio || 1, w = sw.clientWidth, h = sw.clientHeight;
    if (!w || !h) return;
    sw.width = Math.round(w * dpr); sw.height = Math.round(h * dpr);
    sg.setTransform(dpr, 0, 0, dpr, 0, 0);
    sg.clearRect(0, 0, w, h);
    const css = getComputedStyle(document.body), P = S.fullPeaks;
    sg.fillStyle = css.getPropertyValue('--wave').trim() || '#888';
    for (let x = 0; x < w; x++) {
      const bh = Math.max(2, P[Math.min(P.length - 1, Math.floor(x / w * P.length))] * h * 0.9);
      sg.fillRect(x, (h - bh) / 2, 1, bh);
    }
    const x0 = S.clipStart / full.duration * w, x1 = Math.min(1, (S.clipStart + S.clipLen) / full.duration) * w;
    sg.fillStyle = 'rgba(255,59,92,0.28)'; sg.fillRect(x0, 0, x1 - x0, h);
    sg.fillStyle = '#ff3b5c'; sg.fillRect(x0, 0, 3, h); sg.fillRect(x1 - 3, 0, 3, h);
  }

  function updateClipUI() {
    const full = S.full, row = $('songRow');
    row.classList.toggle('hidden', !full);
    if (!full) return;
    const sl = $('clipStart'), dur = full.duration;
    sl.max = Math.max(0, dur - S.clipLen).toFixed(1);
    sl.value = S.clipStart;
    sl.disabled = dur <= S.clipLen + 0.05;
    $('clipLen').value = S.clipLen >= dur - 0.05 ? 'all' : String(Math.round(S.clipLen));
    clipLabel(); drawSongWave();
  }

  let clipTimer = null;
  const queueExcerpt = () => { clearTimeout(clipTimer); clipTimer = setTimeout(() => { clipTimer = null; applyExcerpt(); }, 350); };
  $('clipStart').addEventListener('input', e => { S.clipStart = parseFloat(e.target.value); clipLabel(); drawSongWave(); queueExcerpt(); });
  $('clipLen').addEventListener('change', e => {
    if (!S.full) return;
    S.clipLen = e.target.value === 'all' ? S.full.duration : Math.min(S.full.duration, parseInt(e.target.value, 10));
    applyExcerpt();
  });
  sw.addEventListener('click', e => {
    if (!S.full) return;
    const r = sw.getBoundingClientRect();
    S.clipStart = clamp((e.clientX - r.left) / r.width * S.full.duration - S.clipLen / 2, 0, Math.max(0, S.full.duration - S.clipLen));
    applyExcerpt();
  });

  // =====================================================================
  //  FRAGMENT EDITOR (replace a fragment / choose its part of the source video)
  // =====================================================================
  const F = { i: -1, m: null, start: 0, len: 1, job: 0, v: null };
  const fcv = $('fragCv'), fg = fcv.getContext('2d');

  function fragDraw() {
    fg.fillStyle = '#050407'; fg.fillRect(0, 0, fcv.width, fcv.height);
    const m = F.m; if (!m) return;
    const el = m.kind === 'video' ? F.v : m.el;
    if (!el) return;
    const w0 = m.kind === 'video' ? el.videoWidth : el.naturalWidth, h0 = m.kind === 'video' ? el.videoHeight : el.naturalHeight;
    if (!w0 || !h0) return;
    const k = Math.min(fcv.width / w0, fcv.height / h0), w = w0 * k, h = h0 * k;
    fg.drawImage(el, (fcv.width - w) / 2, (fcv.height - h) / 2, w, h);
  }

  function fragLabel() {
    const m = F.m, mark = $('fragMark');
    if (m && m.kind === 'video') {
      $('fragLbl').textContent = `Початок у відео: ${fmt(F.start)} · кінець: ${fmt(F.start + F.len)} · довжина кадру ${F.len.toFixed(2)} с (усього ${fmt(m.dur)})`;
      if (m.dur > 0) { mark.style.display = 'block'; mark.style.left = (F.start / m.dur * 100) + '%'; mark.style.width = Math.max(0.8, F.len / m.dur * 100) + '%'; }
    } else { $('fragLbl').textContent = ''; mark.style.display = 'none'; }
  }

  function fragList() {
    const box = $('fragMedia'); box.innerHTML = '';
    S.media.forEach(m => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'fm' + (F.m && F.m.id === m.id ? ' on' : '');
      const im = document.createElement('img'); im.src = m.thumb; im.alt = '';
      const t = document.createElement('span'); t.textContent = showName(m.name);
      b.append(im, t);
      b.addEventListener('click', () => { F.start = 0; fragSetMedia(m); });
      box.appendChild(b);
    });
  }

  async function fragStrip(m) {
    const box = $('fragStrip'), job = ++F.job, N = 12;
    box.querySelectorAll('.sthumb').forEach(x => x.remove());
    const cells = [];
    for (let k = 0; k < N; k++) {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'sthumb'; c.setAttribute('aria-label', 'Місце у відео ' + (k + 1) + ' з ' + N);
      c.addEventListener('click', () => fragPick(k / N * m.dur));
      box.insertBefore(c, $('fragMark')); cells.push(c);
    }
    m.strip = m.strip || [];
    for (let k = 0; k < N; k++) {
      if (job !== F.job) return;
      if (!m.strip[k]) m.strip[k] = (await grabThumb(m, (k + 0.5) / N * m.dur, 96, 54)) || '';
      if (job !== F.job) return;
      if (m.strip[k]) cells[k].style.backgroundImage = `url("${m.strip[k]}")`;
    }
  }

  function fragPick(t) {
    const m = F.m; if (!m || m.kind !== 'video') return;
    F.start = clamp(t, 0, Math.max(0, (m.dur || 0) - F.len));
    $('fragStart').value = F.start;
    try { F.v.currentTime = F.start; } catch (e) { }
    fragLabel();
  }

  function fragSetMedia(m) {
    F.m = m;
    [...$('fragMedia').children].forEach((b, k) => b.classList.toggle('on', !!m && !!S.media[k] && S.media[k].id === m.id));
    const isVid = !!m && m.kind === 'video';
    $('fragSrc').classList.toggle('hidden', !isVid);
    $('fragImgNote').classList.toggle('hidden', !m || isVid);
    if (isVid) {
      const max = Math.max(0, (m.dur || 0) - F.len);
      F.start = clamp(F.start, 0, max);
      const sl = $('fragStart'); sl.max = max.toFixed(2); sl.value = F.start; sl.disabled = max <= 0;
      if (!F.v) {
        F.v = document.createElement('video'); F.v.muted = true; F.v.preload = 'auto';
        F.v.addEventListener('seeked', fragDraw); F.v.addEventListener('loadeddata', fragDraw);
      }
      if (F.v._u !== m.url) { F.v._u = m.url; F.v.src = m.url; }
      try { F.v.currentTime = F.start; } catch (e) { }
      fragStrip(m);
    } else F.job++;
    fragLabel(); fragDraw();
  }

  function openFrag(i) {
    if (i == null || i < 0 || i >= segCount()) return toast('Спочатку додай пісню та кліпи');
    pause();
    F.i = i; F.len = S.cuts[i + 1] - S.cuts[i]; F.start = S.offs[i] || 0;
    $('fragTitle').textContent = `Кадр ${i + 1} · ${fmt(S.cuts[i])} – ${fmt(S.cuts[i + 1])}`;
    $('fragModal').classList.remove('hidden');
    F.m = mediaById(S.assign[i]) || S.media[0] || null;
    fragList();
    fragSetMedia(F.m);
  }

  function closeFrag() { F.job++; $('fragModal').classList.add('hidden'); if (F.v) F.v.pause(); }

  function fragApply() {
    const i = F.i, m = F.m;
    if (!m) return closeFrag();
    S.assign[i] = m.id;
    S.offs[i] = m.kind === 'video' ? F.start : 0;
    S.pin.add(i);
    S.sel = i;
    closeFrag(); renderSegs(); S.forceSync = true; seek(S.cuts[i]);
  }

  function fragReset() {
    const i = F.i;
    S.pin.delete(i);
    S.assign[i] = S.media.length ? S.media[i % S.media.length].id : null;
    computeOffsets();
    closeFrag(); renderSegs(); S.forceSync = true; seek(S.cuts[i]);
  }

  $('fragStart').addEventListener('input', e => {
    F.start = parseFloat(e.target.value);
    try { F.v.currentTime = F.start; } catch (err) { }
    fragLabel();
  });
  $('fragDone').addEventListener('click', fragApply);
  $('fragReset').addEventListener('click', fragReset);
  $('fragCancel').addEventListener('click', closeFrag);
  $('fragAdd').addEventListener('click', () => $('inFrag').click());
  $('inFrag').addEventListener('change', async e => {
    const before = S.media.length;
    for (const f of [...e.target.files]) await addMedia(f);
    e.target.value = '';
    renderBin(); fragList();
    if (S.media.length > before) { F.start = 0; fragSetMedia(S.media[S.media.length - 1]); }
  });
  $('btnEditSeg').addEventListener('click', () => openFrag(S.sel != null ? S.sel : segAt(now())));
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('fragModal').classList.contains('hidden')) closeFrag(); });

  // =====================================================================
  //  UI WIRING
  // =====================================================================
  function bindGroup(id, attr, onPick) {
    $(id).addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      [...$(id).children].forEach(x => x.classList.toggle('on', x === b));
      onPick(b.dataset[attr]);
    });
  }
  bindGroup('modeBtns', 'mode', v => { opt.mode = v; rebuild(); });
  bindGroup('everyBtns', 'every', v => { opt.every = parseInt(v, 10); rebuild(); });
  bindGroup('aspectBtns', 'aspect', v => { opt.aspect = v; sizeCanvas(); });
  bindGroup('sliceBtns', 'slice', v => { opt.slice = v; computeOffsets(); renderSegs(); S.forceSync = true; });
  bindGroup('qBtns', 'q', v => { opt.q = parseInt(v, 10); });
  bindGroup('fpsBtns', 'fps', v => { opt.fps = parseInt(v, 10); });
  $('fxBtns').addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    const k = b.dataset.fx; opt.fx[k] = !opt.fx[k]; b.classList.toggle('on', opt.fx[k]);
  });
  $('sens').addEventListener('input', ev => { opt.sens = parseInt(ev.target.value, 10); rebuild(); });
  $('caption').addEventListener('input', ev => { opt.caption = ev.target.value; });

  $('btnDemo').addEventListener('click', loadDemo);
  $('btnAudio').addEventListener('click', () => $('inAudio').click());
  $('btnMedia').addEventListener('click', () => $('inMedia').click());
  $('inAudio').addEventListener('change', async e => { if (e.target.files[0]) { await loadAudioFile(e.target.files[0]); } e.target.value = ''; });
  $('inMedia').addEventListener('change', async e => { await addFiles(e.target.files); e.target.value = ''; });
  $('btnPlay').addEventListener('click', () => { S.playing ? pause() : play(); });
  $('btnShuffle').addEventListener('click', shuffleClips);
  $('btnExport').addEventListener('click', exportVideo);
  $('btnExportCancel').addEventListener('click', cancelExport);
  $('resClose').addEventListener('click', () => { $('modal').classList.add('hidden'); $('resVideo').pause(); });

  // scrub on the waveform
  let scrubbing = false, wasPlaying = false;
  const tAt = ev => { const r = wv.getBoundingClientRect(); return clamp((ev.clientX - r.left) / r.width, 0, 1) * dur(); };
  wv.addEventListener('pointerdown', ev => {
    if (!S.audio) return;
    scrubbing = true; wasPlaying = S.playing; if (S.playing) pause();
    wv.setPointerCapture(ev.pointerId); S.offset = tAt(ev); S.forceSync = true;
  });
  wv.addEventListener('pointermove', ev => { if (scrubbing) { S.offset = tAt(ev); S.forceSync = true; } });
  wv.addEventListener('pointerup', () => { if (!scrubbing) return; scrubbing = false; if (wasPlaying) play(S.offset); });

  // drag files anywhere on the editor
  const view = $('view-edit');
  view.addEventListener('dragover', ev => { if (ev.dataTransfer && [...ev.dataTransfer.types].includes('Files')) ev.preventDefault(); });
  view.addEventListener('drop', ev => { if (ev.dataTransfer.files && ev.dataTransfer.files.length && !ev.defaultPrevented) { ev.preventDefault(); addFiles(ev.dataTransfer.files); } });

  document.addEventListener('keydown', ev => {
    if (S.exporting || ev.code !== 'Space' || !view.classList.contains('on')) return;
    if (/^(INPUT|TEXTAREA)$/.test((ev.target.tagName || ''))) return;
    ev.preventDefault(); S.playing ? pause() : play();
  });

  window.addEventListener('resize', () => { drawWave(); drawSongWave(); });
  window.addEventListener('themechange', () => { drawWave(); drawSongWave(); });
  window.addEventListener('langchange', () => { drawWave(); });

  sizeCanvas(); setPlayIcon(); renderBin(); drawWave();
  requestAnimationFrame(loop);
  setTimeout(drawWave, 100);

  window.DE = { S, opt, rebuild, loadDemo, addFiles, addMedia, play, pause, seek, exportVideo, toast, now, openFrag, applyExcerpt, renderBin };
})();
