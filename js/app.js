(() => {
  'use strict';
  const $ = id => document.getElementById(id);

  // ---------- Theme ----------
  function setTheme(dark) {
    document.body.className = dark ? 'dark' : 'light';
    $('btnTheme').textContent = dark ? 'Світла тема' : 'Темна тема';
    try { localStorage.setItem('de-theme', dark ? 'dark' : 'light'); } catch (e) { }
    window.dispatchEvent(new Event('themechange'));
  }
  $('btnTheme').addEventListener('click', () => setTheme(!document.body.classList.contains('dark')));
  let saved = 'dark';
  try { saved = localStorage.getItem('de-theme') || 'dark'; } catch (e) { }
  setTheme(saved !== 'light');

  // ---------- Tabs ----------
  function openTab(id) {
    document.querySelectorAll('.nav').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'view-' + id));
    if (id === 'viz') {
      const f = $('vizFrame');
      if (!f.getAttribute('src')) f.setAttribute('src', 'viz/index.html#in-' + (window.I18N ? window.I18N.lang : 'uk'));   // load the visualizer only when first opened
    }
    const vip = $('vipFrame');
    if (id === 'vip') { if (!vip.getAttribute('src')) vip.setAttribute('src', 'cover/index.html#in-app'); }
    else if (vip.getAttribute('src')) vip.contentWindow.postMessage({ dePause: true }, '*');
    if (id === 'ai' && window.AI) window.AI.refresh();
    if (id !== 'edit' && window.DE) window.DE.pause();
    window.dispatchEvent(new Event('resize'));
  }
  document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => openTab(b.dataset.tab)));

  // The AI tab needs the desktop program, so the web and phone version leaves it out
  if (!window.dracula) document.querySelector('.nav[data-tab="ai"]').classList.add('hidden');

  // ---------- Visualizers: language and saving ----------
  const viz = $('vizFrame');
  const vizLang = () => { if (viz.getAttribute('src')) viz.contentWindow.postMessage({ deLang: window.I18N.lang }, '*'); };
  window.addEventListener('langchange', vizLang);
  viz.addEventListener('load', vizLang);
  window.addEventListener('message', async e => {
    const from = [viz, $('vipFrame')].find(f => f.contentWindow === e.source), r = from && e.data && e.data.deSave;
    if (!r) return;
    const answer = { id: r.id, ok: true };
    try { await window.saveFile(r.filename, r.blob); }
    catch (x) { Object.assign(answer, { ok: false, code: x.code, message: x.message }); }
    from.contentWindow.postMessage({ deSaved: answer }, '*');
  });

  // ---------- Visualizer: artists of a Spotify track (only the desktop program can read them) ----------
  window.addEventListener('message', async e => {
    const r = e.source === viz.contentWindow && e.data && e.data.deSpotify;
    if (!r) return;
    let artist = '';
    try { artist = window.dracula ? await window.dracula.spotifyArtist(r.track) : ''; } catch (x) { }
    viz.contentWindow.postMessage({ deSpotifyArtist: { id: r.id, artist } }, '*');
  });

  // ---------- Saving an edited video ----------
  $('resDl').addEventListener('click', async e => {
    const a = $('resDl');
    if (!a._blob) return;
    e.preventDefault();
    try { await window.saveFile(a.download, a._blob); }
    catch (x) { if (x.code !== 'declined') $('resInfo').textContent = 'Не вдалося зберегти відео. Відкрий програму в браузері.'; }
  });

  // ---------- Splash ----------
  let splashTimer = null;
  function hideSplash() {
    clearTimeout(splashTimer);
    const s = $('splash');
    s.classList.add('out');
    setTimeout(() => { s.style.display = 'none'; }, 650);
  }
  function showSplash() {
    const s = $('splash');
    s.classList.remove('out');
    s.style.display = 'none';
    void s.offsetWidth;                // restart the CSS animations
    s.style.display = 'flex';
    clearTimeout(splashTimer);
    splashTimer = setTimeout(hideSplash, 3400);
  }
  $('splash').addEventListener('click', hideSplash);
  $('btnSplash').addEventListener('click', showSplash);
  splashTimer = setTimeout(hideSplash, 3400);
})();
