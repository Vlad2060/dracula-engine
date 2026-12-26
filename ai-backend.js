// AI images. Offline: installs stable-diffusion.cpp + FLUX.2 klein 4B (GGUF) and runs it, everything stays on this PC.
// Online (ai-online.js): the same model on Cloudflare, for computers whose graphics card is too weak.
const { app, ipcMain, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { spawn, execFile } = require('child_process');
const online = require('./ai-online');

const ROOT = process.env.DRACULA_AI_DIR || (app.isPackaged ? path.join(app.getPath('userData'), 'ai') : path.join(__dirname, 'ai'));
const DIRS = { rt: path.join(ROOT, 'runtime'), mdl: path.join(ROOT, 'models'), out: path.join(ROOT, 'out'), tmp: path.join(ROOT, 'tmp') };
const GGUF_REPO = 'unsloth/FLUX.2-klein-4B-GGUF';
const LLM_URL = 'https://huggingface.co/unsloth/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf';
const VAE_URL = 'https://huggingface.co/Comfy-Org/flux2-dev/resolve/main/split_files/vae/flux2-vae.safetensors';
const UA = { 'User-Agent': 'DraculaEngine/1.0', 'Accept': '*/*' };

let win = null, job = null, installing = false, cancelInstall = false;
const send = (ch, p) => { try { win && !win.isDestroyed() && win.webContents.send(ch, p); } catch (e) { } };
const prog = p => send('ai-progress', p);
const mk = () => Object.values(DIRS).forEach(d => fs.mkdirSync(d, { recursive: true }));

function getJSON(url) {
  return new Promise((res, rej) => {
    https.get(url, { headers: { ...UA, Accept: 'application/json' } }, r => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return getJSON(new URL(r.headers.location, url).href).then(res, rej); }
      if (r.statusCode !== 200) { r.resume(); return rej(new Error('HTTP ' + r.statusCode + ' ' + url)); }
      let s = ''; r.setEncoding('utf8'); r.on('data', d => s += d); r.on('end', () => { try { res(JSON.parse(s)); } catch (e) { rej(e); } });
    }).on('error', rej);
  });
}

// resumable download: file.part is continued with a Range request
function download(url, dest, label) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(dest)) return resolve();
    const part = dest + '.part';
    const go = (u, hops) => {
      if (hops > 8) return reject(new Error('Забагато перенаправлень'));
      const have = fs.existsSync(part) ? fs.statSync(part).size : 0;
      const headers = { ...UA }; if (have) headers.Range = 'bytes=' + have + '-';
      const req = https.get(u, { headers }, r => {
        if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) { r.resume(); return go(new URL(r.headers.location, u).href, hops + 1); }
        if (r.statusCode === 416) { r.resume(); fs.renameSync(part, dest); return resolve(); }
        if (r.statusCode !== 200 && r.statusCode !== 206) { r.resume(); return reject(new Error('HTTP ' + r.statusCode + ' (' + label + ')')); }
        const resumed = r.statusCode === 206;
        const total = (parseInt(r.headers['content-length'] || '0', 10) || 0) + (resumed ? have : 0);
        let got = resumed ? have : 0, last = 0;
        const ws = fs.createWriteStream(part, { flags: resumed ? 'a' : 'w' });
        r.on('data', c => {
          got += c.length;
          if (cancelInstall) { req.destroy(); ws.destroy(); return reject(new Error('Скасовано')); }
          const t = Date.now();
          if (t - last > 250) { last = t; prog({ stage: 'download', label, got, total }); }
        });
        r.pipe(ws);
        ws.on('finish', () => { if (total && got < total) return reject(new Error('Обірвалось завантаження (' + label + '), натисни «Встановити» ще раз: докачає')); fs.renameSync(part, dest); resolve(); });
        r.on('error', reject); ws.on('error', reject);
      });
      req.on('error', reject);
    };
    go(url, 0);
  });
}

function findFile(dir, names) {
  if (!fs.existsSync(dir)) return null;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const f = findFile(p, names); if (f) return f; }
    else if (names.includes(e.name.toLowerCase())) return p;
  }
  return null;
}
const exePath = () => findFile(DIRS.rt, ['sd-cli.exe', 'sd.exe', 'sd-cli', 'sd']);
const modelFile = pre => { try { const f = fs.readdirSync(DIRS.mdl).find(n => n.startsWith(pre) && !n.endsWith('.part')); return f ? path.join(DIRS.mdl, f) : null; } catch (e) { return null; } };
const files = () => ({ exe: exePath(), diff: modelFile('flux-'), llm: modelFile('qwen3-'), vae: modelFile('flux2-vae') });

function status() {
  const f = files();
  return { installed: !!(f.exe && f.diff && f.llm && f.vae), parts: { runtime: !!f.exe, diffusion: !!f.diff, llm: !!f.llm, vae: !!f.vae }, dir: ROOT, installing, online: online.ready(), level: savedLevel() };
}

async function install() {
  if (installing) return { ok: false, error: 'Вже встановлюється' };
  installing = true; cancelInstall = false;
  try {
    mk();
    const f = files();
    if (!f.exe) {
      prog({ stage: 'info', label: 'Шукаю програму для генерації…' });
      const rel = await getJSON('https://api.github.com/repos/leejet/stable-diffusion.cpp/releases/latest');
      const win_ = (rel.assets || []).filter(a => /win/i.test(a.name) && /\.zip$/i.test(a.name) && !/cudart/i.test(a.name));
      const pick = win_.find(a => /vulkan/i.test(a.name)) || win_.find(a => /avx2/i.test(a.name)) || win_.find(a => !/cuda|rocm|noavx|avx512|avx\b/i.test(a.name)) || win_[0];
      if (!pick) throw new Error('Не знайшов збірку для Windows у релізі ' + rel.tag_name);
      const zip = path.join(DIRS.tmp, pick.name);
      await download(pick.browser_download_url, zip, 'Програма генерації (' + pick.name + ')');
      prog({ stage: 'info', label: 'Розпаковую…' });
      await new Promise((res, rej) => execFile('tar', ['-xf', zip, '-C', DIRS.rt], { windowsHide: true }, e => e ? rej(new Error('Не вдалося розпакувати: ' + e.message)) : res()));
      try { fs.unlinkSync(zip); } catch (e) { }
      if (!exePath()) throw new Error('У розпакованому архіві немає sd-cli.exe');
    }
    if (!f.diff) {
      prog({ stage: 'info', label: 'Шукаю файл моделі…' });
      const info = await getJSON('https://huggingface.co/api/models/' + GGUF_REPO);
      const g = (info.siblings || []).map(s => s.rfilename).filter(n => /\.gguf$/i.test(n) && !/mmproj/i.test(n));
      const name = g.find(n => /Q4_K_M/i.test(n)) || g.find(n => /Q4_0/i.test(n)) || g.find(n => /Q4/i.test(n));
      if (!name) throw new Error('Не знайшов модель Q4 у ' + GGUF_REPO);
      await download('https://huggingface.co/' + GGUF_REPO + '/resolve/main/' + name.split('/').map(encodeURIComponent).join('/'), path.join(DIRS.mdl, 'flux-' + path.basename(name)), 'Модель FLUX.2 klein 4B');
    }
    if (!f.llm) await download(LLM_URL, path.join(DIRS.mdl, 'qwen3-4b-q4_k_m.gguf'), 'Текстовий кодувальник Qwen3-4B');
    if (!f.vae) await download(VAE_URL, path.join(DIRS.mdl, 'flux2-vae.safetensors'), 'VAE');
    prog({ stage: 'done' });
    return { ok: true };
  } catch (e) {
    prog({ stage: 'error', label: String(e.message || e) });
    return { ok: false, error: String(e.message || e) };
  } finally { installing = false; }
}

// Steps to take when the graphics card runs out of memory, from the usual run to the most sparing one
const LEVELS = [
  { scale: 1, refMax: 768, args: [] },
  { scale: 1, refMax: 512, args: ['--max-vram', '-1', '--segmented-compute', 'on'] },      // run the model in parts, leave 1 GB free
  { scale: 2 / 3, refMax: 384, args: ['--max-vram', '2', '--segmented-compute', 'on'] },   // the same within 2 GB, smaller picture
  { scale: 2 / 3, refMax: 384, args: ['--backend', 'cpu'] }                                // no graphics card at all, slow
];
const NO_MEMORY = /OutOf(Device|Host|Pool)?Memory|out of memory|DeviceLost|alloc\w*( \w+){0,3} failed|failed to alloc|not enough (memory|vram)/i;
const levelFile = () => path.join(ROOT, 'level.json');
// The step that worked last time, so a weak computer doesn't fail through the same steps on every picture
function savedLevel() { try { return Math.max(0, Math.min(LEVELS.length - 1, JSON.parse(fs.readFileSync(levelFile(), 'utf8')).level | 0)); } catch (e) { return 0; } }
function saveLevel(level) { try { fs.writeFileSync(levelFile(), JSON.stringify({ level })); } catch (e) { } }

// An earlier installed generator may not know some options and would stop on them
let known = null;
const knownOptions = exe => known && known.exe === exe ? Promise.resolve(known.text) : new Promise(res =>
  execFile(exe, ['--help'], { cwd: path.dirname(exe), windowsHide: true, timeout: 20000, maxBuffer: 4e6 }, (_e, so, se) => { known = { exe, text: String(so) + String(se) }; res(known.text); }));

function refToFile(u, name, max) {
  let im = nativeImage.createFromDataURL(u || ''); if (im.isEmpty()) return null;
  const { width, height } = im.getSize(), k = max / Math.max(width, height);
  if (k < 1) im = im.resize({ width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)), quality: 'best' });
  const p = path.join(DIRS.tmp, name); fs.writeFileSync(p, im.toPNG()); return p;
}

function run(f, o, lv, me) {
  return new Promise(resolve => {
    const out = path.join(DIRS.out, 'img-' + Date.now() + '.png');
    const side = v => Math.max(256, Math.min(1536, Math.round((v || 768) * lv.scale / 64) * 64));
    const args = ['--diffusion-model', f.diff, '--vae', f.vae, '--llm', f.llm, '-p', String(o.prompt || ''),
      '--cfg-scale', '1.0', '--steps', String(o.steps || 4), '-W', String(side(o.w)), '-H', String(side(o.h)),
      '--offload-to-cpu', '--vae-tiling', ...lv.args, '-o', out];
    if (o.seed != null && o.seed !== '') args.push('-s', String(parseInt(o.seed, 10) || 0));
    const refs = (o.refs || []).map((u, i) => refToFile(u, 'ref' + i + '.png', lv.refMax)).filter(Boolean);
    refs.forEach(r => args.push('-r', r));
    if (refs.length) args.push('--sampling-method', 'euler');
    let log = '', noMemory = false;
    const ch = spawn(f.exe, args, { cwd: path.dirname(f.exe), windowsHide: true });
    me.child = ch;
    const feed = d => {
      const s = d.toString(); log = (log + s).slice(-4000);
      if (NO_MEMORY.test(log)) noMemory = true;
      const line = s.trim().split(/\r?\n/).pop(); if (line) prog({ stage: 'gen', label: line.slice(0, 160) });
    };
    ch.stdout.on('data', feed); ch.stderr.on('data', feed);
    ch.on('error', e => resolve({ ok: false, error: 'Не вдалося запустити: ' + e.message }));
    ch.on('close', code => {
      if (code === 0 && fs.existsSync(out)) return resolve({ ok: true, file: out, data: 'data:image/png;base64,' + fs.readFileSync(out).toString('base64') });
      resolve({ ok: false, noMemory, error: 'Генерація завершилась з кодом ' + code + '. ' + log.split(/\r?\n/).filter(Boolean).slice(-4).join(' | ') });
    });
  });
}

async function generate(o) {
  if (job) return { ok: false, error: 'Вже малюю' };
  const me = job = { child: null, cancelled: false };
  try {
    mk();
    if (o.online) return await online.generate(o, DIRS.out);
    const f = files();
    if (!(f.exe && f.diff && f.llm && f.vae)) return { ok: false, error: 'ШІ ще не встановлено' };
    const help = await knownOptions(f.exe);
    const from = savedLevel();
    for (let i = from; i < LEVELS.length; i++) {
      if (me.cancelled) return { ok: false, error: 'Скасовано' };
      if (i > 0 && !LEVELS[i].args.filter(a => a.startsWith('--')).every(a => help.includes(a))) continue;
      if (i > from) prog({ stage: 'retry', label: i === LEVELS.length - 1 ? 'Відеокарта не впоралась. Малюю на процесорі, це може тривати дуже довго…' : 'Відеокарті не вистачило пам\'яті. Пробую економніше…' });
      const r = await run(f, o, LEVELS[i], me);
      if (me.cancelled) return { ok: false, error: 'Скасовано' };
      if (r.ok) { if (i !== from) saveLevel(i); return { ...r, level: i }; }
      if (!r.noMemory) return r;
    }
    return { ok: false, error: 'Цьому комп\'ютеру не вистачає пам\'яті для малювання. Закрий ігри та браузер і спробуй ще раз або вибери «Через інтернет».' };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  } finally { job = null; }
}

function setup(w) {
  win = w;
  ipcMain.handle('ai-status', () => status());
  ipcMain.handle('ai-install', () => install());
  ipcMain.handle('ai-cancel-install', () => { cancelInstall = true; return true; });
  ipcMain.handle('ai-generate', (_e, o) => generate(o));
  ipcMain.handle('ai-cancel', () => { if (job) { job.cancelled = true; if (job.child) job.child.kill(); online.cancel(); } return true; });
  ipcMain.handle('ai-full-size', () => { saveLevel(0); return true; });
  ipcMain.handle('ai-online-save', (_e, o) => online.save(o));
  ipcMain.handle('ai-online-forget', () => online.forget());
  ipcMain.handle('ai-online-keys', () => { shell.openExternal(online.KEYS_PAGE); return true; });
  ipcMain.handle('ai-open-folder', () => { mk(); shell.openPath(DIRS.out); return true; });
  ipcMain.handle('ai-save', (_e, p) => { shell.showItemInFolder(p); return true; });
}
module.exports = { setup };
