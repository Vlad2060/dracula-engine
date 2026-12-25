/* Hands a finished video to the person. Inside Claude it uses Claude's own save window,
   on a phone the share sheet (Save Video, Telegram...), elsewhere an ordinary download.
   Rejects with code 'declined' when the person closes the window. */
{
  const wait = new Map(); let n = 0;
  const framed = location.hash.startsWith('#in-') && window.parent !== window;
  window.saveFile = async (filename, blob) => {
    /* inside the app the outer page does the saving: a framed page may not be allowed to */
    if (framed) return new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no }); parent.postMessage({ deSave: { id, filename, blob } }, '*'); });
    if (window.claude?.use) {
      const d = await window.claude.use('downloads');
      if (!d) throw Object.assign(new Error('host'), { code: 'host_unavailable' });
      return d.save({ filename, data: blob });
    }
    const f = new File([blob], filename, { type: blob.type });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) {
      try { return await navigator.share({ files: [f] }); }
      catch (e) { if (e.name === 'AbortError') throw Object.assign(e, { code: 'declined' }); }
    }
    const a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  };
  if (framed) addEventListener('message', e => {
    const r = e.source === parent && e.data?.deSaved, w = r && wait.get(r.id); if (!w) return;
    wait.delete(r.id); r.ok ? w.ok() : w.no(Object.assign(new Error(r.message || 'save'), { code: r.code }));
  });
}
