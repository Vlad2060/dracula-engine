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
      if (!f.getAttribute('src')) f.setAttribute('src', 'viz/index.html');   // load the visualizer only when first opened
    }
    if (id === 'ai' && window.AI) window.AI.refresh();
    if (id !== 'edit' && window.DE) window.DE.pause();
    window.dispatchEvent(new Event('resize'));
  }
  document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => openTab(b.dataset.tab)));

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
