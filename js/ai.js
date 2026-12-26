(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const api = window.dracula;
  const PRESETS = [
    ['Обкладинка треку', 'album cover art, dark gothic castle at night under a blood red moon, cinematic lighting, highly detailed'],
    ['Аніме-кадр', 'anime key visual, a lone vampire on a rooftop, neon city, dramatic composition'],
    ['Постер', 'moody concert poster, silhouette of a singer, red smoke, grain, bold composition'],
    ['Фон для відео', 'abstract vertical background, red and black liquid waves, glossy, 4k']
  ];
  const fmtMB = n => (n / 1048576).toFixed(n > 1e9 ? 0 : 1) + ' МБ';
  const state = { w: 768, h: 768, steps: 4, refs: [null, null, null, null], last: null, busy: false, ready: false, mode: 'local' };
  let picked = null;                                   // where the person chose to draw; until then the app picks
  try { picked = localStorage.getItem('de-ai-where'); } catch (e) { }

  PRESETS.forEach(([n, t]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = n;
    b.addEventListener('click', () => { $('aiPrompt').value = t; });
    $('aiPresets').appendChild(b);
  });

  function group(id, fn) {
    const g = $(id);
    g.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; [...g.children].forEach(c => c.classList.toggle('on', c === b)); fn(b); });
  }
  group('aiSize', b => { state.w = +b.dataset.w; state.h = +b.dataset.h; });
  group('aiSteps2', b => { state.steps = +b.dataset.s; });

  // reference slots
  for (let i = 0; i < 4; i++) {
    const slot = document.createElement('button'); slot.type = 'button'; slot.className = 'ref'; slot.textContent = 'Референс ' + (i + 1);
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.hidden = true;
    const del = document.createElement('button'); del.type = 'button'; del.className = 'ref-del hidden'; del.textContent = '×'; del.title = 'Прибрати референс'; del.setAttribute('aria-label', 'Прибрати референс');
    del.addEventListener('click', () => { state.refs[i] = null; inp.value = ''; slot.style.backgroundImage = ''; slot.textContent = 'Референс ' + (i + 1); del.classList.add('hidden'); });
    const box = document.createElement('div'); box.className = 'ref-box'; box.append(slot, del, inp);
    slot.addEventListener('click', () => inp.click());
    inp.addEventListener('change', () => {
      const f = inp.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {                         // keep refs small: faster on a 4 GB card
          const k = Math.min(1, 768 / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          state.refs[i] = c.toDataURL('image/png');
          slot.style.backgroundImage = `url("${state.refs[i]}")`; slot.textContent = ''; del.classList.remove('hidden');
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    });
    $('refs').append(box);
  }

  function setSteps(parts, running) {
    [...$('aiSteps').children].forEach(li => {
      const k = li.dataset.p, ok = parts && parts[k];
      li.classList.toggle('ok', !!ok);
      li.classList.toggle('run', !ok && running === k);
    });
  }

  async function refresh() {
    if (!api || !api.aiStatus) {
      $('aiWhere').parentNode.classList.add('hidden');
      $('aiState').textContent = 'Тільки в програмі';
      $('aiInstall').classList.remove('hidden'); $('btnInstall').disabled = true;
      $('aiGpu').textContent = 'У браузері ШІ не працює: запусти програму через START.bat.';
      return;
    }
    try {
      const g = await api.gpuInfo();
      $('aiGpu').textContent = g.ok ? `${g.name}, відеопам'яті ${(g.vramMb / 1024).toFixed(1)} ГБ. Малювати буде з допомогою оперативної пам'яті, трохи повільніше, але працює.` : 'Відеокарту NVIDIA не знайдено: ШІ працюватиме на процесорі, повільно.';
    } catch (e) { }
    const s = await api.aiStatus();
    state.mode = picked || (s.online && !s.installed ? 'online' : 'local');
    const on = state.mode === 'online';
    state.ready = on ? s.online : s.installed;
    [...$('aiWhere').children].forEach(b => b.classList.toggle('on', b.dataset.m === state.mode));
    $('aiWhereTxt').textContent = on ? 'Не навантажує відеокарту, потрібен інтернет' : 'Без інтернету, потрібна непогана відеокарта';
    setSteps(s.parts);
    $('aiInstall').classList.toggle('hidden', on || s.installed);
    $('aiOnline').classList.toggle('hidden', !on || s.online);
    $('aiCfOn').classList.toggle('hidden', !on || !s.online);
    $('aiSaving').classList.toggle('hidden', on || !s.installed || !s.level);
    $('aiQuality').classList.toggle('hidden', on);    // the online service always draws in 4 steps
    $('aiState').textContent = state.ready ? 'Готово до роботи' : on ? 'Потрібне підключення' : 'Потрібне встановлення';
    $('btnDraw').disabled = state.busy || !state.ready;
  }

  group('aiWhere', b => { picked = b.dataset.m; try { localStorage.setItem('de-ai-where', picked); } catch (e) { } refresh(); });
  $('btnCfOpen').addEventListener('click', () => api && api.aiOnlineKeys());
  $('btnCfSave').addEventListener('click', async () => {
    if (!api) return;
    $('btnCfSave').disabled = true; $('cfTxt').textContent = 'Перевіряю ключ…';
    const r = await api.aiOnlineSave({ account: $('cfAccount').value, token: $('cfToken').value });
    $('btnCfSave').disabled = false;
    $('cfTxt').textContent = r.ok ? 'Ключ зберігається лише на цьому комп\'ютері. Нікому його не передавай.' : r.error;
    if (!r.ok) return;
    $('cfToken').value = '';
    if (window.DE) window.DE.toast('Cloudflare підключено');
    await refresh();
  });
  $('btnCfForget').addEventListener('click', async () => { await api.aiOnlineForget(); await refresh(); });
  $('btnFullSize').addEventListener('click', async () => { await api.aiFullSize(); await refresh(); });

  if (api && api.onAiProgress) api.onAiProgress(p => {
    if (p.stage === 'download') {
      $('aiBarBox').classList.remove('hidden');
      const pc = p.total ? p.got / p.total * 100 : 0;
      $('aiBar').style.width = pc + '%';
      $('aiInstTxt').textContent = `${p.label}: ${fmtMB(p.got)}${p.total ? ' з ' + fmtMB(p.total) + ' (' + Math.round(pc) + '%)' : ''}`;
      const k = /Програма/.test(p.label) ? 'runtime' : /FLUX/.test(p.label) ? 'diffusion' : /Qwen/.test(p.label) ? 'llm' : 'vae';
      [...$('aiSteps').children].forEach(li => li.classList.toggle('run', li.dataset.p === k && !li.classList.contains('ok')));
    } else if (p.stage === 'info') $('aiInstTxt').textContent = p.label;
    else if (p.stage === 'error') $('aiInstTxt').textContent = 'Помилка: ' + p.label;
    else if (p.stage === 'retry') busyText(p.label);
    else if (p.stage === 'gen') $('aiGenTxt').textContent = p.label;
  });

  $('btnInstall').addEventListener('click', async () => {
    $('btnInstall').disabled = true; $('btnInstCancel').classList.remove('hidden');
    const r = await api.aiInstall();
    $('btnInstCancel').classList.add('hidden'); $('btnInstall').disabled = false;
    $('aiBarBox').classList.add('hidden');
    if (r.ok && window.DE) window.DE.toast('ШІ встановлено');
    await refresh();
    if (!r.ok) $('aiInstTxt').textContent = 'Помилка: ' + r.error + ' (натисни «Встановити» ще раз, докачає з місця зупинки)';
  });
  $('btnInstCancel').addEventListener('click', () => api.aiCancelInstall());

  function show(data, file) {
    $('aiCanvas').innerHTML = ''; $('aiCanvas').classList.remove('busy');
    const im = new Image(); im.src = data; $('aiCanvas').appendChild(im);
    state.last = { data, file }; $('aiResBtns').classList.remove('hidden');
    const t = new Image(); t.src = data; t.addEventListener('click', () => { show(data, file); });
    [...$('aiGallery').children].forEach(c => c.classList.remove('on')); t.classList.add('on');
    $('aiGallery').prepend(t);
  }

  function busyText(t) {
    const s = document.createElement('span'); s.className = 'muted'; s.textContent = t;
    $('aiCanvas').replaceChildren(s); $('aiCanvas').classList.add('busy');
  }

  $('btnDraw').addEventListener('click', async () => {
    const prompt = $('aiPrompt').value.trim();
    if (!prompt) return window.DE && window.DE.toast('Напиши, що намалювати');
    if (state.busy) return;
    state.busy = true; $('btnDraw').disabled = true; $('btnStopDraw').classList.remove('hidden');
    const online = state.mode === 'online';
    busyText(online ? 'Малюю через інтернет…' : 'Малюю… перший запуск може тривати кілька хвилин');
    const r = await api.aiGenerate({ prompt, w: state.w, h: state.h, steps: state.steps, seed: $('aiSeed').value, refs: state.refs.filter(Boolean), online });
    state.busy = false; $('btnStopDraw').classList.add('hidden');
    $('aiCanvas').classList.remove('busy');
    if (r.ok) { show(r.data, r.file); $('aiGenTxt').textContent = ''; }
    else { $('aiCanvas').innerHTML = '<span class="muted"></span>'; $('aiCanvas').firstChild.textContent = r.error; $('aiGenTxt').textContent = ''; }
    if (r.needKey) { await api.aiOnlineForget(); $('cfTxt').textContent = r.error; }
    await refresh();
  });
  $('btnStopDraw').addEventListener('click', () => api.aiCancel());
  $('btnAiSave').addEventListener('click', () => state.last && state.last.file && api.aiReveal(state.last.file));
  $('btnAiTo').addEventListener('click', async () => {
    if (!state.last || !window.DE) return;
    const blob = await (await fetch(state.last.data)).blob();
    await window.DE.addFiles([new File([blob], window.I18N.tr('ШІ-картинка') + '.png', { type: 'image/png' })]);
    window.DE.toast('Картинку додано у Монтаж');
  });

  window.AI = { refresh };
})();
