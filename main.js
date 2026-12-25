const { app, BrowserWindow, ipcMain, net } = require('electron');
const path = require('path');
const { execFile } = require('child_process');

function createWindow() {
  const win = new BrowserWindow({
    width: 1360,
    height: 880,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#0e0c11',
    autoHideMenuBar: true,
    title: 'Dracula Engine',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  require('./ai-backend').setup(win);
}

// Reads the NVIDIA GPU name and VRAM (needed to pick the right offline AI model)
ipcMain.handle('gpu-info', () => new Promise(resolve => {
  execFile('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'],
    { timeout: 5000 }, (err, out) => {
      if (err || !out) return resolve({ ok: false });
      const line = out.trim().split('\n')[0].split(',').map(s => s.trim());
      resolve({ ok: true, name: line[0], vramMb: parseInt(line[1], 10) });
    });
}));

// Artists of a Spotify track, from the public player page. Spotify doesn't let a web page read it, so it is done here.
// Answers '' when anything goes wrong: the visualizer then asks to type the artist by hand
ipcMain.handle('spotify-artist', async (_e, id) => {
  if (!/^[A-Za-z0-9]{22}$/.test(id)) return '';
  try {
    const r = await net.fetch('https://open.spotify.com/embed/track/' + id, { signal: AbortSignal.timeout(10000), credentials: 'omit' });
    const json = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(await r.text());
    return JSON.parse(json[1]).props.pageProps.state.data.entity.artists.map(a => a.name).join(', ');
  } catch (e) { return ''; }
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
