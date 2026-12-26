// AI images over the internet: the same FLUX.2 klein 4B model, run by Cloudflare Workers AI on the person's own
// free account, so the graphics card isn't used at all. The key stays on this PC, encrypted by the system.
const { app, net, safeStorage, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const API = 'https://api.cloudflare.com/client/v4/accounts/';
const MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const KEYS_PAGE = 'https://dash.cloudflare.com/?to=/:account/ai/workers-ai';
const REF_MAX = 511;                                   // the service takes only pictures smaller than 512x512
const file = () => path.join(app.getPath('userData'), 'ai-online.json');

let current = null;

function load() {
  try {
    const s = JSON.parse(fs.readFileSync(file(), 'utf8'));
    return { account: s.account, token: safeStorage.decryptString(Buffer.from(s.token, 'base64')) };
  } catch (e) { return null; }
}
const ready = () => !!load();
function forget() { try { fs.unlinkSync(file()); } catch (e) { } return true; }

const fail = (error, needKey) => ({ ok: false, error, needKey: !!needKey });

// Turns an answer of the service into words a person can act on
function explain(status, body) {
  const errs = (body && body.errors) || [], codes = errs.map(e => e.code);
  if (codes.includes(3036)) return fail('Безкоштовний денний ліміт вичерпано. Він оновиться о 00:00 UTC, а поки можна малювати на комп\'ютері.');
  if ([5035, 5007, 5028, 3042].some(c => codes.includes(c))) return fail('Cloudflare більше не дає цю модель безкоштовно.');
  if (codes.includes(3040) || status === 429) return fail('Сервіс зараз перевантажений. Спробуй ще раз за хвилину.');
  if (codes.includes(7003) || status === 404) return fail('Cloudflare не знає такого Account ID. Перевір, чи скопійовано його повністю.', true);
  if (status === 401 || status === 403 || codes.includes(10000)) return fail('Cloudflare не прийняв ключ. Перевір Account ID і токен або створи новий токен.', true);
  return fail('Сервіс відповів помилкою: ' + status + '. ' + errs.map(e => e.message).filter(Boolean).join(' | ').slice(0, 300));
}

async function call(cred, tail, init, ms) {
  const own = new AbortController();
  current = own;
  const timer = setTimeout(() => own.abort('timeout'), ms);
  try {
    const r = await net.fetch(API + cred.account + '/ai/' + tail, {
      ...init, credentials: 'omit', signal: own.signal, headers: { Authorization: 'Bearer ' + cred.token }
    });
    let body = null; try { body = await r.json(); } catch (e) { }
    return r.ok && body && body.success !== false ? { ok: true, body } : explain(r.status, body);
  } catch (e) {
    if (own.signal.aborted) return fail(own.signal.reason === 'timeout' ? 'Сервіс не відповів вчасно. Спробуй ще раз.' : 'Скасовано');
    return fail('Немає зв\'язку з Cloudflare. Перевір інтернет.');
  } finally { clearTimeout(timer); if (current === own) current = null; }
}

// Checks the key without drawing anything, so it costs nothing from the daily limit, then saves it
async function save(o) {
  const account = (/[0-9a-f]{32}/i.exec(String((o && o.account) || '')) || [''])[0].toLowerCase();   // a pasted dashboard link works too
  const token = String((o && o.token) || '').trim().replace(/^Bearer\s+/i, '');
  if (!account) return fail('Account ID має містити 32 символи: цифри та літери a–f.');
  if (!/^[\x21-\x7e]{20,}$/.test(token)) return fail('Встав токен повністю, без пробілів.');
  if (!safeStorage.isEncryptionAvailable()) return fail('Система не дає безпечно зберегти ключ на цьому комп\'ютері.');
  const r = await call({ account, token }, 'models/search?per_page=1', {}, 20000);
  if (!r.ok) return r;
  fs.writeFileSync(file(), JSON.stringify({ account, token: safeStorage.encryptString(token).toString('base64') }));
  return { ok: true };
}

function refBlob(dataUrl) {
  let im = nativeImage.createFromDataURL(dataUrl);
  if (im.isEmpty()) return null;
  const { width, height } = im.getSize(), k = REF_MAX / Math.max(width, height);
  if (k < 1) im = im.resize({ width: Math.max(1, Math.floor(width * k)), height: Math.max(1, Math.floor(height * k)), quality: 'best' });
  return new Blob([im.toPNG()], { type: 'image/png' });
}

async function generate(o, outDir) {
  const cred = load();
  if (!cred) return fail('Спочатку підключи Cloudflare', true);
  const form = new FormData();
  form.append('prompt', String(o.prompt || ''));
  form.append('width', String(o.w || 768));
  form.append('height', String(o.h || 768));
  if (o.seed != null && o.seed !== '') form.append('seed', String(parseInt(o.seed, 10) || 0));
  (o.refs || []).map(refBlob).filter(Boolean).slice(0, 4).forEach((b, i) => form.append('input_image_' + i, b, 'ref' + i + '.png'));
  const r = await call(cred, 'run/' + MODEL, { method: 'POST', body: form }, 180000);
  if (!r.ok) return r;
  const b64 = (r.body.result && r.body.result.image) || r.body.image;
  const buf = Buffer.from(b64 || '', 'base64');
  const type = buf[0] === 0x89 ? 'png' : buf[0] === 0xff && buf[1] === 0xd8 ? 'jpeg' : null;
  if (!type) return fail('Сервіс не повернув картинку. Спробуй інший опис.');
  const out = path.join(outDir, 'img-' + Date.now() + (type === 'png' ? '.png' : '.jpg'));
  fs.writeFileSync(out, buf);
  return { ok: true, file: out, data: `data:image/${type};base64,` + buf.toString('base64') };
}

const cancel = () => { if (current) current.abort('cancel'); };

module.exports = { ready, save, forget, generate, cancel, KEYS_PAGE };
