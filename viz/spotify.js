/* Reads the title, artists and cover of a Spotify track link. No key and no account: only what Spotify
   shows to everyone. The sound itself is never touched.
   Spotify lets a web page read the title and the cover (oEmbed), but not the artists. In the Windows
   program the outer page asks main.js for them; on the web `artist` comes back empty.
   Rejects with code 'link', 'kind' (an album, a playlist...), 'offline' or 'spotify'. */
{
  const fail = code => Object.assign(new Error(code), { code });
  const wait = new Map(); let n = 0;
  const framed = location.hash.startsWith('#in-') && window.parent !== window;

  /* the id of the track, or '' when the text is not a link to a track */
  const spotifyId = s => /^\s*(?:spotify:track:|(?:https?:\/\/)?(?:open|play)\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?track\/)([A-Za-z0-9]{22})(?![A-Za-z0-9])/.exec(s)?.[1] || '';
  const otherKind = s => /^\s*(?:spotify:|(?:https?:\/\/)?(?:open|play)\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?)(?:album|playlist|artist|episode|show|user)[:/]/.test(s);

  const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(10000), credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw Error(r.status); return r; };

  /* the framed page has no access to the program itself, so the outer page asks for it */
  const artists = track => !framed ? Promise.resolve('') : new Promise(ok => {
    const id = ++n, done = v => { clearTimeout(t); wait.delete(id); ok(v || ''); }, t = setTimeout(done, 12000);
    wait.set(id, done); parent.postMessage({ deSpotify: { id, track } }, '*');
  });
  if (framed) addEventListener('message', e => { const r = e.source === parent && e.data?.deSpotifyArtist; if (r) wait.get(r.id)?.(r.artist); });

  /* oEmbed names a 300 px cover; the same picture also exists in 640 px */
  async function picture(small) {
    if (!small) return null;
    const big = /\/image\/ab67616d00001e02([0-9a-f]+)$/.exec(small);
    for (const u of [big && 'https://i.scdn.co/image/ab67616d0000b273' + big[1], small]) if (u) try { return await (await get(u)).blob(); } catch (e) { }
    return null;
  }

  async function spotifyTrack(link) {
    const id = spotifyId(link);
    if (!id) throw fail(otherKind(link) ? 'kind' : 'link');
    if (navigator.onLine === false) throw fail('offline');
    const who = artists(id);
    let d; try { d = await (await get('https://open.spotify.com/oembed?url=' + encodeURIComponent('https://open.spotify.com/track/' + id))).json(); } catch (e) { throw fail('spotify'); }
    if (!d?.title) throw fail('spotify');
    const [artist, cover] = await Promise.all([who, picture(d.thumbnail_url)]);
    return { title: d.title, artist, cover };
  }
  Object.assign(window, { spotifyId, spotifyTrack });
}
